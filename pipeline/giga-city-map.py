"""New York City as the big map draws it: water, parks and every street of the
survey, one picture to a near square, and one of the whole city small.
   python3 tools/giga-city-map.py <data dir> [part of parts]     then: ... whole
Writes giga/city/<x>_<z>.png and giga/city/whole.png."""
import gzip, json, os, re, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
data, part = sys.argv[1], sys.argv[2]
S, WIDE, PX, UP = 4915.2, 2.4, 512, 2
real = [tuple(q) for q in json.load(open(f'{data}/giga/real.json'))]
out = f'{data}/giga/city'; os.makedirs(out, exist_ok=True)
WET, DRY, PARK, EDGE, SMALL, WIDEC, FAST = (28, 63, 96), (44, 48, 57), (46, 84, 58), (15, 17, 21), (128, 136, 150), (190, 195, 204), (214, 158, 74)
fast = re.compile(r'EXPWY|EXPRESSWAY|PKWY|PARKWAY|THRUWAY|THRWY|TPKE|TURNPIKE|INTERSTATE| DR$|HWY|BRIDGE|TUNNEL')
if part == 'whole':
    x0, z0 = min(x for x, _ in real), min(z for _, z in real); n = max(max(x for x, _ in real) - x0, max(z for _, z in real) - z0) + 1; k = 2016 // n
    img = Image.new('RGB', (n * k, n * k), (1, 2, 3))
    for x, z in real:
        p = f'{out}/{x}_{z}.png'
        if os.path.exists(p): img.paste(Image.open(p).convert('RGB').resize((k, k), Image.LANCZOS), ((x - x0) * k, (z - z0) * k))
    a = np.asarray(img); none = (a == (1, 2, 3)).all(-1); al = np.where(none, 0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([a, al])).quantize(64).save(f'{out}/whole.png', optimize=True)
    json.dump({'x0': x0 * S, 'z0': z0 * S, 'size': n * S, 'square': S, 'have': [f'{x}_{z}' for x, z in real]}, open(f'{out}/index.json', 'w'))
    print('whole', n, k); sys.exit()
i, many = map(int, part.split('of'))
roads = {}
def road(x, z):
    if (x, z) not in roads:
        try: roads[x, z] = json.load(open(f'{data}/state/roads/{x}_{z}.json'))
        except FileNotFoundError: roads[x, z] = []
    return roads[x, z]
for x, z in real[i::many]:
    d = gzip.open(f'{data}/state/L0/{x}_{z}.bin').read()
    grid, tex = struct.unpack('<2H', d[4:8]); at = 8 + grid * grid * 2
    base = np.frombuffer(d, np.uint8, tex * tex * 3, at).reshape(tex, tex, 3).astype(int)
    big = lambda m, how=Image.BICUBIC: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((PX * UP, PX * UP), how)) > 127
    water, park = big((base[..., 2] > base[..., 0] + 30) & (base[..., 2] > base[..., 1] + 10)), np.zeros((PX * UP, PX * UP), bool)
    # the ground cover, where the city was surveyed: road, pavement, water, lot; nothing at all is grass
    c, o = 1024, len(d) - 2 - 1024 * 1024 * 4
    if o > at and struct.unpack('<H', d[o:o + 2])[0] == c:
        u = np.frombuffer(d, np.uint8, c * c * 4, o + 2).reshape(c, c, 4)
        high = np.frombuffer(d, np.int16, grid * grid, 8).reshape(grid, grid).astype(np.float32) / 10
        high = np.asarray(Image.fromarray(high).resize((c, c), Image.BILINEAR))
        wet = (u[..., 2] > 140) & (u[..., 0] < 80)
        # one island is missing from the ground cover, though its streets are there
        if (x, z) in ((-2, 1), (-2, 2), (-1, 1), (-1, 2)): X, Z = (x + np.arange(c) / c) * S, (z + np.arange(c) / c) * S; wet &= ~((high > 2.2) & (np.abs(X[None] + 6400) < 1500) & (np.abs(Z[:, None] - 10350) < 1500))
        water = big(wet)
        park = np.asarray(Image.fromarray(((u.max(-1) < 60) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(9)).resize((PX * UP, PX * UP))) > 127
    i0, i1, j0, j1 = [int(np.clip(v * PX * UP / S, 0, PX * UP)) for v in (-558 * WIDE - x * S, 558 * WIDE - x * S, -628 * WIDE - z * S, 628 * WIDE - z * S)]
    water[j0:j1, i0:i1] = park[j0:j1, i0:i1] = False          # the hand-made streets
    a = np.empty((PX * UP, PX * UP, 3), np.uint8); a[:] = DRY; a[park] = PARK; a[water] = WET
    img = Image.fromarray(a); g = ImageDraw.Draw(img); k = PX * UP / S
    lines = []
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            for drive, width, _, name, flat in road(x + dx, z + dz):
                if drive: lines.append((width * WIDE, bool(fast.search(name or '')), [((flat[q] * WIDE - x * S) * k, (flat[q + 1] * WIDE - z * S) * k) for q in range(0, len(flat), 2)]))
    lines = [l for l in lines if any(-60 < p[0] < PX * UP + 60 and -60 < p[1] < PX * UP + 60 for p in l[2])]
    for w, f, p in lines: g.line(p, fill=EDGE, width=round(max(w * k * 0.72, 2) + 3), joint='curve')
    for hard in (0, 1, 2):
        for w, f, p in lines:
            if (2 if f else 1 if w >= 32 else 0) == hard: g.line(p, fill=(SMALL, WIDEC, FAST)[hard], width=round(max(w * k * 0.72, 2 + hard)), joint='curve')
    img.resize((PX, PX), Image.BOX).quantize(40).save(f'{out}/{x}_{z}.png', optimize=True)
print(part, len(real[i::many]))
