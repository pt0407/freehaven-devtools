#!/usr/bin/env python3
"""Offline checks for library.py: no network.

    python3 -I -B tools/assets/test_library.py
"""

from __future__ import annotations

import json
import pathlib
import struct
import sys
import tempfile
import zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import library as lib  # noqa: E402

failures = 0


def check(label: str, good: bool) -> None:
    global failures
    failures += not good
    print("PASS" if good else "FAIL", label)


def refuses(action) -> bool:
    try:
        action()
    except ValueError:
        return True
    return False


def item(name: str, licence: str, tags=(), triangles=1000, source="polyhaven") -> dict:
    return {"source": source, "id": name.replace(" ", "_"), "name": name, "licence": licence,
            "tags": list(tags), "triangles": triangles, "page": "https://example.invalid/", "kind": "model"}


want = {"id": "fire_hydrant", "kind": "model", "queries": ["fire hydrant"], "max_tris": 5000}
listing = [
    item("Fire Hydrant", lib.CC0),
    item("Fire Hydrant Heavy", lib.CC0, triangles=90000),
    item("Fire Hydrant credit", lib.CC_BY),
    item("Fire Hydrant share", "CC-BY-SA-4.0"),
    item("Fire Hydrant unknown", ""),
    item("GTA V Fire Hydrant", lib.CC0),
    item("Fire Hydrant ripped from a game", lib.CC0),
    item("Garden Chair", lib.CC0),
]


def fake(_want, _licences):
    return [dict(i) for i in listing]


def broken(_want, _licences):
    raise OSError("offline")


found, failed = lib.search(want, {lib.CC0}, {"fake": fake, "down": broken})
names = [i["name"] for i in found]
check("only CC0 by default", names == ["Fire Hydrant", "Fire Hydrant Heavy"])
check("over budget ranks lower", found[0]["score"] > found[1]["score"])
check("a broken catalogue is reported, not fatal", len(failed) == 1)
found, _ = lib.search(want, {lib.CC0, lib.CC_BY}, {"fake": fake})
check("credit licences only when asked", "Fire Hydrant credit" in [i["name"] for i in found])
check("share-alike and unlicensed never pass",
      not {"Fire Hydrant share", "Fire Hydrant unknown"} & {i["name"] for i in found})
check("whole words only", lib.relevance(item("Outdoor Stool", lib.CC0), ["door"]) == 0)
check("no-strings beats credit even when heavier",
      lib.score(item("Fire Hydrant", lib.CC0, triangles=20000), want) > lib.score(item("Fire Hydrant", lib.CC_BY), want))
bench = {"id": "bench", "queries": ["bench"], "not": ["vice"]}
check("lookalikes are refused", lib.score(item("Bench Vice", lib.CC0), bench) == 0
      and lib.score(item("Park Bench", lib.CC0), bench) > 0)
check("off-style ranks lower",
      lib.score(item("Medieval Bench", lib.CC0), bench) < lib.score(item("Park Bench", lib.CC0), bench))
check("a pack name in brackets is not the thing",
      lib.relevance(item("Tower Ladder (Lighthouse Kit)", lib.CC0), ["lighthouse"]) == 0)
real = item("Park Bench", lib.CC0)
check("machine made ranks lower", lib.score(real, bench) > lib.score(dict(real, ai=True), bench))
check("extra words rank lower", lib.score(item("Park Bench", lib.CC0), bench)
      > lib.score(item("Park Bench Broken Armrest Part", lib.CC0), bench))
check("flat styles rank lower", lib.score(real, bench) > lib.score(item("Low Poly Park Bench", lib.CC0), bench))
found, _ = lib.search(want, {lib.CC0}, {"fake": lambda *_: [dict(listing[0], ai=True)]}, no_ai=True)
check("machine made can be left out", found == [])
picks = lib.top_picks({"wanted": [{"id": "a", "group": "g", "found": [
    {"key": "s:1", "manual": True, "files": [1]}, {"key": "t:2", "files": [1]}]}]}, [])
