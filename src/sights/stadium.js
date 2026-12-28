// A football stadium. `roof: 'pinwheel'` is Atlanta's: wings of steel that wrap
// round it like the blades of a turbine, a window as high as a sixteen-storey
// building looking at the city, and eight petals that slide off the opening like
// the shutter of a camera. Gates lead through the stands to the field.
import { K, TAU, mix, clamp, step, rnd, rect, circle, oval, spin } from './kit.js';
import { stall, wallbits } from './fit.js';

const A = 138, B = 116, SQUARE = 2.7;             // half its length and width, and how square it is
const FRONT = [67.5, 37.5, 5.5];                  // the first row
const LOW = { y: 1.05, rows: 29, deep: 0.86, rise: 0.47 }, CLUB = { a: 90, b: 60, power: 4.2, y: 19, rows: 8, deep: 0.92, rise: 0.52 }, HIGH = { a: 95, b: 66, power: 3.8, y: 29, rows: 27, deep: 0.82, rise: 0.64 };
const HEAD = 4.4, WINDOW = 0.36;                  // the height of a tunnel; how far round the window reaches
const OPEN = 57, PETALS = 8;

const lowEnd = [FRONT[0] + LOW.rows * LOW.deep, FRONT[1] + LOW.rows * LOW.deep];
const power = (d) => mix(FRONT[2], 4.2, clamp(d / 26, 0, 1));
export const ringAt = (a, b, p, n) => oval(0, 0, a, b, p, n, -TAU / n);
const facing = (t) => Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));

// a bank of seats, row on row, with aisles; `skip(i, y)` leaves out a stretch
export function* tier(k, t, n, seat, { skip = () => false, pow = () => t.power, aisle = 4 } = {}) {
  let r0 = ringAt(t.a, t.b, pow(0), n);
  for (let r = 0; r < t.rows; r++) {
    const d = (r + 1) * t.deep, y = t.y + r * t.rise, r1 = ringAt(t.a + d, t.b + d, pow(d), n); let run = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = r0[i], b = r0[j], c = r1[j], e = r1[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = run; run += l;
      if (skip(i, y)) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, m = Math.hypot(mx, mz), inward = [-mx / m, 0, -mz / m];
      k.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [e[0], y, e[1]], '#8f8d88', K.CONCRETE, [0, 1, 0]);
      k.quad([e[0], y, e[1]], [c[0], y, c[1]], [c[0], y + t.rise, c[1]], [e[0], y + t.rise, e[1]], '#7f7d79', K.CONCRETE, inward, [[s, y], [s + l, y], [s + l, y + t.rise], [s, y + t.rise]]);
      // the seats: tipped backs, and pans folded half down
      const lo = i % aisle === 0 ? 0.6 / l : 0, hi = 1 - (j % aisle === 0 ? 0.6 / l : 0), p = (q, o, up) => { const x = mix(a[0], b[0], q), z = mix(a[1], b[1], q), x1 = mix(e[0], c[0], q), z1 = mix(e[1], c[1], q); return [mix(x, x1, o), y + up, mix(z, z1, o)]; }, f = (q, up) => [s + l * q, r * 0.9 + up];
      k.quad(p(lo, 0.76, 0.4), p(hi, 0.76, 0.4), p(hi, 0.93, 0.86), p(lo, 0.93, 0.86), seat, K.SEATS, inward, [f(lo, 0.1), f(hi, 0.1), f(hi, 0.6), f(lo, 0.6)]);
      k.quad(p(lo, 0.33, 0.44), p(hi, 0.33, 0.44), p(hi, 0.77, 0.4), p(lo, 0.77, 0.4), seat, K.SEATS, [0, 1, 0], [f(lo, 0.1), f(hi, 0.1), f(hi, 0.5), f(lo, 0.5)]);
      k.quad(p(lo, 0.93, 0.86), p(hi, 0.93, 0.86), p(hi, 0.97, 0.3), p(lo, 0.97, 0.3), '#1d1e20', K.PLAIN, inward.map((v) => -v));
    }
    r0 = r1;
    if (r % 4 === 3) yield;
  }
}

