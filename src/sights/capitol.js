// A state capitol: a long building of cut stone, a portico of great columns in
// front, and over the middle a drum ringed with columns that carries the dome.
// `dome`: 'gold' is Georgia's, leaf from its own hills. The lobby under it is open
// to whoever walks in. It looks west, as Georgia's does.
import { K, TAU, mix, rect, circle, grow } from './kit.js';

const STONE = '#cdb98f', PALE = '#dcc9a0', TRIM = '#e8d9b6', DARK = '#8f7f5e', L = 82, D = 50, H = 23;       // the building: north to south, east to west, to its cornice

export function* capitolBuilding(k, { gold = '#d9a531', figure = '#d9b15a' } = {}) {
  const { far } = k, name = k.site.letters || '';
  // a wall with windows as the stone ones have them, over a rough ground floor
  const block = (ring, top, skip = null) => {
    k.glow = 0.05; k.prism(ring, 0, 5.6, STONE, K.RUSTIC, { roof: null, skip });
    k.glow = 0.12; k.prism(ring, 5.6, top - 2.6, PALE, K.TALLWIN, { roof: null });
    if (!far) { k.band(ring, 5.4, 5.9, 0.35, TRIM, K.STONE); k.band(ring, 14.6, 15, 0.22, TRIM, K.STONE); }
    k.prism(grow(ring, 0.25), top - 2.6, top - 1.1, TRIM, K.STONE, { roof: null }); k.band(ring, top - 1.1, top, 1.15, TRIM, K.STONE);
    if (!far) { const out = grow(ring, 0.95); out.forEach((a, i) => { const b = out[(i + 1) % out.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 0.9); for (let q = 0; q < n; q++) { const t = (q + 0.5) / n; k.bar(mix(a[0], b[0], t), mix(a[1], b[1], t), 0.4, 0.4, 0, top - 1.45, top - 1.1, TRIM, K.STONE); } }); }
    k.prism(ring, top, top + 1.5, PALE, K.STONE, { roof: '#7d7a70', roofKind: K.TAR });
  };
  const door = !far;
  // the long body, the wings at its ends standing forward
  for (const s of [-1, 1]) block(rect(0, s * (L / 4 + 6.75), D * 0.72, L / 2 - 13.5), H);
  for (const s of [-1, 1]) block(rect(0, s * (L / 2 - 9), D, 18), H);
  // the middle, deeper, with the porticos west and east
  const mid = rect(0, 0, D + 6, 27);
  k.prism(mid, 5.6, H + 1.4, PALE, K.TALLWIN, { roof: null }); k.prism(mid, 0, 5.6, STONE, K.RUSTIC, { roof: null, skip: (i) => door && (i === 1 || i === 3) });
  // the ground floor's front and back, each with three doorways
  if (door) for (const s of [-1, 1]) for (const [v0, v1] of [[-13.5, -6.6], [-4.4, -1.1], [1.1, 4.4], [6.6, 13.5]]) k.quad([s * (D / 2 + 3), 0, v0], [s * (D / 2 + 3), 0, v1], [s * (D / 2 + 3), 5.6, v1], [s * (D / 2 + 3), 5.6, v0], STONE, K.RUSTIC, [s, 0, 0]);
  if (door) for (const s of [-1, 1]) for (const v of [-5.5, 0, 5.5]) k.box(s * (D / 2 + 3), v, 0.5, 2.3, 4.1, 5.6, TRIM, K.STONE);
  k.band(mid, H + 0.2, H + 1.4, 1.1, TRIM, K.STONE); k.flat(mid, H + 1.4, '#7d7a70', K.TAR);
  yield;
  for (const s of [-1, 1]) {
    const u = s * (D / 2 + 3), out = s * 8.2, px = (o) => u + s * o;
    // a base of arches, six great columns with leaves at their heads, a gable with figures
    k.box(px(4.1), 0, 8.2, 25, far ? 0 : 4.9, 5.6, TRIM, K.STONE, { under: true });
    for (let i = 0; i < 6; i++) {
      const v = (i - 2.5) * 4.6; if (!far) { k.box(px(7.2), v, 1.9, 1.9, 0, 4.9, STONE, K.RUSTIC); k.post(px(7.2), v, 1.1, 5); }
      k.box(px(7), v, 2.1, 2.1, 5.6, 6.2, TRIM, K.STONE);
      const line = [[0.92, 6.2], [0.98, 6.4], [0.86, 6.7], [0.85, 11], [0.72, 19.2]]; if (far) k.cone(px(7), v, 0.85, 0.72, 6.2, 20.8, 7, PALE, K.STONE); else { k.lathe(px(7), v, line, 18, PALE, K.STONE); for (let q = 0; q < 10; q++) { const t = q / 10 * TAU; k.sheet([[px(7) + Math.cos(t - 0.25) * 0.74, 19.2, v + Math.sin(t - 0.25) * 0.74], [px(7) + Math.cos(t + 0.25) * 0.74, 19.2, v + Math.sin(t + 0.25) * 0.74], [px(7) + Math.cos(t + 0.16) * 1.16, 20.5, v + Math.sin(t + 0.16) * 1.16], [px(7) + Math.cos(t - 0.16) * 1.16, 20.5, v + Math.sin(t - 0.16) * 1.16]], PALE, K.STONE); } k.cone(px(7), v, 0.76, 1, 19.2, 20.5, 14, DARK, K.STONE); }
      k.box(px(7), v, 2.3, 2.3, 20.5, 20.9, TRIM, K.STONE);
    }
    k.box(px(4.4), 0, 8.8, 25.6, 20.9, 23.6, TRIM, K.STONE, { under: true }); k.box(px(4.6), 0, 10, 26.8, 23.6, 24.4, TRIM, K.STONE, { under: true });
    k.tri([px(9.3), 24.4, -12.7], [px(9.3), 24.4, 12.7], [px(9.3), 30, 0], PALE, K.STONE, [s, 0, 0]);
    for (const w of [-1, 1]) { k.quad([px(-1), 24.4, w * 13.4], [px(9.8), 24.4, w * 13.4], [px(9.8), 30.5, 0], [px(-1), 30.5, 0], '#8c8a80', K.SEAM, [0, 1, w * 0.3]); if (!far) { k.quad([px(9.8), 24.4, w * 13.4], [px(9.8), 30.5, 0], [px(9.8), 29.8, 0], [px(9.8), 23.8, w * 12.6], TRIM, K.STONE, [s, 0, 0]); } }
    if (!far) for (let q = -4; q <= 4; q++) { const h = 3.6 - Math.abs(q) * 0.72, v = q * 2.1; k.cone(px(9.55), v, 0.42, 0.26, 24.6, 24.6 + h * 0.72, 7, TRIM, K.STONE); k.cone(px(9.55), v, 0.2, 0.17, 24.6 + h * 0.72, 24.6 + h, 7, TRIM, K.STONE); }
    if (name || !far) k.letters(s < 0 ? 'STATE CAPITOL' : 'WISDOM JUSTICE MODERATION', px(8.85), 21.5, 0, s * Math.PI / 2, 1.3, '#5b5344', { deep: 0.08, kind: K.PLAIN });
    // the steps up to the doors, and lamps beside them
    if (!far) { for (const w of [-1, 1]) { k.box(px(11.5), w * 11.5, 6, 2, 0, 1.6, STONE, K.STONE); k.solid(rect(px(11.5), w * 11.5, 6, 2), 1.6); k.item('roadlamp', px(15.5), w * 11.5, s * Math.PI / 2); } }
  }
  // the light on the stone after dark comes from the lawn
  yield;

  // the square base, the drum and its ring of columns
  k.glow = 0.3;
  const eight = (r) => circle(0, 0, r, 8, TAU / 16);
  k.prism(rect(0, 0, 25, 25), H + 1.4, 30.5, PALE, K.ASHLAR, { roof: '#8c8a80' }); k.band(rect(0, 0, 25, 25), 29.8, 30.6, 0.6, TRIM, K.STONE);
  k.prism(eight(12.2), 30.5, 34, TRIM, K.STONE, { roof: PALE });
  k.prism(circle(0, 0, 9, far ? 16 : 40), 34, 45.5, PALE, K.TALLWIN, { roof: null, soft: true });
  for (let i = 0; i < 20; i++) { const t = (Math.floor(i / 2) + (i % 2 ? 0.17 : -0.17) + 0.5) / 10 * TAU, u = Math.cos(t) * 10.9, v = Math.sin(t) * 10.9; k.cone(u, v, 0.55, 0.46, 34.5, 43.4, far ? 5 : 12, TRIM, K.STONE); if (!far) { k.cone(u, v, 0.48, 0.74, 43.4, 44.2, 10, TRIM, K.STONE); k.bar(u, v, 1.4, 1.4, t, 34, 34.5, TRIM, K.STONE); } }
  k.lathe(0, 0, [[11.6, 44.2], [11.9, 44.4], [11.9, 45.3], [12.6, 45.7], [12.6, 46.3], [9.7, 46.5], [9.5, 46.7]], far ? 16 : 40, TRIM, K.STONE);
  k.lathe(0, 0, [[9.5, 46.7], [9.5, 49.6], [9.9, 49.9], [9.9, 50.4], [9.1, 50.5]], far ? 16 : 40, PALE, K.STONE);
  yield;
  // the dome: thirty two ribs over leaf that never tarnishes
  k.glow = 0.5;
  const shell = Array.from({ length: far ? 7 : 15 }, (_, i, { length } = { length: far ? 7 : 15 }) => { const t = i / (length - 1) * 1.36; return [9.2 * Math.cos(t) ** 0.92 + 0.35, 50.5 + 11.4 * Math.sin(t)]; });
  k.lathe(0, 0, shell, far ? 18 : 64, gold, K.GOLD);
  if (!far) for (let q = 0; q < 32; q++) { const t = q / 32 * TAU; for (let i = 1; i < shell.length; i++) k.rod([Math.cos(t) * shell[i - 1][0], shell[i - 1][1], Math.sin(t) * shell[i - 1][0]], [Math.cos(t) * shell[i][0], shell[i][1], Math.sin(t) * shell[i][0]], 0.13, gold, 4, K.GOLD, 0.13); }
  // the lantern, its columns, and Miss Freedom with her torch and sword
  const top = shell.at(-1)[1];
  k.lathe(0, 0, [[2.9, top - 0.3], [3, top + 0.4], [2.3, top + 0.6], [2.2, top + 1]], far ? 10 : 24, TRIM, K.STONE); k.cone(0, 0, 1.35, 1.35, top + 1, top + 4.6, far ? 8 : 16, '#fff0cc', K.LAMP);
  if (!far) for (let q = 0; q < 8; q++) { const t = q / 8 * TAU; k.cone(Math.cos(t) * 1.8, Math.sin(t) * 1.8, 0.2, 0.17, top + 1, top + 4.6, 8, TRIM, K.STONE); }
  k.lathe(0, 0, [[2.4, top + 4.6], [2.4, top + 5], [1.9, top + 5.2], [1.6, top + 6], [0.9, top + 6.9], [0.6, top + 7.2]], far ? 10 : 24, gold, K.GOLD);
  const f = top + 7.2; k.lathe(0, 0, [[0.55, f], [0.62, f + 0.3], [0.42, f + 1.5], [0.32, f + 2.3], [0.44, f + 2.9], [0.4, f + 3.5], [0.14, f + 3.75], [0.24, f + 4], [0.22, f + 4.3], [0.04, f + 4.45]], 10, figure, K.PANEL); k.rod([0, f + 3.4, 0.3], [0, f + 5.1, 0.62], 0.1, figure, 6); k.cone(0, 0.64, 0.1, 0.22, f + 5.1, f + 5.5, 7, '#ffdf9a', K.LAMP); k.rod([0, f + 3.3, -0.4], [0, f + 1.1, -0.85], 0.08, figure, 6);
  k.glow = 0;
  if (far) return;

  // ---- the hall under the dome: marble floors, galleries round the well, stairs ----
  k.enter(0.42); yield;
  const w = D / 2 + 3, white = '#d9d5ca';
  k.flat(rect(0, 0, w * 2 - 0.4, 27), 0.08, '#bdb7a8', K.TILES); k.flat(circle(0, 0, 6, 40), 0.1, '#7d3f38', K.STONE); k.flat(circle(0, 0, 5.2, 40), 0.115, '#d6cfbf', K.STONE); k.flat(circle(0, 0, 3.1, 8), 0.13, '#2e3c5c', K.STONE); k.flat(circle(0, 0, 2.5, 40), 0.145, gold, K.GOLD);
  for (const s of [-1, 1]) { k.quad([-w + 0.3, 0, s * 13.2], [w - 0.3, 0, s * 13.2], [w - 0.3, 13, s * 13.2], [-w + 0.3, 13, s * 13.2], white, K.ASHLAR, [0, 0, -s]); for (const e of [-1, 1]) { for (const [v0, v1] of [[-13.5, -6.6], [-4.4, -1.1], [1.1, 4.4], [6.6, 13.5]]) if (s > 0) k.quad([e * (w - 0.3), 0, v0], [e * (w - 0.3), 0, v1], [e * (w - 0.3), 5.6, v1], [e * (w - 0.3), 5.6, v0], white, K.ASHLAR, [-e, 0, 0]); if (s > 0) k.quad([e * (w - 0.3), 5.6, -13.4], [e * (w - 0.3), 5.6, 13.4], [e * (w - 0.3), 13, 13.4], [e * (w - 0.3), 13, -13.4], white, K.ASHLAR, [-e, 0, 0]); } }
  // galleries: a floor at six metres with the well through it
  const well = circle(0, 0, 7.4, 40), up = rect(0, 0, w * 2 - 0.6, 26.4);
  k.flat(up, 5.7, white, K.PLAIN, -1, [well]); k.flat(up, 6, '#bdb7a8', K.TILES, 1, [well]); k.flat(up, 13, white, K.PLAIN, -1, [well]);
  k.lathe(0, 0, [[7.4, 13], [7.4, 32]], 40, white, K.ASHLAR); k.skin([13, 22, 30].map((y, i) => circle(0, 0, [7.4, 7.2, 6.6][i], 40).map(([a, b]) => [a, y, b])), white, K.TALLWIN, { closed: true, toward: [0, 20, 0], inward: true });
  k.skin(Array.from({ length: 8 }, (_, i) => circle(0, 0, 6.6 * Math.cos(i / 7 * 1.5), 40).map(([a, b]) => [a, 30 + 6 * Math.sin(i / 7 * 1.5), b])), '#8fa9b8', K.PLAIN, { closed: true, toward: [0, 30, 0], inward: true }); k.lathe(0, 0, [[7.38, 12.4], [7.1, 12.8], [7.1, 13.3], [7.38, 13.5]].reverse(), 40, gold, K.GOLD);
  for (const y of [0, 6]) for (let q = 0; q < 12; q++) { const t = (q + 0.5) / 12 * TAU, u = Math.cos(t) * 8.3, v = Math.sin(t) * 8.3; k.lathe(u, v, [[0.52, y], [0.52, y + 0.3], [0.38, y + 0.45], [0.33, y + 5], [0.5, y + 5.4], [0.5, y + 5.7]], 14, '#b9a58c', K.STONE); if (!y) k.post(u, v, 0.5, 5.6); }
  for (let q = 0; q < 40; q++) { const [a, b] = well[q], [c, d] = well[(q + 1) % 40]; k.beam([a, 7.05, b], [c, 7.05, d], 0.14, 0.1, '#6b4a2b', K.PLAIN); k.rod([a, 6, b], [a, 6.95, b], 0.04, gold, 5, K.GOLD); }
  for (const s of [-1, 1]) { k.steps(s * 11, 9.4, s * 22, 9.4, 3.4, 0, 6, white, K.STONE); k.cone(0, 0, 0.02, 0.02, 14, 20, 4, gold, K.GOLD); for (const v of [-4, 4]) { k.item('bust', s * 18, v, -s * Math.PI / 2, { seed: (v > 0 ? 1 : 0) + (s > 0 ? 2 : 0), far: true, k: 1.15 }); k.item('bust', s * 21.6, v * 2.7, v > 0 ? Math.PI : 0, { seed: 3 + (v > 0 ? 1 : 0), far: true, k: 1.15 }); } }
  for (let q = 0; q < 6; q++) { const t = q / 6 * TAU; k.cone(Math.cos(t) * 1.3, Math.sin(t) * 1.3, 0.16, 0.16, 12.2, 12.8, 8, '#ffe7b4', K.LAMP); } k.lathe(0, 0, [[1.5, 12.1], [1.6, 12.2], [0.2, 13.4], [0.05, 18]], 20, gold, K.GOLD);
  k.floors.push({ u0: -w, u1: w, v0: -13.2, v1: 13.2, at: (u, v, y) => (y > 4.6 && Math.hypot(u, v) > 7.4 && !(Math.abs(u) > 11 && Math.abs(u) < 21.6 && v > 7.7 && v < 11.1) ? 6 : null) });
  for (const [[a, b], [c, d]] of [[[-w, -13.4], [w, -13.4]], [[-w, 13.4], [w, 13.4]]]) k.wall([a, b], [c, d], 24);
  for (const e of [-1, 1]) for (const [v0, v1] of [[-13.5, -6.6], [-4.4, -1.1], [1.1, 4.4], [6.6, 13.5]]) k.wall([e * w, v0], [e * w, v1], 24);
  for (const s of [-1, 1]) { k.solid(rect(0, s * (L / 2 - 9), D, 18), 24); k.solid(rect(0, s * 23, D * 0.72, 19), 24); }
  // flags of every county, glass cases, benches, a desk to ask at, a guard's gate inside each door
  for (const s of [-1, 1]) { for (const e of [-1, 1]) { k.item('flagstand', s * 5.6, e * 11.9, e > 0 ? Math.PI : 0, { words: '3', far: true, seed: 1 }); k.item('showcase', s * 13, e * 12.4, e > 0 ? Math.PI : 0, { words: '2 0.7', seed: e + 2 }); k.item('pew', s * 24, e * 12.6, e > 0 ? Math.PI : 0, { words: '2.6', seed: 2 }); k.item('ropeposts', s * 2.4, e * 6.9, 0, { words: '3' }); } if (w > 24) k.item('security', s * (w - 6), 2.2 * s, s * Math.PI / 2, { far: true }); k.item('indoorpalm', s * (w - 3), 11, 0, { words: '3.4', far: true, seed: 1 }); k.item('indoorpalm', s * (w - 3), -11, 0, { words: '3', far: true, seed: 2 }); }
  k.item('infodesk', 11.4, -6, 0, { far: true }); k.item('leaflets', 13.6, -8, 0, {});
  k.leave(); yield;
}

export default function* capitol(k) {
  k.grounds();
  yield* capitolBuilding(k);
  if (k.far) return;
  // the grounds: governors in bronze, benches under the oaks, flags
  for (const s of [-1, 1]) { k.item('statue', s * 46, -20, s * Math.PI / 2, { seed: 4 + s }); k.item('statue', s * 46, 20, s * Math.PI / 2, { seed: 9 + s }); for (let q = 0; q < 4; q++) { k.item('bench', s * (58 + q * 11), 7, Math.PI); k.item('bench', s * (58 + q * 11), -7, 0); } k.item('flagpole', s * 52, 10, 0); k.item('flagpole', s * 52, -10, 0); }
  for (const u of [-80, -60, 60, 80]) for (const v of [-6.4, 6.4]) k.item('roadlamp', u, v, v > 0 ? Math.PI : 0);
}
