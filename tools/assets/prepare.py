#!/usr/bin/env python3
"""Make downloaded models usable: real size, grounded, lighter, saved for the game.

    python3 -I tools/assets/prepare.py            # every downloaded catalogue model

Results land in data/raw/library/objaverse/ready/: one .res mesh each, and
ready.json saying what was changed. A window opens while it works.
"""
from __future__ import annotations

import importlib.util
import json
import math
import pathlib
import subprocess

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MODELS = ROOT / "data" / "raw" / "library" / "objaverse" / "models"
READY = MODELS.parent / "ready"
GODOT = ROOT / "tools" / "godot" / "Godot.app" / "Contents" / "MacOS" / "Godot"

_spec = importlib.util.spec_from_file_location("asset_quality", HERE / "quality.py")
quality = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(quality)

# which measurement says how big a thing is, and its usual figure in metres.
# anything else with a range in quality.py is judged on its longest side
TYPICAL = {
    "fire_hydrant": ("height", 0.8), "trash_can": ("height", 1.0), "mailbox": ("height", 1.2),
    "street_lamp": ("height", 7.0), "traffic_light": ("height", 5.5), "bench": ("longest", 1.7),
    "air_conditioner": ("width", 0.65), "window": ("height", 1.6), "wooden_door": ("height", 2.2),
    "brick_stack": ("height", 1.2), "police_car": ("longest", 5.2), "sedan_car": ("longest", 4.7),
}
RANGES = {"air_conditioner": (0.4, 1.1), "brick_stack": (0.5, 1.5)}
ON_WALLS = {"air_conditioner", "window", "wall_lamp", "doorbell_intercom", "fire_alarm_box"}


def job_for(record: dict, uid: str, file: str, budgets: dict) -> dict:
    want = record.get("want") or ""
    span = RANGES.get(want) or quality.REAL_SIZE.get(want)
    job = {"uid": uid, "name": record.get("name", uid), "want": want, "file": file,
           "budget": budgets.get(want, 20000), "range": [], "typical": 0, "axis": "",
           "mount": "wall" if want in ON_WALLS else ""}
    if span:
        axis, typical = TYPICAL.get(want, ("longest", math.sqrt(span[0] * span[1])))
        job.update(range=list(span), typical=typical, axis=axis)
    return job


def main() -> None:
    budgets = {w["id"]: w.get("max_tris", 20000) for w in json.loads((HERE / "wanted.json").read_text())["wanted"]
               if w["kind"] == "model"}
    jobs = []
    for record in sorted(MODELS.glob("*/asset.json")):
        jobs.append(job_for(json.loads(record.read_text()), record.parent.name, str(record.parent / "model.glb"), budgets))
    if not jobs:
        raise SystemExit("nothing downloaded: use catalogue.py get first")
    READY.mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "raw" / ".gdignore").touch()
    (READY / "jobs.json").write_text(json.dumps(jobs))
    (READY / "ready.json").unlink(missing_ok=True)
    done = subprocess.run([str(GODOT), "--path", str(ROOT), "--audio-driver", "Dummy", "--resolution", "320x240",
                           "--script", str(HERE / "prepare.gd"), "--", str(READY / "jobs.json"), str(READY)],
                          capture_output=True, text=True, timeout=120 * len(jobs) + 60)
    if not (READY / "ready.json").exists():
        raise SystemExit("the engine stopped early:\n" + (done.stdout + done.stderr)[-3000:])
    for r in json.loads((READY / "ready.json").read_text()):
        if r.get("error"):
            print(f"{r['name'][:32]:32} FAILED: {r['error']}")
            continue
        size = " x ".join(f"{v:.2f}" for v in r["size"])
        print(f"{r['name'][:32]:32} {size:22} m  {r['how']:22} triangles {r['triangles_before']:>7} -> "
              f"{r['triangles']:>6}{'  backdrop removed' if r['backdrop_removed'] else ''}")


if __name__ == "__main__":
    main()
