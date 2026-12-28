# Several pictures on one sheet, to look at them together (needs Pillow):
#   python3 testkit/grid.py out.jpg <columns> <width each> name1 name2 ...
import sys
from pathlib import Path
from PIL import Image, ImageDraw

out, cols, w, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
shots, all_ = Path(__file__).parent / 'shots', []
for n in names:
    m = Image.open(shots / f'{n}.jpg').convert('RGB')
    m = m.resize((w, int(m.height * w / m.width)))
    ImageDraw.Draw(m).text((8, 8), n, fill=(255, 255, 0))
    all_.append(m)
h = max(m.height for m in all_)
sheet = Image.new('RGB', (w * cols, h * ((len(all_) + cols - 1) // cols)))
for i, m in enumerate(all_):
    sheet.paste(m, (i % cols * w, i // cols * h))
sheet.save(out, quality=88)
