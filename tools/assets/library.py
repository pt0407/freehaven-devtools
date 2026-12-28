#!/usr/bin/env python3
"""Find, fetch and audit free 3D models and materials.

    python3 -I tools/assets/library.py find [want|group ...] [--allow-credit] [--no-ai] [--per=N]
    python3 -I tools/assets/library.py sweep
    python3 -I tools/assets/library.py get KEY [KEY ...] [--yes]
    python3 -I tools/assets/library.py get --top [want|group ...] [--no-ai] [--yes]
    python3 -I tools/assets/library.py bulk SHELF [SHELF ...] [--yes]
    python3 -I tools/assets/library.py audit

find   searches the catalogues for the items in wanted.json. Reads listings
       only and downloads no asset. Writes candidates.json and review.html.
sweep  counts everything the fully listable catalogues offer.
get    shows what chosen candidates would download; fetches them only with
       --yes. --top takes the best direct download for each wanted item.
bulk   the same for whole libraries: tevy, grab3d, polyhaven-models,
       polyhaven-materials, ambientcg-models, ambientcg-materials. Grab3D's
       stylised and cartoon models are left out.
audit  lists the licence on record for every file under assets/.

Only CC0 (public domain) results are accepted. --allow-credit also accepts
CC BY, which requires naming the author. Anything else, including a missing
licence, is rejected: no licence means no permission.
"""

from __future__ import annotations

import collections
import concurrent.futures
import datetime
import fnmatch
import hashlib
import html
import json
import pathlib
import re
import shutil
import struct
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "data" / "raw" / "library"
AGENT = {"User-Agent": "city-asset-finder/1.0"}

CC0 = "CC0-1.0"
CC_BY = "CC-BY-4.0"
LICENCE_PAGES = {
    CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
    CC_BY: "https://creativecommons.org/licenses/by/4.0/",
}
# Sketchfab says which licence an upload carries; every other label is refused
SKETCHFAB_LABELS = {"CC0 Public Domain": CC0, "CC Attribution": CC_BY}
# uploads that say they came out of someone else's game are not the uploader's to give away
TAKEN = re.compile(r"\b(ripped|game[ -]?rip|extracted from|ported from|gta ?(iv|v|5|4)?|rockstar|fortnite|minecraft|"
                   r"nintendo|pokemon|zelda|call of duty|skyrim|fallout|cyberpunk|roblox|star ?wars|marvel|disney)\b", re.I)
# looks that do not belong in a present-day town: ranked down, not refused
OFF_STYLE = re.compile(r"medieval|fantasy|sci-?fi|dieselpunk|steampunk|psx|\btoy\b|cyber|futurist|space ?ship|"
                       r"haunted|vampire|dungeon|thieves|pirate|wizard|alien", re.I)
FLAT_STYLE = re.compile(r"low[ -]?poly|voxel|cartoon|styli[sz]ed", re.I)
HOSTS = {"polyhaven": ("dl.polyhaven.org",), "ambientcg": ("ambientcg.com",), "tevy": ("tevy.dev",),
         "grab3d": ("grab3d.com",), "3dassets": ("cdn.3dassets.dev",)}
# what may come out of a downloaded archive. .blend is left out: it can run scripts
UNPACK = {".obj", ".mtl", ".fbx", ".glb", ".gltf", ".bin", ".jpg", ".jpeg", ".png", ".usda", ".usdc", ".txt", ".md"}
MOST_BYTES = 600_000_000
PER_WANT = 12


# ---- network -----------------------------------------------------------------

def fetch_json(url: str):
    if not url.startswith("https://"):
        raise ValueError(f"not https: {url}")
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=90) as response:
        return json.loads(response.read(60_000_000))


# ---- matching ----------------------------------------------------------------

def words(text: str) -> set:
    """Lower case words, with plain plurals folded together."""
    found = re.findall(r"[a-z]+", text.lower())
    return {w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w for w in found}


def relevance(item: dict, queries: list) -> float:
    """0 when no query matches. Words in the name count for more than tags."""
    title = re.sub(r"\([^)]*\)", " ", item["name"])     # a pack name is not the thing
    name = words(title + ("" if "(" in item["name"] else " " + item["id"].replace("_", " ").replace("-", " ")))
    every = name | words(" ".join(item.get("tags", [])))
    best = 0.0
    for place, query in enumerate(queries):
        wanted = words(query)
        if not wanted <= every:
            continue
        # a single common word found only in the tags is usually something else
        if len(wanted) == 1 and not wanted & name:
            continue
        in_name = len(wanted & name) / len(wanted)
        best = max(best, 1.0 + 2.0 * in_name - 0.15 * place)
    return best


