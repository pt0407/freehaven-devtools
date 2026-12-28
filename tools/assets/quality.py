#!/usr/bin/env python3
"""Check whether model files are good enough, before they go in the game.

    python3 -I tools/assets/quality.py                 # everything downloaded
    python3 -I tools/assets/quality.py assets/models   # any files or folders

The game's own engine loads each model, measures it and photographs it under
the same light (a small window opens while it works). Results go to
data/raw/quality/: report.html, report.json and contact sheets (sheets need
Pillow).

Grades say what the numbers show. They cannot judge whether a model looks
real: look at the pictures before accepting anything.

    A  no problem found
    B  usable after a fix (size, weight, origin, texture)
    C  looks simple or stylised: probably wrong for a realistic city
    F  broken, or the game cannot load it
"""

from __future__ import annotations

import collections
import hashlib
import html
import json
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LIBRARY = ROOT / "data" / "raw" / "library"
OUT = ROOT / "data" / "raw" / "quality"
GODOT = ROOT / "tools" / "godot" / "Godot.app" / "Contents" / "MacOS" / "Godot"
BATCH = 40

# the longest side a real one has, in metres, (smallest, largest)
REAL_SIZE = {
    "fire_hydrant": (0.5, 1.3), "mailbox": (0.4, 1.9), "trash_can": (0.5, 1.4), "recycling_bin": (0.4, 1.6),
    "dumpster": (1.4, 7.0), "bench": (1.0, 3.2), "street_lamp": (2.5, 12.0), "traffic_cone": (0.25, 1.1),
    "bollard": (0.4, 1.4), "road_barrier": (0.8, 4.0), "parking_meter": (0.9, 1.8), "bus_shelter": (2.0, 7.0),
    "phone_booth": (1.9, 3.0), "manhole_cover": (0.5, 1.1), "vending_machine": (1.4, 2.3), "bicycle": (1.4, 2.1),
    "scooter": (0.8, 2.2), "stop_sign": (0.6, 3.5), "traffic_light": (0.8, 8.0), "wooden_door": (1.9, 2.9),
    "garage_door": (2.0, 6.0), "window": (0.4, 3.0), "water_tower": (3.0, 40.0), "air_conditioner": (0.4, 2.5),
    "chimney": (0.5, 6.0), "shed": (1.8, 6.0), "picnic_table": (1.2, 3.0), "barbecue_grill": (0.7, 2.0),
    "barn": (6.0, 40.0), "silo": (4.0, 35.0), "tractor": (2.0, 7.0), "utility_pole": (5.0, 20.0),
    "lighthouse": (6.0, 60.0), "buoy": (0.4, 5.0), "rowboat": (2.0, 6.0), "canoe": (2.5, 6.0),
    "sailboat": (3.0, 25.0), "sedan_car": (3.5, 5.6), "pickup_truck": (4.2, 7.0), "suv": (3.8, 6.0),
    "taxi": (3.5, 5.8), "police_car": (3.8, 6.2), "ambulance": (4.5, 8.0), "fire_truck": (6.0, 15.0),
    "school_bus": (6.0, 14.0), "city_bus": (8.0, 19.0), "motorcycle": (1.6, 2.8), "oak_tree": (3.0, 35.0),
    "maple_tree": (3.0, 35.0), "pine_tree": (3.0, 45.0), "boulder": (0.5, 8.0), "pigeon": (0.15, 0.7),
    "squirrel": (0.15, 0.6), "deer": (1.0, 2.8), "cow": (1.5, 3.2), "dog": (0.3, 1.8), "chair": (0.6, 1.4),
    "sofa": (1.2, 3.5), "bed": (1.6, 2.6), "refrigerator": (0.7, 2.3), "toilet": (0.5, 1.2),
    "cardboard_box": (0.1, 1.5), "bucket": (0.2, 0.7), "ladder": (1.0, 9.0), "pallet": (0.8, 1.5),
    "barrel": (0.5, 1.4), "crate": (0.2, 1.8), "gravestone": (0.3, 2.5), "fountain": (0.6, 15.0),
}
SMALL_THINGS = {"manhole_cover", "pallet", "cardboard_box", "window_shutter", "stop_sign", "crate"}


