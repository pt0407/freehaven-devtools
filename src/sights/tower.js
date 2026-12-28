// The tall ones a skyline is known by. `kind` says which:
//   spire    dark granite turned on its corner, under a pyramid of gilded steel
//   round    a cylinder of bronze glass with a lift up its outside
//   pyramid  pink granite with cut corners and a copper roof, lit up at night
//   crowns   a pair in white, one with a square crown and one with a round one
// Each has a lobby that can be walked into.
import { K, TAU, mix, rect, circle, grow, spin } from './kit.js';
import { lounge } from './fit.js';

const KINDS = { spire, round, pyramid, crowns };
export default function* tower(k) { yield* (KINDS[k.site.kind] || spire)(k); }

// a wall of glass between piers that run its whole height
function shaft(k, ring, y0, y1, { glass, pier, gap = 3, wide = 0.9, proud = 0.55, kind = K.ASHLAR, skip = null, roof = pier }) {
  k.prism(ring, y0, y1, glass, K.GLASS, { roof, roofKind: K.TAR, skip });
  const g = k.far ? gap * 4 : gap, w = k.far ? wide * 3 : wide;
  ring.forEach((a, i) => {
    if (skip?.(i)) return;
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / g)), e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o = [e[1], -e[0]], c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]), s = (a[0] - c[0]) * o[0] + (a[1] - c[1]) * o[1] > 0 ? 1 : -1;
    for (let q = 0; q <= n; q++) {
      const t = q / n * l, x = a[0] + e[0] * t, z = a[1] + e[1] * t, ox = o[0] * proud * s, oz = o[1] * proud * s, h = w / 2, p = (d, k1) => [x + e[0] * d + ox * k1, z + e[1] * d + oz * k1];
      const f = [p(-h, 1), p(h, 1)], r = [p(-h, 0), p(h, 0)], face = (m, m2, out) => k.quad([m[0], y0, m[1]], [m2[0], y0, m2[1]], [m2[0], y1, m2[1]], [m[0], y1, m[1]], pier, kind, out, [[t - h, y0], [t + h, y0], [t + h, y1], [t - h, y1]]);
      face(f[0], f[1], [ox, 0, oz]); if (!k.far) { face(r[0], f[0], [-e[0], 0, -e[1]]); face(f[1], r[1], [e[0], 0, e[1]]); k.quad([f[0][0], y1, f[0][1]], [f[1][0], y1, f[1][1]], [r[1][0], y1, r[1][1]], [r[0][0], y1, r[0][1]], pier, kind, [0, 1, 0]); }
    }
  });
}