def score(item: dict, want: dict) -> float:
    found = relevance(item, want["queries"])
    # "not" names the lookalikes: a bench vice is no bench, a barn owl no barn
    if not found or words(" ".join(want.get("not", []))) & words(item["name"]):
        return 0.0
    total = found * 10.0
    triangles, budget = item.get("triangles"), want.get("max_tris", 0)
    if triangles and budget:
        # too many triangles can be reduced later, so it costs less than a licence does
        total += 3.0 if triangles <= budget else -min(5.0, triangles / budget)
    if item["licence"] == CC0:
        total += 9.0      # no strings beats a better match that needs credit
    if not item.get("manual"):
        total += 1.0
    total += min(2.0, len(str(item.get("popularity", 0))) * 0.35)
    look = item["name"] + " " + " ".join(item.get("tags", []))
    if OFF_STYLE.search(look):
        total -= 12.0
    if FLAT_STYLE.search(look):
        total -= 6.0
    elif "realistic" in look.lower():
        total += 2.0
    if item.get("ai"):
        total -= 6.0      # machine made meshes need a closer look
    # "Mausoleum Door" is less of a mausoleum than "Mausoleum"
    title = words(re.sub(r"\([^)]*\)", " ", item["name"]))
    asked = set().union(*(words(q) for q in want["queries"]))
    total -= min(5.0, 1.2 * len(title - asked))
    if triangles and item["kind"] == "model" and triangles < 200:
        total -= 2.0
    return round(total, 2)


def allowed(item: dict, licences: set) -> bool:
    text = item["name"] + " " + " ".join(item.get("tags", []))
    return item.get("licence") in licences and not TAKEN.search(text)


# ---- catalogues --------------------------------------------------------------

_cache: dict = {}


def polyhaven(want: dict, _licences: set) -> list:
    """Poly Haven: everything is CC0. One listing per kind, searched here."""
    kind = "models" if want["kind"] == "model" else "textures"
    if kind not in _cache:
        _cache[kind] = fetch_json(f"https://api.polyhaven.com/assets?type={kind}")
    found = []
    for key, entry in _cache[kind].items():
        size = entry.get("dimensions") or []
        found.append({
            "source": "polyhaven", "id": key, "name": entry.get("name", key), "kind": want["kind"], "licence": CC0,
            "page": f"https://polyhaven.com/a/{urllib.parse.quote(key)}", "thumb": entry.get("thumbnail_url", ""),
            "tags": entry.get("tags", []) + entry.get("categories", []), "triangles": entry.get("polycount"),
            "size_cm": [round(v / 10.0) for v in size], "popularity": entry.get("download_count", 0),
            "authors": sorted(entry.get("authors", {})),
        })
    return found


def polyhaven_files(item: dict) -> list:
    files = fetch_json("https://api.polyhaven.com/files/" + urllib.parse.quote(item["id"]))
    out = []
    if item["kind"] == "model":
        entry = files["gltf"]["1k"]["gltf"]
        out.append({"name": item["id"] + ".gltf", "url": entry["url"], "bytes": entry["size"]})
        out += [{"name": n, "url": p["url"], "bytes": p["size"]} for n, p in entry.get("include", {}).items()]
    else:
        for key, short in (("Diffuse", "color"), ("nor_gl", "normal"), ("Rough", "rough")):
            if key in files:
                entry = files[key]["1k"]["jpg"]
                out.append({"name": short + ".jpg", "url": entry["url"], "bytes": entry["size"]})
    return out


def ambientcg_listing(kind: str) -> list:
    entries, offset = [], 0
    while True:
        url = "https://ambientcg.com/api/v3/assets?" + urllib.parse.urlencode(
            {"type": kind, "limit": 500, "offset": offset,
             "include": "title,tags,url,dimensions,downloads,thumbnails"})
        page = fetch_json(url)
        entries += page.get("assets", [])
        offset += 500
        if offset >= page.get("totalResults", 0):
            return entries