def judge(m: dict, want: str = "", budget: int = 0) -> tuple:
    """(grade, reasons) from one model's measurements."""
    if m.get("loads") is False:
        return "F", [f"the game cannot load it ({m.get('error', 'unknown error')})"]
    if m.get("error"):
        return "F", [m["error"]]
    if not m.get("triangles"):
        return "F", ["no geometry"]
    broken, style, fix = [], [], []
    # a file may hold several variants side by side: size is judged on one of them
    longest = m.get("object_m") or max(m.get("size_m") or [0])
    if longest <= 0.001:
        broken.append("has no size")
    if m.get("degenerate_share", 0) > 0.05:
        broken.append(f"{m['degenerate_share']:.0%} of triangles are collapsed")
    if m["triangles"] < 150 and want not in SMALL_THINGS:
        style.append(f"very little detail ({m['triangles']} triangles)")
    if not m.get("textured"):
        # detailed car paint is flat colour too: numbers cannot tell those apart
        if m["triangles"] >= 10_000:
            fix.append("no surface texture: judge by eye")
        else:
            style.append("flat colours, no surface texture")
    elif 0 <= m.get("texture_colours", 999) < 16:
        style.append(f"texture is a palette or flat paint ({m['texture_colours']} colours)")
    elif 0 <= m.get("texture_colours", 999) < 40:
        # dark or plain surfaces also have few colours
        fix.append(f"few colours in the texture ({m['texture_colours']}): judge by eye")
    elif m.get("texture_px", 0) < 512:
        fix.append(f"small texture ({m['texture_px']} px)")
    if m.get("textured") and not m.get("normal_mapped"):
        fix.append("no surface relief map")
    if want in REAL_SIZE and longest > 0.001:
        low, high = REAL_SIZE[want]
        if not low <= longest <= high:
            fix.append(f"wrong size: {longest:.2f} m, expected {low:g} to {high:g} m")
    elif longest > 150 or 0 < longest < 0.03:
        fix.append(f"unlikely size: {longest:.2f} m")
    if budget and m["triangles"] > 3 * budget:
        fix.append(f"too heavy: {m['triangles']:,} triangles for a budget of {budget:,}")
    elif m["triangles"] > 100_000:
        fix.append(f"too heavy: {m['triangles']:,} triangles")
    if longest and abs(m.get("bottom_m", 0)) > max(0.15, 0.1 * longest):
        fix.append("origin is not at its base")
    if m.get("objects", 1) > 1:
        fix.append(f"holds {m['objects']} separate objects: split before use")
    if m.get("materials", 0) > 12:
        fix.append(f"{m['materials']} materials, costly to draw")
    if broken:
        return "F", broken + style + fix
    if style:
        return "C", style + fix
    # a missing relief map alone does not hold a model back
    if [r for r in fix if r != "no surface relief map"]:
        return "B", fix
    return "A", fix


def gather(paths: list) -> list:
    """(file, wanted id, triangle budget) for every model to check."""
    wanted = {w["id"]: w for w in json.loads((HERE / "wanted.json").read_text())["wanted"]}
    jobs, seen, titles = [], set(), {}
    if not paths:
        picked = {}
        listing = LIBRARY / "candidates.json"
        if listing.exists():
            for want in json.loads(listing.read_text())["wanted"]:
                for item in want["found"]:
                    picked.setdefault(item["key"], want["id"])
        for record in sorted(LIBRARY.glob("*/asset.json")):
            data = json.loads(record.read_text())
            for f in sorted(record.parent.rglob("*")):
                if f.suffix.lower() in (".glb", ".gltf"):
                    jobs.append((f, picked.get(data.get("key"), "")))
    else:
        for given in paths:
            path = (ROOT / given).resolve() if not pathlib.Path(given).is_absolute() else pathlib.Path(given)
            found = sorted(path.rglob("*")) if path.is_dir() else [path]
            for f in found:
                if f.suffix.lower() in (".glb", ".gltf") and "private" not in f.parts:
                    stem = f.stem.lower()
                    # a file named after a wanted item is checked against its real size
                    guess = max((k for k in wanted if re.search(rf"(^|_){k}($|_)", stem)), key=len, default="")
                    # a catalogue download says what it is in the record beside it
                    record = f.parent / "asset.json"
                    if record.exists():
                        data = json.loads(record.read_text())
                        guess = guess or (data.get("want") if data.get("want") in wanted else "")
                        titles[f] = data.get("name", "")
                    jobs.append((f, guess))
    out = []
    for f, want in jobs:
        ident = re.sub(r"[^A-Za-z0-9_-]+", "_", f.stem)[:60] + "_" + hashlib.sha1(str(f).encode()).hexdigest()[:8]
        if ident not in seen:
            seen.add(ident)
            out.append({"id": ident, "file": str(f), "name": titles.get(f) or f.stem, "want": want,
                        "budget": wanted.get(want, {}).get("max_tris", 0)})
    return out


def measure(jobs: list) -> dict:
    """The engine's measurements, restarting after any file that crashes it."""
    results_path = OUT / "measured.jsonl"
    results_path.unlink(missing_ok=True)
    done: dict = {}
    waiting = list(jobs)
    while waiting:
        batch = waiting[:BATCH]
        (OUT / "jobs.json").write_text(json.dumps(batch))
        try:
            subprocess.run([str(GODOT), "--path", str(ROOT), "--audio-driver", "Dummy", "--resolution", "400x400",
                            "--script", str(HERE / "quality_godot.gd"), "--", str(OUT / "jobs.json"),
                            str(results_path), str(OUT / "renders")], capture_output=True, timeout=30 * len(batch) + 60)
        except subprocess.TimeoutExpired:
            pass
        lines = results_path.read_text().splitlines() if results_path.exists() else []
        started = None
        for line in lines:
            entry = json.loads(line)
            if entry.get("started"):
                started = entry["id"]
            else:
                done[entry["id"]] = entry
        if started and started not in done:
            done[started] = {"id": started, "error": "crashed or hung the checker"}
        left = [j for j in waiting if j["id"] not in done]
        if len(left) == len(waiting):
            raise SystemExit("the engine produced no results; run quality_godot.gd by hand to see why")
        waiting = left
        print(f"checked {len(done)} of {len(jobs)}", flush=True)
    return done


