"""Traces New York's elevated railways along the streets they really run over.

    python3 -I web/tools/elevated.py

Reads data/state/roads (web/tools/roads.py) and writes data/state/el.json: for
each line its path, where its columns can stand clear of the cross streets, and
its stations. Metres, before the game stretches them.
"""
import gzip, heapq, json, math, struct
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STATE = ROOT / "data" / "state"
RADIUS = 6371008.8
LAT0, LON0 = json.loads((ROOT / "assets" / "manhattan_baked.json").read_text())["center"]

# name, colour of its signs, the streets it follows, stations in order
LINES = [
    ("Flushing", "#8a3f97", ["QUEENS BLVD", "ROOSEVELT AVE"], [
        ("33 St", 40.7446, -73.9310), ("40 St", 40.7438, -73.9240), ("46 St", 40.7431, -73.9184), ("52 St", 40.7441, -73.9126),
        ("61 St", 40.7456, -73.9030), ("69 St", 40.7463, -73.8964), ("74 St", 40.7468, -73.8914), ("82 St", 40.7476, -73.8837),
        ("90 St", 40.7484, -73.8766), ("Junction Blvd", 40.7491, -73.8695), ("103 St", 40.7499, -73.8627), ("111 St", 40.7517, -73.8553),
        ("Willets Pt", 40.7546, -73.8456)]),
    ("Jamaica", "#8c5a2b", ["BROADWAY", "FULTON ST", "CRESCENT ST", "JAMAICA AVE"], [
        ("Marcy Ave", 40.7084, -73.9578), ("Hewes St", 40.7069, -73.9534), ("Lorimer St", 40.7039, -73.9474), ("Flushing Ave", 40.7003, -73.9411),
        ("Myrtle Ave", 40.6972, -73.9357), ("Kosciuszko St", 40.6933, -73.9288), ("Gates Ave", 40.6896, -73.9223), ("Halsey St", 40.6864, -73.9166),
        ("Chauncey St", 40.6829, -73.9105), ("Broadway Jct", 40.6792, -73.9044), ("Alabama Ave", 40.6770, -73.8987), ("Van Siclen Ave", 40.6780, -73.8917),
        ("Cleveland St", 40.6799, -73.8846), ("Norwood Ave", 40.6816, -73.8800), ("Crescent St", 40.6832, -73.8731), ("Cypress Hills", 40.6899, -73.8725),
        ("75 St", 40.6913, -73.8671), ("85 St", 40.6924, -73.8601), ("Woodhaven Blvd", 40.6938, -73.8515), ("104 St", 40.6952, -73.8443), ("111 St", 40.6974, -73.8363)]),
    ("Jerome", "#0e7a45", ["RIVER AVE", "JEROME AVE"], [
        ("161 St", 40.8279, -73.9257), ("167 St", 40.8355, -73.9214), ("170 St", 40.8401, -73.9178), ("Mt Eden Ave", 40.8444, -73.9147),
        ("176 St", 40.8485, -73.9118), ("Burnside Ave", 40.8535, -73.9077), ("183 St", 40.8584, -73.9039), ("Fordham Rd", 40.8628, -73.9010),
        ("Kingsbridge Rd", 40.8678, -73.8971), ("Bedford Park", 40.8734, -73.8901), ("Mosholu Pkwy", 40.8798, -73.8847), ("Woodlawn", 40.8860, -73.8788)]),
    ("Westchester", "#c0392b", ["WESTCHESTER AVE", "SOUTHERN BLVD", "BOSTON RD"], [
        ("Jackson Ave", 40.8165, -73.9077), ("Prospect Ave", 40.8196, -73.9018), ("Intervale Ave", 40.8222, -73.8967), ("Simpson St", 40.8241, -73.8931),
        ("Freeman St", 40.8300, -73.8919), ("174 St", 40.8373, -73.8877), ("West Farms", 40.8403, -73.8800)]),
    ("White Plains", "#c0392b", ["WHITE PLAINS RD"], [
        ("Pelham Pkwy", 40.8572, -73.8676), ("Allerton Ave", 40.8654, -73.8674), ("Burke Ave", 40.8714, -73.8672), ("Gun Hill Rd", 40.8779, -73.8663),
        ("219 St", 40.8839, -73.8626), ("225 St", 40.8880, -73.8602), ("233 St", 40.8932, -73.8573), ("Nereid Ave", 40.8984, -73.8543), ("241 St", 40.9031, -73.8506)]),
    ("Pelham", "#0e7a45", ["WESTCHESTER AVE"], [
        ("Whitlock Ave", 40.8265, -73.8863), ("Elder Ave", 40.8286, -73.8792), ("Morrison Ave", 40.8295, -73.8745), ("St Lawrence Ave", 40.8315, -73.8676),
        ("Parkchester", 40.8332, -73.8608), ("Castle Hill Ave", 40.8343, -73.8512), ("Zerega Ave", 40.8365, -73.8470), ("Westchester Sq", 40.8399, -73.8428),
        ("Middletown Rd", 40.8439, -73.8364), ("Buhre Ave", 40.8468, -73.8326)]),
    ("Astoria", "#d9a514", ["31 ST"], [
        ("39 Ave", 40.7529, -73.9328), ("36 Ave", 40.7568, -73.9296), ("Broadway", 40.7618, -73.9255), ("30 Ave", 40.7668, -73.9215),
        ("Astoria Blvd", 40.7703, -73.9178), ("Ditmars Blvd", 40.7750, -73.9120)]),
    ("West End", "#d9731a", ["NEW UTRECHT AVE", "86 ST", "STILLWELL AVE"], [
        ("Ft Hamilton Pkwy", 40.6409, -73.9942), ("50 St", 40.6363, -73.9948), ("55 St", 40.6314, -73.9955), ("62 St", 40.6265, -73.9969),
        ("71 St", 40.6196, -73.9989), ("79 St", 40.6135, -74.0006), ("18 Ave", 40.6080, -74.0017), ("20 Ave", 40.6046, -73.9982),
        ("Bay Pkwy", 40.6019, -73.9937), ("25 Ave", 40.5977, -73.9869), ("Bay 50 St", 40.5888, -73.9838)]),
    ("Culver", "#d9731a", ["MCDONALD AVE"], [
        ("Ditmas Ave", 40.6361, -73.9782), ("18 Ave", 40.6298, -73.9770), ("Avenue I", 40.6253, -73.9763), ("Bay Pkwy", 40.6208, -73.9753),
        ("Avenue N", 40.6151, -73.9743), ("Avenue P", 40.6089, -73.9730), ("Kings Hwy", 40.6032, -73.9723), ("Avenue U", 40.5961, -73.9734), ("Avenue X", 40.5896, -73.9743)]),
    ("New Lots", "#c0392b", ["LIVONIA AVE"], [
        ("Saratoga Ave", 40.6615, -73.9163), ("Rockaway Ave", 40.6625, -73.9089), ("Junius St", 40.6635, -73.9024), ("Pennsylvania Ave", 40.6646, -73.8949),
        ("Van Siclen Ave", 40.6654, -73.8894), ("New Lots Ave", 40.6663, -73.8841)]),
    ("Liberty", "#2850ad", ["LIBERTY AVE"], [
        ("80 St", 40.6794, -73.8589), ("88 St", 40.6798, -73.8515), ("Rockaway Blvd", 40.6804, -73.8439), ("104 St", 40.6817, -73.8377),
        ("111 St", 40.6843, -73.8322), ("Lefferts Blvd", 40.6860, -73.8252)]),
    ("Broadway", "#c0392b", ["NAGLE AVE", "10 AVE", "BROADWAY"], [
        ("Dyckman St", 40.8605, -73.9255), ("207 St", 40.8646, -73.9188), ("215 St", 40.8695, -73.9153), ("225 St", 40.8746, -73.9098),
        ("231 St", 40.8788, -73.9049), ("238 St", 40.8847, -73.9009), ("242 St", 40.8892, -73.8986)]),
]