def ambientcg(want: dict, _licences: set) -> list:
    """ambientCG: everything is CC0. Mostly materials, a few scanned models."""
    kind = "3d-model" if want["kind"] == "model" else "material"
    if "acg" + kind not in _cache:
        found = []
        for entry in ambientcg_listing(kind):
            archives = [d for d in entry.get("downloads", [])
                        if d.get("extension") == "zip" and "1K-JPG" in d.get("attributes", "")]
            if not archives:
                continue
            archive = min(archives, key=lambda d: d["size"])
            size = entry.get("dimensions") or {}
            found.append({
                "source": "ambientcg", "id": entry["id"], "name": entry.get("title", entry["id"]), "kind": want["kind"],
                "licence": CC0, "page": entry.get("url", ""),
                "thumb": (entry.get("thumbnails") or {}).get("256-JPG-242424", ""), "tags": entry.get("tags", []),
                "triangles": None, "size_cm": [size[k] for k in ("width", "height", "depth") if size.get(k)],
                "authors": ["ambientCG"], "ai": False,
                "files": [{"name": f"{entry['id']}.zip", "url": archive["url"], "bytes": archive["size"]}],
            })
        _cache["acg" + kind] = found
    return [dict(i) for i in _cache["acg" + kind]]


def tevy(want: dict, _licences: set) -> list:
    """tevy.dev: CC0 models with three detail levels and checksums, one index."""
    if want["kind"] != "model":
        return []
    if "tevy" not in _cache:
        found = []
        for entry in fetch_json("https://tevy.dev/models.json")["models"]:
            if entry.get("license") != "CC0-1.0" or not entry.get("files"):
                continue
            size = entry.get("dimensions") or {}
            found.append({
                "source": "tevy", "id": entry["slug"], "name": entry.get("name", entry["slug"]), "kind": "model",
                "licence": CC0, "page": f"https://tevy.dev/models/{urllib.parse.quote(entry['slug'])}",
                "thumb": "https://tevy.dev" + entry.get("preview", ""),
                "tags": entry.get("tags", []) + [entry.get("category", "")],
                "size_cm": [round(size[k] * 100) for k in ("x", "y", "z") if k in size],
                "authors": ["tevy"], "ai": None, "levels": entry["files"],
            })
        _cache["tevy"] = found
    out = []
    for listed in _cache["tevy"]:
        item = {k: v for k, v in listed.items() if k != "levels"}
        # the most detailed level inside the budget, else the lightest
        levels = listed["levels"]
        level = next((f for f in levels if f["triangles"] <= (want.get("max_tris") or 10**9)), levels[-1])
        item["triangles"] = level["triangles"]
        item["files"] = [{"name": listed["id"] + ".glb", "url": "https://tevy.dev" + level["path"],
                          "bytes": level["bytes"], "sha256": level.get("sha256", "")}]
        out.append(item)
    return out


def grab3d(want: dict, _licences: set) -> list:
    """Grab3D: CC0 models, one index. Many are stylised; some are AI assisted."""
    if want["kind"] != "model":
        return []
    if "grab3d" not in _cache:
        _cache["grab3d"] = fetch_json("https://grab3d.com/api/v1/models.json")["models"]
    out = []
    for entry in _cache["grab3d"]:
        if entry.get("license") != "CC0-1.0":
            continue
        specs = entry.get("specs") or {}
        glbs = {f.get("variant"): f for f in entry.get("files", []) if f.get("format") == "glb"}
        if not glbs:
            continue
        heavy = want.get("max_tris") and (specs.get("triangles") or 0) > want["max_tris"]
        light = "light" in glbs and (heavy or "full" not in glbs)
        chosen = glbs["light"] if light else next(iter(glbs.values())) if "full" not in glbs else glbs["full"]
        out.append({
            "source": "grab3d", "id": entry["slug"], "name": (entry.get("name") or {}).get("en", entry["slug"]),
            "kind": "model", "licence": CC0, "page": entry.get("page", ""),
            "thumb": (entry.get("media") or {}).get("thumbnailSmall", ""),
            "tags": entry.get("tags", []) + [entry.get("category", ""), entry.get("style") or ""],
            "triangles": specs.get("trianglesLight" if light else "triangles"),
            "size_cm": [round(v * 100) for v in specs.get("dimensionsMeters") or []],
            "authors": ["Grab3D"], "ai": (entry.get("origin") or {}).get("aiContent"),
            "files": [{"name": entry["slug"] + ".glb", "url": chosen["url"], "bytes": chosen.get("bytes", 0)}],
        })
    return out


