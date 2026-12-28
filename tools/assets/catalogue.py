#!/usr/bin/env python3
"""A 100,000 model library: listed here, downloaded one model at a time.

The listing comes from Objaverse (800,000 Sketchfab models shared under Creative
Commons licences, published by Allen AI). Only CC0 and CC BY are kept.

    python3 -I tools/assets/catalogue.py build --yes     # fetch listings (~597 MB, deleted as read)
    python3 -I tools/assets/catalogue.py stats
    python3 -I tools/assets/catalogue.py search fire hydrant
    python3 -I tools/assets/catalogue.py get --want fire_hydrant --top 3          # preview
    python3 -I tools/assets/catalogue.py get --want fire_hydrant --top 3 --yes    # download
    python3 -I tools/assets/catalogue.py remove --all
    python3 -I tools/assets/catalogue.py credits
    python3 -I tools/assets/catalogue.py browse          # search page on this computer

A licence here is what the uploader claimed. Open the page before using a model.
"""
from __future__ import annotations

import argparse
import collections
import concurrent.futures
import datetime
import gzip
import hashlib
import importlib.util
import json
import math
import pathlib
import re
import shutil
import sqlite3
import sys
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
_spec = importlib.util.spec_from_file_location("asset_library", HERE / "library.py")
lib = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lib)

HOME = ROOT / "data" / "raw" / "library" / "objaverse"
DATABASE = HOME / "catalogue.db"
MODELS = HOME / "models"
REPO = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/"
API = "https://huggingface.co/api/datasets/allenai/objaverse/"
WANTED = 100_000
PER_AUTHOR = 300
KEEP_FREE = 5_000_000_000
LARGEST = 150_000_000
# listed sizes are the originals; the files that arrive have textures cut to 1024 px
# and came to this share of them (500 sampled)
ARRIVES_AS = 0.39
LICENCES = {"cc0": lib.CC0, "by": lib.CC_BY}

# looks the game is moving away from: always refused
CARTOON = re.compile(r"cartoon|\btoon\b|styli[sz]ed|voxel|hand[ _-]?paint|pixel[ _-]?art|\banime\b|chibi|kawaii|"
                     r"flat[ _-]?shad|blocky", re.I)
LOW_POLY = re.compile(r"low[ _-]?poly", re.I)
# characters and games that belong to someone else, on top of the finder's list
OWNED = re.compile(r"\b(fan ?art|halo|overwatch|valorant|counter[ -]?strike|cs ?go|half[ -]?life|witcher|elden ring|"
                   r"dark souls|sonic|mario|metal gear|resident evil|warframe|apex legends|pubg|league of legends|"
                   r"genshin|naruto|dragon ?ball|batman|superman|spider[ -]?man|iron ?man|harry potter|hobbit|"
                   r"transformers|gundam|warhammer|stalker|far ?cry|battlefield|mortal kombat|fnaf|freddy|"
                   r"among us|simpsons|spongebob|shrek|pixar|lego|tarkov|bioshock|team fortress|tf2|garry'?s mod|"
                   r"red dead|gta[ -]?san|san andreas|vice city|need for speed|forza|gran turismo|assetto|toy story|fifth element|"
                   r"star trek|doctor who|jurassic|avengers|game of thrones|ghostbusters|back to the future|futurama|"
                   r"rick and morty|mandalorian|baby yoda|terminator|kirby|metroid|totoro|ghibli|skibidi|backrooms)\b", re.I)
UNWANTED = re.compile(r"\b(nsfw|nude|nudity|naked|hentai|porn\w*|erotic\w*|sex\w*|genital\w*|nazi\w*|swastika|hitler)\b", re.I)
REAL = re.compile(r"photogrammetry|photo ?scan|3d ?scan|\bscan(ned)?\b|realitycapture|metashape|photorealistic|"
                  r"realistic|\bpbr\b", re.I)
NOBODY_NAMED_IT = re.compile(r"^(untitled|scene|model|object|mesh|test|default|cube|new|wip)\b|\d{6,}|^\W*$", re.I)
USEFUL = {"architecture", "furniture-home", "cars-vehicles", "nature-plants", "places-travel", "electronics-gadgets",
          "food-drink", "animals-pets"}