// the ground floor, seen into and walked into: a stone floor, the core with its lift doors, a desk
function lobby(k, half, high, { stone = '#c9b9a4', wood = '#6d4a30', turn = 0, u = 0, v = 0, name = k.site.name, across = 14 } = {}) {
  const sq = (r) => spin(rect(u, v, r * 2, r * 2), turn, u, v), at = (x, z) => { const c = Math.cos(turn), s = Math.sin(turn); return [u + x * c - z * s, v + x * s + z * c]; }, core = half * 0.46;
  k.enter(0.5);
  k.flat(sq(half - 0.2), 0.07, stone, K.TILES); k.flat(sq(half - 0.2), high, '#e8e4da', K.PLAIN, -1);
  k.prism(sq(core), 0, high, wood, K.PANEL, { roof: null }); k.solid(sq(core), high);
  for (const s of [-1, 1]) { const p = at(0, s * (core + 0.03)); k.item('liftdoors', p[0], p[1], -turn + (s > 0 ? 0 : Math.PI), { words: `${Math.max(2, Math.floor(core * 2 / 2.1) - 1)}`, far: true, seed: Math.round(half) % 4 }); }
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.max(Math.abs(a), Math.abs(b)) === 2) { const p = at(a * half * 0.36, b * half * 0.36); k.bar(p[0], p[1], half * 0.16, half * 0.16, turn, high - 0.14, high - 0.06, '#fff0d2', K.LAMP); }
  const d = at(0, half * 0.68); k.item('reception', d[0], d[1], -turn, { words: '6', far: true, seed: Math.round(half) % 5 });
  // gates to the lifts either side of it, sofas in the corners, something green and something odd
  for (const s of [-1, 1]) { const g = at(s * (core * 0.5 + 3.6), core + 2.6), c = at(s * half * 0.62, half * 0.62), e = at(s * half * 0.62, -half * 0.62), t = at(s * (half * 0.84), 0), wl = at(s * (core + 0.08), 0); if (half > 13) k.item('badgegates', g[0], g[1], -turn, { words: half > 17 ? '4' : '3', far: true, seed: 1 }); lounge(k, c[0], c[1], -turn + (half > 17 ? s * 0.4 : 0), { y: 0.07, seed: 2 + s, far: true, green: half > 17 ? 'greentub' : '' }); if (half > 14) lounge(k, e[0], e[1], -turn, { y: 0.07, seed: 3 + s }); k.item('indoorpalm', t[0], t[1], 0, { words: '4.4', far: true, seed: s + 1 }); k.item('greenwall', wl[0], wl[1], -turn + s * Math.PI / 2, { words: '4 3', y: 0.4, far: true, seed: 1 }); }
  { const o = at(half * 0.36, half * 0.84), w = at(-half * 0.36, half * 0.84); k.item('sculpture', o[0], o[1], 0.4, { words: `${Math.min(4.6, high * 0.5).toFixed(1)}`, far: true, seed: Math.round(half * 3) % 7 }); k.item('totem', w[0], w[1], -turn, { words: 'DIRECTORY', far: true }); }
  const n = at(0, core + 0.1); k.sign(name, n[0], high * 0.62, n[1], -turn, across, 1.1, { ink: '#f2e3bd', lit: 0.9, day: 0.5 });
  k.leave();
}
// a glass ground floor with a way in at the middle of its `open` sides; the walls that go with it
function base(k, ring, high, glass, open, wide = 5) {
  const n = ring.length;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = ring.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]), out = [(a[0] + b[0]) / 2 - c[0], 0, (a[1] + b[1]) / 2 - c[1]], at = (t) => [mix(a[0], b[0], t / l), mix(a[1], b[1], t / l)], pane = (t0, t1, y0) => { const p = at(t0), q = at(t1); k.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], high, q[1]], [p[0], high, p[1]], glass, K.GLASS, out, [[t0, y0], [t1, y0], [t1, high], [t0, high]]); };
    if (!k.far && open(i)) { const m = l / 2; pane(0, m - wide / 2, 0); pane(m + wide / 2, l, 0); pane(m - wide / 2, m + wide / 2, 3.2); k.wall(a, at(m - wide / 2), high); k.wall(at(m + wide / 2), b, high); for (const s of [-1, 1]) { const p = at(m + s * wide / 2); k.box(p[0], p[1], 0.24, 0.24, 0, 3.3, '#b99a5e', K.METAL); } } else { pane(0, l, 0); if (!k.far) k.wall(a, b, high); }
  });
}
// planters, benches, a name at the kerb
function plaza(k, { name = k.site.name, ink = '#e9dcc0', stone = '#6b5f55' } = {}) {
  const v = k.d / 2 - 7, W = k.letters(name, 0, 0.55, v + 0.46, 0, 0.6, ink, { deep: 0.06 }) + 1.6; k.box(0, v, W, 0.9, 0, 1.5, stone, K.STONE); k.solid(rect(0, v, W, 0.9), 1.5);
  for (const s of [-1, 1]) { for (let q = 0; q < 3; q++) { k.item('planterbox', s * (14 + q * 9), v, 0); k.item('bench', s * (18.5 + q * 9), v - 1, Math.PI); } k.item('roadlamp', s * 45, v, 0); k.item('roadlamp', s * 45, -v, Math.PI); k.item('litterbin', s * 41, v, 0); }
}