export default function* stadium(k) {
  const { site, far } = k, [red, black] = site.colours, n = 96, gate = (i) => i % 24 === 0 || i % 24 === 1, steel = '#7e868e', dark = '#24262a';
  const outer = (t, more = 0, p = SQUARE) => { const c = Math.cos(t), s = Math.sin(t), q = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p); return [c * q * (A + more), s * q * (B + more)]; };

  // ---- the ground round it ----
  k.glow = 0.1; k.ground('#8a7f72', K.PAVERS, [ringAt(A - 5, B - 5, SQUARE, 32)]);
  const side = (k.w / 2 - A - 14), lotAt = -k.w / 2 + side / 2 + 2;
  if (!far) k.lot(lotAt, 0, side, k.d - 16, 0.5);
  if (!far) for (const z of [-1, 1]) for (let u = -k.w / 2 + 16; u < k.w / 2 - 10; u += 27) k.item('roadlamp', u, z * (k.d / 2 - 3), z > 0 ? 0 : Math.PI);

  k.glow = 0;
  // ---- the wall behind the wings ----
  const wall = ringAt(A - 4, B - 4, SQUARE, far ? 32 : n), door = (i) => !far && gate(i);
  k.prism(wall, 0, 6.2, '#3c4b58', K.GLASS, { roof: null, soft: true, skip: door });
  k.prism(wall, 6.2, 15, '#33414d', K.GLASS, { roof: null, soft: true });
  k.prism(wall, 15, 17.4, dark, K.PANEL, { roof: null, soft: true });
  k.prism(wall, 17.4, 57, '#cfd6da', K.FOIL, { roof: null, soft: true, skip: (i) => facing((i + 0.5) / wall.length * TAU - TAU / wall.length) < WINDOW });
  // the window on the city: glass from the ground to the roof, held by a net of steel
  k.prism(wall, 17.4, 60, '#5d7486', K.GLASS, { roof: null, soft: true, skip: (i) => facing((i + 0.5) / wall.length * TAU - TAU / wall.length) >= WINDOW });
  if (!far) for (let q = -4; q <= 4; q++) { const t = q / 4 * WINDOW, a = outer(t, -3), b = outer(t, -3); k.rod([a[0], 6, a[1]], [b[0], 60, b[1]], 0.34, '#e4e7ea', 7); if (q < 4) for (let y = 17.4; y < 58; y += 10.6) { const c = outer((q + 1) / 4 * WINDOW, -3); k.rod([a[0], y, a[1]], [c[0], y + 10.6, c[1]], 0.22, '#e4e7ea', 6); k.rod([c[0], y, c[1]], [a[0], y + 10.6, a[1]], 0.22, '#e4e7ea', 6); } }
  yield;

  // ---- the wings, and the roof they turn into ----
  k.glow = 0.34;
  const eighth = TAU / PETALS, turn = eighth * 0.42, G = far ? 3 : 9, tall = (x) => 54 + 15 * x ** 1.4, off = (x) => 1.5 + 11 * x ** 1.6;
  const wing = (i, x, y) => { const t = turn + (i + x * 1.12) * eighth, low = 17 + 9 * Math.sin(x * 2.6) - 7 * x, up = mix(low, tall(x), y), p = outer(t, (off(x) + 1.5 * Math.sin(y * Math.PI)) * (0.35 + 0.65 * y)); return [p[0], up, p[1]]; };
  const inner = (i, x) => { const t = turn + (i + x) * eighth + 0.3; return [Math.cos(t) * OPEN, 74 + 3.6 * x, Math.sin(t) * OPEN]; };
  const lid = (i, x, z, sink = 0) => { const a = wing(i, x, 1), b = inner(i, x); return [mix(a[0], b[0], z), mix(a[1], b[1], z) + 4 * Math.sin(z * Math.PI) - sink, mix(a[2], b[2], z)]; };
  for (let i = 0; i < PETALS; i++) {
    const grid = (f, u, v) => Array.from({ length: v + 1 }, (_, b) => Array.from({ length: u + 1 }, (_, a) => f(a / u, b / v)));
    // the one before the window is left out: that is what the window looks through
    const mid = turn + (i + 0.5) * eighth, blind = facing(mid) < 0.2 || facing(mid - eighth * 0.12) < 0.2;
    if (!blind) {
      k.skin(grid((x, y) => wing(i, x, y), G, far ? 2 : 6), i % 2 ? '#959da4' : steel, K.PANEL, { toward: [0, 30, 0] });
      if (!far) { k.skin(grid((x, y) => { const p = wing(i, x, y); return [p[0] * 0.993, p[1], p[2] * 0.993]; }, G, 4), '#5d6268', K.PANEL, { toward: [0, 30, 0], inward: true }); for (const x of [0, 1]) for (let q = 0; q < 6; q++) { const a = wing(i, x, q / 6), b = wing(i, x, (q + 1) / 6); k.quad(a, b, [b[0] * 0.985, b[1], b[2] * 0.985], [a[0] * 0.985, a[1], a[2] * 0.985], '#d9dde0', K.METAL, null); k.quad(a, b, [b[0] * 0.985, b[1], b[2] * 0.985], [a[0] * 0.985, a[1], a[2] * 0.985], '#d9dde0', K.METAL, [wing(i, 1 - x, 0.5)[0] - a[0], 0, wing(i, 1 - x, 0.5)[2] - a[2]].map((v) => v * (x ? 1 : -1))); } }
      if (!far) for (let q = 1; q < 6; q++) { const t = turn + (i + q / 6 * 1.12) * eighth, p = outer(t, -4), w = wing(i, q / 6, 0.04).map((x, m) => (m === 1 ? x : x * 0.988)); k.rod([p[0], w[1] - 6, p[1]], [w[0], w[1], w[2]], 0.3, '#d9dde0', 6); }
    }
    k.skin(grid((x, z) => lid(i, x, z), G, far ? 3 : 8), i % 2 ? '#a7adb2' : '#969da3', K.PANEL, { toward: [0, -300, 0] });
    if (!far) { k.shade = 0.3; k.skin(grid((x, z) => lid(i, x, z, 2.2), G, 6), '#2b2e33', K.PANEL, { toward: [0, 400, 0] }); k.shade = 1; }
    // the step from one blade to the next, a line of light at night
    const m = far ? 3 : 8; for (let q = 0; q < m; q++) { const a = lid(i, 1, q / m), b = lid(i, 1, (q + 1) / m), c = lid((i + 1) % PETALS, 0, (q + 1) / m), d = lid((i + 1) % PETALS, 0, q / m), t = turn + (i + 1) * eighth, o = [-Math.sin(t), 0, Math.cos(t)]; k.quad(a, b, c, d, '#dfe8ee', K.FOIL, o, [[q * 9, 0], [q * 9 + 9, 0], [q * 9 + 9, 10], [q * 9, 10]]); if (!far) k.quad(a, b, c, d, '#dfe8ee', K.FOIL, o.map((v) => -v), [[q * 9, 0], [q * 9 + 9, 0], [q * 9 + 9, 10], [q * 9, 10]]); }
    yield;
  }
  k.glow = 0;
  // the rim of the opening
  k.prism(circle(0, 0, OPEN + 1, far ? 24 : 64), 73, 79.5, '#c9cdd0', K.PANEL, { roof: '#aab0b5', soft: true, holes: [circle(0, 0, OPEN - 1.5, far ? 24 : 64)] });
  k.skin([73, 79.5].map((y) => circle(0, 0, OPEN - 1.5, far ? 24 : 64).map(([u, v]) => [u, y, v])), '#3a3e44', K.PANEL, { closed: true, toward: [0, 76, 0], inward: true });

  // the petals: one made, eight set round, sliding out along their own edges
  k.part((p) => {
    const R = OPEN + 5, a0 = 0, a1 = eighth, at = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r], rise = (r) => 80.6 + 9 * (1 - r / R), N = far ? 2 : 7, M_ = far ? 1 : 4;
    const row = (r, y) => Array.from({ length: M_ + 1 }, (_, q) => at(r, mix(a0, a1, q / M_), rise(r) + y + (q === 0 || q === M_ ? 0 : 0.7)));
    p.skin(Array.from({ length: N + 1 }, (_, i) => row(mix(R, 0.4, i / N), 0.4)), '#e6ecef', K.FOIL, { toward: [0, -500, 0], face: (i, j) => [i / N * R / 1.0, j * 4] });
    p.skin(Array.from({ length: N + 1 }, (_, i) => row(mix(R, 0.4, i / N), -1.8)), '#8e979e', K.FOIL, { toward: [0, 500, 0], face: (i, j) => [i / N * R / 1.0, j * 4] });
    for (const a of [a0, a1]) { p.beam(at(R, a, rise(R) + 0.9), at(0.4, a, rise(0) + 0.9), 1.1, 2.9, '#eef0f1', K.METAL); if (!far) p.truss(at(R, a, rise(R) - 2), at(4, a, rise(4) - 1.8), 2.4, '#7f868c', { bays: 12, r: 0.16 }); }
    p.beam(at(R, a0, rise(R) + 0.9), at(R, a1, rise(R) + 0.9), 1.1, 2.9, '#eef0f1', K.METAL);
    if (!far) for (let i = 1; i < 6; i++) { const r = R * i / 6; p.beam(at(r, a0, rise(r) - 0.8), at(r, a1, rise(r) - 0.8), 0.4, 1.1, '#7f868c', K.METAL); }
  }, { copies: PETALS, key: 'roof', pose: (i, m, open) => { const a = turn + i * eighth, d = open * (OPEN + 3); m.makeRotationY(-a); m.setPosition(Math.cos(a) * d, open * 1.2 + (i % 2) * 0.02, Math.sin(a) * d); } });
  // the name over the gates, and for whoever flies over it
  for (const [t, yaw] of [[Math.PI / 2, 0], [-Math.PI / 2, Math.PI]]) { const p = outer(t, -3.4); k.letters(site.name, p[0], 11.2, p[1] + Math.sign(p[1]) * 0.3, yaw, 3.6, '#f4f6f8', { deep: 0.6 }); }
  { const p = outer(0, -3.2); k.letters(site.name, p[0] + 0.3, 19.5, 0, Math.PI / 2, 4.4, '#f4f6f8', { deep: 0.6 }); }
  if (far) return;
  k.enter(0.45);
  yield;

  // ---- inside: the concourse ----
  const back = ringAt(lowEnd[0] + 0.3, lowEnd[1] + 0.3, 4.2, n);
  k.flat(ringAt(A - 4.2, B - 4.2, SQUARE, 48), 0.055, '#bab6ae', K.CONCRETE, 1, [ringAt(FRONT[0] - 0.4, FRONT[1] - 0.4, FRONT[2], 48)]);
  { const last = ringAt(lowEnd[0] - 0.2, lowEnd[1] - 0.2, 4.2, n); last.forEach((p, i) => k.rail(p, last[(i + 1) % n], LOW.y + LOW.rows * LOW.rise)); }      // behind the last row
  k.prism(back, 0, 9.5, '#c2c4c5', K.PANEL, { roof: null, skip: gate });
  k.prism(back, HEAD, 9.5, red, K.PANEL, { roof: null, skip: (i) => !gate(i) });
  k.flat(ringAt(A - 4.1, B - 4.1, SQUARE, 48), 9.5, '#c4c6c7', K.PANEL, -1, [ringAt(lowEnd[0], lowEnd[1], 4.2, 48)]);
  k.skin([0, 9.5].map((y) => wall.map(([u, v]) => [u * 0.9985, y, v * 0.9985])).map((r) => r.slice(0)), '#41505c', K.GLASS, { closed: true, toward: [0, 5, 0], inward: true, face: (i, j) => [j * 7, i * 9.5] });
  for (let i = 6; i < n; i += 6) if (i % 24) { const t = (i - 1) / n * TAU, p = outer(t, -15); k.cone(p[0], p[1], 0.7, 0.7, 0, 9.5, 12, '#d7d5cf', K.CONCRETE); k.post(p[0], p[1], 0.8, 9.5); }
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * TAU, p = outer(t, -9), q = outer(t, -21); k.bar(p[0], p[1], 0.3, 4.4, t, 9.36, 9.46, '#f4f7ff', K.LAMP); k.bar(q[0], q[1], 0.3, 3.8, t, 9.36, 9.46, '#f4f7ff', K.LAMP); }
  // food and shirts along the way round
  const names = ['HALFTIME GRILL', 'PEACH CART', 'KESTREL BBQ', 'FIRST DOWN DOGS', 'TEAM STORE', 'SWEET TEA CO', 'WAFFLE CORNER', 'END ZONE PIZZA'];
  for (let q = 0; q < 16; q++) { const i = Math.round((q + 0.5) * n / 16), a = back[i], b = back[(i + 1) % n], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, yaw = Math.atan2(nx, nz), o = 0.06;
    if (q % 8 === 4) k.front(mx - nz * 6.4 + nx * 0.12, mz + nx * 6.4 + nz * 0.12, mx + nz * 6.4 + nx * 0.12, mz - nx * 6.4 + nz * 0.12, { h: 3.2, top: 4.5, name: names[4], trade: 'clothing', colour: red, seed: q }); else stall(k, mx + nx * 2.7, mz + nz * 2.7, yaw, names[q % 8], { L: 7, tables: 4, seed: q % 3 }); void o;
    { const side = (x, z) => [mx + nz * x + nx * z, mz - nx * x + nz * z]; const [a1, b1] = side(9.6, 0.1), [c1, d1] = side(-9.6, 0.1); wallbits(k, a1, b1, yaw, { set: q % 2 ? ['bintrio', 'waterfountain'] : ['vending', 'vending', 'bintrio'] }); k.item('jerseywall', c1, d1, yaw, { words: `5 ${red} #f4f6f8`, far: true, seed: q % 3 }); }
    k.sign(`SECTIONS ${101 + q * 3}-${103 + q * 3}`, mx + nx * 0.4 + nz * 7, 6.2, mz + nz * 0.4 - nx * 7, yaw, 5, 0.8, { ink: '#fff', lit: 0.7, day: 0.3 }); }
  yield;

  // ---- the stands ----
  const under = (i, y) => gate(i) && y < HEAD;
  yield* tier(k, { a: FRONT[0], b: FRONT[1], ...LOW }, n, red, { skip: under, pow: power });
  // the tunnels: walls either side, and a ceiling
  const rowIn = Math.ceil((HEAD - LOW.y) / LOW.rise), r0 = ringAt(FRONT[0], FRONT[1], FRONT[2], n), rc = ringAt(FRONT[0] + rowIn * LOW.deep, FRONT[1] + rowIn * LOW.deep, power(rowIn * LOW.deep), n);
  for (let g = 0; g < 4; g++) {
    const i = g * 24, ends = [i, i + 2], mid = i + 1, inward = (e) => { const o = ends.find((x) => x !== e); return [r0[o][0] - r0[e][0], 0, r0[o][1] - r0[e][1]]; };
    for (const e of ends) { k.quad([r0[e][0], 0, r0[e][1]], [back[e][0], 0, back[e][1]], [back[e][0], HEAD, back[e][1]], [rc[e][0], HEAD, rc[e][1]], '#1c1d21', K.PANEL, inward(e)); k.wall(r0[e], back[e], HEAD); }
    for (const e of [i, i + 1]) k.quad([rc[e][0], HEAD, rc[e][1]], [rc[e + 1][0], HEAD, rc[e + 1][1]], [back[e + 1][0], HEAD, back[e + 1][1]], [back[e][0], HEAD, back[e][1]], '#2a2c31', K.PANEL, [0, -1, 0]);
    for (const e of [i, i + 1]) k.quad([rc[e][0], HEAD, rc[e][1]], [rc[e + 1][0], HEAD, rc[e + 1][1]], [rc[e + 1][0], HEAD + 1.3, rc[e + 1][1]], [rc[e][0], HEAD + 1.3, rc[e][1]], black, K.PANEL, [-rc[mid][0], 0, -rc[mid][1]]);
    for (let q = 0; q < 3; q++) { const s = 0.2 + q * 0.3, p = [mix(rc[mid][0], back[mid][0], s), mix(rc[mid][1], back[mid][1], s)]; k.bar(p[0], p[1], 0.5, 3, g % 2 ? 0 : Math.PI / 2, HEAD - 0.12, HEAD - 0.04, '#eef3ff', K.LAMP); }
    k.sign(site.team, rc[mid][0] * 0.997, HEAD + 0.1, rc[mid][1] * 0.997, Math.atan2(-rc[mid][0], -rc[mid][1]), 6, 1.05, { ink: '#fff', lit: 0.8, day: 0.2 });
    // the way in from the street
    const p = outer(g * TAU / 4, -3.6), yaw = Math.atan2(p[0], p[1]), pu = Math.sign(Math.round(p[0])), pv = Math.sign(Math.round(p[1])); k.bar(p[0] + pu * 2.4, p[1] + pv * 2.4, 15, 5, -yaw, 6.2, 6.9, red, K.PANEL); k.sign(`GATE ${g + 1}`, p[0] + pu * 5, 6.95, p[1] + pv * 5, yaw, 7, 1.7, { ink: '#ffffff', lit: 1.1, day: 0.1 });
    for (const w of [-7, 7]) { const x = p[0] + pu * 4.4 + (pv ? w : 0), z = p[1] + pv * 4.4 + (pu ? w : 0); k.cone(x, z, 0.32, 0.32, 0, 6.3, 10, '#d9dde0', K.METAL); k.post(x, z, 0.4, 6); }
    for (const w of [-4.2, 4.2]) { const x = p[0] - pu * 3.5 + (pv ? w : 0), z = p[1] - pv * 3.5 + (pu ? w : 0); k.item('turnstiles', x, z, yaw, { words: '4', far: true }); k.item('security', p[0] + pu * 0 - pu * 9.5 + (pv ? w * 1.25 : 0), p[1] - pv * 9.5 + (pu ? w * 1.25 : 0), yaw, { far: true }); }
  }
  yield;
  k.roofed = false;        // from here on the roof may be open
  // the wall round the field, with its ribbon of lights
  const board = ringAt(FRONT[0] - 0.05, FRONT[1] - 0.05, FRONT[2], n), way = (i) => i % 12 === 6;
  for (let i = 0; i < n; i++) if (!gate(i)) { const a = board[i], b = board[(i + 1) % n], o = [-(a[0] + b[0]), 0, -(a[1] + b[1])]; k.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], LOW.y + 0.85, b[1]], [a[0], LOW.y + 0.85, a[1]], way(i) ? '#8f8d88' : '#16171b', way(i) ? K.CONCRETE : K.PANEL, o); k.quad([a[0], LOW.y, a[1]], [b[0], LOW.y, b[1]], [b[0], LOW.y + 0.85, b[1]], [a[0], LOW.y + 0.85, a[1]], '#2a2c31', K.PANEL, o.map((v) => -v)); if (!way(i)) { k.wall(a, b, LOW.y + 0.8); k.quad([a[0] * 0.999, 0.25, a[1] * 0.999], [b[0] * 0.999, 0.25, b[1] * 0.999], [b[0] * 0.999, 1.15, b[1] * 0.999], [a[0] * 0.999, 1.15, a[1] * 0.999], red, K.SCREEN, o, [[i * 4, 0], [i * 4 + 4, 0], [i * 4 + 4, 0.9], [i * 4, 0.9]]); } }
  // a few steps from the grass up to the seats
  for (let i = 6; i < n; i += 12) { const a = board[i], b = board[i + 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; k.steps(x + nx * 1.9, z + nz * 1.9, x - nx * 0.2, z - nz * 0.2, 2.2, 0, LOW.y, '#a9a7a1'); const c = (b[0] - a[0]) / l * 1.1, d = (b[1] - a[1]) / l * 1.1; k.wall(a, [x - c, z - d], LOW.y + 0.8); k.wall([x + c, z + d], b, LOW.y + 0.8); }

  // the way the seats rise, for whoever climbs them
  const offAt = (a, b, p) => (u, v) => { let lo = -3, hi = 40; const f = (d) => Math.abs(u / (a + d)) ** p(d) + Math.abs(v / (b + d)) ** p(d) - 1; if (f(lo) < 0 || f(hi) > 0) return null; for (let i = 0; i < 13; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2; };
  const lowOff = offAt(FRONT[0], FRONT[1], power), tunnel = (u, v) => { const t = Math.atan2(v / B, u / A); return [0, 1, 2, 3].some((g) => facing(t - g * TAU / 4) < TAU / n * 1.15); };
  k.floors.push({ u0: -lowEnd[0], u1: lowEnd[0], v0: -lowEnd[1], v1: lowEnd[1], at: (u, v, y) => { const d = lowOff(u, v); if (d == null || d < 0 || d > LOW.rows * LOW.deep + 0.5) return null; const h = LOW.y + Math.min(LOW.rows - 1, Math.floor(d / LOW.deep)) * LOW.rise; return y < 3 && tunnel(u, v) ? null : h; } });

  yield* tier(k, CLUB, n, '#3a3d43', { aisle: 6 });
  const gapEast = (i) => facing((i - 0.5) / n * TAU) < WINDOW * 0.72;
  yield* tier(k, HIGH, n, red, { skip: gapEast });
  // the faces of the balconies, lit all the way round, and the suites between them
  const ribbon = (a, b, p, y0, y1, c, kind, skip = null, inward = true) => { const ring = ringAt(a, b, p, n); let run = 0; for (let i = 0; i < n; i++) { const e = ring[i], f = ring[(i + 1) % n], l = Math.hypot(f[0] - e[0], f[1] - e[1]), s = run; run += l; if (skip?.(i)) continue; k.quad([e[0], y0, e[1]], [f[0], y0, f[1]], [f[0], y1, f[1]], [e[0], y1, e[1]], c, kind, [-(e[0] + f[0]), 0, -(e[1] + f[1])].map((v) => (inward ? v : -v)), [[s, 0], [s + l, 0], [s + l, y1 - y0], [s, y1 - y0]]); } };
  const slope = (a0, b0, p0, y0, a1, b1, p1, y1, c, up, skip = null) => { const r = ringAt(a0, b0, p0, n), q = ringAt(a1, b1, p1, n); for (let i = 0; i < n; i++) if (!skip?.(i)) { const j = (i + 1) % n; k.quad([r[i][0], y0, r[i][1]], [r[j][0], y0, r[j][1]], [q[j][0], y1, q[j][1]], [q[i][0], y1, q[i][1]], c, K.PANEL, [0, up, 0]); } };
  const topLow = LOW.y + LOW.rows * LOW.rise;
  ribbon(lowEnd[0], lowEnd[1], 4.2, topLow - 0.5, 18.2, '#1d1f24', K.PANEL);
  ribbon(CLUB.a - 0.1, CLUB.b - 0.1, CLUB.power, 17.9, 20.1, red, K.SCREEN); slope(CLUB.a, CLUB.b, CLUB.power, 17.9, lowEnd[0] + 8, lowEnd[1] + 8, 4.2, 17.9, '#2c2f34', -1);
  const cEnd = [CLUB.a + CLUB.rows * CLUB.deep, CLUB.b + CLUB.rows * CLUB.deep], cTop = CLUB.y + CLUB.rows * CLUB.rise;
  ribbon(cEnd[0], cEnd[1], 4.2, cTop, 26.4, '#54636f', K.GLASS); ribbon(cEnd[0] - 0.05, cEnd[1] - 0.05, 4.2, cTop + 2.4, cTop + 2.7, '#fff0cf', K.LAMP);
  ribbon(HIGH.a - 0.1, HIGH.b - 0.1, HIGH.power, 26.6, 30.1, red, K.SCREEN); slope(HIGH.a, HIGH.b, HIGH.power, 26.6, HIGH.a + 26, HIGH.b + 26, 3.6, 28.6, '#2c2f34', -1);
  const hEnd = [HIGH.a + HIGH.rows * HIGH.deep, HIGH.b + HIGH.rows * HIGH.deep], hTop = HIGH.y + HIGH.rows * HIGH.rise;
  ribbon(hEnd[0], hEnd[1], 3.6, hTop - 0.4, 62, '#1a1c20', K.PANEL, gapEast);
  // the ends of the upper bank either side of the window
  for (const s of [-1, 1]) { let e = 1; while (gapEast(e)) e++; const i = s > 0 ? e : (n + 1 - e + 0) % n, pts = []; for (let r = 0; r <= HIGH.rows; r += 3) { const q = ringAt(HIGH.a + r * HIGH.deep, HIGH.b + r * HIGH.deep, HIGH.power, n)[i]; pts.push([q[0], HIGH.y + r * HIGH.rise, q[1]]); } for (let q = 1; q < pts.length; q++) { const a = pts[q - 1], b = pts[q]; k.quad([a[0], 26.6, a[2]], [b[0], 27, b[2]], b, a, '#2c2f34', K.PANEL, [0, 0, -s]); } }
  slope(cEnd[0], cEnd[1], 4.2, 26.6, A - 4.1, B - 4.1, SQUARE, 26.6, '#8d8b87', 1, (i) => !gapEast(i));
  yield;

  // ---- the ring of screens over the field ----
  const H = 47, h0 = 50, h1 = 67, hoop = circle(0, 0, H, 72); let run = 0;
  for (let i = 0; i < 72; i++) { const a = hoop[i], b = hoop[(i + 1) % 72], o = [a[0] + b[0], 0, a[1] + b[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = [[run, 0], [run + l, 0], [run + l, 17], [run, 17]]; run += l; k.quad([a[0], h0, a[1]], [b[0], h0, b[1]], [b[0], h1, b[1]], [a[0], h1, a[1]], red, K.SCREEN, o.map((v) => -v), f); k.quad([a[0] * 1.03, h0, a[1] * 1.03], [b[0] * 1.03, h0, b[1] * 1.03], [b[0] * 1.03, h1, b[1] * 1.03], [a[0] * 1.03, h1, a[1] * 1.03], '#1b1d22', K.PANEL, o); for (const [y, up] of [[h0, -1], [h1, 1]]) k.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0] * 1.03, y, b[1] * 1.03], [a[0] * 1.03, y, a[1] * 1.03], '#2c2f34', K.PANEL, [0, up, 0]); }
  for (let q = 0; q < 4; q++) { const t = q * TAU / 4 + TAU / 8, yaw = Math.atan2(-Math.cos(t), -Math.sin(t)); k.sign(site.town, Math.cos(t) * (H - 0.6), 57.6, Math.sin(t) * (H - 0.6), yaw, 26, 6, { ink: '#ffffff', lit: 1.4, day: 1.2, round: -H + 0.6 }); k.sign(site.team, Math.cos(t) * (H - 0.6), 51.5, Math.sin(t) * (H - 0.6), yaw, 26, 5.4, { ink: '#ffffff', lit: 1.4, day: 1.2, round: -H + 0.6 }); const u = q * TAU / 4, w = Math.atan2(-Math.cos(u), -Math.sin(u)); k.sign(site.team, Math.cos(u) * (H - 0.8), 52, Math.sin(u) * (H - 0.8), w, 30, 13, { style: 'score', colours: site.colours, lit: 1.3, day: 1.1, round: -H + 0.8 }); }
  for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; k.rod([Math.cos(t) * H * 1.015, h1, Math.sin(t) * H * 1.015], [Math.cos(t) * (OPEN - 1), 74, Math.sin(t) * (OPEN - 1)], 0.12, '#5b6067', 4); }
  // the trusses that carry the roof, and the floodlights along them
  for (let i = 0; i < 24; i++) { const t = (i + 0.5) / 24 * TAU, a = outer(t, -8), y = 58 + 3 * ((i * 5) % 3 ? 0.3 : 0); k.truss([a[0], y, a[1]], [Math.cos(t) * (OPEN + 1), 72, Math.sin(t) * (OPEN + 1)], 5.5, '#50555c', { bays: 9, r: 0.22 }); }
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, u = Math.cos(t) * 74, v = Math.sin(t) * 63; k.bar(u, v, 5.4, 0.7, Math.atan2(v, u) + Math.PI / 2, 60.8, 61.7, '#f5f8ff', K.LAMP); k.bar(u * 1.015, v * 1.015, 5.8, 0.9, Math.atan2(v, u) + Math.PI / 2, 60.6, 62, '#2a2d32', K.PLAIN); }
  yield;

  // ---- the field ----
  const Y = 0.075, yard = 0.9144, white = '#eeeeea', line = (u, v, w, d) => k.flat(rect(u, v, w, d), Y + 0.012, white, K.PLAIN);
  k.flat(board, 0.06, '#3f5142', K.TURF); k.flat(rect(0, 0, 120 * yard + 3.6, 53.33 * yard + 3.6), Y - 0.005, white, K.PLAIN); k.flat(rect(0, 0, 100 * yard, 53.33 * yard), Y, '#33702f', K.TURF);
  for (const s of [-1, 1]) { k.flat(rect(s * 55 * yard, 0, 10 * yard - 0.2, 53.33 * yard), Y, s > 0 ? red : black, K.TURF); k.sign(s > 0 ? site.town : site.team, s * 55 * yard - s * 2.9, Y + 0.02, 0, s * Math.PI / 2, 42, 5.8, { ink: '#ffffff', lean: -Math.PI / 2, lit: 0.5 });
    // the posts
    const g = s * 60 * yard; k.rod([g + s * 2, 0, 0], [g + s * 2, 2.4, 0], 0.16, '#f3c614', 10); k.rod([g + s * 2, 2.4, 0], [g, 3.05, 0], 0.14, '#f3c614', 8); k.rod([g, 3.05, -2.82], [g, 3.05, 2.82], 0.08, '#f3c614', 8); for (const w of [-2.82, 2.82]) k.rod([g, 3.05, w], [g, 13.7, w], 0.06, '#f3c614', 8); k.post(g + s * 2, 0, 0.5, 3); }
  for (let q = -10; q <= 10; q++) line(q * 5 * yard, 0, q % 10 ? 0.12 : 0.22, 53.33 * yard);
  for (let q = -49; q < 50; q++) if (q % 5) for (const v of [-25.7, -2.82, 2.82, 25.7]) line(q * yard, v * (Math.abs(v) > 9 ? 0.94 : 1), 0.1, 0.62);
  for (let q = -4; q <= 4; q++) for (const s of [-1, 1]) k.sign(String(50 - Math.abs(q) * 10).split('').join(' '), q * 10 * yard, Y + 0.02, s * 15.5 + (s > 0 ? 0.9 : -0.9), s > 0 ? 0 : Math.PI, 4.2, 1.9, { ink: '#f4f4f0', lean: -Math.PI / 2, lit: 0.5 });
  k.flat(circle(0, 0, 6.2, 40), Y + 0.014, red, K.TURF); k.flat(circle(0, 0, 5.6, 40), Y + 0.02, black, K.TURF); k.sign(site.team[0], 0, Y + 0.03, 4.1, 0, 8, 8.2, { ink: '#ffffff', lean: -Math.PI / 2, lit: 0.5 });
  for (const s of [-1, 1]) for (let q = -4; q <= 4; q++) if (Math.abs(q) > 0) k.item('bench', q * 4.4, s * 31.5, s > 0 ? Math.PI : 0);
  k.solid(wall.filter((_, i) => i % 1 === 0), 55, (i) => gate(i)); k.solid(back, 9.4, gate);
  yield;

  k.leave();
  // ---- in front of it: a steel bird of prey ten metres high, trees, flags ----
  const E = (A + k.w / 2) / 2 + 4; kestrel(k, E, 0);
  for (const s of [-1, 1]) for (let q = 0; q < 4; q++) k.item('flagpole', A + 12 + q * 13, s * 34, 0);
  for (const s of [-1, 1]) for (let q = 0; q < 6; q++) { k.item('planterbox', A + 10 + q * 10, s * 52, 0); k.item('bench', A + 14 + q * 10, s * 49, s > 0 ? Math.PI : 0); }
}

