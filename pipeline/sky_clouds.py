import sys, numpy as np
from PIL import Image
np.seterr(all='ignore')
src, out, look = sys.argv[1:4]
raw = open(src, 'rb').read()
head = raw.index(b'\n\n') + 2
line = raw.index(b'\n', head)
h, w = [int(v) for v in raw[head:line].split()[1::2]]
data = np.frombuffer(raw, np.uint8, offset=line + 1)
H = h // 2
img = np.zeros((H, w, 4), np.uint8); at = 0
for y in range(H):
    at += 4
    for c in range(4):
        x = 0
        while x < w:
            n = int(data[at]); at += 1
            if n > 128: img[y, x:x + n - 128, c] = data[at]; at += 1; x += n - 128
            else: img[y, x:x + n, c] = data[at:at + n]; at += n; x += n
rgb = (img[..., :3].astype(np.float64) * np.exp2(img[..., 3:].astype(np.float64) - 136)).astype(np.float64)
el = (90 - (np.arange(H) + 0.5) * 180 / h) * np.pi / 180
az = (np.arange(w) + 0.5) * 2 * np.pi / w
E, A = np.meshgrid(el, az, indexing='ij')
se, sa = np.radians(47.9), (2437 + 0.5) * 2 * np.pi / w
cosg = np.sin(E) * np.sin(se) + np.cos(E) * np.cos(se) * np.cos(A - sa)
gam = np.arccos(np.clip(cosg, -1, 1))
# the clear sky, fitted where it is plainly blue
def basis(E, gam):
    s = np.sin(E)
    return np.stack([np.ones_like(E), s, s * s, s ** 3, np.exp(-s * 8), np.exp(-s * 25), np.cos(gam), np.cos(gam) ** 2, np.exp(-gam * 3), np.exp(-gam * 9), np.exp(-gam * 3) * s], -1)
sub = (slice(None, None, 6), slice(None, None, 6))
B, C = basis(E[sub], gam[sub]).reshape(-1, 11), rgb[sub].reshape(-1, 3)
r = C[:, 0] / np.maximum(C[:, 2], 1e-6)
keep = (gam[sub].ravel() > 0.12) & (C.max(1) < 3)
line_ = np.zeros(len(r))
rows = E[sub].ravel()
for lo in np.linspace(0, np.pi / 2, 40):
    m = (rows >= lo) & (rows < lo + np.pi / 80 + 1e-6)
    if m.any(): line_[m] = np.percentile(r[m & keep] if (m & keep).any() else r[m], 14)
keep &= r < line_ * 1.12
fit = np.stack([np.linalg.lstsq(B[keep], np.log(np.maximum(C[keep, k], 1e-4)), rcond=None)[0] for k in range(3)], 1)
alpha, cloud = np.zeros((H, w), np.float32), np.zeros((H, w), np.float32)
for y0 in range(0, H, 128):
    b = basis(E[y0:y0 + 128], gam[y0:y0 + 128])
    sky = np.exp(b @ fit)
    c = rgb[y0:y0 + 128]
    clear = np.clip((c[..., 2] - c[..., 0] * 1.06) / np.maximum(sky[..., 2] - sky[..., 0] * 1.06, 1e-3), 0, 1)
    a = 1 - clear
    lum = (c - sky * clear[..., None]) @ np.array([0.2126, 0.7152, 0.0722])
    alpha[y0:y0 + 128] = a
    cloud[y0:y0 + 128] = np.maximum(lum, 0)
# thin haze everywhere is not cloud
alpha = np.clip((alpha - 0.10 - 0.42 * np.exp(-gam * 2.2)) / (0.86 - 0.42 * np.exp(-gam * 2.2)), 0, 1)
# near the sun the photograph is burnt out: fill from the ring round it
near = np.clip(1 - (gam - 0.05) / 0.16, 0, 1)
bright = cloud / np.maximum(alpha, 0.05)
bright = np.where(alpha > 0.05, bright, 0)
ref = np.percentile(bright[(alpha > 0.7) & (gam > 0.3)], [5, 50, 95, 99.5])
print('cloud brightness', ref, 'cover', alpha.mean())
bright = np.clip(bright / ref[3], 0, 1)
bright = bright * (1 - near) + near * np.clip(bright, 0, 0.75)
fade = np.clip(np.degrees(E) / 3, 0, 1)      # down into the haze
alpha *= fade
a8 = (alpha * 255 + 0.5).astype(np.uint8); b8 = (np.sqrt(np.where(alpha > 0.02, bright, 0.7)) * 255 + 0.5).astype(np.uint8)
Image.fromarray(np.concatenate([a8, b8], 0), 'L').save(out, quality=88, method=4)
# a look at it relit, at noon and at dusk
def relit(zen, hor, sun, amb):
    s = np.sin(E)[::4, ::4, None]
    base = np.array(hor) + (np.array(zen) - np.array(hor)) * (1 - np.exp(-s * 3.5))
    a = alpha[::4, ::4, None]; b = bright[::4, ::4, None]
    c = base * (1 - a) + a * (np.array(amb) + np.array(sun) * b)
    c = c * 0.9; c = np.clip((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0, 1)
    return (c ** (1 / 2.2) * 255).astype(np.uint8)
Image.fromarray(np.concatenate([relit((.15, .31, .72), (.62, .78, .95), (1.1, 1.05, 1), (.35, .4, .48)), relit((.07, .13, .3), (.75, .42, .3), (1.3, .5, .25), (.16, .14, .22))], 0)).resize((1400, 700)).save(look)