# ---- judging one listing ------------------------------------------------------

def want_index() -> tuple:
    """The wanted list, findable by any word of any of its queries."""
    wants = [w for w in json.loads((HERE / "wanted.json").read_text())["wanted"] if w["kind"] == "model"]
    by_word = collections.defaultdict(list)
    for number, want in enumerate(wants):
        for query in want["queries"]:
            found = lib.words(query)
            if found:
                by_word[max(found, key=len)].append(number)
    return wants, by_word


def match(name: str, tags: list, index: tuple) -> tuple:
    """The wanted item a listing answers best: (want, strength) or (None, 0)."""
    wants, by_word = index
    item = {"name": name, "id": "", "tags": tags}
    named = lib.words(name)
    maybe = set()
    for word in named | lib.words(" ".join(tags)):
        maybe.update(by_word.get(word, ()))
    best, strength = None, 0.0
    for number in sorted(maybe):
        want = wants[number]
        if lib.words(" ".join(want.get("not", []))) & named:
            continue
        found = lib.relevance(item, want["queries"])
        if found > strength:
            best, strength = want, found
    return best, strength


def thumbnail(entry: dict) -> str:
    images = sorted((entry.get("thumbnails") or {}).get("images") or [], key=lambda i: i.get("width") or 0)
    for image in images:
        if (image.get("width") or 0) >= 200 and str(image.get("url", "")).startswith("https://media.sketchfab.com/"):
            return image["url"]
    return ""


def judge(uid: str, entry: dict, path: str, index: tuple):
    """A catalogue row for a listing worth keeping, else the reason it was refused."""
    licence = LICENCES.get(entry.get("license"))
    if not licence:
        return "licence"
    if not entry.get("isDownloadable") or entry.get("isAgeRestricted") or not path:
        return "not available"
    glb = (entry.get("archives") or {}).get("glb") or {}
    size, faces = glb.get("size") or 0, glb.get("faceCount") or entry.get("faceCount") or 0
    textures, resolution = glb.get("textureCount") or 0, glb.get("textureMaxResolution") or 0
    if textures < 1 or resolution < 1024:
        return "no real textures"
    if faces < 200 or faces > 1_000_000 or not 0 < size <= LARGEST:
        return "too simple or too heavy"
    name = " ".join(str(entry.get("name") or "").split())[:120]
    tags = [str(t.get("name", "")) for t in entry.get("tags") or []][:40]
    categories = [str(c.get("name", "")) for c in entry.get("categories") or []]
    about = " ".join([name] + tags + categories + [str(entry.get("description") or "")[:600]])
    if lib.TAKEN.search(about) or OWNED.search(about):
        return "someone else's work"
    if UNWANTED.search(about):
        return "unsuitable"
    rich = textures >= 3 and resolution >= 2048
    # careful artists tag detailed game models "low poly" too: keep only the richly textured ones
    if CARTOON.search(about) or LOW_POLY.search(name) or (LOW_POLY.search(about) and not rich):
        return "cartoon or low poly"

    likes, views = entry.get("likeCount") or 0, entry.get("viewCount") or 0
    staff = bool(entry.get("staffpickedAt"))
    score = 2.0 * math.log10(likes + 1) + 0.5 * math.log10(views + 1) + (4.0 if staff else 0.0)
    score += 1.5 if resolution >= 2048 else 0.0
    score += 1.5 if textures >= 3 else (0.5 if textures >= 2 else 0.0)
    score += 1.0 if 2_000 <= faces <= 150_000 else (-1.0 if faces > 400_000 else 0.0)
    score += 1.5 if REAL.search(about) else 0.0
    score += 1.0 if USEFUL & set(categories) else 0.0
    score -= 3.0 if LOW_POLY.search(about) else 0.0
    score -= 4.0 if lib.OFF_STYLE.search(about) else 0.0
    score -= 3.0 if NOBODY_NAMED_IT.search(name) else 0.0
    score -= 2.0 if size > 60_000_000 else 0.0
    want, strength = match(name, tags, index)
    score += 1.5 * strength
    user = entry.get("user") or {}
    return (uid, name or uid, str(user.get("displayName") or user.get("username") or "unknown")[:80],
            str(user.get("profileUrl") or ""), licence, str(entry.get("viewerUrl") or ""), thumbnail(entry), path,
            size, faces, textures, resolution, likes, int(staff), " ".join(categories), " ".join(tags)[:300],
            want["group"] if want else "other", want["id"] if want else "", round(score, 3))


