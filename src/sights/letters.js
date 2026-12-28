// Letters with a thickness: a word is drawn once on a canvas with the browser's
// own type and its outline followed round, so no font file has to be loaded.
import * as THREE from 'three';

const PX = 150, kept = new Map();

// the outlines of a word, a metre high: [{ shape: [Vector2], holes: [[Vector2]] }]
export function trace(text, face = '900 {} "Arial Black", Impact, sans-serif') {
  const key = `${face}|${text}`, had = kept.get(key);
  if (had) return had;
  const c = document.createElement('canvas'); let g = c.getContext('2d', { willReadFrequently: true });
  const font = face.replace('{}', `${PX}px`);
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 24; c.height = Math.ceil(PX * 1.5);
  g = c.getContext('2d', { willReadFrequently: true });
  g.font = font; g.textBaseline = 'alphabetic'; g.fillText(text, 12, PX * 1.15);
  const { data } = g.getImageData(0, 0, c.width, c.height), w = c.width, h = c.height, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3] / 255);
  // where the edge of the ink runs through each square of four pixels, joined up into loops
  const next = new Map(), id = (x, y, side) => (y * w + x) * 2 + side, spot = new Map();
  const cut = (x, y, side) => { const k = id(x, y, side); if (!spot.has(k)) { const a = at(x, y), b = side ? at(x, y + 1) : at(x + 1, y), t = (0.5 - a) / (b - a || 1); spot.set(k, side ? [x, y + t] : [x + t, y]); } return k; };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const n = (at(x, y) > 0.5 ? 1 : 0) | (at(x + 1, y) > 0.5 ? 2 : 0) | (at(x + 1, y + 1) > 0.5 ? 4 : 0) | (at(x, y + 1) > 0.5 ? 8 : 0);
    if (!n || n === 15) continue;
    const T = () => cut(x, y, 0), R = () => cut(x + 1, y, 1), B = () => cut(x, y + 1, 0), L = () => cut(x, y, 1), join = (a, b) => next.set(a, b);
    // ink kept on the right hand
    ({ 1: () => join(T(), L()), 2: () => join(R(), T()), 3: () => join(R(), L()), 4: () => join(B(), R()), 5: () => { join(T(), L()); join(B(), R()); }, 6: () => join(B(), T()), 7: () => join(B(), L()), 8: () => join(L(), B()), 9: () => join(T(), B()), 10: () => { join(R(), T()); join(L(), B()); }, 11: () => join(R(), B()), 12: () => join(L(), R()), 13: () => join(T(), R()), 14: () => join(L(), T()) })[n]();
  }
  const loops = [];
  while (next.size) { const [start] = next.keys(), loop = []; let k = start; while (next.has(k)) { loop.push(spot.get(k)); const to = next.get(k); next.delete(k); k = to; } if (loop.length > 8) loops.push(thin(loop, 0.55).map(([x, y]) => new THREE.Vector2((x - 12) / PX, (PX * 1.15 - y) / PX))); }
  // the big loops are letters, the ones inside them holes
  const area = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2, inside = (p, l) => { let odd = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i].y > p.y !== l[j].y > p.y && p.x < (l[j].x - l[i].x) * (p.y - l[i].y) / (l[j].y - l[i].y) + l[i].x) odd = !odd; return odd; };
  const sign = Math.sign(area(loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a), loops[0] || [])));
  const out = loops.filter((l) => Math.sign(area(l)) === sign).map((l) => ({ shape: sign > 0 ? l : [...l].reverse(), holes: [] }));
  for (const l of loops) if (Math.sign(area(l)) !== sign) out.find((o) => inside(l[0], o.shape))?.holes.push(sign > 0 ? l : [...l].reverse());
  const xs = out.flatMap((o) => o.shape.map((p) => p.x)), ys = out.flatMap((o) => o.shape.map((p) => p.y)), left = Math.min(...xs), low = Math.min(...ys), high = Math.max(...ys) - low;
  for (const o of out) for (const l of [o.shape, ...o.holes]) for (const p of l) p.set((p.x - left) / high, (p.y - low) / high);
  const made = { shapes: out, wide: (Math.max(...xs) - left) / high };
  kept.set(key, made);
  return made;
}

// the corners of a line that matter
function thin(l, off) {
  const keep = new Uint8Array(l.length), far = l.reduce((b, p, i) => (Math.hypot(p[0] - l[0][0], p[1] - l[0][1]) > Math.hypot(l[b][0] - l[0][0], l[b][1] - l[0][1]) ? i : b), 0), todo = [[0, far], [far, l.length]];
  keep[0] = keep[far] = 1;
  while (todo.length) {
    const [i, j] = todo.pop(), a = l[i], b = l[j % l.length], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; let best = off, at = -1;
    for (let k = i + 1; k < j; k++) { const e = Math.abs((l[k][0] - a[0]) * dy - (l[k][1] - a[1]) * dx) / d; if (e > best) { best = e; at = k; } }
    if (at >= 0) { keep[at] = 1; todo.push([i, at], [at, j]); }
  }
  return l.filter((_, i) => keep[i]);
}