function* spire(k) {
  const { far } = k, stone = '#5f4038', glass = '#3d2f2c', q = TAU / 8, sq = (h) => spin(rect(0, 0, h * 2, h * 2), q), notch = (h, c) => spin([[-h + c, -h], [h - c, -h], [h - c, -h + c], [h, -h + c], [h, h - c], [h - c, h - c], [h - c, h], [-h + c, h], [-h + c, h - c], [-h, h - c], [-h, -h + c], [-h + c, -h + c]], q);
  k.grounds();
  base(k, sq(20.5), 9, '#4a3b36', (i) => i === 1 || i === 2 || i === 0 || i === 3);
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (const e of [0, 1]) { const [p] = [spin([[s * (e ? 23.4 : 15), t * (e ? 15 : 23.4)]], q)[0]]; k.bar(p[0], p[1], 3, 3, q, 0, 9, stone, K.ASHLAR); if (!far) k.post(p[0], p[1], 1.9, 9); }
  const body = notch(24, 5); k.flat(body, 9, stone, K.ASHLAR, -1); shaft(k, body, 9, 214, { glass, pier: stone, gap: 2.9, wide: 1.25, proud: 0.5 }); yield;
  shaft(k, notch(21.5, 6), 214, 226, { glass, pier: stone, gap: 2.9, wide: 1.25 }); shaft(k, notch(18.8, 6), 226, 236, { glass, pier: stone, gap: 2.9, wide: 1.25 });
  if (!far) { k.band(body, 8.6, 10.2, 0.8, stone, K.ASHLAR); k.band(body, 212.6, 214.6, 0.7, stone, K.ASHLAR); }
  // the pyramid: open bars in gold leaf, rising in steps to a needle
  const gold = '#d6a23e', bars = far ? 7 : 26; k.glow = 1;
  for (let i = 0; i <= bars; i++) { const t = i / bars, h = mix(17.6, 1.5, t), y = 236 + t * 38; k.prism(sq(h), y, y + (far ? 2.6 : 0.62), gold, K.GOLD, { roof: null }); }
  for (let i = 0; i < 4; i++) for (let e = 0; e < (far ? 1 : 5); e++) { const a = sq(17.4), b = sq(1.4), t = e / 5, lo = [mix(a[i][0], a[(i + 1) % 4][0], t), mix(a[i][1], a[(i + 1) % 4][1], t)], hi = [mix(b[i][0], b[(i + 1) % 4][0], t), mix(b[i][1], b[(i + 1) % 4][1], t)]; k.rod([lo[0], 236, lo[1]], [hi[0], 274, hi[1]], e ? 0.16 : 0.5, gold, far ? 3 : 5, K.GOLD); }
  k.prism(sq(12), 236, 251, '#3a2b27', K.PANEL, { top: sq(6) }); k.prism(sq(1.8), 274, 284, gold, K.GOLD, { top: sq(1.3) }); k.prism(sq(1.3), 284, 309, gold, K.GOLD, { top: sq(0.35) }); k.rod([0, 309, 0], [0, 312, 0], 0.14, gold, 5, K.GOLD); k.glow = 0;
  if (far) return; yield;
  plaza(k, { stone }); lobby(k, 20.4, 9, { turn: q, stone: '#a58c7c' });
}