COLUMNS = ("uid name author author_url licence page thumb path bytes faces textures resolution likes staff "
           "categories tags shelf want score").split()


def open_database(path: pathlib.Path) -> sqlite3.Connection:
    base = sqlite3.connect(path, check_same_thread=False)
    base.row_factory = sqlite3.Row
    base.execute("create table if not exists models (uid text primary key, name text, author text, author_url text, "
                 "licence text, page text, thumb text, path text, bytes integer, faces integer, textures integer, "
                 "resolution integer, likes integer, staff integer, categories text, tags text, shelf text, "
                 "want text, score real)")
    base.execute("create table if not exists read (file text primary key, listed integer, refused text)")
    return base


def add(base: sqlite3.Connection, file: str, listing: dict, paths: dict, index: tuple) -> None:
    rows, refused = [], collections.Counter()
    for uid, entry in listing.items():
        found = judge(uid, entry, paths.get(uid, ""), index)
        if isinstance(found, str):
            refused[found] += 1
        else:
            rows.append(found)
    base.executemany(f"insert or replace into models values ({','.join('?' * len(COLUMNS))})", rows)
    base.execute("insert or replace into read values (?,?,?)", (file, len(listing), json.dumps(refused)))
    base.commit()


def select(base: sqlite3.Connection, wanted: int = WANTED, per_author: int = PER_AUTHOR) -> int:
    """Keep the best `wanted`, without one uploader or one repeated upload filling them."""
    keep, authors, seen = [], collections.Counter(), set()
    for row in base.execute("select uid, author_url, name, faces from models order by score desc, uid"):
        same = (row["author_url"], row["name"].lower(), row["faces"])
        if same in seen or authors[row["author_url"]] >= per_author:
            continue
        seen.add(same)
        authors[row["author_url"]] += 1
        keep.append((row["uid"],))
        if len(keep) >= wanted:
            break
    base.execute("create temp table keep (uid text primary key)")
    base.executemany("insert into keep values (?)", keep)
    base.execute("delete from models where uid not in (select uid from keep)")
    base.execute("drop table keep")
    base.execute("drop table if exists words")
    base.execute("create virtual table words using fts5(uid unindexed, name, tags, want, "
                 "tokenize='porter unicode61')")
    base.execute("insert into words select uid, name, tags || ' ' || categories, replace(want, '_', ' ') from models")
    base.execute("create index if not exists by_shelf on models (shelf, score)")
    base.execute("create index if not exists by_want on models (want, score)")
    base.commit()
    base.execute("vacuum")
    return len(keep)


# ---- network ------------------------------------------------------------------

def request(url: str, body: bytes = None):
    parts = urllib.parse.urlparse(url)
    if parts.scheme != "https" or parts.hostname != "huggingface.co":
        raise ValueError(f"refusing to fetch {url}")
    headers = dict(lib.AGENT)
    if body is not None:
        headers["Content-Type"] = "application/json"
    response = urllib.request.urlopen(urllib.request.Request(url, data=body, headers=headers), timeout=300)
    final = urllib.parse.urlparse(response.geturl())
    host = final.hostname or ""
    if final.scheme != "https" or not (host == "huggingface.co" or host.endswith((".huggingface.co", ".hf.co"))):
        response.close()
        raise ValueError(f"download redirected to {response.geturl()[:80]}")
    return response


def fetch_checked(path: str, listed: dict, target: pathlib.Path) -> None:
    """Download one file and refuse it unless size and checksum match the listing."""
    digest, got = hashlib.sha256(), 0
    part = target.with_name(target.name + ".part")
    try:
        with request(REPO + urllib.parse.quote(path)) as response, part.open("wb") as out:
            while True:
                block = response.read(1 << 20)
                if not block:
                    break
                got += len(block)
                if got > listed["size"]:
                    raise ValueError(f"{path}: bigger than listed")
                digest.update(block)
                out.write(block)
        if got != listed["size"] or digest.hexdigest() != listed["sha256"]:
            raise ValueError(f"{path}: does not match its checksum")
        part.replace(target)
    finally:
        part.unlink(missing_ok=True)