def assets3d(want: dict, _licences: set) -> list:
    """3dassets.dev: very large CC0 catalogue, much of it AI made. Searched per
    item only: their terms do not allow copying the whole catalogue."""
    if want["kind"] != "model":
        return []
    found = []
    for query in want["queries"][:2]:
        url = "https://3dassets.dev/api/v1/assets?" + urllib.parse.urlencode({"q": query, "limit": 60})
        for entry in fetch_json(url).get("data", []):
            if (entry.get("license") or {}).get("slug") != "cc0-1.0" or not entry.get("cdnUrl"):
                continue
            stats = entry.get("stats") or {}
            found.append({
                "source": "3dassets", "id": entry["slug"], "name": entry.get("title", entry["slug"]), "kind": "model",
                "licence": CC0, "page": entry.get("url", ""), "thumb": entry.get("thumbnailUrl", ""),
                "tags": [t.get("title", "") for t in entry.get("tags", [])] + [(entry.get("category") or {}).get("slug", "")],
                "triangles": stats.get("triangles"),
                "size_cm": [round(v * 100) for v in stats.get("sizeMeters") or []],
                "popularity": entry.get("downloads", 0), "authors": [(entry.get("contributor") or {}).get("name", "")],
                "ai": entry.get("aiGenerated"),
                "files": [{"name": entry["slug"] + ".glb", "url": entry["cdnUrl"], "bytes": stats.get("fileSize", 0)}],
            })
    return found


def sketchfab(want: dict, licences: set) -> list:
    """Sketchfab: search needs no account; downloading is done by hand, signed in."""
    if want["kind"] != "model":
        return []
    found = []
    for licence, slug in ((CC0, "cc0"), (CC_BY, "by")):
        if licence not in licences:
            continue
        url = "https://api.sketchfab.com/v3/search?" + urllib.parse.urlencode(
            {"type": "models", "q": want["queries"][0], "license": slug, "downloadable": "true", "count": 24})
        for entry in fetch_json(url).get("results", []):
            # trust the licence on the result itself, not the filter that was asked for
            real = SKETCHFAB_LABELS.get((entry.get("license") or {}).get("label", ""))
            if real is None:
                continue
            images = sorted((entry.get("thumbnails") or {}).get("images", []), key=lambda i: i.get("width", 0))
            thumb = next((i["url"] for i in images if i.get("width", 0) >= 256), "")
            glb = (entry.get("archives") or {}).get("glb") or {}
            found.append({
                "source": "sketchfab", "id": entry["uid"], "name": entry.get("name", ""), "kind": "model",
                "licence": real, "page": entry.get("viewerUrl", ""), "thumb": thumb,
                "tags": [t.get("name", "") for t in entry.get("tags", [])], "triangles": entry.get("faceCount"),
                "size_cm": [], "popularity": entry.get("likeCount", 0),
                "authors": [(entry.get("user") or {}).get("displayName", "")],
                "manual": True, "files": [{"name": entry["uid"] + ".glb", "url": "", "bytes": glb.get("size", 0)}],
            })
    return found


CATALOGUES = {"polyhaven": polyhaven, "ambientcg": ambientcg, "tevy": tevy, "grab3d": grab3d,
              "3dassets": assets3d, "sketchfab": sketchfab}


def search(want: dict, licences: set, catalogues: dict, per: int = PER_WANT, no_ai: bool = False) -> tuple:
    """The best candidates for one wanted item, and the catalogues that failed."""
    ranked, seen, failed = [], set(), []
    for name, catalogue in catalogues.items():
        try:
            listed = catalogue(want, licences)
        except (OSError, ValueError, KeyError) as error:
            limited = isinstance(error, urllib.error.HTTPError) and error.code == 429
            failed.append(f"{name}: {'rate limited' if limited else error}")
            continue
        for item in listed:
            item["key"] = f"{item['source']}:{item['id']}"
            if item["key"] in seen or not allowed(item, licences) or (no_ai and item.get("ai")):
                continue
            item["score"] = score(item, want)
            if item["score"] > 0:
                seen.add(item["key"])
                ranked.append(item)
    ranked.sort(key=lambda i: (-i["score"], i["key"]))
    return ranked[:per], failed


# ---- review page -------------------------------------------------------------

def megabytes(item: dict) -> float:
    return sum(f.get("bytes") or 0 for f in item.get("files", [])) / 1e6


def safe_link(url: str) -> str:
    return html.escape(url, quote=True) if url.startswith("https://") else ""


