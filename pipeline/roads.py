"""Street centre lines for the streamed city squares, for web/.

The state tiles only paint the city's roads, so traffic and people need the
lines. Reads what tools/city_pipeline/nyc_fetch.py downloaded and writes one
file per 2 km square.

    python3 -I web/tools/roads.py
"""
import gzip
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "data/raw/nyc_city/centerline"
OUT = ROOT / "data/state/roads"
SIZE = 2048.0

# the same projection as tools/city_pipeline/state_build.py
RADIUS = 6378137.0
SHIFT = (-0.41, 1.90)
LAT0, LON0 = (math.radians(v) for v in json.loads((ROOT / "assets/manhattan_baked.json").read_text())["center"])

# NYC road types that lie on the ground: street, highway, path, ramp, alley
DRIVE = {"1", "2", "9", "10"}
WALK = {"5", "6"}


def to_game(lon: float, lat: float) -> tuple:
    lat, lon = math.radians(lat), math.radians(lon) - LON0
    cos_c = max(-1.0, min(1.0, math.sin(LAT0) * math.sin(lat) + math.cos(LAT0) * math.cos(lat) * math.cos(lon)))
    c = math.acos(cos_c)
    k = 1.0 if c < 1e-9 else c / math.sin(c)
    x = RADIUS * k * math.cos(lat) * math.sin(lon)
    north = RADIUS * k * (math.cos(LAT0) * math.sin(lat) - math.sin(LAT0) * math.cos(lat) * math.cos(lon))
    return round(x + SHIFT[0], 1), round(-north + SHIFT[1], 1)


def number(value, fallback: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return fallback


def main() -> None:
    tiles: dict = {}
    count = 0
    for part in sorted(SOURCE.glob("[0-9]*.json.gz")):
        for feature in json.loads(gzip.decompress(part.read_bytes()))["features"]:
            tags, shape = feature["properties"], feature["geometry"]
            kind = tags.get("rw_type")
            if not shape or (kind not in DRIVE and kind not in WALK):
                continue  # bridges and tunnels have no deck to drive on yet
            lines = shape["coordinates"] if shape["type"] == "MultiLineString" else [shape["coordinates"]]
            way = tags.get("trafdir")
            drive = kind in DRIVE and way != "NV"
            width = max(3.0, number(tags.get("streetwidth"), 30.0) * 0.3048) if drive else 3.0
            for line in lines:
                points = [to_game(*p[:2]) for p in line]
                if way == "TF":
                    points.reverse()
                if len(points) < 2:
                    continue
                mx = (points[0][0] + points[-1][0]) / 2
                mz = (points[0][1] + points[-1][1]) / 2
                key = (math.floor(mx / SIZE), math.floor(mz / SIZE))
                tiles.setdefault(key, []).append([
                    1 if drive else 0, round(width, 1), 1 if way in ("FT", "TF") else 0,
                    tags.get("full_street_name") or "", [v for p in points for v in p]])
                count += 1
    OUT.mkdir(parents=True, exist_ok=True)
    for (ix, iz), roads in tiles.items():
        (OUT / f"{ix}_{iz}.json").write_text(json.dumps(roads, separators=(",", ":")))
    (OUT / "index.json").write_text(json.dumps([f"{ix},{iz}" for ix, iz in tiles]))
    print(f"{count} streets in {len(tiles)} squares")


if __name__ == "__main__":
    main()
