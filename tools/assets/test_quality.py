#!/usr/bin/env python3
"""Offline checks for the grading in quality.py.

    python3 -I -B tools/assets/test_quality.py
"""

from __future__ import annotations

import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import quality  # noqa: E402

failures = 0
GOOD = {"loads": True, "triangles": 4000, "size_m": [0.5, 0.9, 0.5], "object_m": 0.9, "objects": 1, "bottom_m": 0.0,
        "textured": 1, "normal_mapped": 1, "materials": 1, "texture_px": 1024, "texture_colours": 400,
        "degenerate_share": 0.0}


def check(label: str, change: dict, grade: str, word: str = "", want: str = "fire_hydrant", budget: int = 6000) -> None:
    global failures
    got, reasons = quality.judge({**GOOD, **change}, want, budget)
    good = got == grade and (not word or any(word in r for r in reasons))
    failures += not good
    print("PASS" if good else "FAIL", label, "" if good else f"-> {got} {reasons}")


check("a sound model passes", {}, "A")
check("cannot load", {"loads": False, "error": "Parse error"}, "F", "cannot load")
check("crash", {"error": "crashed or hung the checker"}, "F", "crashed")
check("empty", {"triangles": 0}, "F", "no geometry")
check("collapsed triangles", {"degenerate_share": 0.4}, "F", "collapsed")
check("blocky", {"triangles": 90}, "C", "little detail")
check("flat and simple", {"textured": 0, "triangles": 600}, "C", "flat colours")
check("flat but detailed is left to the eye", {"textured": 0, "triangles": 18000}, "B", "judge by eye", budget=40000)
check("palette texture", {"texture_colours": 12}, "C", "palette")
check("few colours is left to the eye", {"texture_colours": 29}, "B", "judge by eye")
check("unreadable texture is not called a palette", {"texture_colours": -1}, "A")
check("small texture", {"texture_px": 128}, "B", "small texture")
check("relief map alone does not lower the grade", {"normal_mapped": 0}, "A", "relief")
check("wrong size", {"object_m": 9.0}, "B", "wrong size")
check("size judged per object", {"size_m": [4.0, 0.9, 0.5], "objects": 2}, "B", "2 separate")
check("too heavy", {"triangles": 90000}, "B", "too heavy")
check("floating origin", {"bottom_m": -0.6}, "B", "origin")
check("huge unknown object", {"object_m": 900.0}, "B", "unlikely size", want="", budget=0)

print("failures:", failures)
sys.exit(1 if failures else 0)