def review_page(report: list) -> str:
    out = ["<!doctype html><meta charset='utf-8'><title>Asset candidates</title><style>",
           "body{font:14px system-ui;margin:24px;background:#16181b;color:#e8e8e8}a{color:#8ec5ff}",
           ".row{display:flex;flex-wrap:wrap;gap:12px}.card{width:220px;background:#23262b;border-radius:8px;padding:8px}",
           ".card img{width:100%;height:140px;object-fit:contain}code{font-size:11px;word-break:break-all}</style>",
           "<h1>Asset candidates</h1><p>Check each page before approving: a licence label is the uploader's claim.</p>"]
    for want in report:
        out.append(f"<h2>{html.escape(want['id'])} <small>({len(want['found'])})</small></h2><div class='row'>")
        for item in want["found"]:
            tris = f"{item['triangles']:,} tris · " if item.get("triangles") else ""
            size = f"{megabytes(item):.1f} MB" if megabytes(item) else "size unknown"
            by_hand = " · download by hand" if item.get("manual") else ""
            by_hand += " · AI made" if item.get("ai") else ""
            out.append(
                f"<div class='card'><img loading='lazy' src='{safe_link(item.get('thumb', ''))}' alt=''>"
                f"<div><a href='{safe_link(item['page'])}'>{html.escape(item['name'])}</a></div>"
                f"<div>{html.escape(item['licence'])} · {html.escape(item['source'])}</div>"
                f"<div>{tris}{size}{by_hand}</div><code>{html.escape(item['key'])}</code></div>")
        out.append("</div>" if want["found"] else "<p>Nothing suitable. Make this one by script or by hand.</p></div>")
    out.append("<p>Listings from <a href='https://polyhaven.com'>Poly Haven</a> (Powered by Poly Haven), "
               "<a href='https://ambientcg.com'>ambientCG</a>, <a href='https://tevy.dev'>tevy</a>, "
               "<a href='https://grab3d.com'>Grab3D</a>, <a href='https://3dassets.dev'>3dassets.dev</a> and "
               "<a href='https://sketchfab.com'>Sketchfab</a>.</p>")
    return "".join(out)


def chosen_wants(names: list) -> list:
    wanted = json.loads((HERE / "wanted.json").read_text())["wanted"]
    if names:
        unknown = set(names) - {w["id"] for w in wanted} - {w["group"] for w in wanted}
        if unknown:
            raise SystemExit(f"not in wanted.json: {', '.join(sorted(unknown))}")
        wanted = [w for w in wanted if w["id"] in names or w["group"] in names]
    return wanted


def find(names: list, licences: set, per: int = PER_WANT, no_ai: bool = False) -> None:
    wanted = chosen_wants(names)
    # Sketchfab holds little that is CC0, so it is only asked when credit is allowed
    catalogues = {n: c for n, c in CATALOGUES.items() if n != "sketchfab" or CC_BY in licences}
    report, problems = [], collections.Counter()
    for number, want in enumerate(wanted, 1):
        found, failed = search(want, licences, catalogues, per, no_ai)
        for item in found:
            if item["source"] == "polyhaven":
                try:
                    item["files"] = polyhaven_files(item)
                except (OSError, ValueError, KeyError) as error:
                    failed.append(f"polyhaven files: {error}")
        problems.update(failed)
        for problem in failed:
            if problem.endswith("rate limited"):
                catalogues.pop(problem.split(":")[0], None)      # stop asking it
        report.append({"id": want["id"], "group": want["group"], "found": found})
        best = found[0] if found else None
        print(f"{number:4}/{len(wanted)} {want['id']:24} {len(found):3}  "
              + (f"{best['key']}  {best['licence']}" if best else "-- nothing"), flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "raw" / ".gdignore").touch()
    (OUT / "candidates.json").write_text(json.dumps(
        {"searched": datetime.date.today().isoformat(), "licences": sorted(licences), "wanted": report}, indent=1))
    (OUT / "review.html").write_text(review_page(report))
    for problem, count in problems.most_common(8):
        print("problem:", problem, f"(x{count})")
    everything = {i["key"]: i for w in report for i in w["found"]}
    print(f"{sum(1 for w in report if w['found'])} of {len(report)} wanted items have candidates; "
          f"{len(everything)} different assets")
    print("by catalogue:", dict(collections.Counter(i["source"] for i in everything.values()).most_common()))
    print("marked AI made:", sum(1 for i in everything.values() if i.get("ai")))
    print("review:", (OUT / "review.html").relative_to(ROOT))