def shift():
    """What state_build.py adds after projecting."""
    text = (ROOT / "tools" / "city_pipeline" / "state_build.py").read_text()
    for row in text.splitlines():
        if row.startswith("SHIFT"):
            return eval(row.split("=", 1)[1].split("#")[0], {"json": json, "BAKED": ROOT / "assets" / "manhattan_baked.json"})
    return (0.0, 0.0)


SHIFT = shift()


def to_game(lat, lon):
    a, o, a0 = math.radians(lat), math.radians(lon - LON0), math.radians(LAT0)
    c = math.acos(max(-1, min(1, math.sin(a0) * math.sin(a) + math.cos(a0) * math.cos(a) * math.cos(o))))
    k = 1.0 if c < 1e-9 else c / math.sin(c)
    return RADIUS * k * math.cos(a) * math.sin(o) + SHIFT[0], -RADIUS * k * (math.cos(a0) * math.sin(a) - math.sin(a0) * math.cos(a) * math.cos(o)) + SHIFT[1]


roads = []
for file in sorted((STATE / "roads").glob("*_*.json")):
    for drive, width, _, name, flat in json.loads(file.read_text()):
        if drive:
            roads.append((name, width, [(flat[i], flat[i + 1]) for i in range(0, len(flat), 2)]))

grid = defaultdict(list)            # 60 m squares -> segments
nodes, near = defaultdict(list), defaultdict(list)
for r, (name, width, pts) in enumerate(roads):
    a, b = (tuple(round(v) for v in p) for p in (pts[0], pts[-1]))
    length = sum(math.dist(pts[i - 1], pts[i]) for i in range(1, len(pts)))
    nodes[a].append((b, r, length, 1))
    nodes[b].append((a, r, length, -1))
    for i in range(1, len(pts)):
        (ax, az), (bx, bz) = pts[i - 1], pts[i]
        for gx in range(math.floor((min(ax, bx) - 40) / 60), math.floor((max(ax, bx) + 40) / 60) + 1):
            for gz in range(math.floor((min(az, bz) - 40) / 60), math.floor((max(az, bz) + 40) / 60) + 1):
                grid[gx, gz].append((r, ax, az, bx, bz))