def listed_files(paths: list) -> dict:
    """Size and checksum of files in the dataset, as its own index gives them."""
    found = {}
    for start in range(0, len(paths), 100):
        body = json.dumps({"paths": paths[start:start + 100]}).encode()
        with request(API + "paths-info/main", body) as response:
            for entry in json.loads(response.read(20_000_000)):
                large = entry.get("lfs") or {}
                if large.get("oid"):
                    found[entry["path"]] = {"size": large.get("size", entry.get("size")), "sha256": large["oid"]}
    return found


# ---- building -----------------------------------------------------------------

def build(approved: bool) -> None:
    names = ["object-paths.json.gz"] + [f"metadata/000-{i:03d}.json.gz" for i in range(160)]
    listing = listed_files(names)
    if len(listing) != len(names):
        raise SystemExit(f"the dataset lists {len(listing)} of the {len(names)} files expected")
    total = sum(f["size"] for f in listing.values()) / 1e6
    print(f"{len(names)} listing files, {total:.0f} MB, from huggingface.co/datasets/allenai/objaverse")
    if not approved:
        print("Nothing downloaded; add --yes once approved.")
        return
    incoming = HOME / "incoming"
    incoming.mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "raw" / ".gdignore").touch()
    base = open_database(DATABASE)
    done = {r["file"] for r in base.execute("select file from read")}
    todo = [n for n in names[1:] if n not in done]
    if todo:
        index = want_index()
        where = incoming / "object-paths.json.gz"
        fetch_checked(names[0], listing[names[0]], where)
        paths = json.loads(gzip.decompress(where.read_bytes()))

        def one(name: str) -> tuple:
            target = incoming / pathlib.PurePosixPath(name).name
            fetch_checked(name, listing[name], target)
            return name, target

        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            # a few at a time, so no more than a few ever sit on the disk
            for start in range(0, len(todo), 4):
                for name, target in pool.map(one, todo[start:start + 4]):
                    add(base, name, json.loads(gzip.decompress(target.read_bytes())), paths, index)
                    target.unlink()
                count = base.execute("select count(*) from models").fetchone()[0]
                print(f"read {len(done) + min(start + 4, len(todo))} of 160, {count} worth keeping", flush=True)
        where.unlink()
    candidates = base.execute("select count(*) from models").fetchone()[0]
    kept = select(base)
    print(f"{candidates} passed the filters; kept the best {kept}")
    base.close()
    for leftover in incoming.iterdir():
        leftover.unlink()
    incoming.rmdir()
    stats()


def refine(base: sqlite3.Connection) -> None:
    """Apply today's refusals and wanted list to a built catalogue, with no download."""
    index, gone, moved = want_index(), [], []
    for row in base.execute("select uid, name, tags, categories, want, resolution from models"):
        about = f"{row['name']} {row['tags']} {row['categories']}"
        if (row["resolution"] < 1024 or lib.TAKEN.search(about) or OWNED.search(about) or UNWANTED.search(about)
                or CARTOON.search(about)):
            gone.append((row["uid"],))
            continue
        want, _ = match(row["name"], row["tags"].split(), index)
        if (want["id"] if want else "") != row["want"]:
            moved.append((want["group"] if want else "other", want["id"] if want else "", row["uid"]))
    base.executemany("delete from models where uid = ?", gone)
    base.executemany("update models set shelf = ?, want = ? where uid = ?", moved)
    base.commit()
    kept = select(base)
    print(f"removed {len(gone)}, re-shelved {len(moved)}, {kept} in the library")


def existing() -> sqlite3.Connection:
    if not DATABASE.exists():
        raise SystemExit("no catalogue yet: run build")
    return open_database(DATABASE)


