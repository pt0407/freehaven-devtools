# The pictures inside the people, the weapons and the palm, packed as ASTC with
# every smaller size ready made: the graphics chip takes them as they are, in a
# quarter of the memory, and nothing is decoded while the game runs. The Mac's
# own encoder makes them. src/packed.js reads them; a browser without ASTC, or a
# model changed since, uses the pictures in the model itself.
#   python3 -E web/tools/pack_skins.py [part of a name]
import glob, io, json, os, re, struct, subprocess, sys, tempfile
from multiprocessing import Pool
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "assets", "models")
HERO = "male_adult_07"
GUNS = ("pistol", "rifle", "shotgun")
SETS = {                       # folder -> its models; packs go in <folder>/packed, which the server already hands out
    "people": [f for f in glob.glob(f"{ROOT}/people/*.glb") + glob.glob(f"{ROOT}/people/roles/*.glb") if "motion_" not in f],
    "weapons": glob.glob(f"{ROOT}/weapons/*.glb"),
    "trees": [f"{ROOT}/trees/palm_date.glb"],
}


# how many pixels across a picture deserves
def side(kind, name, use, material):
    if kind == "people":
        if use == "n": return 512
        if name == HERO: return 1024
        return 1024 if material.endswith("_head") else 512
    if kind == "weapons": return 512 if use == "mr" or (use == "n" and name not in GUNS) else 1024
    return 512 if use == "mr" else 1024


def linear(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def curved(a): return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - 0.055)


# hair is cut out of its picture, and what is cut away is white: filtered, that
# white edges every strand. It is given the hair's own colour instead.
def hair(im):
    px = np.asarray(im).astype(np.float32); a = px[..., 3:] / 255
    mean = px[..., :3][px[..., 3] >= 230].mean(0)
    px = np.concatenate([mean + (px[..., :3] - mean) * a * a, px[..., 3:]], 2)
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))


# the picture and every smaller one, averaged as light and not as numbers
def sizes(im, colour, cut):
    a = np.asarray(im).astype(np.float32) / 255
    if colour: a[..., :3] = linear(a[..., :3])
    full = (a[..., 3] >= cut).mean() if cut else None
    out = []
    while True:
        p = a.copy()
        if cut and out:
            # strands and leaves thin out as they shrink: thicken them back
            lo, hi = 0.5, 4.0
            for _ in range(10):
                k = (lo + hi) / 2
                if (p[..., 3] * k >= cut).mean() < full: lo = k
                else: hi = k
            p[..., 3] = np.clip(p[..., 3] * hi, 0, 1)
        if colour: p[..., :3] = curved(p[..., :3])
        out.append(Image.fromarray((np.clip(p, 0, 1) * 255 + 0.5).astype(np.uint8)))
        h, w = a.shape[:2]
        if min(w, h) <= 4: return out
        a = a[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2, -1).mean((1, 3))


def pack(job):
    kind, path = job
    name = os.path.splitext(os.path.basename(path))[0]
    b = open(path, "rb").read(); n = struct.unpack_from("<I", b, 12)[0]; g = json.loads(b[20:20 + n]); base = 28 + n
    views = [g["bufferViews"][i["bufferView"]] for i in g["images"]]
    used = {}
    for m in g["materials"]:
        p = m.get("pbrMetallicRoughness", {})
        for use, t in (("map", p.get("baseColorTexture")), ("n", m.get("normalTexture")), ("mr", p.get("metallicRoughnessTexture")), ("mr", m.get("occlusionTexture"))):
            if t: used.setdefault(g["textures"][t["index"]]["source"], (use, m["name"], m.get("alphaMode", "OPAQUE")))
    with tempfile.TemporaryDirectory() as tmp:
        names, head = [], {}
        # the encoder writes the bottom row first, a model's pictures start at the top
        for i, (use, material, mode) in sorted(used.items()):
            v = views[i]; im = Image.open(io.BytesIO(b[base + v.get("byteOffset", 0):][:v["byteLength"]]))
            clear = use == "map" and mode != "OPAQUE" and "A" in im.getbands()
            im = im.convert("RGBA" if clear else "RGB"); most = side(kind, name, use, material)
            if clear and kind == "people": im = hair(im)
            if max(im.size) > most: im = im.resize([max(4, round(s * most / max(im.size))) for s in im.size], Image.LANCZOS)
            cut = clear and {"people": 0.4, "trees": 0.5}.get(kind)
            pics = sizes(im, use == "map", cut)
            for k, pic in enumerate(pics): pic.transpose(Image.FLIP_TOP_BOTTOM).save(f"{tmp}/{i:02d}-{k:02d}.png", compress_level=1); names.append(f"{i:02d}-{k:02d}")
            head[i] = {"w": im.width, "h": im.height, "n": len(pics)}
        done = subprocess.run(["sips", "-s", "format", "astc", *[f"{tmp}/{x}.png" for x in names], "--out", tmp], capture_output=True, text=True)
        if done.returncode: raise SystemExit(done.stderr[-400:])
        body, at = [], 0
        for i, h in head.items():
            h["levels"] = []
            for k in range(h.pop("n")):
                data = open(f"{tmp}/{i:02d}-{k:02d}.astc", "rb").read()
                assert data[4:6] == b"\x04\x04", "not 4x4 blocks"
                body.append(data[16:]); h["levels"].append([at, len(data) - 16]); at += len(data) - 16
    text = json.dumps(head, separators=(",", ":")).encode(); text += b" " * (-(len(text) + 4) % 16)
    out = f"{ROOT}/{kind}/packed"; os.makedirs(out, exist_ok=True)
    with open(f"{out}/{name}.tex.part", "wb") as f: f.write(struct.pack("<I", len(text)) + text + b"".join(body))
    os.replace(f"{out}/{name}.tex.part", f"{out}/{name}.tex")
    # known by the sizes of its pictures: a changed model is not mistaken for this one
    return kind, "-".join(str(v["byteLength"]) for v in views), {"file": name, "images": sorted(head)}, at


if __name__ == "__main__":
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    jobs = [(k, f) for k, fs in SETS.items() for f in sorted(fs) if only in f]
    index = {k: {} for k in SETS}
    if only:
        for k in SETS:
            try: index[k] = json.load(open(f"{ROOT}/{k}/packed/index.json"))
            except FileNotFoundError: pass
    total = 0
    with Pool(3) as pool:
        for kind, key, entry, size in pool.imap_unordered(pack, jobs):
            index[kind] = {k: v for k, v in index[kind].items() if v["file"] != entry["file"]}
            index[kind][key] = entry; total += size
    for k, all_ in index.items():
        if all_:
            with open(f"{ROOT}/{k}/packed/index.json", "w") as f: json.dump(all_, f, separators=(",", ":"), sort_keys=True)
    print(len(jobs), "models,", total >> 20, "MB")