function* round(k) {
  const { far } = k, bronze = '#5a4635', stone = '#a89c8b', n = far ? 24 : 96, disc = (r, m = n) => circle(0, 0, r, m), R = 27;
  k.grounds();
  // seven floors of podium, wide and square, then the cylinder
  const pod = rect(0, 0, 96, 66); base(k, pod, 6.4, '#4d4640', (i) => i === 2 || i === 0, 8); k.prism(pod, 6.4, 25, stone, K.CONCRETE, { roof: '#77736b', roofKind: K.TAR, under: true });
  if (!far) { for (let f = 0; f < 4; f++) k.prism(grow(pod, 0.05), 8.2 + f * 4.3, 10.4 + f * 4.3, '#3b342f', K.GLASS, { roof: null }); k.band(pod, 6, 7.4, 1, stone, K.CONCRETE); k.band(pod, 24.4, 26, 0.4, stone, K.CONCRETE); for (const [u, v, w] of [[-38, -20, 9], [38, 20, 9], [-36, 22, 7]]) k.box(u, v, w, 6, 25, 28.6, '#8c9093', K.PANEL); for (let q = 0; q < 14; q++) k.box(Math.cos(q * 0.45) * 41, Math.sin(q * 0.45) * 28, 3, 3, 25, 26, '#5b6b45', K.LAWN); }
  k.prism(disc(R), 25, 198, bronze, K.GLASS, { roof: '#5d574f', soft: true });
  if (!far) for (let q = 0; q < 48; q++) { const t = q / 48 * TAU; k.rod([Math.cos(t) * (R + 0.05), 25, Math.sin(t) * (R + 0.05)], [Math.cos(t) * (R + 0.05), 198, Math.sin(t) * (R + 0.05)], 0.13, '#33291f', 4); }
  yield;
  // the crown: a waist, then the restaurant that turns, a ring of light round it
  k.prism(disc(R - 3), 198, 203, '#2b2521', K.GLASS, { roof: null, soft: true }); k.glow = 0.3; k.lathe(0, 0, [[R - 3, 203], [R + 1.2, 204], [R + 1.2, 206]], n, '#8a7863', K.PANEL); k.glow = 0; k.prism(disc(R + 1), 206, 211.4, bronze, K.GLASS, { roof: null, soft: true }); k.lathe(0, 0, [[R + 1.2, 211.4], [R + 1.4, 212.6], [R - 1, 213.4]], n, '#8a7863', K.PANEL); k.flat(disc(R - 1), 213.4, '#5d574f', K.TAR); k.prism(disc(R + 1.45), 211.8, 212.3, '#ffd9a0', K.LAMP, { roof: null, soft: true });
  k.prism(disc(13, far ? 12 : 40), 213.4, 219.6, '#6f6355', K.PANEL, { soft: true }); if (!far) { k.rod([4, 219, 2], [4, 236, 2], 0.22, '#d9dcde', 6); k.rod([-5, 219, -3], [-5, 229, -3], 0.16, '#c0392b', 6); }
  // the lift, in its own glass tube up the south side
  k.box(0, R + 2, 6.4, 5, 0, 201, '#6f5a45', K.GLASS, { roof: '#8a7863' }); for (const s of [-1, 1]) k.box(s * 3.3, R + 2.4, 0.5, 5.2, 0, 203, stone, K.CONCRETE); k.part((p) => { p.glow = 0.8; p.prism(circle(0, 0, 2.3, far ? 6 : 16), 0, 3.4, '#ffe0ac', K.LAMP, { roof: '#c8b08a' }); }, { copies: 2, pose: (i, m, t) => { const s = (t / 46 + i * 0.5) % 1, up = s < 0.45 ? s / 0.45 : s < 0.5 ? 1 : s < 0.95 ? (0.95 - s) / 0.45 : 0, e = up * up * (3 - 2 * up); m.makeTranslation(i ? 1.6 : -1.6, 7 + e * 190, R + 4.4); } });
  k.glow = 0.7; k.letters('ROUND', 0, 214.6, 13.6, 0, 3.6, '#fff2d8', { deep: 0.4 }); k.glow = 0;
  if (far) return;
  yield;
  plaza(k); lobby(k, 31, 6.4, { stone: '#c5b69e', across: 18 }); k.box(0, 37.5, 20, 9, 4.9, 5.7, '#3a322b', K.PANEL, { under: '#ffe6bd' }); for (const s of [-9, 9]) { k.rod([s, 0, 41], [s, 4.9, 41], 0.25, '#c9a45c', 8); k.post(s, 41, 0.4, 5); }
}