def stats() -> None:
    base = existing()
    one = base.execute("select count(*), sum(bytes), sum(licence=?), sum(staff), sum(want<>'') from models",
                       (lib.CC0,)).fetchone()
    print(f"{one[0]} models, about {(one[1] or 0) * ARRIVES_AS / 1e9:.0f} GB if all were downloaded; {one[2]} CC0, the rest CC BY; "
          f"{one[3]} staff picked; {one[4]} answer an item in wanted.json")
    for row in base.execute("select shelf, count(*) n, sum(bytes) b from models group by shelf order by n desc"):
        print(f"  {row['shelf']:14} {row['n']:6}  about {row['b'] * ARRIVES_AS / 1e9:6.1f} GB")
    refused, listed = collections.Counter(), 0
    for row in base.execute("select listed, refused from read"):
        listed += row["listed"]
        refused.update(json.loads(row["refused"]))
    print(f"{listed} listings read; refused: " + ", ".join(f"{k} {v}" for k, v in refused.most_common()))
    wants = [w["id"] for w in json.loads((HERE / "wanted.json").read_text())["wanted"] if w["kind"] == "model"]
    have = {r[0] for r in base.execute("select distinct want from models")}
    missing = [w for w in wants if w not in have]
    print(f"{len(wants) - len(missing)} of {len(wants)} wanted models have a match" +
          (": none for " + ", ".join(missing) if missing else ""))


# ---- finding and fetching -----------------------------------------------------

def search(base: sqlite3.Connection, text: str = "", shelf: str = "", want: str = "", cc0: bool = False,
           most_mb: float = 0, limit: int = 20, skip: int = 0) -> list:
    clauses, values = [], []
    terms = re.findall(r"\w+", text)
    if terms:
        clauses.append("uid in (select uid from words where words match ?)")
        values.append(" ".join(f'"{t}"' for t in terms))
    if shelf:
        clauses.append("shelf = ?")
        values.append(shelf)
    if want:
        clauses.append("want = ?")
        values.append(want)
    if cc0:
        clauses.append("licence = ?")
        values.append(lib.CC0)
    if most_mb:
        clauses.append("bytes <= ?")
        values.append(int(most_mb * 1e6))
    where = (" where " + " and ".join(clauses)) if clauses else ""
    order = "score"
    if terms:
        # a model with the words in its name is more likely to be the thing
        order = " + ".join(["(instr(lower(name), ?) > 0) * 4"] * len(terms)) + " + score"
        values += [t.lower() for t in terms]
    return base.execute(f"select * from models{where} order by ({order}) desc, uid limit ? offset ?",
                        values + [limit, skip]).fetchall()


def show(rows: list, sizes: dict = None) -> None:
    """With `sizes` (from the dataset's index) the true size; without, an upper figure."""
    for r in rows:
        true = (sizes or {}).get(r["path"])
        size = f"{true['size'] / 1e6:6.1f} MB " if true else f"<{r['bytes'] / 1e6:6.1f} MB"
        print(f"{r['uid']}  {size}  {r['licence']:9}  {r['name'][:44]:44}  by {r['author'][:24]}")


def folder_for(uid: str) -> pathlib.Path:
    if not re.fullmatch(r"[0-9a-f]{32}", uid):
        raise ValueError(f"not a model id: {uid!r}")
    return MODELS / uid


def download(rows: list) -> collections.Counter:
    done = collections.Counter()
    new = [r for r in rows if not (folder_for(r["uid"]) / "asset.json").exists()]
    done["already here"] = len(rows) - len(new)
    if not new:
        return done
    MODELS.mkdir(parents=True, exist_ok=True)
    listing = listed_files([r["path"] for r in new])
    for row in new:
        listed = listing.get(row["path"])
        if not listed or listed["size"] > LARGEST:
            done["not listed"] += 1
            continue
        if shutil.disk_usage(MODELS).free - listed["size"] < KEEP_FREE:
            done[f"stopped: would leave under {KEEP_FREE // 1_000_000_000} GB free"] += 1
            break
        folder = folder_for(row["uid"])
        folder.mkdir(exist_ok=True)
        try:
            fetch_checked(row["path"], listed, folder / "model.glb")
        except (OSError, ValueError) as error:
            done["failed"] += 1
            print(f"{row['uid']}: {error}", flush=True)
            continue
        record = {"key": "objaverse:" + row["uid"], "name": row["name"], "kind": "model",
                  "licence": row["licence"], "licence_page": lib.LICENCE_PAGES[row["licence"]],
                  "authors": [row["author"]], "author_page": row["author_url"], "page": row["page"],
                  "want": row["want"], "triangles": row["faces"], "fetched": datetime.date.today().isoformat(),
                  "status": "draft", "files": [{"file": "model.glb", "bytes": listed["size"],
                                                "sha256": listed["sha256"], "url": REPO + row["path"]}]}
        (folder / "asset.json").write_text(json.dumps(record, indent=1))
        done["saved"] += 1
    return done


