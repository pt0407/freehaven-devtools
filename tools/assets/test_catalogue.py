#!/usr/bin/env python3
"""Offline checks of the catalogue: python3 -I -B tools/assets/test_catalogue.py"""
import gzip
import hashlib
import importlib.util
import io
import json
import pathlib
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("catalogue", HERE / "catalogue.py")
cat = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cat)

failures = 0


def check(label, good, note=""):
    global failures
    failures += 0 if good else 1
    print(("PASS " if good else "FAIL ") + label, "" if good else note)


def entry(name="Fire Hydrant", licence="by", tags=(), likes=5, textures=3, resolution=2048, faces=5000,
          size=4_000_000, author="a", **extra):
    made = {"name": name, "license": licence, "isDownloadable": True, "isAgeRestricted": False,
            "tags": [{"name": t} for t in tags], "categories": [], "likeCount": likes, "viewCount": 100,
            "user": {"displayName": author, "profileUrl": "https://sketchfab.com/" + author},
            "viewerUrl": "https://sketchfab.com/3d-models/x", "staffpickedAt": None,
            "thumbnails": {"images": [{"width": 256, "url": "https://media.sketchfab.com/t.jpeg"}]},
            "archives": {"glb": {"size": size, "faceCount": faces, "textureCount": textures,
                                 "textureMaxResolution": resolution}}}
    made.update(extra)
    return made


index = cat.want_index()
uid = "a" * 32


def judged(**kind):
    return cat.judge(uid, entry(**kind), "glbs/000-000/x.glb", index)


row = judged()
check("a good model is kept and shelved", isinstance(row, tuple) and dict(zip(cat.COLUMNS, row))["want"] == "fire_hydrant", row)
check("CC0 is kept", isinstance(judged(licence="cc0"), tuple))
for licence in ("by-nc", "by-sa", "by-nc-sa", "", None):
    check(f"licence {licence!r} is refused", judged(licence=licence) == "licence")
check("no textures is refused", judged(textures=0) == "no real textures")
check("small textures are refused", judged(resolution=512) == "no real textures")
check("huge meshes are refused", judged(faces=2_000_000) == "too simple or too heavy")
check("cartoon is refused", judged(name="Cartoon Hydrant") == "cartoon or low poly")
check("low poly in the name is refused", judged(name="Low Poly Hydrant") == "cartoon or low poly")
check("rich game model tagged low poly is kept", isinstance(judged(tags=["lowpoly"]), tuple))
check("plain model tagged low poly is refused", judged(tags=["low-poly"], textures=1) == "cartoon or low poly")
for name in ("GTA V taxi", "Hydrant ripped from a game", "The Fifth Element taxi", "Toy Story robot"):
    check(f"{name!r} is refused", judged(name=name) == "someone else's work")
check("unavailable is refused", judged(isDownloadable=False) == "not available")
for name in ("Black cat", "Cat"):
    want, _ = cat.match(name, [], index)
    check(f"{name!r} is a cat", bool(want) and want["id"] == "cat", want)
check("a cat door is no cat", (cat.match("Cat door", [], index)[0] or {}).get("id") != "cat")
foreign = judged(thumbnails={"images": [{"width": 256, "url": "https://example.com/x.jpg"}]})
check("pictures from elsewhere are dropped", dict(zip(cat.COLUMNS, foreign))["thumb"] == "")

with tempfile.TemporaryDirectory() as folder:
    base = cat.open_database(pathlib.Path(folder) / "c.db")
    listing = {f"{i:032x}": entry(name=f"Bench {i}", author="busy", likes=1000) for i in range(6)}
    listing.update({f"{i:032x}": entry(name=f"Barrel {i}", author=f"other{i}", likes=1) for i in range(10, 14)})
    listing["f" * 32] = entry(name="Bench 0", author="busy", likes=1000)
    cat.add(base, "one", listing, {k: f"glbs/000-000/{k}.glb" for k in listing}, index)
    check("selection honours the size and the cap per author", cat.select(base, wanted=6, per_author=3) == 6)
    by = [r[0] for r in base.execute("select author from models")]
    check("one author cannot fill it", by.count("busy") == 3, by)
    check("search finds by word, plural too", len(cat.search(base, "barrels")) == 3)
    check("search copes with punctuation", cat.search(base, '"); drop table models; --') == [])
    check("search by wanted item", all(r["want"] == "park_bench" for r in cat.search(base, want="park_bench")))
    cat.refine(base)
    check("refine keeps good rows", base.execute("select count(*) from models").fetchone()[0] == 6)

for bad in ("../x", "A" * 32, "", "a" * 31):
    try:
        cat.folder_for(bad)
        check(f"id {bad!r} refused", False)
    except ValueError:
        check(f"id {bad!r} refused", True)
for url in ("http://huggingface.co/x", "https://example.com/x", "file:///etc/passwd"):
    try:
        cat.request(url)
        check(f"{url} refused", False)
    except ValueError:
        check(f"{url} refused", True)

# downloads are refused unless size and checksum match
data = b"glTF" + bytes(100)
real = cat.request
cat.request = lambda url, body=None: io.BytesIO(data)
with tempfile.TemporaryDirectory() as folder:
    target = pathlib.Path(folder) / "m.glb"
    good = {"size": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    cat.fetch_checked("glbs/x.glb", good, target)
    check("a matching download is saved", target.read_bytes() == data)
    for label, listed in (("wrong checksum", dict(good, sha256="0" * 64)), ("too big", dict(good, size=10)),
                          ("cut short", dict(good, size=999))):
        target.unlink(missing_ok=True)
        try:
            cat.fetch_checked("glbs/x.glb", listed, target)
            check(label + " refused", False)
        except ValueError:
            check(label + " refused", not list(pathlib.Path(folder).iterdir()))
cat.request = real
print("RESULT failures", failures)
raise SystemExit(1 if failures else 0)