function* pyramid(k) {
  const { far } = k, pink = '#c39a88', pale = '#d6b6a4', glass = '#465766', cut = (h, c) => [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]];
  k.grounds();
  const foot = cut(25, 5); base(k, foot, 11, '#5a6b78', (i) => i === 4 || i === 0);
  if (!far) for (const s of [-1, 1]) for (let q = -2; q <= 2; q++) if (q) for (const side of [0, 1]) { const u = side ? s * 25.4 : q * 8, v = side ? q * 8 : s * 25.4; k.box(u, v, 2.4, 2.4, 0, 11, pink, K.ASHLAR); k.post(u, v, 1.5, 11); }
  k.prism(foot, 11, 14, pale, K.ASHLAR, { roof: null, under: true }); shaft(k, cut(25, 5), 14, 158, { glass, pier: pink, gap: 3, wide: 1.5, proud: 0.6 }); if (!far) { k.band(foot, 13.4, 14.4, 0.9, pale, K.STONE); k.band(foot, 157, 159, 0.8, pale, K.STONE); } yield;
  shaft(k, cut(22, 5), 158, 192, { glass, pier: pink, gap: 3, wide: 1.5 }); k.band(cut(22, 5), 191, 192.6, 0.7, pale, K.STONE); k.glow = 0.55; shaft(k, cut(18.6, 4.4), 192, 207, { glass, pier: pale, gap: 3, wide: 1.4 }); k.band(cut(18.6, 4.4), 206, 208, 0.9, pale, K.STONE);
  // pinnacles at the corners of every step
  for (const [h, c, y] of [[25, 5, 158], [22, 5, 192], [18.6, 4.4, 207.8]]) for (const p of cut(h - 1.2, c)) { k.box(p[0], p[1], 1.9, 1.9, y, y + 6, pale, K.STONE); k.cone(p[0], p[1], 1.3, 0.05, y + 6, y + 10, 4, '#4f7f6c', K.SEAM); }
  // gables on the four sides, then the copper
  const copper = '#5a8c78'; for (let s = 0; s < 4; s++) { const t = s * TAU / 4, f = (x, y, z) => { const p = spin([[x, z]], t)[0]; return [p[0], y, p[1]]; }; k.tri(f(-6.5, 208, 18.7), f(6.5, 208, 18.7), f(0, 221, 18.7), pale, K.STONE, [f(0, 0, 1)[0], 0, f(0, 0, 1)[2]]); for (const w of [-1, 1]) k.quad(f(w * 6.8, 208, 19), f(0, 221.6, 19), f(0, 221.6, 7), f(w * 6.8, 208, 7), copper, K.SEAM, [f(w, 0, 0)[0], 0.6, f(w, 0, 0)[2]]); k.tri(f(-1.6, 209, 18.8), f(1.6, 209, 18.8), f(0, 216, 18.8), '#ffe2ae', K.LAMP, [f(0, 0, 1)[0], 0, f(0, 0, 1)[2]]); }
  k.prism(cut(18, 4), 208, 237, copper, K.SEAM, { top: cut(3.1, 0.7), roof: pale }); k.prism(circle(0, 0, 2.7, 8), 237, 242, '#ffdf9f', K.LAMP); for (let q = 0; q < 8; q++) { const t = q / 8 * TAU; k.rod([Math.cos(t) * 2.9, 237, Math.sin(t) * 2.9], [Math.cos(t) * 2.9, 242, Math.sin(t) * 2.9], 0.22, pale, 4); } k.cone(0, 0, 3.4, 0.1, 242, 249, 8, copper, K.SEAM); k.rod([0, 249, 0], [0, 254, 0], 0.12, '#d6a23e', 5, K.GOLD); k.glow = 0;
  if (far) return; yield;
  plaza(k, { stone: '#a07c6c' }); lobby(k, 24.4, 11, { stone: '#d3b9a8', across: 16 });
}

