# Puts the rooms' pictures (sent from /glimpse) together as two sheets, 8 across:
# what is seen, and how deep it lies.
#   python3 -E tools/room_atlas.py <folder of room_*.png>
import sys, re, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
names = re.findall(r'"(\w+)"', open(f'{here}/../src/glimpse/list.js').read().split('NAMES = [')[1].split(']')[0])
W, H, N = 512, 320, 8
rows = (len(names) + N - 1) // N
seen, deep = Image.new('RGB', (W * N, H * rows)), Image.new('L', (W * N, H * rows))
seen2, deep2 = Image.new('RGB', (W * N // 2, H * rows // 2)), Image.new('L', (W * N // 2, H * rows // 2))      # behind the furniture
for i, n in enumerate(names):
    m = Image.open(f'{sys.argv[1]}/room_{n}.png').convert('RGB'); at = ((i % N) * W, (i // N) * H)
    seen.paste(m.crop((0, 0, W, H)), at); deep.paste(m.crop((0, H, W, H * 2)).convert('L'), at)
    at = (at[0] // 2, at[1] // 2); seen2.paste(m.crop((0, H * 2, W // 2, H * 5 // 2)), at); deep2.paste(m.crop((W // 2, H * 2, W, H * 5 // 2)).convert('L'), at)
out = f'{here}/../../assets/textures/facades/rooms'; os.makedirs(out, exist_ok=True)
seen.save(f'{out}/seen.webp', quality=84, method=5); deep.save(f'{out}/deep.webp', lossless=True, quality=60, method=4)
seen2.save(f'{out}/seen2.webp', quality=82, method=5); deep2.save(f'{out}/deep2.webp', lossless=True, quality=60, method=4)
print(len(names), [os.path.getsize(f'{out}/{f}.webp') // 1024 for f in ('seen', 'deep', 'seen2', 'deep2')], 'KB')
