// A lighthouse to climb: a tapering tower with a stair winding up its inside, a
// gallery to look out from, a lantern whose light turns at night, and the keeper's
// house. `kind`: white (whitewashed brick), spiral (black and white like a barber's
// pole, a red lantern), half (white below, black above) or red. `high`: to the top.
import { K, TAU, mix, rect, circle } from './kit.js';
import { house, nameboard, fence } from './parts.js';

const LOOK = {
  white: { wall: '#eceae2', kind: K.PAINTED, lamp: '#22262a', top: '#22262a' }, red: { wall: '#9c3f2e', kind: K.BRICK, lamp: '#22262a', top: '#22262a' },
  half: { wall: '#eceae2', kind: K.PAINTED, dark: '#1d1f22', lamp: '#1d1f22', top: '#1d1f22' }, spiral: { wall: '#eceae2', kind: K.PAINTED, dark: '#1c1e21', lamp: '#a3281f', top: '#a3281f' },
};
export default function* lighthouse(k) {
  const { site, far } = k, L = LOOK[site.kind] || LOOK.white, H = site.high || 30, F = H * 0.86, r0 = Math.max(3.4, H * 0.105), r1 = Math.max(2.3, H * 0.062), n = far ? 12 : 36, at = (y) => mix(r0, r1, (y / F) ** 0.86), base = 2.6, inner = (y) => at(y) - 0.75;
  k.grounds(); yield;
  // the shaft
  const rows = far ? 6 : 26, ys = Array.from({ length: rows + 1 }, (_, i) => mix(base, F - 1.6, i / rows)), line = ys.map((y) => [at(y), y]);
  if (site.kind === 'spiral') {
    const turns = 4.5, twist = (y) => (y - base) / (F - 1.6 - base) * turns * TAU, m = far ? 6 : 18; for (const [half, c] of [[0, L.wall], [1, L.dark]]) for (let q = 0; q < m; q++) { const a = (half + q / m) * Math.PI, b = (half + (q + 1) / m) * Math.PI, R = far ? 28 : 72; for (let i = 0; i < R; i++) { const y = mix(base, F - 1.6, i / R), z = mix(base, F - 1.6, (i + 1) / R), p = (t, h) => [Math.cos(t + twist(h)) * at(h), h, Math.sin(t + twist(h)) * at(h)], g = (t, h) => [Math.cos(t + twist(h)), 0.05, Math.sin(t + twist(h))]; k.poly([p(a, y), p(b, y), p(b, z), p(a, z)], c, L.kind, g((a + b) / 2, (y + z) / 2), [[a * r0, y], [b * r0, y], [b * r0, z], [a * r0, z]], [g(a, y), g(b, y), g(b, z), g(a, z)]); } }
  } else if (L.dark) { const cut = Math.round(rows * 0.34); k.lathe(0, 0, line.slice(0, cut + 1), n, L.wall, L.kind); k.lathe(0, 0, line.slice(cut), n, L.dark, L.kind); } else k.lathe(0, 0, line, n, L.wall, L.kind);
  // the foot, the corbels and the gallery
  const oct = (r) => circle(0, 0, r, 8, Math.PI / 8), G = r1 + 1.7, foot = site.kind === 'red' ? '#b9aa92' : '#d8d2c2'; k.prism(oct(r0 * 1.14 + 0.5), 0, base - 0.4, foot, K.ASHLAR, { roof: null, skip: far ? null : (i) => i === 1 }); k.prism(oct(r0 * 1.14 + 0.7), base - 0.4, base, foot, K.STONE, { roof: '#bdb6a6' });
  if (!far) { const R = (r0 * 1.14 + 0.5) * Math.cos(Math.PI / 8), W = (r0 * 1.14 + 0.5) * Math.sin(Math.PI / 8); for (const s of [-1, 1]) k.quad([s * 0.7, 0, R], [s * W, 0, R], [s * W, base - 0.4, R], [s * 0.7, base - 0.4, R], foot, K.ASHLAR, [0, 0, 1]); k.box(0, R + 0.02, 2.1, 0.3, 2.15, 2.5, L.lamp, K.STONE, { under: true }); for (const s of [-1, 1]) { k.box(s * 0.87, R + 0.02, 0.34, 0.3, 0, 2.2, '#efeadc', K.STONE); k.quad([s * 0.7, 0, R], [s * 0.7, 0, 0], [s * 0.7, 2.2, 0], [s * 0.7, 2.2, R], '#cfc7b6', K.PAINT, [-s, 0, 0]); k.wall([s * 0.7, R], [s * 0.7, inner(0) * 0.9], 2.2); } k.sign(site.sub?.match(/\d{4}/)?.[0] || '', 0, 2.72, R + 0.22, 0, 1.4, 0.4, { ink: '#3a3128' }); }
  k.lathe(0, 0, [[at(F - 1.6), F - 1.6], [at(F) + 0.25, F - 1], [at(F) + 0.45, F - 0.7], [G - 0.3, F - 0.25], [G, F - 0.2], [G, F]], n, L.dark || L.wall, L.kind === K.BRICK ? K.BRICK : K.STONE); if (!far) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.bar(Math.cos(a) * (at(F) + 0.7), Math.sin(a) * (at(F) + 0.7), 1.5, 0.26, a, F - 1.15, F - 0.22, L.top, K.METAL, { under: true }); }
  k.flat(circle(0, 0, G, n), F + 0.01, '#6a6c6e', K.METAL, 1, far ? [] : [circle(1.1, 0, 0.62, 10)]); yield;
  // the lantern: a low drum, the glass, a roof like a helmet
  const lr = Math.max(1.35, r1 * 0.66), g0 = F + 1.25, g1 = g0 + Math.max(1.9, H * 0.052), dome = g1 + lr * 0.95; if (far) { k.cone(0, 0, lr, lr, F, g0, 10, L.lamp); k.glow = 0.9; k.cone(0, 0, lr * 0.96, lr * 0.96, g0, g1, 10, '#ffe9b8', K.LAMP); k.glow = 0; k.cone(0, 0, lr * 1.2, 0.2, g1, dome, 10, L.top); return; }
  const deca = (r) => circle(0, 0, r, 10, 0), way = 2; k.prism(deca(lr), F, g0, L.lamp, K.METAL, { roof: null, skip: (i) => i === way }); k.band(deca(lr), g0 - 0.1, g0, 0.1, L.lamp, K.METAL, { hollow: true });
  for (let i = 0; i < 10; i++) { const a = deca(lr)[i], b = deca(lr)[(i + 1) % 10]; k.rod([a[0], g0, a[1]], [a[0], g1, a[1]], 0.045, L.lamp, 5); for (const q of [0.33, 0.66]) k.rod([a[0], mix(g0, g1, q), a[1]], [b[0], mix(g0, g1, q), b[1]], 0.022, L.lamp, 4); }
  k.lathe(0, 0, [[lr * 1.22, g1 - 0.12], [lr * 1.22, g1], [lr * 1.02, g1 + 0.16], [lr * 0.82, g1 + lr * 0.45], [lr * 0.45, g1 + lr * 0.78], [0.16, dome], [0.2, dome + 0.12], [0.32, dome + 0.34], [0.2, dome + 0.58], [0.03, dome + 0.66]], 20, L.top, K.METAL); k.flat(circle(0, 0, lr * 1.22, 20), g1 - 0.12, '#caccca', K.METAL, -1); k.rod([0, dome + 0.6, 0], [0, dome + 2.4, 0], 0.025, '#b9923a', 4);
  // the lens: rings of glass round a lamp, turning, with an eye on each side
  k.lathe(0, 0, [[0.4, F], [0.34, F + 0.3], [0.34, g0 + 0.1], [0.62, g0 + 0.16]], 12, '#8c7a3a', K.METAL);
  k.part((p) => { const lh = g1 - g0 - 0.55, R = lr * 0.52; p.glow = 1; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, eye = i % 4 === 0; p.at(Math.sin(a) * R, Math.cos(a) * R, a, () => { p.box(0, 0, R * 0.72, 0.05, 0, lh, eye ? '#fff7dc' : '#cfe0d6', eye ? K.LAMP : K.GLASS); for (let q = 0; q <= 5; q++) p.box(0, 0.04, R * 0.76, 0.05, lh * q / 5 - 0.02, lh * q / 5 + 0.02, '#8c7a3a', K.METAL); }); } }, { pose: (i, m, t) => m.makeRotationY(t * 0.42).setPosition(0, g0 + 0.22, 0) });
  // rails round the gallery and the two rings it hangs from
  const N = 24; for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, r = G - 0.12, p = (t, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; for (const y of [0.38, 0.74, 1.1]) k.rod(p(a, F + y), p(b, F + y), y > 1 ? 0.035 : 0.018, L.top, 5); k.rod(p(a, F), p(a, F + 1.12), 0.028, L.top, 5); k.rail([p(a, 0)[0], p(a, 0)[2]], [p(b, 0)[0], p(b, 0)[2]], F); }
  yield;
  // ---- inside: iron steps round a pole all the way up ----
  k.enter(0.5); k.glow = 0.16; const pitch = 3, turnsUp = F / pitch, R = (y) => inner(Math.min(y, F - 1)), S = 18, steps = Math.floor(turnsUp * S), start = Math.PI * 0.86, c0 = '#e3dfd3';
  { const rows_ = []; for (let i = 0; i <= 14; i++) { const y = mix(0, F - 0.15, i / 14), r = R(y); rows_.push(Array.from({ length: 28 }, (_, j) => [Math.cos(j / 28 * TAU) * r, y, Math.sin(j / 28 * TAU) * r])); } const south = (j) => { const a = (j + 0.5) / 28 * TAU; return Math.abs(a - Math.PI / 2) < 0.24; }; for (let i = 1; i < rows_.length; i++) for (let j = 0; j < 28; j++) { if (i === 1 && south(j)) continue; const q = (j + 1) % 28, g = (p) => { const l = Math.hypot(p[0], p[2]); return [-p[0] / l, 0, -p[2] / l]; }, ps = [rows_[i - 1][j], rows_[i - 1][q], rows_[i][q], rows_[i][j]]; k.poly(ps, c0, K.PAINTED, g(ps[0]), [[j * 0.7, ps[0][1]], [j * 0.7 + 0.7, ps[0][1]], [j * 0.7 + 0.7, ps[2][1]], [j * 0.7, ps[2][1]]], ps.map(g)); } }
  k.flat(circle(0, 0, R(0), 28), 0.1, '#5b5d60', K.PAVERS); k.rod([0, 0, 0], [0, F - 0.1, 0], 0.13, '#5a6267', 10, K.PLAIN);
  for (let i = 0; i < steps; i++) { const a = start + i / S * TAU, y = (i + 1) * F / steps, r = R(y) - 0.02, b = a + TAU / S * 1.12, p = (t, q, h) => [Math.cos(t) * q, h, Math.sin(t) * q], ps = [p(a, 0.12, y), p(a, r, y), p(b, r, y), p(b, 0.12, y)]; k.poly(ps, '#7d858a', K.METAL, [0, 1, 0]); k.poly(ps.map(([x, h, z]) => [x, h - 0.04, z]), '#6d757a', K.PLAIN, [0, -1, 0]); k.quad(ps[0], ps[1], [ps[1][0], y - 0.05, ps[1][2]], [ps[0][0], y - 0.05, ps[0][2]], '#a3abaf', K.PLAIN, [Math.sin(a), 0, -Math.cos(a)]); if (i % 2 === 0) { const g = p(b - 0.05, 0.42, y); k.rod(g, [g[0], y + 0.95, g[2]], 0.014, '#2d3134', 4); const o = p(b - 0.05 + TAU / S * 2, 0.42, y + 2 * F / steps); if (i < steps - 2) k.rod([g[0], y + 0.95, g[2]], [o[0], o[1] + 0.95, o[2]], 0.02, '#2d3134', 5); } }
  // a window at every turn
  for (let q = 1; q < turnsUp - 0.6; q++) { const a = start + q * 2.4, y = q * pitch + 1; k.at(Math.sin(a) * (inner(y) - 0.02), Math.cos(a) * (inner(y) - 0.02), a + Math.PI, () => { k.glow = 0.2; k.box(0, 0, 0.7, 0.05, y, y + 1.3, '#cfe3ee', K.LAMP); k.glow = 0; k.box(0, 0.03, 0.05, 0.05, y, y + 1.3, '#d8d2c4', K.PLAIN); }); }
  const rise = F / steps * S / TAU; k.floor(-r0, r0, -r0, r0, (u, v, y) => { const r = Math.hypot(u, v); if (r > R(y ?? 0) + 0.2) return null; let a = Math.atan2(v, u) - start; a = ((a % TAU) + TAU) % TAU; let best = null; for (let t = 0; t * TAU * rise < F; t++) { const h = (a + t * TAU) * rise + F / steps; if (h > F) break; if (y == null || h <= y + 0.8) best = h; } return best; });
  k.glow = 0; k.leave();
  // outside again: the windows, the gallery's floor and what stops him
  for (let q = 1; q < turnsUp - 0.6; q++) { const a = start + q * 2.4, y = q * pitch + 1; k.at(Math.sin(a) * (at(y) - 0.06), Math.cos(a) * (at(y) - 0.06), a, () => { k.box(0, 0.05, 1.05, 0.26, y - 0.16, y, foot, K.STONE); k.box(0, 0.04, 0.74, 0.14, y, y + 1.3, '#37444c', K.GLASS); k.box(0, 0.06, 1.05, 0.26, y + 1.3, y + 1.5, foot, K.STONE); k.box(0, 0.12, 0.05, 0.05, y, y + 1.3, '#efeadc', K.PLAIN); }); }
  k.floor(-G, G, -G, G, (u, v) => { const r = Math.hypot(u, v); return r < G + 0.1 && r > lr * 0.2 ? F + 0.02 : null; });
  const ring = (r, m) => circle(0, 0, r, m, Math.PI / 2 + Math.PI / m); k.solid(ring(r0 * 0.94, 24), F - 0.6, (i) => i === 23 || i === 0 || i === 22); k.solid(oct(r0 * 1.14 + 0.5), base, (i) => i === 1); k.solid(circle(0, 0, lr, 10), g1, (i) => i === 2);
  yield;
  // the keeper's house and the board at the gate
  const side = k.w / 2 - Math.max(12, k.w * 0.2); k.at(-side, -k.d * 0.08, 0, () => house(k, { w: 12, d: 9, floors: H > 45 ? 2 : 1, wall: site.kind === 'white' ? '#efece2' : site.kind === 'red' ? '#a04a36' : '#a9523c', kind: site.kind === 'white' ? K.CLAP : K.BRICK, roof: '#6d3a30', porch: 2.4, shutters: '#33513f' }));
  nameboard(k, k.w * 0.2, k.d / 2 - 6, site.name, { sub: site.sub || '', brick: '#d8d2c2' }); k.item('flagpole', side * 0.75, k.d * 0.12, 0); for (const s of [-1, 1]) { k.item('bench', s * (r0 + 5), r0 + 8, s > 0 ? -0.6 : 0.6); k.item('lamppost', s * 4, k.d / 2 - 5, 0); k.item('palmetto', s * (r0 * 1.2 + 3), -2, 0); k.item('shrub', s * (r0 * 1.2 + 2.4), 2, 0); } k.item('cannon', side * 0.6, -k.d * 0.22, 2.4); k.item('infokiosk', -7, k.d / 2 - 12, 0);
  const w = k.w / 2 - 3, d = k.d / 2 - 2.5; fence(k, [[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]], { kind: 'picket', wide: 2.4, gap: (u, v) => v > d - 1 && Math.abs(u) < 5 });
  k.stroll([0, k.d / 2], [0, r0 + 3], [-side, k.d * 0.22]);
}