function* crowns(k) {
  const { far } = k, white = '#ddd9cf', glass = '#3d5060', top = 143;
  k.grounds();
  const oct = (u, h, c) => [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]].map(([x, z]) => [u + x, z - 8]);
  for (const [u, kind] of [[-70, 'king'], [70, 'queen']]) {
    const ring = oct(u, 19, 7); base(k, ring, 7, '#53636f', (i) => i === 4); k.prism(ring, 7, 9.4, white, K.CONCRETE, { roof: null, under: true });
    shaft(k, ring, 9.4, top, { glass, pier: white, gap: 3.1, wide: 1.1, proud: 0.7, kind: K.CONCRETE }); k.band(ring, top - 1, top + 1, 0.9, white, K.CONCRETE); yield;
    shaft(k, oct(u, 15.5, 6), top, top + 8, { glass, pier: white, gap: 3.1, wide: 1.1, kind: K.CONCRETE });
    k.glow = 0.95; const y = top + 8;
    if (kind === 'king') {
      // a square crown: tall points, thicker at the corners
      k.band(oct(u, 14, 5), y, y + 1.6, 0.6, white, K.PANEL); const m = 7;
      for (let s = 0; s < 4; s++) for (let q = 0; q < m; q++) { const x = (q / m - 0.5) * 24, p = spin([[x, 12]], s * TAU / 4)[0], a = u + p[0], b = p[1] - 8, h = q === 0 ? 21 : q % 2 ? 11 : 15; k.box(a, b, q ? 1.1 : 2.2, q ? 1.1 : 2.2, y, y + h - 3, white, K.PANEL); k.cone(a, b, q ? 0.85 : 1.6, 0.05, y + h - 3, y + h, 4, white, K.PANEL); }
      for (const h of [5, 9.5]) for (let s = 0; s < 4; s++) { const a = spin([[-12, 12]], s * TAU / 4)[0], b = spin([[12, 12]], s * TAU / 4)[0]; k.beam([u + a[0], y + h, a[1] - 8], [u + b[0], y + h, b[1] - 8], 0.7, 0.8, white, K.PANEL); }
    } else {
      // a round one: ribs that lean out and curl back in to a ball
      k.lathe(u, -8, [[13.4, y], [14, y + 0.5], [14, y + 1.8], [13.4, y + 2.2]], far ? 16 : 48, white, K.PANEL);
      for (let q = 0; q < 16; q++) { const t = q / 16 * TAU, line = [[13, 1], [14.6, 6], [14.2, 11], [11, 16], [5.4, 19.4], [1, 20.4]]; for (let i = 1; i < line.length; i++) { const [r0, h0] = line[i - 1], [r1, h1] = line[i]; k.rod([u + Math.cos(t) * r0, y + h0, Math.sin(t) * r0 - 8], [u + Math.cos(t) * r1, y + h1, Math.sin(t) * r1 - 8], 0.42, white, far ? 3 : 6, K.PANEL); } }
      for (const [r, h] of [[14.6, 6], [14.2, 11], [11, 16]]) k.lathe(u, -8, [[r - 0.35, y + h - 0.35], [r + 0.35, y + h - 0.35], [r + 0.35, y + h + 0.35], [r - 0.35, y + h + 0.35]], far ? 12 : 40, white, K.PANEL); k.lathe(u, -8, [[0.1, y + 19.6], [1.7, y + 20.6], [2, y + 22], [1.5, y + 23.4], [0.05, y + 24]], 14, white, K.PANEL);
    }
    k.prism(oct(u, 9, 3), y, y + 5, '#75787a', K.PANEL); k.glow = 0; yield;
  }
  if (far) return;
  // an arm of glass between them, the drop-off, seats by the water
  k.box(0, -8, 98, 9, 5, 9.4, '#4c6070', K.GLASS, { roof: white, under: white }); for (let q = -3; q <= 3; q++) { k.box(q * 13, -8, 1, 1, 0, 5, white, K.CONCRETE); k.post(q * 13, -8, 0.8, 5); }
  for (const u of [-70, 70]) { lobby(k, 17, 7, { u, v: -8, name: u < 0 ? 'THE KING' : 'THE QUEEN', across: 7 }); k.box(u, 14.5, 12, 7, 4.6, 5.3, white, K.CONCRETE, { under: '#fff0d2' }); for (const s of [-1, 1]) { k.box(u + s * 5.2, 17, 0.7, 0.7, 0, 4.6, white, K.CONCRETE); k.item('planterbox', u + s * 9, 14, 0); k.item('roadlamp', u + s * 20, 20, 0); } }
  k.lathe(0, 50, [[0.5, 0.02], [0.5, 0.5], [0.12, 0.6]], 12, '#8c8a82', K.STONE); for (let q = 0; q < 8; q++) k.item('bench', -60 + q * 17, 26, 0); k.garage(-150, -8, 62, 60, 4); k.garage(150, -8, 62, 60, 4);
  k.box(0, k.d / 2 - 6, 16, 1, 0, 1.6, white, K.STONE); k.letters(k.site.name, 0, 0.6, k.d / 2 - 5.45, 0, 0.7, '#3c4a55', { deep: 0.06 });
}
