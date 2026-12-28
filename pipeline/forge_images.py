# Textures for the forge: shrinks, dyes and packs maps, as WebP and as ASTC,
# which the graphics chip reads as it is, in a quarter of the memory. The Mac's
# own encoder makes the ASTC. Reads { jobs, pack } on stdin, one picture in
# memory at a time; prints each picture's mean colour, in linear light.
import json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = 4096 * 4096
spec = json.load(sys.stdin)
means, packs = [], []
with tempfile.TemporaryDirectory() as tmp:
    names = []
    for n, job in enumerate(spec["jobs"]):
        im = Image.open(job["src"])
        im = im.convert("RGBA" if job.get("alpha") and "A" in im.getbands() else "RGB")
        if job["size"] < max(im.size):
            k = job["size"] / max(im.size)
            im = im.resize((max(4, round(im.width * k)), max(4, round(im.height * k))), Image.LANCZOS)
        if job.get("dye"):
            # recoloured by its own light and shade, so the weave and wear stay
            alpha = im.getchannel("A") if im.mode == "RGBA" else None
            rgb = np.asarray(im.convert("RGB")).astype(np.float32)
            grey = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
            # only the plain cloth, where the wood of the legs is to stay wood
            most = rgb.max(2); part = np.ones_like(grey)
            if job.get("plainOnly"): part = np.clip((0.4 - (most - rgb.min(2)) / np.maximum(most, 60)) / 0.12, 0, 1)
            mean = max(1.0, float((grey * part).sum() / max(part.sum(), 1)))
            shade = grey / mean
            # a dark cloth dyed light would come out blotched: hold the shading to what cloth has
            spread = float(np.sqrt((((shade - 1) ** 2) * part).sum() / max(part.sum(), 1)))
            shade = np.clip(1 + (shade - 1) * min(1, 0.13 / max(spread, 1e-3)), 0.25, 1.35)
            want = np.array([int(job["dye"][i:i + 2], 16) for i in (1, 3, 5)], np.float32)
            keep = 1 - (1 - (job.get("keep") or 0)) * part[..., None]
            im = Image.fromarray(np.clip(shade[..., None] * want * (1 - keep) + rgb * keep, 0, 255).astype(np.uint8))
            if alpha: im.putalpha(alpha)
        # the plain copy for browsers without ASTC, and for the workshop
        im.save(job["out"], "WEBP", quality=job.get("quality", 90), method=4, alpha_quality=95, exact=True)
        a = np.asarray(im.convert("RGB")).astype(np.float32) / 255
        means.append([round(float(v), 4) for v in (a ** 2.2).mean((0, 1))])
        if not job.get("own"): continue
        # every smaller size, so it never shimmers far off
        level, w, h, sizes = 0, im.width, im.height, []
        full = None
        if im.mode == "RGBA" and job.get("cut"):
            full = (np.asarray(im.getchannel("A")) >= job["cut"] * 255).mean()
        small = im
        while True:
            pic = small
            if full:
                # leaves cut from a picture thin out as it shrinks: thicken them back
                al = np.asarray(pic.getchannel("A")).astype(np.float32)
                lo, hi = 0.5, 4.0
                for _ in range(10):
                    k = (lo + hi) / 2
                    if (al * k >= job["cut"] * 255).mean() < full: lo = k
                    else: hi = k
                if level: pic = pic.copy(); pic.putalpha(Image.fromarray(np.clip(al * hi, 0, 255).astype(np.uint8)))
            name = f"{n:03d}-{level:02d}"
            pic.transpose(Image.FLIP_TOP_BOTTOM).save(os.path.join(tmp, name + ".png"), compress_level=1)
            names.append(name); sizes.append(name)
            if small.width <= 4 or small.height <= 4: break
            level += 1
            small = small.resize((max(1, small.width // 2), max(1, small.height // 2)), Image.BOX)
        packs.append((im.width, im.height, sizes, job.get("own")))
    if names:
        done = subprocess.run(["sips", "-s", "format", "astc"] + [os.path.join(tmp, n + ".png") for n in names] + ["--out", tmp], capture_output=True, text=True)
        if done.returncode: sys.exit(done.stderr[-400:])
    def write(path, group):
        head, body, at = [], [], 0
        for w, h, sizes, _ in group:
            levels = []
            for s in sizes:
                data = open(os.path.join(tmp, s + ".astc"), "rb").read()
                assert data[4:6] == b"\x04\x04", "not 4x4 blocks"
                body.append(data[16:]); levels.append([at, len(data) - 16]); at += len(data) - 16
            head.append({"w": w, "h": h, "levels": levels})
        text = json.dumps(head, separators=(",", ":")).encode()
        text += b" " * (-(len(text) + 4) % 16)
        with open(f"{path}.{os.getpid()}", "wb") as f:
            f.write(struct.pack("<I", len(text))); f.write(text)
            for b in body: f.write(b)
        # whole or not at all: several forges may be writing at once
        os.replace(f"{path}.{os.getpid()}", path)
    for p in packs: write(p[3], [p])
print(json.dumps(means))