def sweep() -> None:
    """How much each catalogue holds, from its own listing."""
    model = {"id": "any", "kind": "model", "queries": [], "max_tris": 0}
    material = dict(model, kind="material")
    for label, catalogue, want in (
            ("polyhaven models", polyhaven, model), ("polyhaven materials", polyhaven, material),
            ("ambientcg models", ambientcg, model), ("ambientcg materials", ambientcg, material),
            ("tevy models", tevy, model), ("grab3d models", grab3d, model)):
        try:
            items = catalogue(want, {CC0})
        except (OSError, ValueError, KeyError) as error:
            print(f"{label:22} problem: {error}")
            continue
        size = sum(f.get("bytes") or 0 for i in items for f in i.get("files", []))
        print(f"{label:22} {len(items):6}  " + (f"{size / 1e9:6.2f} GB" if size else "  size not listed")
              + f"  AI made {sum(1 for i in items if i.get('ai'))}")
    try:
        total = fetch_json("https://3dassets.dev/api/v1/assets?limit=1")["total"]
        print(f"{'3dassets.dev models':22} {total:6}  search only: copying the whole catalogue is not allowed")
    except (OSError, ValueError, KeyError) as error:
        print(f"3dassets.dev problem: {error}")


# ---- downloading -------------------------------------------------------------

def inside(folder: pathlib.Path, name: str) -> pathlib.Path:
    """A path under `folder`; refuses names that would escape it."""
    path = (folder / name).resolve()
    if not path.is_relative_to(folder.resolve()):
        raise ValueError(f"unsafe file name: {name!r}")
    return path


def check_url(source: str, url: str) -> None:
    parts = urllib.parse.urlparse(url)
    if parts.scheme != "https" or parts.hostname not in HOSTS.get(source, ()):
        raise ValueError(f"refusing to download from {url}")


def unpack(archive: pathlib.Path, folder: pathlib.Path) -> list:
    written = []
    with zipfile.ZipFile(archive) as bundle:
        if sum(i.file_size for i in bundle.infolist()) > MOST_BYTES:
            raise ValueError(f"{archive.name} unpacks to more than {MOST_BYTES // 1_000_000} MB")
        for info in bundle.infolist():
            if info.is_dir() or pathlib.PurePosixPath(info.filename).suffix.lower() not in UNPACK:
                continue
            path = inside(folder, info.filename)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(bundle.read(info))
            written.append(path)
    return written


def download(item: dict, folder: pathlib.Path) -> None:
    records = []
    for f in item["files"]:
        check_url(item["source"], f["url"])
        with urllib.request.urlopen(urllib.request.Request(f["url"], headers=AGENT), timeout=300) as response:
            if not response.geturl().startswith("https://"):
                raise ValueError("download redirected away from https")
            blob = response.read(MOST_BYTES + 1)
        if len(blob) > MOST_BYTES or (f.get("bytes") and len(blob) != f["bytes"]):
            raise ValueError(f"{f['name']}: got {len(blob)} bytes, listed {f.get('bytes')}")
        path = inside(folder, f["name"])
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(blob)
        digest = hashlib.sha256(blob).hexdigest()
        if f.get("sha256") and digest != f["sha256"]:
            raise ValueError(f"{f['name']}: checksum does not match the catalogue")
        records.append({"file": f["name"], "url": f["url"], "bytes": len(blob), "sha256": digest})
        if path.suffix == ".zip":
            unpack(path, folder / "unpacked")
    record = {k: item.get(k) for k in ("key", "name", "kind", "licence", "page", "authors", "triangles", "size_cm")}
    record.update(licence_page=LICENCE_PAGES[item["licence"]], fetched=datetime.date.today().isoformat(),
                  status="draft", files=records)
    (folder / "asset.json").write_text(json.dumps(record, indent=1))


def top_picks(report: dict, names: list, no_ai: bool = False) -> list:
    """The best directly downloadable candidate of each wanted item."""
    picks = []
    for want in report["wanted"]:
        if names and want["id"] not in names and want.get("group") not in names:
            continue
        best = next((i["key"] for i in want["found"]
                     if not i.get("manual") and i.get("files") and not (no_ai and i.get("ai"))), None)
        if best and best not in picks:
            picks.append(best)
    return picks