def report_page(rows: list) -> str:
    colour = {"A": "#2e9d57", "B": "#c9921f", "C": "#b0562a", "F": "#b3303a"}
    out = ["<!doctype html><meta charset='utf-8'><title>Model quality</title><style>",
           "body{font:13px system-ui;margin:24px;background:#16181b;color:#e8e8e8}",
           ".row{display:flex;flex-wrap:wrap;gap:12px}.card{width:240px;background:#23262b;border-radius:8px;padding:8px}",
           ".card img{width:100%;background:#555}.g{display:inline-block;padding:0 8px;border-radius:4px;font-weight:700}",
           "</style><h1>Model quality</h1><p>Grades come from measurements. Judge realism from the pictures.</p>"]
    for grade in "ABCF":
        mine = [r for r in rows if r["grade"] == grade]
        out.append(f"<h2>{grade} ({len(mine)})</h2><div class='row'>")
        for r in mine:
            picture = f"<img loading='lazy' src='renders/{html.escape(r['id'])}.png' alt=''>" if r.get("render") else ""
            facts = (f"{r.get('triangles', 0):,} tris · {max(r.get('size_m') or [0]):.2f} m · "
                     f"{r.get('texture_px', 0)} px")
            out.append(f"<div class='card'>{picture}<div><span class='g' style='background:{colour[grade]}'>{grade}</span> "
                       f"{html.escape(r['name'])}</div><div>{facts}</div>"
                       f"<div>{html.escape('; '.join(r['reasons']))}</div></div>")
        out.append("</div>")
    return "".join(out)


def contact_sheets(rows: list) -> int:
    """Grids of renders with their grades, for looking over many at once."""
    try:
        import site
        sys.path.append(site.getusersitepackages())
        from PIL import Image, ImageDraw
    except ImportError:
        return 0
    shown = [r for r in rows if r.get("render") and pathlib.Path(r["render"]).exists()]
    colour = {"A": (46, 157, 87), "B": (201, 146, 31), "C": (176, 86, 42), "F": (179, 48, 58)}
    columns, size, per = 6, 256, 30
    for old in OUT.glob("sheet_*.png"):
        old.unlink()
    for page in range(0, len(shown), per):
        part = shown[page:page + per]
        sheet = Image.new("RGB", (columns * size, ((len(part) + columns - 1) // columns) * (size + 22)), (20, 22, 25))
        draw = ImageDraw.Draw(sheet)
        for i, r in enumerate(part):
            x, y = (i % columns) * size, (i // columns) * (size + 22)
            sheet.paste(Image.open(r["render"]).convert("RGB").resize((size, size)), (x, y))
            draw.rectangle([x, y + size, x + 20, y + size + 20], fill=colour[r["grade"]])
            draw.text((x + 6, y + size + 5), r["grade"], fill=(255, 255, 255))
            draw.text((x + 26, y + size + 5), r["name"][:36], fill=(230, 230, 230))
        sheet.save(OUT / f"sheet_{page // per + 1:02}.png")
    return (len(shown) + per - 1) // per


def main() -> None:
    jobs = gather(sys.argv[1:])
    if not jobs:
        raise SystemExit("no .glb or .gltf files found (download with library.py first, or name a folder)")
    if not GODOT.exists():
        raise SystemExit(f"the engine was not found at {GODOT}")
    (OUT / "renders").mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "raw" / ".gdignore").touch()
    for old in (OUT / "renders").glob("*.png"):
        old.unlink()
    measured = measure(jobs)
    rows = []
    for job in jobs:
        m = dict(measured.get(job["id"], {"error": "not measured"}))
        grade, reasons = judge(m, job["want"], job["budget"])
        rows.append({**m, "id": job["id"], "name": job["name"], "want": job["want"],
                     "file": job["file"], "grade": grade, "reasons": reasons})
    (OUT / "report.json").write_text(json.dumps(rows, indent=1))
    (OUT / "report.html").write_text(report_page(rows))
    sheets = contact_sheets(rows)
    print("grades:", dict(sorted(collections.Counter(r["grade"] for r in rows).items())))
    reasons = collections.Counter(re.sub(r"[\d.,%]+", "N", reason) for r in rows for reason in r["reasons"])
    for reason, count in reasons.most_common(10):
        print(f"  {count:4}  {reason}")
    print(f"report: {(OUT / 'report.html').relative_to(ROOT)}  ({sheets} contact sheets)")


if __name__ == "__main__":
    main()