def get(base: sqlite3.Connection, uids: list, want: str, shelf: str, words: str, top: int, approved: bool) -> None:
    if uids:
        rows = [base.execute("select * from models where uid = ?", (u,)).fetchone() for u in uids]
        if None in rows:
            raise SystemExit("an id is not in the catalogue")
    elif want or shelf or words:
        rows = search(base, words, shelf, want, limit=top)
    else:
        raise SystemExit("name some ids, or use --want, --shelf or --words")
    sizes = listed_files([r["path"] for r in rows])
    show(rows, sizes)
    total = sum(sizes[r["path"]]["size"] for r in rows
                if r["path"] in sizes and not (folder_for(r["uid"]) / "asset.json").exists())
    print(f"{len(rows)} models, {total / 1e6:.1f} MB to fetch from huggingface.co/datasets/allenai/objaverse")
    if not approved:
        print("Nothing downloaded; add --yes once approved.")
        return
    print(dict(download(rows)))


def remove(uids: list, everything: bool) -> None:
    if everything:
        uids = [p.name for p in MODELS.glob("*") if p.is_dir()] if MODELS.exists() else []
    freed = 0
    for uid in uids:
        folder = folder_for(uid)
        if folder.is_dir():
            freed += sum(f.stat().st_size for f in folder.rglob("*") if f.is_file())
            shutil.rmtree(folder)
    print(f"removed {len(uids)} downloaded models, {freed / 1e6:.1f} MB freed; the catalogue is untouched")


def credits() -> None:
    lines = ["# Model credits", "", "Models may have been rescaled, re-centred or simplified.", ""]
    for record in sorted(MODELS.glob("*/asset.json")):
        r = json.loads(record.read_text())
        licence = "CC0 1.0" if r["licence"] == lib.CC0 else "CC BY 4.0"
        clean = lambda s: re.sub(r"[\[\]\r\n]", " ", s)
        lines.append(f"- \"{clean(r['name'])}\" by {clean(', '.join(r['authors']))}, {licence} "
                     f"({r['licence_page']}), {r['page']}")
    (HOME / "CREDITS.md").write_text("\n".join(lines) + "\n")
    print(f"{len(lines) - 4} credits in {(HOME / 'CREDITS.md').relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["build", "refine", "stats", "search", "get", "remove", "credits", "browse"])
    parser.add_argument("words", nargs="*", help="search words, or model ids for get and remove")
    parser.add_argument("--yes", action="store_true", help="download: only once approved")
    parser.add_argument("--want", default="", help="an item id from wanted.json")
    parser.add_argument("--shelf", default="")
    parser.add_argument("--words", dest="text", default="", help="get: what to search for")
    parser.add_argument("--cc0", action="store_true")
    parser.add_argument("--max-mb", type=float, default=0)
    parser.add_argument("--top", type=int, default=5)
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.command == "build":
        build(args.yes)
    elif args.command == "refine":
        refine(existing())
    elif args.command == "stats":
        stats()
    elif args.command == "search":
        show(search(existing(), " ".join(args.words), args.shelf, args.want, args.cc0, args.max_mb, max(args.top, 20)))
    elif args.command == "get":
        get(existing(), args.words, args.want, args.shelf, args.text, args.top, args.yes)
    elif args.command == "remove":
        remove(args.words, args.all)
    elif args.command == "credits":
        credits()
    else:
        spec = importlib.util.spec_from_file_location("asset_browse", HERE / "browse.py")
        browse = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(browse)
        browse.serve(sys.modules[__name__], args.port)


if __name__ == "__main__":
    main()