def get(keys: list, approved: bool, top: bool = False, no_ai: bool = False) -> None:
    path = OUT / "candidates.json"
    if not path.exists():
        raise SystemExit("run find first")
    report = json.loads(path.read_text())
    items = {i["key"]: i for w in report["wanted"] for i in w["found"]}
    if top:
        keys = top_picks(report, keys, no_ai)
    missing = [k for k in keys if k not in items]
    if missing or not keys:
        raise SystemExit(f"not among the candidates: {', '.join(missing) or '(none given)'}")
    for key in keys:
        item = items[key]
        if len(keys) > 10:
            continue
        print(f"{key}\n  {item['licence']}  {megabytes(item):.1f} MB  {item['page']}")
        for f in item.get("files", []):
            print(f"    {f['name']}  {(f.get('bytes') or 0) / 1e6:.2f} MB  {f['url'] or '(sign in on the page above)'}")
    if len(keys) > 10:
        for source, count in collections.Counter(items[k]["source"] for k in keys).most_common():
            mine = [items[k] for k in keys if items[k]["source"] == source]
            print(f"{source:10} {count:4} assets  {sum(megabytes(i) for i in mine):8.1f} MB  "
                  f"AI made {sum(1 for i in mine if i.get('ai'))}  from {', '.join(HOSTS.get(source, ('?',)))}")
    total = sum(megabytes(items[k]) for k in keys if not items[k].get("manual"))
    if not approved:
        print(f"\nNothing downloaded. {total:.1f} MB would be fetched; add --yes once approved.")
        return
    for key in keys:
        item = items[key]
        if item.get("manual"):
            print(f"{key}: download by hand from {item['page']}")
            continue
        folder = inside(OUT, re.sub(r"[^A-Za-z0-9_-]+", "_", key))
        if (folder / "asset.json").exists():
            continue                      # already here: reruns pick up where they stopped
        folder.mkdir(parents=True, exist_ok=True)
        try:
            download(item, folder)
        except (OSError, ValueError, zipfile.BadZipFile) as error:
            print(f"{key}: failed: {error}")
            continue
        print("saved", folder.relative_to(ROOT))


# ---- whole libraries ----------------------------------------------------------

SHELVES = {
    "tevy": (tevy, "model"), "grab3d": (grab3d, "model"),
    "polyhaven-models": (polyhaven, "model"), "polyhaven-materials": (polyhaven, "material"),
    "ambientcg-models": (ambientcg, "model"), "ambientcg-materials": (ambientcg, "material"),
}


def shelf(name: str) -> list:
    """Every CC0 asset of one library, with the files it would take."""
    catalogue, kind = SHELVES[name]
    items = catalogue({"id": "all", "kind": kind, "queries": [], "max_tris": 0}, {CC0})
    items = [i for i in items if allowed(i, {CC0})]
    if name == "grab3d":
        # mostly drawn in a cartoon look: keep only what does not say so
        items = [i for i in items if not FLAT_STYLE.search(i["name"] + " " + " ".join(i["tags"]))]
    for item in items:
        item["key"] = f"{item['source']}:{item['id']}"
    if name.startswith("polyhaven"):
        def listed(item: dict) -> None:
            try:
                item["files"] = polyhaven_files(item)
            except (OSError, ValueError, KeyError):
                item["files"] = []
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            list(pool.map(listed, items))
    return [i for i in items if i.get("files")]


def folder_for(key: str) -> pathlib.Path:
    return inside(OUT, re.sub(r"[^A-Za-z0-9_-]+", "_", key))


def fetch_all(items: list) -> None:
    done = collections.Counter()

    def one(item: dict) -> None:
        folder = folder_for(item["key"])
        if (folder / "asset.json").exists():
            done["already here"] += 1
            return
        if shutil.disk_usage(OUT).free < 3_000_000_000:
            done["stopped: under 3 GB free"] += 1
            return
        folder.mkdir(parents=True, exist_ok=True)
        try:
            download(item, folder)
            done["saved"] += 1
        except (OSError, ValueError, zipfile.BadZipFile) as error:
            done["failed"] += 1
            print(f"{item['key']}: failed: {error}", flush=True)
        if sum(done.values()) % 100 == 0:
            print(sum(done.values()), "of", len(items), flush=True)

    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(pool.map(one, items))
    print(dict(done))


def bulk(names: list, approved: bool) -> None:
    unknown = [n for n in names if n not in SHELVES]
    if unknown or not names:
        raise SystemExit(f"choose from: {', '.join(SHELVES)}")
    OUT.mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "raw" / ".gdignore").touch()
    everything, lines = [], ["# asset | files | host | MB"]
    for name in names:
        items = shelf(name)
        new = [i for i in items if not (folder_for(i["key"]) / "asset.json").exists()]
        print(f"{name:22} {len(items):5} assets  {sum(megabytes(i) for i in new) / 1000:6.2f} GB to fetch  "
              f"AI made {sum(1 for i in items if i.get('ai'))}  from {HOSTS[items[0]['source']][0] if items else '-'}",
              flush=True)
        everything += items
        lines += [f"{i['key']} | {' '.join(f['name'] for f in i['files'])} | {HOSTS[i['source']][0]} | {megabytes(i):.2f}"
                  for i in new]
    (OUT / "bulk.txt").write_text("\n".join(lines) + "\n")
    total = sum(megabytes(i) for i in everything if not (folder_for(i["key"]) / "asset.json").exists())
    free = shutil.disk_usage(OUT).free / 1e9
    print(f"total {len(everything)} assets, {total / 1000:.2f} GB to fetch; {free:.0f} GB free; "
          f"file list in {(OUT / 'bulk.txt').relative_to(ROOT)}")
    if not approved:
        print("Nothing downloaded; add --yes once approved.")
        return
    fetch_all(everything)