check("top picks skip hand downloads", picks == ["t:2"])
two = {"wanted": [{"id": "a", "group": "g", "found": [{"key": "s:1", "ai": True, "files": [1]}, {"key": "t:2", "files": [1]}]}]}
check("bulk picks can skip machine made", lib.top_picks(two, [], True) == ["t:2"])
lib._cache["tevy"] = [{"source": "tevy", "id": "x", "name": "x", "kind": "model", "licence": lib.CC0, "levels": [
    {"triangles": 9000, "path": "/a", "bytes": 1}, {"triangles": 3000, "path": "/b", "bytes": 1},
    {"triangles": 500, "path": "/c", "bytes": 1}]}]
pick = lambda budget: lib.tevy({"kind": "model", "max_tris": budget}, set())[0]["triangles"]
check("detail level follows the budget", (pick(5000), pick(100), pick(0)) == (3000, 500, 9000))
lib._cache.clear()
check("plurals match", lib.relevance(item("Wooden Barrels", lib.CC0), ["barrel"]) > 0)
check("a lone word in tags is not enough", lib.relevance(item("Old Stove", lib.CC0, ["door"]), ["door"]) == 0)

page = lib.review_page([{"id": "x", "found": [dict(
    item("<script>alert(1)</script>", lib.CC0), key="k", thumb="javascript:alert(1)", page="javascript:alert(2)")]}])
check("review page escapes names and drops odd links", "<script>" not in page and "javascript:" not in page)

with tempfile.TemporaryDirectory() as temp:
    base = pathlib.Path(temp)
    check("paths cannot escape", refuses(lambda: lib.inside(base, "../x")) and refuses(lambda: lib.inside(base, "/etc/x")))
    check("only listed hosts", refuses(lambda: lib.check_url("polyhaven", "https://evil.invalid/a"))
          and refuses(lambda: lib.check_url("polyhaven", "http://dl.polyhaven.org/a")))
    lib.check_url("polyhaven", "https://dl.polyhaven.org/file/a.gltf")
    archive = base / "a.zip"
    with zipfile.ZipFile(archive, "w") as bundle:
        bundle.writestr("model.obj", "o")
        bundle.writestr("run.py", "boom")
        bundle.writestr("scene.blend", "boom")
    unpacked = [p.name for p in lib.unpack(archive, base / "out")]
    check("scripts and blend files are not unpacked", unpacked == ["model.obj"])
    with zipfile.ZipFile(archive, "w") as bundle:
        bundle.writestr("../escape.obj", "o")
    check("archive cannot write outside", refuses(lambda: lib.unpack(archive, base / "out")))

    folder = base / "assets" / "m"
    folder.mkdir(parents=True)
    (folder / "known.png").write_bytes(b"x")
    (folder / "mystery.wav").write_bytes(b"x")
    note = json.dumps({"asset": {"copyright": "CC0 1.0"}}).encode()
    (folder / "box.glb").write_bytes(b"glTF" + struct.pack("<IIII", 2, 20 + len(note), len(note), 0x4E4F534A) + note)
    (folder / "box_paint.png").write_bytes(b"x")
    result = lib.licences_under(base, [{"match": "assets/m/known*", "licence": "MIT"}])
    check("audit reads declared licences", result["assets/m/known.png"] == "MIT")
    check("audit reads the note inside a model", result["assets/m/box.glb"] == lib.CC0)
    check("extracted textures follow their model", result["assets/m/box_paint.png"] == lib.CC0)
    check("audit leaves unknown files unknown", result["assets/m/mystery.wav"] == "")

lib._cache["grab3d"] = [
    {"slug": s, "license": "CC0-1.0", "style": style, "tags": [], "name": {"en": s},
     "files": [{"format": "glb", "variant": "full", "url": "https://grab3d.com/x.glb", "bytes": 5}]}
    for s, style in (("real-bench", "realistic"), ("toy-bench", "cartoon"), ("flat-bench", "stylized"))]
check("bulk leaves out cartoon looks", [i["id"] for i in lib.shelf("grab3d")] == ["real-bench"])
lib._cache.clear()

wanted = json.loads((pathlib.Path(lib.HERE) / "wanted.json").read_text())["wanted"]
check("wanted ids are unique", len({w["id"] for w in wanted}) == len(wanted))
check("every want has a query", all(w["queries"] and w["kind"] in ("model", "material") and w["group"] for w in wanted))

print("failures:", failures)
sys.exit(1 if failures else 0)