for n in nodes:
    near[n[0] // 100, n[1] // 100].append(n)


def node_at(x, z, names):
    """The junction nearest a station, on one of the line's own streets."""
    best, far = None, 1e9
    for i in range(int(x // 100) - 4, int(x // 100) + 5):
        for j in range(int(z // 100) - 4, int(z // 100) + 5):
            for n in near[i, j]:
                d = math.hypot(n[0] - x, n[1] - z)
                if d < far and any(roads[e[1]][0] in names for e in nodes[n]):
                    best, far = n, d
    return best, far


def route(a, b, names):
    queue, cost, back = [(0.0, a)], {a: 0.0}, {}
    while queue:
        c, n = heapq.heappop(queue)
        if n == b:
            break
        if c > cost[n]:
            continue
        # small gaps in the drawing are jumped
        steps = [(m, r, l * (1 if roads[r][0] in names else 9), d) for m, r, l, d in nodes[n]]
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for m in near[n[0] // 100 + i, n[1] // 100 + j]:
                    g = math.dist(m, n)
                    if 0 < g < 45:
                        steps.append((m, None, 12 + g * 14, 0))
        for m, r, l, d in steps:
            if c + l < cost.get(m, 1e18):
                cost[m] = c + l
                back[m] = (n, r, d)
                heapq.heappush(queue, (c + l, m))
    if b not in cost:
        return None
    out, n = [], b
    while n != a:
        p, r, d = back[n]
        out.append([p, n] if r is None else (roads[r][2] if d > 0 else roads[r][2][::-1]))
        n = p
    pts = []
    for piece in reversed(out):
        for p in piece:
            if not pts or math.dist(p, pts[-1]) > 0.5:
                pts.append(tuple(p))
    return pts


def resample(pts, step):
    out, left = [pts[0]], step
    for a, b in zip(pts, pts[1:]):
        l = math.dist(a, b)
        while left <= l:
            t = left / l
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            left += step
        left -= l
    return out


def smooth(pts, sigma, step):
    k = int(sigma * 3 / step)
    weight = [math.exp(-0.5 * (i * step / sigma) ** 2) for i in range(-k, k + 1)]
    out = []
    for i in range(len(pts)):
        x = z = w = 0.0
        reach = min(k, i, len(pts) - 1 - i)          # the ends stay put
        for j in range(-reach, reach + 1):
            g = weight[j + k]
            x += pts[i + j][0] * g; z += pts[i + j][1] * g; w += g
        out.append((x / w, z / w))
    return out


# ---- the ground, from the same squares the game loads ----
SIZE = json.loads((STATE / "index.json").read_text())["sizes"][0]
tiles = {}


def ground(x, z):
    ix, iz = math.floor(x / SIZE), math.floor(z / SIZE)
    if (ix, iz) not in tiles:
        file = STATE / "L0" / f"{ix}_{iz}.bin"
        raw = gzip.decompress(file.read_bytes()) if file.exists() else None
        n = struct.unpack_from("<H", raw, 4)[0] if raw else 0
        tiles[ix, iz] = (n, struct.unpack_from(f"<{n * n}h", raw, 8) if raw else ())
    n, h = tiles[ix, iz]
    if not n:
        return 0.0
    c, r = (x / SIZE - ix) * (n - 1), (z / SIZE - iz) * (n - 1)
    i, j = min(n - 2, int(c)), min(n - 2, int(r))
    u, v = c - i, r - j
    at = lambda a, b: h[b * n + a] * 0.1
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v


STEP = 2.5
result = []
for name, colour, names, stops in LINES:
    path = []
    ends = [node_at(*to_game(lat, lon), names) for _, lat, lon in stops]
    for (a, da), (b, db) in zip(ends, ends[1:]):
        part = route(a, b, names) if a != b else []
        if part is None:
            print("  no way", name, a, b)
            continue
        path += part if not path else part[1:]
    # doubling back into a side turning and out again is not a railway
    clean = []
    for p in path:
        while len(clean) > 1 and math.dist(clean[-2], p) < 2:
            clean.pop()
        clean.append(p)
    # on past both ends of the line, for the trains to turn
    for flip in (0, 1):
        clean.reverse()
        (ax, az), (bx, bz) = clean[-2], clean[-1]
        for i in range(len(clean) - 2, 0, -1):
            if math.dist(clean[i], clean[-1]) > 30:
                ax, az = clean[i]
                break
        l = math.dist((ax, az), (bx, bz))
        clean.append((bx + (bx - ax) / l * 45, bz + (bz - az) / l * 45))
    pts = smooth(resample(clean, STEP), 5, STEP)
    # down the middle, where the street is two roadways side by side
    middle, wide = [], []
    for i, (x, z) in enumerate(pts):
        ax, az = pts[max(0, i - 2)]; bx, bz = pts[min(len(pts) - 1, i + 2)]
        l = math.dist((ax, az), (bx, bz)) or 1
        tx, tz = (bx - ax) / l, (bz - az) / l
        lo, hi, width = 0.0, 0.0, 0.0
        for r, px, pz, qx, qz in grid[x // 60, z // 60]:
            if roads[r][0] not in names:
                continue
            dx, dz = qx - px, qz - pz
            sl = math.hypot(dx, dz)
            if sl < 1 or abs(dx * tx + dz * tz) / sl < 0.95:
                continue
            # where the line square to the track meets it
            u, v = (px - x) * tx + (pz - z) * tz, (qx - x) * tx + (qz - z) * tz
            if u * v > 0 or u == v:
                continue
            t = u / (u - v)
            o = (px + dx * t - x) * -tz + (pz + dz * t - z) * tx
            if abs(o) < 24:
                lo, hi = min(lo, o - roads[r][1] / 2), max(hi, o + roads[r][1] / 2)
        c = (lo + hi) / 2
        middle.append((x - tz * c, z + tx * c)); wide.append(hi - lo)
    pts = resample(smooth(middle, 9, STEP), STEP)
    total = (len(pts) - 1) * STEP

    def blocked(i):
        x, z = pts[i]
        ax, az = pts[max(0, i - 2)]; bx, bz = pts[min(len(pts) - 1, i + 2)]
        l = math.dist((ax, az), (bx, bz)) or 1
        tx, tz = (bx - ax) / l, (bz - az) / l
        for r, px, pz, qx, qz in grid[x // 60, z // 60]:
            dx, dz = qx - px, qz - pz
            sl = math.hypot(dx, dz)
            if sl < 1 or abs(dx * tx + dz * tz) / sl > 0.93:
                continue
            for side in (-3.0, 3.0):
                cx, cz = x - tz * side, z + tx * side
                t = max(0, min(1, ((cx - px) * dx + (cz - pz) * dz) / sl ** 2))
                if math.hypot(px + dx * t - cx, pz + dz * t - cz) < roads[r][1] / 2 + 0.9:
                    return True
        return False

    # the track keeps its height over the highest ground about it, and eases
    land = [ground(*p) for p in pts]
    crest = [max(land[max(0, i - 8):i + 9]) for i in range(len(land))]
    height = [p[0] for p in smooth([(h, 0) for h in crest], 45, STEP)]

    free = [not blocked(i) for i in range(len(pts))]
    # columns every six metres or so, more where a street has to be spanned
    bents, i, last = [], 0, -99
    while i < len(pts):
        if free[i] and (i - last) * STEP >= 5:
            bents.append(i)
            last = i
        i += 1
    places = []
    for stop, lat, lon in stops:
        sx, sz = to_game(lat, lon)
        i = min(range(len(pts)), key=lambda k: math.dist(pts[k], (sx, sz)))
        off = math.dist(pts[i], (sx, sz))
        if off > 130:
            print("  far from its station:", name, stop, round(off))
            continue
        lo, hi = 30, total - 30
        places.append([stop, round(max(lo, min(hi, i * STEP)), 1)])
    places.sort(key=lambda p: p[1])
    result.append({"name": name, "colour": colour, "step": STEP, "pts": [round(v, 2) for p in pts for v in p], "land": [round(h, 1) for h in height], "bents": bents,
                   "wide": [round(wide[min(len(wide) - 1, int(p[1] / STEP))], 1) for p in places], "stations": places})
    spans = [b - a for a, b in zip(bents, bents[1:])]
    print(f"{name:13} {total / 1000:5.1f} km  {len(places)} of {len(stops)} stations  {len(bents)} bents, longest span {max(spans) * STEP:.0f} m, ground {min(land):.0f} to {max(land):.0f} m, dips {max(h - g for h, g in zip(height, land)):.1f}")

(STATE / "el.json").write_text(json.dumps(result, separators=(",", ":")))
print((STATE / "el.json").stat().st_size // 1024, "KB")
