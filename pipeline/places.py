#!/usr/bin/env python3
"""The businesses of the neighbourhood, where they really are, under made-up names.

Reads the OpenStreetMap extract the city pipeline already fetched and writes
web/src/bldgen/places.json in the game's own metres. Run from anywhere:

    python3 web/tools/places.py

No real business name reaches the game: mockups.json beside this gives each one
an invented name that nods to it, and one it has never seen gets a plain name
for its trade. Schools, churches, fire houses and the like keep theirs.

Data (c) OpenStreetMap contributors, ODbL 1.0.
"""
import json
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "web" / "src" / "bldgen" / "places.json"


def load(path: pathlib.Path):
    return json.loads(path.read_text())


def centre(ring: list) -> tuple:
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def projection(features: list, baked: dict):
    """The same fit tools/city_pipeline/build.py makes to the game's map."""
    lat0, lon0 = baked["center"]
    kx = 111320.0 * math.cos(math.radians(lat0))
    kz = 111320.0

    def rough(lon: float, lat: float) -> tuple:
        return ((lon - lon0) * kx, -(lat - lat0) * kz)

    ours = [centre([rough(*p) for p in f["geometry"]["coordinates"][0][0]]) for f in features]
    pairs = []
    for b in baked["buildings"]:
        c = centre(b["polygon"])
        n = min(ours, key=lambda q: (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2)
        if math.dist(n, c) < 5.0:
            pairs.append((n, c))
    shift = [sorted(c[a] - n[a] for n, c in pairs)[len(pairs) // 2] for a in (0, 1)]

    def to_game(lon: float, lat: float) -> tuple:
        x, z = rough(float(lon), float(lat))
        return (round(x + shift[0], 1), round(z + shift[1], 1))

    return to_game


# what the map calls a place -> what the game does with it
SHOP = {
    "supermarket": "grocery", "convenience": "deli", "greengrocer": "deli", "deli": "deli", "health_food": "deli",
    "hairdresser": "barber", "beauty": "nails", "massage": "nails", "cosmetics": "nails",
    "laundry": "laundry", "dry_cleaning": "cleaners", "chemist": "pharmacy", "bakery": "bakery", "pastry": "bakery",
    "confectionery": "bakery", "chocolate": "bakery", "clothes": "clothing", "shoes": "clothing", "boutique": "clothing",
    "second_hand": "vintage", "antiques": "vintage", "charity": "vintage", "books": "books", "music": "records",
    "alcohol": "wine", "wine": "wine", "tobacco": "smoke", "cannabis": "smoke", "e-cigarette": "smoke",
    "tattoo": "tattoo", "florist": "flowers", "optician": "optician", "hardware": "hardware", "doityourself": "hardware",
    "ice_cream": "icecream", "estate_agent": "rental", "gift": "shop", "jewelry": "shop", "pet": "shop",
    "bicycle": "shop", "car_repair": "garage", "variety_store": "shop", "art": "shop", "toys": "shop",
    "mobile_phone": "shop", "video_games": "shop", "houseware": "shop", "furniture": "shop",
}
AMENITY = {
    "restaurant": "restaurant", "fast_food": "fastfood", "cafe": "cafe", "bar": "bar", "pub": "bar", "bank": "bank",
    "pharmacy": "pharmacy", "ice_cream": "icecream", "cinema": "theatre", "theatre": "theatre", "clinic": "clinic",
    "doctors": "clinic", "dentist": "clinic", "school": "school", "college": "college", "university": "college",
    "library": "library", "post_office": "post", "police": "police", "fire_station": "fire",
    "place_of_worship": "worship", "community_centre": "community", "car_wash": "wash",
}
# if two share a spot, the one most likely to own the shopfront comes first
RANK = ["grocery", "pharmacy", "bank", "fastfood", "restaurant", "cafe", "bar", "deli", "bakery"]
PUBLIC = {"school", "college", "library", "post", "police", "fire", "worship", "community"}
MOCKUPS = json.loads(pathlib.Path(__file__).with_name("mockups.json").read_text())
PLAIN = {"grocery": "Grocery", "deli": "Corner Deli", "pharmacy": "Pharmacy", "bank": "Savings Bank", "fastfood": "Quick Bites",
         "restaurant": "Kitchen", "cafe": "Cafe", "bar": "Tavern", "bakery": "Bakery"}


def kind_of(tags: dict):
    if tags.get("shop"):
        return SHOP.get(tags["shop"], "shop")
    if tags.get("amenity") in AMENITY:
        return AMENITY[tags["amenity"]]
    if tags.get("leisure") == "fitness_centre":
        return "gym"
    return None


def main() -> None:
    baked = load(ROOT / "assets" / "manhattan_baked.json")
    to_game = projection(load(RAW / "nyc" / "footprints.geojson")["features"], baked)
    places = []
    for e in load(RAW / "osm" / "map.json")["elements"]:
        tags = e.get("tags", {})
        name = tags.get("name", "").strip()
        kind = kind_of(tags)
        if e.get("type") != "node" or not name or not kind:
            continue
        x, z = to_game(e["lon"], e["lat"])
        if abs(x) > 700 or abs(z) > 700:
            continue
        name = name[:40]
        if kind not in PUBLIC:
            if name not in MOCKUPS:
                print("no mockup name yet for", repr(name))
            name = MOCKUPS.get(name, PLAIN.get(kind, "Shop"))
        places.append({"name": name, "kind": kind, "x": x, "z": z})
    places.sort(key=lambda p: (RANK.index(p["kind"]) if p["kind"] in RANK else len(RANK), p["name"]))
    # bike share docks, where they really stand
    docks = []
    for e in load(RAW / "osm" / "map.json")["elements"]:
        if e.get("type") == "node" and e.get("tags", {}).get("amenity") == "bicycle_rental":
            x, z = to_game(e["lon"], e["lat"])
            if abs(x) <= 700 and abs(z) <= 700:
                docks.append([x, z])
    OUT.write_text(json.dumps({"source": "(c) OpenStreetMap contributors, ODbL 1.0", "places": places, "docks": docks},
                              ensure_ascii=False, separators=(",", ":")))
    counts = {}
    for p in places:
        counts[p["kind"]] = counts.get(p["kind"], 0) + 1
    print(len(places), "places", dict(sorted(counts.items(), key=lambda kv: -kv[1])))


if __name__ == "__main__":
    main()