// perched on a ball, its wings up
function kestrel(k, u, v) {
  const y = 3.4, c = '#c5cad0'; k.cone(u, v, 7, 6.4, 0, 0.9, 40, '#3a3c40', K.STONE); k.cone(u, v, 4.6, 4.4, 0.9, 1.7, 32, '#55585c', K.STONE); k.post(u, v, 6.6, 2);
  k.lathe(u, v, [[0.4, 1.7], [1.6, 2.0], [2.3, 2.9], [2.4, 3.7], [2.0, 4.6], [1.0, 5.2], [0.2, 5.4]], 20, '#6d4a2a', K.METAL);
  // the body leans east, over the street
  const spine = [[-3.2, 4.6, 0.25], [-1.9, 5.4, 0.9], [-0.4, 6.7, 1.5], [0.9, 8.4, 1.62], [1.9, 10, 1.25], [2.6, 11.1, 0.95], [3.3, 11.6, 0.8], [3.9, 11.4, 0.42], [4.5, 10.8, 0.06]];
  k.skin(spine.map(([x, h, r], i) => { const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; return Array.from({ length: 14 }, (_, q) => { const t = q / 14 * TAU, e = 1 + 0.05 * Math.sin(t * 7 + i); return [u + x + nx * Math.cos(t) * r * e, h + ny * Math.cos(t) * r * e, v + Math.sin(t) * r * e]; }); }), c, K.PANEL, { closed: true, toward: [u, 8, v] });
  for (const s of [-1, 1]) {
    k.cone(u + 3.35, v + s * 0.62, 0.16, 0.02, 11.7, 11.9, 8, '#111', K.PLAIN);
    k.rod([u - 0.2, 6, v + s * 0.8], [u + 0.2, y + 1.6, v + s * 0.9], 0.3, '#b98a2c', 7);
    for (let f = 0; f < 13; f++) { const t = f / 12, a = 0.5 + t * 1.15, l = 6.2 + 3.4 * Math.sin(t * 2.2), x0 = u + 1.2 - t * 2.6, y0 = 8.9 - t * 0.7, z0 = v + s * (1.2 + (1 - t) * 1.6), x1 = x0 - Math.sin(a) * l * 0.55, y1 = y0 + Math.cos(a * 0.8) * l, z1 = z0 + s * (l * 0.55 * (1 - t * 0.35)), w = 0.42; k.sheet([[x0 - w, y0, z0], [x0 + w, y0, z0], [x1 + w * 0.7, y1, z1], [x1 - w * 0.5, y1 + 0.5, z1]], f % 2 ? '#b2b8bf' : '#d3d7db', K.METAL); }
  }
  for (let f = -2; f <= 2; f++) k.sheet([[u - 2.4, 5.4, v + f * 0.25], [u - 2.4, 5.1, v + f * 0.25 + 0.3], [u - 7, 2.9, v + f * 0.8 + 0.4], [u - 7, 3.1, v + f * 0.8 - 0.3]], '#b2b8bf', K.METAL);
}
void step; void rnd;
