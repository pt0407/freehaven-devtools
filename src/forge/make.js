// One model from its family's name and a number: built at three levels of
// detail, softly shaded, packed for the graphics card. The same name and number
// make the same thing every time, so nothing needs to be kept on disk.
import { Form, dice, hash, word, PANEL } from './form.js';
import { Shade, bake } from './bake.js';

// several of the same panel side by side, as one piece
function along(m, n, w) {
  const each = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * w), many = (a) => { const o = new a.constructor(a.length * n); for (let i = 0; i < n; i++) o.set(a, i * a.length); return o; };
  const pack = (p) => {
    if (!p) return null;
    const v = p.position.length / 3, position = many(p.position), index = new (v * n > 65535 ? Uint32Array : Uint16Array)(p.index.length * n);
    each.forEach((x, i) => { for (let j = 0; j < v; j++) position[(i * v + j) * 3] += x; for (let j = 0; j < p.index.length; j++) index[i * p.index.length + j] = p.index[j] + i * v; });
    return { position, normal: many(p.normal), uv: many(p.uv), color: many(p.color), bake: many(p.bake), index };
  };
  const [x0, y0, z0, x1, y1, z1] = m.box, box = [x0 + each[0], y0, z0, x1 + each.at(-1), y1, z1];
  return { ...m, box, unit: m.size, size: Math.hypot(box[3] - box[0], y1 - y0, z1 - z0), lights: each.flatMap((x) => m.lights.map(([a, ...rest]) => [a + x, ...rest])), out: m.out.map((o) => ({ solid: pack(o.solid), leaf: pack(o.leaf) })) };
}

// `words`: what is written on it, for signs that say where they stand
export function shape(K, name, seed, detail = 0, size = 0, words = '') {
  const f = new Form(detail, size);
  K.make(f, dice(hash(word(name) + Math.imul(seed + 1, 2654435761))), words);
  return f;
}

export function bounds(...meshes) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const { pos } of meshes) for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < lo[k]) lo[k] = pos[i]; if (pos[i] > hi[k]) hi[k] = pos[i]; }
  return { lo, hi, size: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) };
}

export function make(K, name, seed, words = '') {
  if (words[0] === '*') return along(make(K, name, seed), +words.slice(1), PANEL[name]);      // '*3': three panels in one piece
  const f0 = shape(K, name, seed, 0, 0, words), box = bounds(f0.solid, f0.leaf), forms = [f0, shape(K, name, seed, 1, box.size, words), shape(K, name, seed, 2, box.size, words)];
  const near = new Shade([f0.solid, f0.leaf].filter((s) => s.pos.length), { fine: K.fine || 44 }), low = Math.min(0.9, Math.max(0.12, (box.hi[1] - box.lo[1]) * 0.4));
  const out = forms.map((f, d) => {
    if (f.solid.pos.length) bake(f.solid, near, { tol: [0.08, 0.16, 0.3][d], least: [Math.max(0.05, box.size * 0.025), box.size * 0.09, box.size * 0.3][d], most: [4, 9, 40][d], grime: K.grime ?? 1, low });
    const { leaf } = f;
    if (leaf.pos.length) { leaf.bake = []; for (let i = 0; i < leaf.pos.length / 3; i++) { const o = near.open(leaf.pos[i * 3], leaf.pos[i * 3 + 1], leaf.pos[i * 3 + 2], leaf.nor[i * 4], leaf.nor[i * 4 + 1], leaf.nor[i * 4 + 2]); leaf.bake.push(Math.round((0.3 + 0.7 * o) * 255), leaf.ext[i * 2], 0, 0); } }
    return { solid: f.solid.pos.length ? f.solid.pack() : null, leaf: leaf.pos.length ? leaf.pack() : null };
  });
  return { name, seed, stop: !!K.stop, box: [...box.lo, ...box.hi], size: box.size, unit: box.size, lights: f0.lights, out };
}

export const buffers = (m) => m.out.flatMap((o) => [o.solid, o.leaf]).filter(Boolean).flatMap((p) => Object.values(p).map((v) => v.buffer));