# ---- audit -------------------------------------------------------------------

ASSET_TYPES = {".glb", ".gltf", ".bin", ".fbx", ".obj", ".png", ".jpg", ".jpeg", ".hdr", ".exr",
               ".wav", ".ogg", ".mp3", ".ttf", ".otf"}


def embedded_licence(path: pathlib.Path) -> str:
    """The copyright note inside a .glb, if it names CC0."""
    try:
        with path.open("rb") as f:
            head = f.read(20)
            if head[:4] != b"glTF":
                return ""
            length = struct.unpack("<I", head[12:16])[0]
            note = json.loads(f.read(length)).get("asset", {}).get("copyright", "")
    except (OSError, ValueError, struct.error):
        return ""
    return CC0 if "CC0" in note else ""


def licences_under(root: pathlib.Path, records: list) -> dict:
    """Every asset file under root/assets with its licence, or "" if none is on record."""
    sidecars: dict = {}
    for listing in (root / "assets").rglob("asset_sources.json"):
        if "private" not in listing.parts:
            sidecars[listing.parent] = json.loads(listing.read_text())
    files = [p for p in sorted((root / "assets").rglob("*"))
             if p.suffix.lower() in ASSET_TYPES and p.is_file() and "private" not in p.relative_to(root).parts]
    found: dict = {}
    for path in files:
        relative = path.relative_to(root).as_posix()
        entry = {}
        listed = sidecars.get(path.parent, {})
        # converted copies are recorded under the name of the file they came from
        for name in (path.name, path.name.replace("_converted", ""), path.stem.replace("_converted", "") + "_lod1.glb"):
            entry = entry or listed.get(name, {})
        licence = entry.get("licence") or entry.get("license") or ""
        licence = licence or next((r["licence"] for r in records if fnmatch.fnmatch(relative, r["match"])), "")
        if not licence and path.suffix.lower() == ".glb":
            licence = embedded_licence(path)
        found[relative] = licence
    # textures that the engine pulled out of a model share the model's licence
    models = [(r[:-4] + "_", l) for r, l in found.items() if r.endswith(".glb") and l]
    for relative, licence in found.items():
        if not licence:
            found[relative] = next((l for stem, l in models if relative.startswith(stem)), "")
    return found


def audit() -> int:
    records = json.loads((HERE / "records.json").read_text())["records"]
    found = licences_under(ROOT, records)
    for licence, count in collections.Counter(found.values()).most_common():
        print(f"{count:5}  {licence or 'NO LICENCE ON RECORD'}")
    unrecorded = [f for f, l in found.items() if not l]
    share_alike = collections.Counter(str(pathlib.PurePosixPath(f).parent) for f, l in found.items() if "-SA" in l)
    if share_alike:
        print("\nshare-alike (anything derived must carry the same licence):")
        for folder, count in share_alike.items():
            print(f"  {folder}/  {count} files")
    if unrecorded:
        print("\nno licence on record:")
        for f in unrecorded:
            print("  " + f)
    if (ROOT / "assets" / "private").exists():
        print("\nassets/private is present: copyrighted, never committed or released (not counted above)")
    return 1 if unrecorded else 0


def main() -> None:
    arguments = sys.argv[1:]
    flags = {a for a in arguments if a.startswith("--")}
    names = [a for a in arguments if not a.startswith("--")]
    command = names.pop(0) if names else ""
    per = next((int(f[6:]) for f in flags if f.startswith("--per=") and f[6:].isdigit()), PER_WANT)
    flags = {f for f in flags if not f.startswith("--per=")}
    if command == "find" and flags <= {"--allow-credit", "--no-ai"}:
        find(names, {CC0, CC_BY} if "--allow-credit" in flags else {CC0}, per, "--no-ai" in flags)
    elif command == "sweep" and not flags and not names:
        sweep()
    elif command == "get" and flags <= {"--yes", "--top", "--no-ai"}:
        get(names, "--yes" in flags, "--top" in flags, "--no-ai" in flags)
    elif command == "bulk" and flags <= {"--yes"}:
        bulk(names, "--yes" in flags)
    elif command == "audit" and not flags and not names:
        raise SystemExit(audit())
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
