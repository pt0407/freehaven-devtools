// What is laid on the ground: garden walks, in lengths of 1.5 m, and pools let
// into a terrace. A home pool is about 4 x 8 m with a 0.3 m coping; a walk 1.1 to
// 1.4 m wide.
import { arc, tint, noise } from '../form.js';

const PI = Math.PI;
export default {
  walkway: { group: 'paved', make(f, r) {
    const w = r.n(1.05, 1.4), L = 1.52, k = r.i(0, 4), H = 0.3, y = -0.262, c = r.pick([['#b0aca2', '#a49f94', '#bcb6a8'], ['#a4614a', '#94523c', '#b07458'], ['#b89a7c', '#a88868', '#c2ac90'], ['#a8a294', '#948e80', '#b6ae9e'], ['#b8b2a4', '#c4beb0', '#a8a498']][k]);
    if (k === 0) f.paint('CONCRETE', c).box(w, H, L - 0.012, { y, b: 0.008 });
    else if (k === 3) { // flags, broken to fit
      f.paint('SOIL', '#4a4030').box(w, H - 0.02, L, { y, b: 0 });
      for (let i = 0, z = -L / 2; i < 3; i++) { const d = L / 3; let x = -w / 2; const cut = r.n(0.35, 0.65) * w; for (const s of [cut, w - cut]) { const j = () => (r() - 0.5) * 0.05, a = [[x + 0.02 + Math.abs(j()), z + 0.015], [x + s - 0.02, z + 0.02 + Math.abs(j())], [x + s - 0.02 - Math.abs(j()), z + d - 0.015], [x + 0.02, z + d - 0.02 - Math.abs(j())]]; f.paint('STONE', tint(c, 0.82 + r() * 0.34)); f.at(0, 0.008, 0, () => f.prism(a.map(([p, q]) => [p, -q]), 0.06, { b: 0.006 }), { pitch: -PI / 2 }); x += s; } z += d; }
    } else { f.paint(k === 1 ? 'BRICK' : 'PAVER', c).box(w - 0.18, H, L, { y, b: 0 }); f.paint(k === 1 ? 'BRICK' : 'CONCRETE', tint(c, 0.8)); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) f.box(0.085, H + 0.012, L / 7 - 0.008, { x: s * (w / 2 - 0.045), y, z: -L / 2 + (i + 0.5) * L / 7, b: 0.006 }); }
  } },
  lagoon: { group: 'yard', stop: true, fine: 60, make(f, r) {
    const L = r.n(5.5, 8), W = r.n(3, 4.1), deck = r.n(1.1, 1.9), k = r.i(0, 2), T = 0.13, stone = r.pick(['#c8bca4', '#b8a48c', '#c4beb0', '#a89a88']), tile = r.pick(['PAVER', 'PAVER', 'STONE', 'CONCRETE']), rim = r.pick(['#d8cfbc', '#c8c0b0', '#b89a7c', '#e0dacb']), blue = r.pick(['#3fa0b0', '#4aa8b8', '#2f8fa8', '#58b0b4']);
    // the outline of the water: plain, round-ended or a kidney
    const line = k === 0 ? [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]] : k === 1 ? [...arc(L / 2 - W * 0.42, 0, W * 0.5, -PI / 2, PI / 2, 10), ...arc(-L / 2 + W * 0.42, 0, W * 0.5, PI / 2, PI * 1.5, 10)] : Array.from({ length: 28 }, (_, i) => { const a = i / 28 * PI * 2, q = 1 + 0.17 * Math.cos(a * 2 + 0.6) - 0.16 * Math.exp(-((a - 1.6) ** 2) * 5); return [Math.cos(a) * L * 0.46 * q, Math.sin(a) * W * 0.5 * q]; });
    const grow = (p, d) => { const n = p.length; return p.map(([x, z], i) => { const [ax, az] = p[(i + n - 1) % n], [bx, bz] = p[(i + 1) % n], u = Math.hypot(x - ax, z - az) || 1, v = Math.hypot(bx - x, bz - z) || 1, nx = (z - az) / u + (bz - z) / v, nz = -(x - ax) / u - (bx - x) / v, q = nx * nx + nz * nz || 1; return [x + nx / q * d * 2, z + nz / q * d * 2]; }); };
    const lay = (p, y, h) => f.at(0, y, 0, () => f.prism(p.map(([x, z]) => [x, -z]), h, { b: 0.006 }), { pitch: -PI / 2 });
    // the terrace is one slab with the water cut out of it: round the outside, in along a seam, back round the pool
    const ox = L / 2 + deck, oz = W / 2 + deck, turned = line.reduce((n, [x, z], i) => { const [a, b] = line[(i + 1) % line.length]; return n + x * b - a * z; }, 0) > 0 ? [...line].reverse() : line, first = turned.reduce((b, [x, z], i) => (Math.hypot(x - ox, z + oz) < Math.hypot(turned[b][0] - ox, turned[b][1] + oz) ? i : b), 0), hole = [...turned.slice(first), ...turned.slice(0, first + 1)];
    f.paint(tile, stone); f.at(0, T / 2 - 0.12, 0, () => f.prism([[ox, -oz], [ox, oz], [-ox, oz], [-ox, -oz], [ox, -oz], ...hole].map(([x, z]) => [x, -z]), T + 0.24, { b: 0 }), { pitch: -PI / 2 });
    f.paint('PAVER', '#5f9aa8'); for (let i = 0; i < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[(i + 1) % line.length]; f.face([bx, -0.1, bz], [ax, -0.1, az], [ax, T, az], [bx, T, bz]); }
    f.paint('WATER', blue); lay(line, 0.045, 0.02);
    const edge = grow(line, 0.13).map(([x, z]) => [x, T, z]); edge.push(edge[0]);
    f.paint('CONCRETE', rim).sweep([[-0.16, 0], [0.16, 0], [0.16, 0.05], [0.13, 0.062], [-0.13, 0.062], [-0.16, 0.05]], edge, { closed: true });
    // steps in the shallow end, a ladder at the deep one
    f.paint('BRUSHED', '#c0c4c6', { metal: 0.95 }); for (const s of [-1, 1]) f.tube([[L * 0.36, T, -W / 2 - 0.42 + 0], [L * 0.36 + s * 0.24, T, -W / 2 - 0.36], [L * 0.36 + s * 0.24, T + 0.72, -W / 2 - 0.28], [L * 0.36 + s * 0.24, T + 0.66, -W / 2 + 0.16], [L * 0.36 + s * 0.24, T + 0.03, -W / 2 + 0.2]].slice(1), 0.021, { bend: 0.16 });
    // loungers along one side
    const cloth = r.pick(['#ece6d6', '#3f6f86', '#c8a878', '#e4e0d4', '#b84a34']), frame = r.pick(['#ece8dc', '#6a5038', '#2a2c30']), many = r.i(0, 3);
    for (let i = 0; i < many; i++) f.at(-L * 0.3 + i * 1.35, T, W / 2 + deck * 0.62, () => { f.paint('SMOOTH', frame); for (const s of [-1, 1]) { f.box(0.04, 0.05, 1.75, { x: s * 0.31, y: 0.27, b: 0.008 }); for (const z of [-0.8, 0.75]) f.box(0.04, 0.27, 0.04, { x: s * 0.31, z, b: 0 }); } f.paint('CLOTH', cloth).box(0.62, 0.08, 1.2, { y: 0.31, z: -0.26, b: 0.03 }); f.at(0, 0.34, 0.34, () => f.box(0.62, 0.08, 0.74, { z: 0.37, b: 0.03 }), { pitch: -0.7 }); }, { yaw: PI + r.n(-0.1, 0.1) });
    if (r.chance(0.5)) f.at(-L / 2 - deck * 0.55, T, -W * 0.3, () => { f.paint('SMOOTH', frame).lathe([[0.26, 0], [0.24, 0.07], [0.03, 0.09]], { sides: 18 }).rod(0, 0, 0.05, 2.4, 0.024); f.paint('CLOTH', cloth).lathe([[1.35, 2.02], [1.3, 2.06], [0.02, 2.5]], { sides: 8 }).lathe([[0.02, 2.46], [1.3, 2.03], [1.35, 1.94]], { sides: 8 }); });
    for (const s of [-1, 1]) f.light(s * L * 0.28, T + 0.05, 0, [0.35, 0.85, 1], 3.6);
  } },
};
void noise;
