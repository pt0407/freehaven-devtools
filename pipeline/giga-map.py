import sys, numpy as np
from PIL import Image, ImageFilter
rgb, sheet, out = sys.argv[1:4]
W, H = 3904, 2280
a = np.frombuffer(open(rgb,'rb').read(), np.uint8).reshape(H, W, 3).astype(np.float32)
s = np.frombuffer(open(sheet,'rb').read(), np.int16).reshape(570, 976, 8)
land = np.kron(s[..., 0], np.ones((4, 4), int)) > 0
# each state's cells blurred, the strongest wins: lines that curve, not steps
best = np.full((H, W), -1, np.float32); state = np.zeros((H, W), np.uint8)
for k in np.unique(s[..., 5]):
    c = Image.fromarray(((s[..., 5] == k) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(7))
    c = np.asarray(c).astype(np.float32); on = c > best; best[on] = c[on]; state[on] = int(k) & 255
e = np.zeros((H, W), bool); e[:, 1:] |= state[:, 1:] != state[:, :-1]; e[1:] |= state[1:] != state[:-1]; e &= land
m = np.asarray(Image.fromarray((e * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32)[..., None] / 255
m = np.clip(m * 1.5, 0, 0.6)
a = a * (1 - m) + np.array([250, 240, 210]) * m
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(out, quality=80)
