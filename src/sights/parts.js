// What old and new public buildings are put together from: columns and pediments,
// sash windows, hipped roofs, domes, clocks, stands of seats, masts of lights,
// hangars and aeroplanes. Everything here faces south at its own (u, v); turn it
// with Kit.at.
import { K, TAU, mix, rect, circle, rnd, spin, grow, clamp } from './kit.js';

// ---- classical ----

// a column from y0 to y1. `order`: tuscan, ionic or corinthian
export function column(k, u, v, r, y0, y1, colour = '#ece6d8', order = 'tuscan', kind = K.STONE) {
  const h = y1 - y0, n = k.far ? 6 : 14, cap = order === 'corinthian' ? r * 2.3 : r * 0.9;
  if (k.far) { k.cone(u, v, r, r * 0.86, y0, y1, n, colour, kind); return; }
  k.box(u, v, r * 2.9, r * 2.9, y0, y0 + r * 0.45, colour, kind);
  const shaft = [[r * 1.38, y0 + r * 0.45], [r * 1.38, y0 + r * 0.7], [r * 1.12, y0 + r * 0.85], [r * 1.24, y0 + r * 1.05], [r, y0 + r * 1.25], [r * 0.99, y0 + h * 0.4], [r * 0.84, y1 - cap - r * 0.3], [r * 0.95, y1 - cap - r * 0.22], [r * 0.84, y1 - cap - r * 0.1]];
  if (order === 'corinthian') shaft.push([r * 0.86, y1 - cap], [r * 1.12, y1 - cap * 0.66], [r * 0.98, y1 - cap * 0.62], [r * 1.26, y1 - cap * 0.3], [r * 1.08, y1 - cap * 0.27], [r * 1.36, y1 - r * 0.32]); else shaft.push([r * 0.86, y1 - r * 0.62], [r * 1.2, y1 - r * 0.32]);
  k.lathe(u, v, shaft, n, colour, kind);
  k.box(u, v, r * 2.7, r * 2.7, y1 - r * 0.32, y1, colour, kind, { under: true });
  // scrolls, or leaves curling out under the corners
  if (order === 'ionic') for (const s of [-1, 1]) for (const e of [-1, 1]) k.rod([u + s * r * 1.12, y1 - r * 0.62, v + e * r * 1.06], [u + s * r * 1.12, y1 - r * 0.62, v + e * r * 0.5], r * 0.36, colour, 9, kind);
  if (order === 'corinthian') for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; k.bar(u + Math.cos(a) * r * 1.16, v + Math.sin(a) * r * 1.16, r * 0.3, r * 0.42, a, y1 - cap * 0.5, y1 - cap * 0.18, colour, kind); }
}

// what lies on the columns: a plain course, a frieze and a cornice with its teeth
export function entablature(k, ring, y, h, colour, { teeth = true, kind = K.STONE, frieze = colour } = {}) {
  k.band(ring, y, y + h * 0.3, 0.06, colour, kind); k.prism(ring, y + h * 0.3, y + h * 0.66, frieze, kind, { roof: null }); if (k.far) { k.band(ring, y + h * 0.66, y + h, h * 0.4, colour, kind); return; }
  k.band(ring, y + h * 0.62, y + h * 0.7, h * 0.12, colour, kind); k.band(ring, y + h * 0.82, y + h * 0.92, h * 0.42, colour, kind); k.band(ring, y + h * 0.92, y + h, h * 0.52, colour, kind);
  if (teeth) { const out = grow(ring, h * 0.17), n = out.length; for (let i = 0; i < n; i++) { const a = out[i], b = out[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.floor(l / (h * 0.34)), t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (l > 90) continue; for (let q = 0; q < m; q++) { const s = (q + 0.5) / m; k.bar(mix(a[0], b[0], s), mix(a[1], b[1], s), h * 0.17, h * 0.24, t, y + h * 0.7, y + h * 0.82, colour, kind); } } }
}
// a three-cornered gable `w` wide with its face at v, `deep` back from it
export function pediment(k, u, v, w, rise, y, deep, colour, { kind = K.STONE, field = colour, roof = '#74706a', seal = null } = {}) {
  const e = w / 2 + 0.5, a = [u - e, y, v], b = [u + e, y, v], c = [u, y + rise, v], t = Math.min(0.55, rise * 0.2);
  k.tri([u - e, y, v - 0.35], [u + e, y, v - 0.35], [u, y + rise, v - 0.35], field, kind, [0, 0, 1]);
  for (const s of [-1, 1]) {
    const p = s < 0 ? a : b, top = (q, o) => [q[0], q[1] + t, q[2] + o];
    k.quad([p[0], p[1], v + 0.28], [c[0], c[1], v + 0.28], top(c, 0.28), top(p, 0.28), colour, kind, [0, 0, 1]); if (!k.far) k.quad([p[0], p[1], v + 0.28], [c[0], c[1], v + 0.28], [c[0], c[1], v - 0.35], [p[0], p[1], v - 0.35], colour, kind, [0, -1, 0]);
    k.quad(top(p, 0.32), top(c, 0.32), [c[0], c[1] + t, v - deep], [p[0], p[1] + t, v - deep], roof, K.SEAM, [s, 2, 0]);
  }
  if (seal && !k.far) { const r = rise * 0.27; k.rod([u, y + rise * 0.4, v - 0.35], [u, y + rise * 0.4, v - 0.2], r, seal, 20, kind); k.poly(Array.from({ length: 20 }, (_, i) => [u + Math.cos(i / 20 * TAU) * r, y + rise * 0.4 + Math.sin(i / 20 * TAU) * r, v - 0.2]), seal, kind, [0, 0, 1]); k.poly(Array.from({ length: 20 }, (_, i) => [u + Math.cos(i / 20 * TAU) * r * 0.8, y + rise * 0.4 + Math.sin(i / 20 * TAU) * r * 0.8, v - 0.19]), colour, kind, [0, 0, 1]); }
}
// a porch of `n` columns on a floor `y0` up, its back against the wall at v and reaching `deep` out;
// a flight of steps in front. h: height of the columns
export function portico(k, u, v, w, deep, y0, h, { n = 6, r = 0.5, colour = '#ece6d8', order = 'ionic', rise = w * 0.13, top = 'pediment', steps = true, kind = K.STONE, words = '', ink = '#5a5044', seal = null, floor = colour, back = 6, wide = 0.7, open = false } = {}) {
  const y1 = y0 + h, e = Math.max(0.9, r * 2), front = v + deep, ring = rect(u, v + deep / 2, w, deep);
  if (y0 > 0 && open) { k.box(u, v + deep / 2 + 0.3, w + 1.2, deep + 0.9, y0 - 0.7, y0, floor, kind, { under: true }); k.deck(u, v + deep / 2 + 0.3, w + 1.2, deep + 0.9, y0); } else if (y0 > 0) { k.box(u, v + deep / 2 + 0.3, w + 1.2, deep + 0.9, 0, y0, floor, kind); k.deck(u, v + deep / 2 + 0.3, w + 1.2, deep + 0.9, y0); if (steps) { const run = y0 / 0.165 * 0.3; k.steps(u, front + 0.7 + run, u, front + 0.7, w * wide, 0, y0, floor, K.CONCRETE); if (!k.far) for (const s of [-1, 1]) { k.box(u + s * (w * wide / 2 + 0.5), front + 0.7 + run / 2, 0.9, run, 0, y0, colour, kind); k.solid(rect(u + s * (w * wide / 2 + 0.5), front + 0.7 + run / 2, 0.9, run), y0); } } for (const s of [-1, 1]) if (wide < 0.95 || !steps) k.wall([u + s * (w / 2 + 0.6), front + 0.75], [u + s * (steps ? w * wide / 2 : 0), front + 0.75], y0 - 0.2); }
  for (let i = 0; i < n; i++) { const x = u + (i / (n - 1) - 0.5) * (w - e * 1.5); column(k, x, front - e * 0.75, r, y0, y1, colour, order, kind); k.post(x, front - e * 0.75, r * 1.2, y1); }
  if (!k.far) for (const s of [-1, 1]) for (let q = 1; q * 3.4 < deep - 1.4; q++) { const x = u + s * (w / 2 - e * 0.75), z = front - e * 0.75 - q * (deep / Math.ceil(deep / 3.4)); if (z > v + 1) { column(k, x, z, r, y0, y1, colour, order, kind); k.post(x, z, r * 1.2, y1); } }
  k.flat(ring, y1 - 0.01, colour, K.PLAIN, -1); const H = Math.max(1.1, h * 0.17); entablature(k, ring, y1, H, colour, { kind });
  if (words && !k.far) k.sign(words, u, y1 + H * 0.33, front + 0.03, 0, Math.min(w * 0.86, words.length * H * 0.36), H * 0.3, { ink, lit: 0.3 });
  if (top === 'pediment') pediment(k, u, front, w + H, rise, y1 + H, deep + back, colour, { kind, seal }); else { k.flat(rect(u, v + deep / 2, w + H, deep + H * 0.8), y1 + H + 0.01, '#8f8c84', K.TAR); if (top === 'rail') balustrade(k, [[u - w / 2, v], [u - w / 2, front], [u + w / 2, front], [u + w / 2, v]], y1 + H, colour, kind); }
  return y1 + H;
}
// a stone rail on fat little posts along a line of spots
export function balustrade(k, line, y, colour = '#e6e0d2', kind = K.STONE, h = 1) {
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), m = (s) => [mix(a[0], b[0], s), mix(a[1], b[1], s)]; const c = m(0.5);
    k.bar(c[0], c[1], l, 0.34, t, y + h - 0.16, y + h, colour, kind); if (k.far) { k.bar(c[0], c[1], l, 0.2, t, y, y + h, colour, kind); continue; }
    k.bar(c[0], c[1], l, 0.34, t, y, y + 0.14, colour, kind); for (let q = 0.3; q < l - 0.15; q += 0.42) { const p = m(q / l); k.rod([p[0], y + 0.14, p[1]], [p[0], y + h * 0.5, p[1]], 0.11, colour, 5, kind, 0.055); k.rod([p[0], y + h * 0.5, p[1]], [p[0], y + h - 0.16, p[1]], 0.055, colour, 5, kind, 0.09); }
  }
  if (!k.far) for (const p of line) k.box(p[0], p[1], 0.52, 0.52, y, y + h + 0.12, colour, kind);
}

// ---- windows and doors ----

// a window in a wall whose outside is at v. `head`: flat, arch, stone (a lintel), hood or ped. `bars`: panes across and up
export function sash(k, u, v, y, w, h, { bars = [2, 4], frame = '#ece8de', stone = '#d8d0bf', head = 'stone', shutter = null, trade = 'flat', use = 0, seed = Math.round(u * 7 + y * 13 + v), sill = true, lite = false } = {}) {
  const top = y + h, arch = head === 'arch';
  if (k.far) { k.quad([u - w / 2, y, v + 0.04], [u + w / 2, y, v + 0.04], [u + w / 2, top, v + 0.04], [u - w / 2, top, v + 0.04], '#2a3037', K.PLAIN, [0, 0, 1]); return; }
  k.pane(u - w / 2, v, u + w / 2, v, y, top, { trade, use, seed: Math.abs(seed) % 997 });
  const thin = (x, z, a, o) => k.quad([x - a[0] / 2, z, v + o], [x + a[0] / 2, z, v + o], [x + a[0] / 2, z + a[1], v + o], [x - a[0] / 2, z + a[1], v + o], frame, K.PLAIN, [0, 0, 1]), b = lite ? thin : (x, z, a, o, c = frame) => k.box(x, v + o / 2, a[0], o, z, z + a[1], c, K.PLAIN), f = 0.09;
  b(u - w / 2 + f / 2, y, [f, h], 0.09); b(u + w / 2 - f / 2, y, [f, h], 0.09); b(u, top - f, [w, f], 0.09); b(u, y, [w, f], 0.09); b(u, y + h / 2 - 0.035, [w, 0.07], 0.075);
  for (let i = 1; i < bars[0]; i++) thin(u - w / 2 + w * i / bars[0], y, [0.035, h], 0.055); for (let j = 1; j < bars[1]; j++) if (j * 2 !== bars[1]) thin(u, y + h * j / bars[1], [w, 0.035], 0.055);
  if (sill) k.box(u, v + 0.12, w + 0.36, 0.24, y - 0.17, y, stone, K.STONE, { under: true });
  if (arch) { const n = lite ? 5 : 10, r = w / 2, p = (i, q) => { const a = Math.PI * (1 - i / n); return [u + Math.cos(a) * q, top + Math.sin(a) * q, v]; }, at = (p_, o) => [p_[0], p_[1], v + o]; for (let i = 0; i < n; i++) { k.tri([u, top, v + 0.03], at(p(i, r), 0.03), at(p(i + 1, r), 0.03), '#262d33', K.PLAIN, [0, 0, 1]); k.quad(at(p(i, r), 0.12), at(p(i + 1, r), 0.12), at(p(i + 1, r + 0.24), 0.12), at(p(i, r + 0.24), 0.12), stone, K.STONE, [0, 0, 1]); if (!lite) k.quad(at(p(i, r + 0.24), 0.12), at(p(i + 1, r + 0.24), 0.12), at(p(i + 1, r + 0.24), 0), at(p(i, r + 0.24), 0), stone, K.STONE, [0, 1, 0]); } if (lite) k.quad([u - 0.02, top, v + 0.055], [u + 0.02, top, v + 0.055], [u + 0.02, top + r, v + 0.055], [u - 0.02, top + r, v + 0.055], frame, K.PLAIN, [0, 0, 1]); else for (const a of [0.25, 0.5, 0.75]) k.rod([u, top, v + 0.05], [u + Math.cos(a * Math.PI) * r, top + Math.sin(a * Math.PI) * r, v + 0.05], 0.025, frame, 4, K.PLAIN); k.box(u, v + 0.1, 0.26, 0.2, top + r - 0.02, top + r + 0.42, stone, K.STONE); }
  else if (head === 'stone') k.box(u, v + 0.06, w + 0.44, 0.12, top, top + 0.3, stone, K.STONE, { under: true });
  else if (head === 'hood') { k.box(u, v + 0.05, w + 0.3, 0.1, top, top + 0.26, stone, K.STONE); k.box(u, v + 0.17, w + 0.56, 0.34, top + 0.26, top + 0.42, stone, K.STONE, { under: true }); for (const s of [-1, 1]) k.box(u + s * (w / 2 + 0.08), v + 0.1, 0.14, 0.2, top - 0.06, top + 0.26, stone, K.STONE); }
  else if (head === 'ped') { k.box(u, v + 0.17, w + 0.56, 0.34, top + 0.1, top + 0.26, stone, K.STONE, { under: true }); const e = w / 2 + 0.28, z = v + 0.34; k.tri([u - e, top + 0.26, z - 0.05], [u + e, top + 0.26, z - 0.05], [u, top + 0.26 + e * 0.55, z - 0.05], stone, K.STONE, [0, 0, 1]); for (const s of [-1, 1]) k.quad([u + s * e, top + 0.28, z], [u, top + 0.28 + e * 0.55, z], [u, top + 0.28 + e * 0.55, v], [u + s * e, top + 0.28, v], stone, K.STONE, [s, 1.8, 0]); }
  if (shutter) for (const s of [-1, 1]) { const x = u + s * (w * 0.75 + 0.06), z = v + 0.05; k.box(x, z, w * 0.48, 0.07, y, top, shutter, K.PLAIN); for (let q = 0.12; q < h - 0.1; q += 0.16) k.box(x, z + 0.045, w * 0.38, 0.03, y + q, y + q + 0.07, shutter, K.PLAIN); }
}
// a front door with its light over it
export function door(k, u, v, y, w, h, { colour = '#3a2a1e', frame = '#ece8de', stone = '#d8d0bf', fan = true, leaves = 2 } = {}) {
  if (k.far) { k.quad([u - w / 2, y, v + 0.04], [u + w / 2, y, v + 0.04], [u + w / 2, y + h, v + 0.04], [u - w / 2, y + h, v + 0.04], colour, K.PLAIN, [0, 0, 1]); return; }
  k.box(u, v + 0.05, w, 0.1, y, y + h, colour, K.PLAIN); for (let l = 0; l < leaves; l++) { const x = u - w / 2 + (l + 0.5) * w / leaves; for (const [a, b] of [[0.14, 0.4], [0.46, 0.9]]) { k.box(x, v + 0.11, w / leaves * 0.62, 0.03, y + h * a, y + h * b, colour, K.PLAIN); } k.rod([x + (l ? -1 : 1) * w / leaves * 0.38, y + 1.02, v + 0.1], [x + (l ? -1 : 1) * w / leaves * 0.38, y + 1.02, v + 0.2], 0.045, '#c9a24a', 6); }
  for (const s of [-1, 1]) k.box(u + s * (w / 2 + 0.13), v + 0.09, 0.26, 0.18, y, y + h + (fan ? 0.6 : 0), frame, K.PLAIN); k.box(u, v + 0.09, w + 0.52, 0.18, y + h, y + h + 0.1, frame, K.PLAIN);
  if (fan) { k.glow = 0.5; k.box(u, v + 0.04, w, 0.06, y + h + 0.1, y + h + 0.6, '#e9d9ae', K.PLAIN); k.glow = 0; for (let i = 1; i < 5; i++) k.box(u - w / 2 + w * i / 5, v + 0.08, 0.03, 0.04, y + h + 0.1, y + h + 0.6, frame, K.PLAIN); }
  k.box(u, v + 0.15, w + 0.8, 0.3, y + h + (fan ? 0.6 : 0.1), y + h + (fan ? 0.82 : 0.32), stone, K.STONE, { under: true });
}
// rows of windows along a wall `w` wide whose outside is at v; `skip(i, floor)` leaves one out
export function windows(k, u, v, w, n, floors, more = {}, skip = null) { floors.forEach(([y, h, wide = 1.1, own = {}], f) => { for (let i = 0; i < n; i++) if (!skip?.(i, f)) sash(k, u + ((i + 0.5) / n - 0.5) * w, v, y, wide, h, { ...more, ...own }); }); }

// rows of windows on a wall `w` wide that faces south at v = 0, `n` across and `floors` up from y0, `h` a floor. `style`:
// plain, ledge (a thin shelf over each row, round the corner by `turn`), balcony (slab, glass rail, walls between) or arch
export function bays(k, w, y0, floors, h, n, { style = 'plain', ww = w / n * 0.52, wh = h * 0.56, frame = '#f1efe8', slab = '#eeece4', rail = '#8fb0b8', deep = 1.7, seed = 0, skip = null, sill = h * 0.25, ledge = slab, kind = K.PLAIN, door = false } = {}) {
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * h; if (style === 'balcony') { k.box(0, deep / 2, w, deep, y - 0.2, y, slab, kind, { under: true }); if (!k.far) { k.quad([-w / 2, y + 0.06, deep - 0.05], [w / 2, y + 0.06, deep - 0.05], [w / 2, y + 1, deep - 0.05], [-w / 2, y + 1, deep - 0.05], rail, K.GLASS, [0, 0, 1]); k.box(0, deep - 0.05, w, 0.07, y + 1, y + 1.06, '#dfe3e2', K.METAL, { under: true }); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * w; for (const s of [-1, 1]) k.quad([x + s * 0.06, y, 0], [x + s * 0.06, y, deep], [x + s * 0.06, y + h - 0.2, deep], [x + s * 0.06, y + h - 0.2, 0], slab, kind, [s, 0, 0]); k.quad([x - 0.06, y, deep], [x + 0.06, y, deep], [x + 0.06, y + h - 0.2, deep], [x - 0.06, y + h - 0.2, deep], slab, kind, [0, 0, 1]); } } }
    if (style === 'ledge' && !k.far) k.box(0, 0.3, w, 0.6, y + sill + wh + 0.12, y + sill + wh + 0.24, ledge, kind, { under: true });
    if (k.far) { k.quad([-w / 2, y + sill, 0.04], [w / 2, y + sill, 0.04], [w / 2, y + sill + wh, 0.04], [-w / 2, y + sill + wh, 0.04], '#4c5a63', K.STANDS, [0, 0, 1], [[0, 0], [w, 0], [w, 1], [0, 1]]); continue; }
    for (let i = 0; i < n; i++) { if (skip?.(i, f)) continue; const x = ((i + 0.5) / n - 0.5) * w, low = style === 'balcony' || door ? y + 0.08 : y + sill, top = y + sill + wh, a = x - ww / 2, b = x + ww / 2; k.pane(a, 0, b, 0, low, top, { trade: 'flat', use: 0, seed: (seed * 13 + i * 7 + f * 31) % 997 }); for (const [p, q, r, s] of [[a - 0.08, a + 0.05, low, top], [b - 0.05, b + 0.08, low, top], [a, b, top - 0.05, top + 0.08], [a, b, low - 0.08, low + 0.05], [x - 0.03, x + 0.03, low, top]]) k.quad([p, r, 0.05], [q, r, 0.05], [q, s, 0.05], [p, s, 0.05], frame, K.PLAIN, [0, 0, 1]);
      if (style === 'arch') { const m = 6, r = ww / 2; for (let j = 0; j < m; j++) { const P = (t, g) => [x + Math.cos(t) * g, top + Math.sin(t) * g, 0.045], t0 = j / m * Math.PI, t1 = (j + 1) / m * Math.PI; k.tri([x, top, 0.045], P(t0, r), P(t1, r), '#2a343b', K.PLAIN, [0, 0, 1]); k.quad(P(t0, r), P(t1, r), P(t1, r + 0.16), P(t0, r + 0.16), frame, K.PLAIN, [0, 0, 1]); } } }
  }
}

// a long wall in bays, its outside at v = 0: piers, a plinth, a cornice, and an arch or a tall window in each bay.
// `fill`: gate (dark, with bars), glass, or blind
export function arcade(k, w, h, { n = Math.max(1, Math.round(w / 7.5)), brick = '#8a4632', stone = '#d8d0bf', fill = 'gate', arch = true, kind = K.BRICK, share = 0.62, top = 0.78, wall = true, seed = 1 } = {}) {
  if (wall) k.box(0, -0.2, w, 0.4, 0, h, brick, kind, { roof: stone }); if (k.far) return;
  const bay = w / n, a = bay * share, r = arch ? a / 2 : 0, hi = h * top - r;
  k.box(0, 0.08, w, 0.16, 0, 0.9, stone, K.STONE); k.box(0, 0.22, w + 0.5, 0.44, h - 0.55, h, stone, K.STONE, { under: true }); k.box(0, 0.1, w, 0.2, h - 1.15, h - 0.95, stone, K.STONE, { under: true });
  for (let i = 0; i <= n; i++) k.box(-w / 2 + i * bay, 0.16, bay * (1 - share) * 0.5, 0.32, 0.9, h - 0.55, brick, kind);
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (i + 0.5) * bay, p = (t, q) => [u - Math.cos(t) * q, hi + Math.sin(t) * q], dark = fill === 'glass' ? '#33424c' : '#1c1e20', m = fill === 'glass' ? K.METAL : K.PLAIN;
    if (fill === 'glass') k.pane(u - a / 2, 0, u + a / 2, 0, 0.9, hi, { trade: 'lobby', use: 3, seed: seed + i, floor: 0.1 }); else k.quad([u - a / 2, 0.02, 0.03], [u + a / 2, 0.02, 0.03], [u + a / 2, hi, 0.03], [u - a / 2, hi, 0.03], dark, m, [0, 0, 1]);
    for (const s of [-1, 1]) k.box(u + s * (a / 2 + 0.12), 0.12, 0.26, 0.24, 0, hi, stone, K.STONE);
    if (arch) for (let q = 0; q < 12; q++) { const t0 = q / 12 * Math.PI, t1 = (q + 1) / 12 * Math.PI, [x0, y0] = p(t0, r), [x1, y1] = p(t1, r), [x2, y2] = p(t1, r + 0.34), [x3, y3] = p(t0, r + 0.34); k.tri([u, hi, 0.03], [x0, y0, 0.03], [x1, y1, 0.03], dark, m, [0, 0, 1]); k.quad([x0, y0, 0.24], [x1, y1, 0.24], [x2, y2, 0.24], [x3, y3, 0.24], stone, K.STONE, [0, 0, 1]); k.quad([x0, y0, 0.24], [x1, y1, 0.24], [x1, y1, 0.03], [x0, y0, 0.03], stone, K.STONE, [u - x0, hi - y0 - 0.1, 0]); k.quad([x3, y3, 0.24], [x2, y2, 0.24], [x2, y2, 0], [x3, y3, 0], stone, K.STONE, [x3 - u, y3 - hi + 0.1, 0]); }
    else k.box(u, 0.12, a + 0.5, 0.24, hi, hi + 0.35, stone, K.STONE, { under: true });
    if (fill === 'gate') for (let x = -a / 2 + 0.2; x < a / 2; x += 0.24) k.box(u + x, 0.07, 0.035, 0.035, 0.1, arch ? hi + Math.sqrt(Math.max(0, r * r - x * x)) * 0.98 : hi, '#3c4043', K.METAL); if (fill === 'gate') k.box(u, 0.08, a, 0.05, 2.5, 2.58, '#3c4043', K.METAL);
    if (fill === 'glass') { for (let q = 1; q < 4; q++) k.box(u - a / 2 + a * q / 4, 0.07, 0.07, 0.08, 0.9, hi + (arch ? r * 0.8 : 0), '#e6e1d4', K.PLAIN); for (let y = 2.4; y < hi; y += 1.5) k.box(u, 0.07, a, 0.07, y, y + 0.06, '#e6e1d4', K.PLAIN); }
  }
}

// ---- roofs ----

// four slopes, or two with gables (`gable`: what the ends are made of), over w by d at y
export function roof(k, u, v, w, d, y, rise, colour, { eave = 0.7, gable = null, kind = K.TILES, wall = K.CLAP, trim = '#ece8de' } = {}) {
  const turn = d > w; if (turn) { k.at(u, v, Math.PI / 2, () => roof(k, 0, 0, d, w, y, rise, colour, { eave, gable, kind, wall, trim })); return; }
  const a = u - w / 2 - eave, b = u + w / 2 + eave, c = v - d / 2 - eave, e = v + d / 2 + eave, r = gable ? 0 : Math.min(d, w) / 2 + eave, p = (x, z, up = 0) => [x, y + up, z], l = Math.hypot(d / 2 + eave, rise), s = (x0, x1, x2, x3) => [[x0, 0], [x1, 0], [x2, l], [x3, l]];
  k.quad(p(a, e), p(b, e), p(b - r, v, rise), p(a + r, v, rise), colour, kind, [0, 1, 1], s(a, b, b - r, a + r)); k.quad(p(a, c), p(b, c), p(b - r, v, rise), p(a + r, v, rise), colour, kind, [0, 1, -1], s(a, b, b - r, a + r));
  if (gable) { const g = rise * (d / 2) / (d / 2 + eave); for (const q of [-1, 1]) { const x = u + q * w / 2; k.tri([x, y, v - d / 2], [x, y, v + d / 2], [x, y + g, v], gable, wall, [q, 0, 0]); if (!k.far) for (const m of [-1, 1]) { const o = u + q * (w / 2 + eave); k.quad([o, y, v + m * (d / 2 + eave)], [o, y + rise, v], [o, y + rise - 0.3, v], [o, y - 0.3, v + m * (d / 2 + eave)], trim, K.PLAIN, [q, 0, 0]); } } }
  else { k.tri(p(a, c), p(a, e), p(a + r, v, rise), colour, kind, [-1, 1, 0], [[c, 0], [e, 0], [v, l]]); k.tri(p(b, c), p(b, e), p(b - r, v, rise), colour, kind, [1, 1, 0], [[c, 0], [e, 0], [v, l]]); }
  if (k.far) return; k.flat([[a, c], [b, c], [b, e], [a, e]], y - 0.01, trim, K.PLAIN, -1); for (const [m, n, q, t] of [[(a + b) / 2, e, b - a, 0.12], [(a + b) / 2, c, b - a, 0.12], [a, v, 0.12, e - c], [b, v, 0.12, e - c]]) k.box(m, n, q, t, y - 0.24, y + 0.03, trim, K.PLAIN);
  k.beam([a + r, y + rise + 0.08, v], [b - r, y + rise + 0.08, v], 0.3, 0.14, colour, K.PLAIN);
}
// a house of the South in one or two floors, its front at the south, on a base `y0` up: verandas `porch` deep on the
// sides named, shutters, a roof of four slopes with its chimneys. `rail`: iron (cast, lacy) or wood
export function house(k, { w = 12, d = 9, floors = 2, h = 3.5, y0 = 0.7, wall = '#ece6cf', kind = K.CLAP, trim = '#f3f0e6', roof: top = '#6c6f70', roofKind = K.SEAM, porch = 2.6, sides = 's', shutters = '#33513f', rail = 'wood', rise = 0.34, bays = Math.max(3, Math.round(w / 2.9) | 1), chimneys = 1 } = {}) {
  const H = y0 + floors * h, ring = rect(0, 0, w, d), out = (s) => (sides.includes(s) ? porch : 0), a = -w / 2 - out('w'), b = w / 2 + out('e'), c = -d / 2 - out('n'), e = d / 2 + out('s'), R = [[a, c], [b, c], [b, e], [a, e]], iron = rail === 'iron', post = iron ? '#2c3a36' : trim;
  k.prism(ring, 0, y0, '#a79c8a', K.STONE, { roof: null }); k.prism(ring, y0, H, wall, kind, { roof: null }); k.solid(ring, H);
  k.at((a + b) / 2, (c + e) / 2, 0, () => roof(k, 0, 0, b - a, e - c, H, Math.min(b - a, e - c) * rise, top, { eave: 0.5, kind: roofKind, trim })); if (chimneys) for (const s of [-1, 1]) chimney(k, s * w * 0.3, -d * 0.12, H, H + Math.min(b - a, e - c) * rise + 1.1, '#9a5a44');
  if (k.far) { if (sides) for (let f = 0; f <= floors - 1; f++) k.prism(R, y0 + f * h - 0.12, y0 + f * h, trim, K.PLAIN); return H; }
  // tall windows with their shutters on every side, a door in the middle of the front, long ones behind a veranda
  const at = { s: [0, d / 2, 0, w, bays], n: [0, -d / 2, Math.PI, w, bays], e: [w / 2, 0, Math.PI / 2, d, Math.max(2, bays - 2)], w: [-w / 2, 0, -Math.PI / 2, d, Math.max(2, bays - 2)] };
  for (const [s, [u, v, yaw, l, n]] of Object.entries(at)) k.at(u, v, yaw, () => { for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (l - 0.8), y = y0 + f * h; if (s === 's' && f === 0 && i === n >> 1) door(k, x, 0, y + 0.02, 1.1, 2.4, { colour: shutters, stone: trim, frame: trim }); else sash(k, x, 0, y + (sides.includes(s) ? 0.12 : 0.75), 1, sides.includes(s) ? 2.5 : 1.85, { bars: [2, sides.includes(s) ? 5 : 4], stone: trim, head: 'stone', shutter: shutters, sill: !sides.includes(s) }); } });
  if (!sides) { k.steps(0, d / 2 + 1.2 + y0 * 1.8, 0, d / 2 + 0.1, 1.8, 0, y0, '#b8b0a0'); return H; }
  // the verandas: a floor at every storey, posts, rails, brackets like lace
  const only = (l, v) => l.filter(([p, q]) => v(p, q));
  for (let f = 0; f < floors; f++) { const y = y0 + f * h; k.prism(R, f ? y - 0.22 : 0, y, f ? trim : '#a79c8a', f ? K.PLAIN : K.STONE, { roof: '#8f8876', roofKind: K.BOARDS, under: f ? '#cfdcdc' : null }); if (f) { k.prism(ring, y, y + 0.01, wall, kind, { roof: null }); } else k.deck((a + b) / 2, (c + e) / 2, b - a, e - c, y0); }
  k.flat(R, H - 0.02, '#cfdcdc', K.BOARDS, -1);
  const edges = []; if (sides.includes('s')) edges.push([[a, e], [b, e]]); if (sides.includes('n')) edges.push([[b, c], [a, c]]); if (sides.includes('e')) edges.push([[b, e], [b, c]]); if (sides.includes('w')) edges.push([[a, c], [a, e]]);
  for (const [p, q] of edges) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(2, Math.round(l / 2.7)), g = (t, i = 0.12) => { const m = [mix(p[0], q[0], t), mix(p[1], q[1], t)]; return [clamp(m[0], a + i, b - i), clamp(m[1], c + i, e - i)]; }, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, way = (f, i) => f === 0 && p[1] === e && q[1] === e && Math.abs((g(i / n)[0] + g((i + 1) / n)[0]) / 2) < l / n * 0.6;
    for (let f = 0; f < floors; f++) { const y = y0 + f * h, t1 = y + h - 0.22; for (let i = 0; i <= n; i++) { const m = g(i / n); if (iron) k.rod([m[0], y, m[1]], [m[0], t1, m[1]], 0.05, post, 7); else k.box(m[0], m[1], 0.17, 0.17, y, t1, post, K.PLAIN); if (f === 0) k.post(m[0], m[1], 0.12, t1); for (const s of [-1, 1]) if (i + s >= 0 && i + s <= n) { const z = [m[0] + ux * s * 0.55, m[1] + uz * s * 0.55]; if (iron) { k.rod([m[0], t1 - 0.6, m[1]], [z[0], t1 - 0.03, z[1]], 0.025, post, 4); k.rod([m[0] + ux * s * 0.12, t1 - 0.18, m[1] + uz * s * 0.12], [z[0], t1 - 0.32, z[1]], 0.015, post, 4); } else k.beam([m[0], t1 - 0.38, m[1]], [z[0], t1, z[1]], 0.06, 0.12, post, K.PLAIN); } }
      for (let i = 0; i < n; i++) { if (way(f, i)) continue; const m = g(i / n), o = g((i + 1) / n), sp = Math.hypot(o[0] - m[0], o[1] - m[1]), bars = Math.round(sp / (iron ? 0.2 : 0.17)); k.beam([m[0], y + 0.96, m[1]], [o[0], y + 0.96, o[1]], 0.08, 0.06, post, K.PLAIN); k.beam([m[0], y + 0.18, m[1]], [o[0], y + 0.18, o[1]], 0.06, 0.05, post, K.PLAIN); for (let z = 1; z < bars; z++) { const t = z / bars, r = [mix(m[0], o[0], t), mix(m[1], o[1], t)]; k.rod([r[0], y + 0.14, r[1]], [r[0], y + 0.92, r[1]], iron ? 0.011 : 0.022, post, iron ? 3 : 4, K.PLAIN); if (iron && z % 2) { k.rod([r[0] - ux * 0.08, y + 0.72, r[1] - uz * 0.08], [r[0] + ux * 0.08, y + 0.86, r[1] + uz * 0.08], 0.01, post, 3); } } if (f === 0) k.wall(m, o, y0 + 1); }
      k.beam([p[0], t1 + 0.02, p[1]], [q[0], t1 + 0.02, q[1]], 0.16, 0.2, trim, K.PLAIN); }
    if (p[1] === e && q[1] === e) k.steps(0, e + y0 / 0.165 * 0.3 + 0.1, 0, e - 0.05, 2.1, 0, y0, '#b8b0a0'); }
  for (const s of [-1, 1]) if (sides.includes('s')) { k.item('rocker', s * w * 0.3, d / 2 + porch * 0.5, 0, { y: y0 }); k.item('houseplant', s * 1.3, d / 2 + 0.5, 0, { y: y0 }); } void only;
  return H;
}
export function chimney(k, u, v, y0, y1, colour = '#8a4632', w = 1.1, d = 0.8) { k.box(u, v, w, d, y0, y1, colour, K.BRICK); if (k.far) return; k.box(u, v, w + 0.2, d + 0.2, y1 - 0.5, y1 - 0.3, colour, K.BRICK); k.box(u, v, w + 0.26, d + 0.26, y1 - 0.12, y1, '#b9b0a0', K.STONE); for (const s of [-1, 1]) k.rod([u + s * w * 0.22, y1, v], [u + s * w * 0.22, y1 + 0.45, v], 0.14, '#a65a3c', 8, K.PLAIN); }
// a dome on a drum with windows, ribs, and a lantern
export function dome(k, u, v, r, y, { drum = r * 0.9, rise = r * 1.15, colour = '#d9a531', kind = K.GOLD, stone = '#e2dccc', lantern = true, ribs = 8, windows: open = 12, glow = 0 } = {}) {
  const n = k.far ? 12 : 32, top = y + drum; k.lathe(u, v, [[r * 1.12, y], [r * 1.12, y + drum * 0.12], [r * 0.98, y + drum * 0.14], [r * 0.98, top - drum * 0.12], [r * 1.14, top - drum * 0.07], [r * 1.14, top]], n, stone, K.STONE); k.flat(circle(u, v, r * 1.14, n), top, stone, K.STONE);
  if (!k.far) for (let i = 0; i < open; i++) { const a = (i + 0.5) / open * TAU, b = i / open * TAU, w = r * 2.6 / open; k.at(u, v, a, () => { sash(k, 0, r * 0.985, y + drum * 0.24, w, drum * 0.44, { bars: [2, 3], head: 'arch', sill: true, use: 3, trade: 'lobby' }); }); column(k, u + Math.sin(b) * r * 1.02, v + Math.cos(b) * r * 1.02, Math.min(0.35, r * 0.06), y + drum * 0.14, top - drum * 0.12, stone); }
  const curve = Array.from({ length: k.far ? 6 : 13 }, (_, i, L) => { const t = i / ((k.far ? 6 : 13) - 1) * 1.42; return [Math.cos(t) * r * 1.02, top + Math.sin(t) * rise]; }); k.glow = glow; k.lathe(u, v, curve, n, colour, kind);
  if (!k.far) for (let i = 0; i < ribs; i++) { const a = i / ribs * TAU, c = Math.cos(a), s = Math.sin(a); for (let j = 1; j < curve.length; j++) k.rod([u + c * curve[j - 1][0], curve[j - 1][1], v + s * curve[j - 1][0]], [u + c * curve[j][0], curve[j][1], v + s * curve[j][0]], r * 0.028, colour, 4, kind); } k.glow = 0;
  if (!lantern) return curve.at(-1)[1];
  const [q, z] = curve.at(-1), w = Math.max(q, r * 0.16), h = r * 0.55; k.lathe(u, v, [[w * 1.5, z - 0.05], [w * 1.5, z + h * 0.12], [w * 0.8, z + h * 0.14], [w * 0.8, z + h * 0.86], [w * 1.3, z + h * 0.9], [w * 1.2, z + h]], k.far ? 6 : 12, stone, K.STONE); if (!k.far) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.rod([u + Math.cos(a) * w * 1.1, z + h * 0.12, v + Math.sin(a) * w * 1.1], [u + Math.cos(a) * w * 1.1, z + h * 0.9, v + Math.sin(a) * w * 1.1], w * 0.14, stone, 6, K.STONE); }
  k.lathe(u, v, [[w * 1.15, z + h], [w * 0.95, z + h * 1.3], [w * 0.4, z + h * 1.6], [w * 0.1, z + h * 1.8]], k.far ? 6 : 14, colour, kind); k.rod([u, z + h * 1.75, v], [u, z + h * 2.5, v], Math.max(0.06, w * 0.08), colour, 5, kind, 0.03); return z + h * 2.5;
}
// a clock on a wall whose outside is at v
export function clock(k, u, v, y, r, { face = '#f2ecd8', ink = '#1c1a18', rim = '#c9b98f', time = 10.15 } = {}) {
  const ring = (q, z) => Array.from({ length: 24 }, (_, i) => [u + Math.cos(i / 24 * TAU) * q, y + Math.sin(i / 24 * TAU) * q, z]); if (!k.far) k.rod([u, y, v], [u, y, v + 0.16], r * 1.12, rim, 24, K.METAL); k.poly(ring(r * 1.12, v + 0.16), rim, K.METAL, [0, 0, 1]); k.glow = 0.75; k.poly(ring(r, v + 0.175), face, K.PLAIN, [0, 0, 1]); k.glow = 0; if (k.far) return;
  const hand = (a, l, w, z) => { const s = Math.sin(a), c = Math.cos(a); k.quad([u - c * w, y + s * w, z], [u + c * w, y - s * w, z], [u + s * l + c * w * 0.3, y + c * l - s * w * 0.3, z], [u + s * l - c * w * 0.3, y + c * l + s * w * 0.3, z], ink, K.PLAIN, [0, 0, 1]); };
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = Math.sin(a), c = Math.cos(a), w = r * (i % 3 ? 0.025 : 0.05); k.quad([u + s * r * 0.76 - c * w, y + c * r * 0.76 + s * w, v + 0.18], [u + s * r * 0.76 + c * w, y + c * r * 0.76 - s * w, v + 0.18], [u + s * r * 0.93 + c * w, y + c * r * 0.93 - s * w, v + 0.18], [u + s * r * 0.93 - c * w, y + c * r * 0.93 + s * w, v + 0.18], ink, K.PLAIN, [0, 0, 1]); }
  hand(time / 12 * TAU, r * 0.52, r * 0.06, v + 0.19); hand((time % 1) * TAU, r * 0.8, r * 0.04, v + 0.2);
}

// ---- for games ----

// a steel mast with a rack of lights looking at (0, 0) of whoever calls, unless `yaw` says otherwise
export function mast(k, u, v, h, { yaw = Math.atan2(-u, -v), rows = 4, across = 6, steel = '#8d9398' } = {}) {
  k.at(u, v, yaw, () => {
    k.cone(0, 0, 0.55, 0.26, 0, h, k.far ? 4 : 10, steel, K.METAL); k.post(0, 0, 0.6, 3); if (k.far) { k.box(0, 0.3, across * 0.8, 0.4, h - rows * 0.75, h, '#dfe3e4', K.LAMP); return; } k.box(0, 0, 1.8, 1.8, 0, 0.7, '#a9a59b', K.CONCRETE);
    for (let r = 0; r < rows; r++) { const y = h - 0.4 - r * 0.8; k.box(0, 0.3, across * 0.82, 0.12, y - 0.42, y - 0.3, steel, K.METAL); for (let i = 0; i < across; i++) { const x = (i - (across - 1) / 2) * 0.8; k.box(x, 0.5, 0.56, 0.3, y - 0.3, y + 0.26, '#3a3e42', K.METAL); k.quad([x - 0.25, y - 0.3, 0.7], [x + 0.25, y - 0.3, 0.7], [x + 0.25, y + 0.22, 0.6], [x - 0.25, y + 0.22, 0.6], '#fff6de', K.LAMP, [0, -0.2, 1]); } } k.box(0, 0.4, across * 0.82, 1, h - rows * 0.8 - 1, h - rows * 0.8 - 0.9, '#6d7276', K.METAL);
  });
}
// a bank of seats `long` wide looking south, its front row at v = 0 and `y0` up, going up northwards. People walk up it.
// `seat`: a colour, or a function of (row, block); benches of plain metal if null
export function stand(k, long, rows, { y0 = 1, run = 0.82, rise = 0.42, seat = '#6f7479', aisles = Math.max(1, Math.round(long / 15)), open = true, back = '#8b8d8f', wall = '#a8a49a', brick = null, floor = '#96938b' } = {}) {
  const D = rows * run, H = rows * rise, half = long / 2, top = y0 + H, part = long / aisles, gap = 0.62;
  if (k.far) { k.poly([[-half, y0, 0], [half, y0, 0], [half, top, -D], [-half, top, -D]], typeof seat === 'function' ? seat(0, 0) : seat || '#9ea3a6', K.STANDS, [0, 1, 1], [[0, 0], [long, 0], [long, rows * 0.92], [0, rows * 0.92]]); k.quad([-half, 0, -D], [half, 0, -D], [half, top + 1, -D], [-half, top + 1, -D], brick || wall, brick ? K.BRICK : K.CONCRETE, [0, 0, -1]); for (const s of [-1, 1]) k.poly([[s * half, 0, 0], [s * half, y0, 0], [s * half, top, -D], [s * half, 0, -D]], brick || wall, brick ? K.BRICK : K.CONCRETE, [s, 0, 0]); return; }
  k.quad([-half, 0, 0], [half, 0, 0], [half, y0, 0], [-half, y0, 0], brick || wall, brick ? K.BRICK : K.CONCRETE, [0, 0, 1]);
  for (let r = 0; r < rows; r++) {
    const z = -r * run, y = y0 + r * rise; k.quad([-half, y, z], [half, y, z], [half, y, z - run], [-half, y, z - run], floor, K.CONCRETE, [0, 1, 0]); k.quad([-half, y, z - run], [half, y, z - run], [half, y + rise, z - run], [-half, y + rise, z - run], floor, K.CONCRETE, [0, 0, 1]);
    for (let a = 0; a < aisles; a++) {
      const x0 = -half + a * part + gap, x1 = -half + (a + 1) * part - gap, c = typeof seat === 'function' ? seat(r, a) : seat;
      if (c) { k.quad([x0, y + 0.4, z - run * 0.72], [x1, y + 0.4, z - run * 0.72], [x1, y + 0.86, z - run * 0.92], [x0, y + 0.86, z - run * 0.92], c, K.SEATS, [0, 0.3, 1], [[x0, r * 0.9 + 0.1], [x1, r * 0.9 + 0.1], [x1, r * 0.9 + 0.6], [x0, r * 0.9 + 0.6]]); k.quad([x0, y + 0.44, z - run * 0.28], [x1, y + 0.44, z - run * 0.28], [x1, y + 0.4, z - run * 0.74], [x0, y + 0.4, z - run * 0.74], c, K.SEATS, [0, 1, 0], [[x0, r * 0.9 + 0.1], [x1, r * 0.9 + 0.1], [x1, r * 0.9 + 0.5], [x0, r * 0.9 + 0.5]]); k.quad([x0, y + 0.86, z - run * 0.93], [x1, y + 0.86, z - run * 0.93], [x1, y + 0.3, z - run * 0.95], [x0, y + 0.3, z - run * 0.95], '#1d1e20', K.PLAIN, [0, 0, -1]); }
      else { k.box((x0 + x1) / 2, z - run * 0.62, x1 - x0, 0.28, y + 0.38, y + 0.43, '#b9bec1', K.METAL, { under: '#6b6f72' }); if (r % 2 === 0) for (let x = x0 + 0.6; x < x1; x += 2.4) k.box(x, z - run * 0.62, 0.06, 0.2, y, y + 0.38, '#8d9296', K.METAL); }
    }
    for (let a = 0; a <= aisles; a++) { const x = clamp(-half + a * part, -half + 0.45, half - 0.45); k.box(x, z - run * 0.72, 1, run * 0.44, y, y + rise * 0.5, '#a5a29a', K.CONCRETE); if (r % 6 === 1 && a && a < aisles) { k.rod([x, y, z], [x, y + 0.95, z], 0.03, '#c9b13a', 5); k.rod([x, y + 0.95, z], [x, y + 0.95 + rise * 3, z - run * 3], 0.03, '#c9b13a', 5); k.rod([x, y + rise * 3, z - run * 3], [x, y + 0.95 + rise * 3, z - run * 3], 0.03, '#c9b13a', 5); } }
  }
  k.floor(-half, half, -D, 0, (u, v) => y0 + Math.min(rows - 1, Math.floor(-v / run)) * rise);
  // the rail along the front, at its ends and its back
  for (const [a, b, y, y1] of [[[-half, 0], [half, 0], y0, y0], [[-half, 0], [-half, -D], y0, top], [[half, 0], [half, -D], y0, top]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2.4)); for (let i = 0; i <= n; i++) { const s = i / n, x = mix(a[0], b[0], s), z = mix(a[1], b[1], s), h = mix(y, y1, s); k.rod([x, h, z], [x, h + 1.05, z], 0.03, '#b4b9bc', 4); } for (const q of [0.55, 1.05]) k.rod([a[0], y + q, a[1]], [b[0], y1 + q, b[1]], 0.026, '#b4b9bc', 4); }
  for (const s of [-1, 1]) k.wall([s * half, 0], [s * half, -D], top + 1); k.wall([-half, 0], [half, 0], y0 + 0.2);
  if (open) {          // posts and rakers underneath, open at the back
    const n = Math.max(2, Math.round(long / 7)); for (let i = 0; i <= n; i++) { const x = -half + 0.3 + (long - 0.6) * i / n; k.beam([x, y0 - 0.2, 0], [x, top - 0.25, -D], 0.3, 0.5, back, K.METAL); for (const q of [0.4, 0.72, 1]) k.rod([x, 0, -D * q + 0.3], [x, y0 + H * q - 0.5, -D * q + 0.3], 0.17, back, 6); if (i < n) { const x1 = -half + 0.3 + (long - 0.6) * (i + 1) / n; k.rod([x, 0.3, -D + 0.3], [x1, top - 0.8, -D + 0.3], 0.07, back, 4); k.rod([x1, 0.3, -D + 0.3], [x, top - 0.8, -D + 0.3], 0.07, back, 4); } } k.quad([-half, y0 - 0.25, 0], [half, y0 - 0.25, 0], [half, top - 0.3, -D], [-half, top - 0.3, -D], '#6f6d68', K.CONCRETE, [0, -1, -1]); k.box(0, -D - 0.1, long, 0.12, top - 0.35, top + 1.2, wall, K.PANEL); k.wall([-half, -D], [half, -D], top + 1);
  } else { const c = brick || wall, m = brick ? K.BRICK : K.CONCRETE; k.box(0, -D - 0.25, long + 0.8, 0.5, 0, top + 1.1, c, m, { roof: '#c9c1b0' }); if (brick) k.at(0, -D - 0.5, Math.PI, () => arcade(k, long + 0.8, top + 1.1, { brick, wall: false, top: Math.min(0.78, 7.4 / (top + 1.1)) })); k.wall([-half, -D], [half, -D], top + 1.1); for (const s of [-1, 1]) k.poly([[s * (half + 0.02), 0, 0], [s * (half + 0.02), y0, 0], [s * (half + 0.02), top, -D], [s * (half + 0.02), 0, -D]], c, m, [s, 0, 0]); }
}
// a roof over a bank of seats made by `stand`: on posts, held by trusses, falling a little to the back
export function canopy(k, long, rows, { y0 = 1, run = 0.82, rise = 0.42, up = 4.2, colour = '#4f6b58', steel = '#6f7a74', under = '#c9c6b8' } = {}) {
  const D = rows * run, h = y0 + rows * rise + up, n = Math.max(2, Math.round(long / 7.5)), z0 = 1.6, z1 = -D - 1.4, y = (z) => h - (z0 - z) * 0.035;
  const a = -long / 2 - 0.8, b = long / 2 + 0.8; k.quad([a, y(z0) + 0.35, z0], [b, y(z0) + 0.35, z0], [b, y(z1) + 0.35, z1], [a, y(z1) + 0.35, z1], colour, K.SEAM, [0, 1, 0]); k.quad([a, y(z0), z0], [b, y(z0), z0], [b, y(z1), z1], [a, y(z1), z1], under, K.PLAIN, [0, -1, 0]); for (const z of [z0, z1]) k.box(0, z, b - a, 0.16, y(z) - 0.45, y(z) + 0.45, colour, K.PLAIN); for (const x of [a, b]) k.quad([x, y(z0) - 0.3, z0], [x, y(z0) + 0.4, z0], [x, y(z1) + 0.4, z1], [x, y(z1) - 0.3, z1], colour, K.PLAIN, [x, 0, 0]);
  if (k.far) return; for (let i = 0; i <= n; i++) { const x = -long / 2 + 0.3 + (long - 0.6) * i / n; for (const q of [0.3, 1]) { const z = -D * q + 0.1, foot = y0 + Math.max(0, rows * q - 1) * rise; k.rod([x, q === 1 ? 0 : foot, z], [x, y(z), z], 0.13, steel, 8); } k.truss([x, y(z0) - 0.05, z0 - 0.3], [x, y(z1) - 0.05, z1 + 0.3], 0.9, steel, { bays: 8, r: 0.06 }); } for (let q = 0; q < 4; q++) { const z = mix(z0 - 1, z1 + 1, q / 3); k.beam([a, y(z), z], [b, y(z), z], 0.12, 0.2, steel); } for (let i = 0; i < n; i += 2) k.box(-long / 2 + (i + 1) * long / n, -D * 0.5, 0.4, 0.4, y(-D * 0.5) - 0.8, y(-D * 0.5) - 0.5, '#fff2d2', K.LAMP);
}
// a scoreboard on legs, looking south
export function board(k, w, h, y, { name = '', town = '', colours = ['#8a1020', '#111'], legs = 3, away = 'VISITORS', brick = null, tally, small = '' } = {}) {
  const dark = '#17191c'; for (let i = 0; i < legs; i++) { const x = (i / (legs - 1) - 0.5) * w * 0.8; if (brick) { k.box(x, 0, 1.6, 1.4, 0, y, brick, K.BRICK); k.solid(rect(x, 0, 1.6, 1.4), y); } else { k.box(x, 0, 0.5, 0.6, 0, y, '#4a4e52', K.METAL); k.post(x, 0, 0.5, y); } }
  k.box(0, 0, w, 1, y, y + h, dark, K.PANEL, { under: true }); k.box(0, 0, w + 0.6, 1.2, y + h, y + h * 1.26, colours[0], K.PANEL, { under: true }); if (k.far) { k.quad([-w / 2, y, 0.55], [w / 2, y, 0.55], [w / 2, y + h, 0.55], [-w / 2, y + h, 0.55], colours[0], K.SCREEN, [0, 0, 1]); return; }
  k.sign(name, 0, y + h * 1.03, 0.64, 0, w * 0.94, h * 0.2, { ink: '#ffffff', lit: 0.8 }); k.sign(town, 0, y + h * 0.04, 0.53, 0, w * 0.96, h * 0.92, { style: 'score', colours, away, lit: 1.6, ...(tally ? { tally } : {}) }); if (small) k.sign(small, 0, y + h * 1.04, -0.64, Math.PI, w * 0.8, h * 0.18, { ink: '#ffffff', lit: 0.4 });
}

// ---- flying ----

// an arched or gabled hangar with its door to the south
export function hangar(k, w, d, h, { colour = '#b9bfc2', trim = '#3a5a78', name = '', open = 0.45, arch = true, inside = null, ink = '#ffffff' } = {}) {
  const n = k.far ? 6 : 18, low = h * (arch ? 0.45 : 0.72), p = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return arch ? [-Math.cos(t * Math.PI) * w / 2, low + Math.sin(t * Math.PI) * (h - low)] : [(t - 0.5) * w, low + (1 - Math.abs(t * 2 - 1)) * (h - low)]; });
  for (const s of [-1, 1]) { k.quad([s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], [s * w / 2, low, d / 2], [s * w / 2, low, -d / 2], colour, K.SEAM, [s, 0, 0]); k.quad([s * w / 2, 0, d / 2 + 0.03], [s * w * 0.42, 0, d / 2 + 0.03], [s * w * 0.42, low * 1.25, d / 2 + 0.03], [s * w / 2, low, d / 2 + 0.03], colour, K.SEAM, [0, 0, 1]); }
  let run = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), o = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - low * 0.6, 0]; k.quad([a[0], a[1], -d / 2 - 0.4], [b[0], b[1], -d / 2 - 0.4], [b[0], b[1], d / 2 + 0.6], [a[0], a[1], d / 2 + 0.6], '#c3c8ca', K.SEAM, o, [[0, run], [0, run + l], [d, run + l], [d, run]]); if (!k.far) k.quad([a[0], a[1] - 0.12, -d / 2], [b[0], b[1] - 0.12, -d / 2], [b[0], b[1] - 0.12, d / 2], [a[0], a[1] - 0.12, d / 2], '#8d9295', K.SEAM, [-o[0], -1, 0]); run += l; }
  const high = low + (h - low) * 0.12, wall = (z, out, from) => { for (let i = 0; i < n; i++) k.quad([p[i][0], from, z], [p[i + 1][0], from, z], [p[i + 1][0], Math.max(from, p[i + 1][1]), z], [p[i][0], Math.max(from, p[i][1]), z], colour, K.SEAM, [0, 0, out]); }; wall(d / 2, 1, high); wall(-d / 2, -1, 0); if (!k.far) wall(-d / 2 + 0.1, 1, 0);
  // doors that slide past each other
  const panes = 6, W = w * 0.84, dw = W / panes; for (let i = 0; i < panes; i++) { const shut = (i + 0.5) / panes, gone = open > 0 && Math.abs(shut - 0.5) < open / 2, x = gone ? (shut < 0.5 ? -1 : 1) * (W / 2 - dw * (0.5 + 0.06 * i)) : (shut - 0.5) * W, z = d / 2 + 0.25 + (gone ? 0.35 : 0) + (i % 2) * 0.16; k.box(x, z, dw, 0.14, 0, high, colour, K.SEAM); if (!k.far) { k.box(x, z + 0.09, dw * 0.8, 0.03, high * 0.62, high * 0.8, '#53636c', K.GLASS); k.box(x, z + 0.09, dw, 0.04, high * 0.08, high * 0.12, trim, K.PLAIN); } }
  k.box(0, d / 2 + 0.4, w * 0.9, 1.1, high, high + 0.6, trim, K.PANEL, { under: true }); if (name && !k.far) k.sign(name, 0, high + (h - high) * 0.42, d / 2 + 0.08, 0, Math.min(w * 0.66, name.length * h * 0.13), h * 0.14, { ink, lit: 0.6 });
  k.wall([-w / 2, -d / 2], [w / 2, -d / 2], h); for (const s of [-1, 1]) { k.wall([s * w / 2, -d / 2], [s * w / 2, d / 2], h); k.wall([s * w / 2, d / 2], [s * w * 0.5 * (open || 0.0) , d / 2], h); }
  if (k.far) { k.quad([-W / 2, 0, d / 2 - 0.1], [W / 2, 0, d / 2 - 0.1], [W / 2, high, d / 2 - 0.1], [-W / 2, high, d / 2 - 0.1], '#22262a', K.PLAIN, [0, 0, 1]); return; }
  k.enter(0.42); k.flat(rect(0, 0, w - 0.4, d - 0.4), 0.09, '#a5a39b', K.CONCRETE); for (let q = -1; q <= 1; q++) for (let z = -d / 2 + 6; z < d / 2 - 3; z += 9) k.box(q * w * 0.26, z, 1.8, 0.5, h * 0.8, h * 0.8 + 0.14, '#fff4dc', K.LAMP); for (let z = -d / 2 + 5; z < d / 2; z += 10) for (let i = 0; i < n; i++) k.rod([p[i][0] * 0.985, p[i][1] - 0.35, z], [p[i + 1][0] * 0.985, p[i + 1][1] - 0.35, z], 0.13, '#7c8286', 4); inside?.(k); k.leave();
}

// how each kind of aeroplane is shaped: length, half its width, height of its middle, wings, engines
const PLANES = {
  jet: { L: 27, R: 1.35, y: 2.6, wing: [[1.6, 1.7], [-3.6, 1.7], [-4.6, 11.6], [-6.2, 11.6]], tail: 5.2, high: true, engines: 'rear', panes: 14 },
  prop: { L: 8.3, R: 0.62, y: 1.45, wing: [[1.05, 0.5], [-0.55, 0.5], [0.85, 5.4], [-0.4, 5.4]], tail: 1.5, engines: 'nose', over: true, panes: 0 },
  twin: { L: 13.6, R: 0.8, y: 1.9, wing: [[1.4, 0.7], [-0.9, 0.7], [0.7, 7.7], [-0.6, 7.7]], tail: 2.6, high: true, engines: 'props', panes: 6 },
  fighter: { L: 19.4, R: 0.85, y: 2.2, wing: [[1.4, 1], [-5.4, 1], [-3.7, 6.5], [-5.2, 6.5]], tail: 2.7, engines: 'inside', twin: true, panes: 0 },
  cargo: { L: 53, R: 2.7, y: 3.9, wing: [[5.2, 1.6], [-2.6, 1.6], [-6.6, 25], [-9.4, 25]], tail: 9.2, high: true, engines: 'four', over: true, panes: 0 },
  bomber: { L: 30, R: 1.45, y: 3.2, wing: [[3.6, 1.2], [-2.2, 1.2], [0.6, 21.4], [-1.4, 21.4]], tail: 4.6, engines: 'fourprops', panes: 5 },
  warbird: { L: 9.8, R: 0.55, y: 1.9, wing: [[1.5, 0.4], [-0.9, 0.4], [0.7, 5.6], [-0.5, 5.6]], tail: 1.5, engines: 'nose', panes: 0 },
};
// an aeroplane with its wheels on the ground and its nose to the south. `paint`: [body, band, tail]
export function plane(k, kind, paint = ['#eef0ef', '#27496d', '#c8102e'], { band = true, stars = false } = {}) {
  const P = PLANES[kind], { L, R } = P, [body, line, fin] = paint, far = k.far, N = far ? 6 : 16, S = far ? 6 : 16, blunt = kind === 'cargo' || kind === 'bomber';
  k.at(0, 0, -Math.PI / 2, () => {     // drawn nose to +u
    const at = (t) => { const front = blunt ? 0.12 : 0.2, nose = Math.min(1, t / front), tail = Math.max(0, (t - 0.62) / 0.38), r = R * Math.sqrt(Math.max(0, 1 - (1 - nose) ** (kind === 'fighter' ? 1.4 : 2.1))) * (1 - tail ** 1.6 * (kind === 'fighter' ? 0.25 : 0.9)); return [L * (0.5 - t), P.y - R * 0.2 * (1 - nose) ** 2 + tail ** 1.5 * R * 0.75, Math.max(0.04, r)]; };
    const rows = Array.from({ length: N }, (_, i) => { const [x, y, r] = at((i / (N - 1)) ** 1.12); return Array.from({ length: S }, (_, j) => { const a = j / S * TAU; return [x, y + Math.sin(a) * r * 1.05, Math.cos(a) * r]; }); });
    for (let i = 1; i < N; i++) for (let j = 0; j < S; j++) { const a = (j + 0.5) / S * TAU, n = (q) => [0, Math.sin(q / S * TAU), Math.cos(q / S * TAU)], y = Math.sin(a), c = band && Math.abs(y) < 0.2 ? line : body; k.poly([rows[i - 1][j], rows[i - 1][(j + 1) % S], rows[i][(j + 1) % S], rows[i][j]], c, K.PLAIN, n(j + 0.5), null, [n(j), n(j + 1), n(j + 1), n(j)]); }
    const w = P.wing, up = P.over ? R * 0.85 : -R * 0.45, dip = P.over ? 0 : R * 0.7, slab = (q, y0, y1, t, c) => { for (const s of [-1, 1]) { const [a, b, tip, end] = q, f = ([x, z], y, o) => [x, y + o, z * s]; k.quad(f(a, y0, t), f(tip, y1, t * 0.3), f(end, y1, 0.02), f(b, y0, 0.04), c, K.PLAIN, [0, 1, 0]); k.quad(f(a, y0, -t), f(tip, y1, -t * 0.3), f(end, y1, -0.02), f(b, y0, -0.04), c, K.PLAIN, [0, -1, 0]); k.quad(f(a, y0, -t), f(tip, y1, -t * 0.3), f(tip, y1, t * 0.3), f(a, y0, t), c, K.PLAIN, [1, 0, 0]); } };
    slab([w[0], w[1], w[2], w[3]], P.y + up, P.y + up + dip, Math.min(0.42, R * 0.24), body);
    const tx = -L * 0.38, T = P.tail, hy = P.high ? P.y + R * 0.6 + T * 0.94 : P.y + R * 0.7, half = w[2][1] * 0.34; slab([[tx - (P.high ? T * 0.55 : 0), 0.1], [tx - T * (P.high ? 0.95 : 0.7), 0.1], [tx - T * 0.8, half], [tx - T * 1.1, half]], hy, hy + 0.1, 0.09, body);
    for (const e of P.twin ? [-1, 1] : [0]) for (const s of [-1, 1]) { const z = e * R * 1.15 + s * 0.09, o = e * T * 0.18; k.quad([tx + T * 0.35, P.y + R * 0.6, z], [tx - T * 0.6, P.y + R * 0.6, z], [tx - T * 1.02, P.y + R * 0.6 + T, z * 1 + o - s * 0.06], [tx - T * 0.5, P.y + R * 0.6 + T, z + o - s * 0.06], fin, K.PLAIN, [0, 0, s]); }
    const pod = (x, y, z, r, l, prop) => { k.rod([x, y, z], [x - l, y, z], r, prop ? body : '#c3c8ca', far ? 5 : 12, K.PLAIN, r * 0.7); if (far) return; k.poly(Array.from({ length: 12 }, (_, i) => [x + 0.01, y + Math.sin(i / 12 * TAU) * r * 0.86, z + Math.cos(i / 12 * TAU) * r * 0.86]), '#1d2124', K.PLAIN, [1, 0, 0]); if (prop) { k.rod([x, y, z], [x + r * 0.9, y, z], r * 0.4, line, 8, K.PLAIN, 0.03); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + z, c = Math.cos(a), s = Math.sin(a), b = prop; k.sheet([[x + r * 0.4, y + c * 0.1 - s * 0.09, z + s * 0.1 + c * 0.09], [x + r * 0.4, y + c * 0.1 + s * 0.09, z + s * 0.1 - c * 0.09], [x + r * 0.46, y + c * b + s * 0.05, z + s * b - c * 0.05], [x + r * 0.46, y + c * b - s * 0.05, z + s * b + c * 0.05]], '#2a2c2e', K.PLAIN); } } };
    if (P.engines === 'rear') for (const s of [-1, 1]) { pod(-L * 0.24, P.y + R * 0.5, s * (R + 0.85), 0.72, 3.4); k.box(-L * 0.29, s * (R + 0.2), 1.6, 0.7, P.y + R * 0.4, P.y + R * 0.55, body, K.PLAIN); }
    if (P.engines === 'nose') pod(L / 2 + 0.05, P.y - 0.05, 0, R * 0.62, 0.5, R * 1.9); if (P.engines === 'props') for (const s of [-1, 1]) pod(2.2, P.y - 0.1, s * 2.5, 0.48, 2.8, 1.25); if (P.engines === 'four') for (const s of [-1, 1]) for (const [x, z] of [[4.6, 8.4], [1.4, 15.2]]) { pod(x, P.y + 0.7, s * z, 1.05, 4.6); k.box(x - 3, s * z, 3, 0.3, P.y + 1.4, P.y + R * 0.85, body, K.PLAIN); } if (P.engines === 'fourprops') for (const s of [-1, 1]) for (const [x, z] of [[4.3, 5], [3.4, 10.4]]) pod(x, P.y - 0.2, s * z, 0.72, 4, 2.4);
    if (far) return;
    if (P.engines === 'inside') for (const s of [-1, 1]) { k.box(L * 0.08, s * R * 1.25, L * 0.3, R * 0.8, P.y - R * 0.7, P.y + R * 0.5, body, K.PLAIN, { under: true }); k.quad([L * 0.23 + 0.01, P.y - R * 0.6, s * R * 0.9], [L * 0.23 + 0.01, P.y - R * 0.6, s * R * 1.6], [L * 0.23 + 0.01, P.y + R * 0.4, s * R * 1.6], [L * 0.23 + 0.01, P.y + R * 0.4, s * R * 0.9], '#101214', K.PLAIN, [1, 0, 0]); k.rod([-L * 0.42, P.y, s * R * 0.6], [-L * 0.5, P.y, s * R * 0.6], R * 0.55, '#4d5052', 12, K.METAL, R * 0.45); }
    // the glass the crew looks through
    const small = ['prop', 'fighter', 'warbird'].includes(kind), cx = small ? L * (kind === 'fighter' ? 0.27 : 0.12) : 0; if (small) { const l = kind === 'fighter' ? 4.2 : 2.6, m = 7, arc = (x, r) => Array.from({ length: m }, (_, i) => { const a = i / (m - 1) * Math.PI; return [cx + x, P.y + R * 0.72 + Math.sin(a) * r * 0.95, Math.cos(a) * r]; }); const g = [[l * 0.5, 0.06], [l * 0.24, R * 0.62], [-l * 0.1, R * 0.72], [-l * 0.5, R * 0.12]].map(([x, r]) => arc(x, r)); for (let i = 1; i < g.length; i++) for (let j = 1; j < m; j++) k.quad(g[i - 1][j - 1], g[i - 1][j], g[i][j], g[i][j - 1], '#27323a', K.METAL, [0, 1, (g[i][j][2] + g[i][j - 1][2])]); }
    else for (const s of [-1, 1]) { const skin = (t, a) => { const [x, y, r] = at(t); return [x, y + Math.sin(a) * (r * 1.05 + 0.03), s * Math.cos(a) * (r + 0.03)]; }, f = blunt ? 0.045 : 0.075; for (const [a0, a1] of [[0.42, 0.95], [0.98, 1.54]]) k.quad(skin(f, a0), skin(f, a1), skin(f + 0.035, a1), skin(f + 0.035, a0), '#10161a', K.PLAIN, [1, 1, s]); for (let q = 0; q < P.panes; q++) { const [, y, r] = at(0.3), x = L * 0.26 - q * L * 0.4 / P.panes; k.quad([x, y + r * 0.2, s * (r * 0.985 + 0.02)], [x + 0.28, y + r * 0.2, s * (r * 0.985 + 0.02)], [x + 0.28, y + r * 0.46, s * (r * 0.92 + 0.02)], [x, y + r * 0.46, s * (r * 0.92 + 0.02)], '#26323a', K.PLAIN, [0, 0, s]); } }
    if (stars) for (const s of [-1, 1]) k.at(0, 0, s > 0 ? 0 : Math.PI, () => star(k, -L * 0.13 * s, P.y + R * 0.1, R * 1.03, R * 0.42));
    const gear = small ? [[L * 0.34, 0], [-0.7, R * 2.2], [-0.7, -R * 2.2]] : [[L * 0.38, 0], [-L * 0.04, R * 1.3], [-L * 0.04, -R * 1.3]], q = Math.max(0.22, R * 0.3); if (kind === 'warbird') gear[0] = [-L * 0.42, 0]; for (const [x, z] of gear) { k.rod([x, q, z], [x, P.y - R * 0.6, z * 0.85], q * 0.22, '#aeb4b7', 6); for (const s of small ? [0] : [-1, 1]) k.rod([x, q, z + s * q * 0.8 - q * 0.22], [x, q, z + s * q * 0.8 + q * 0.22], q, '#1b1b1b', 12, K.PLAIN); }
  });
  k.solid(rect(0, 0, R * 2.4, L * 0.9), P.y + R);
}
function star(k, u, y, v, r) { const p = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, q = i % 2 ? r * 0.4 : r; return [u + Math.sin(a) * q, y + Math.cos(a) * q, v + 0.05]; }); k.poly(Array.from({ length: 16 }, (_, i) => [u + Math.cos(i / 16 * TAU) * r * 1.1, y + Math.sin(i / 16 * TAU) * r * 1.1, v + 0.03]), '#1f3a68', K.PLAIN, [0, 0, 1]); for (let i = 0; i < 10; i++) k.tri([u, y, v + 0.05], p[i], p[(i + 1) % 10], '#f0f0ec', K.PLAIN, [0, 0, 1]); }

// ---- small things ----

// a wall of chain link along a line of spots, solid to whoever runs into it. `gap(u, v)`: where there is a way through
export function fence(k, line, { kind = 'chainlink', wide = 3, gap = null } = {}) { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / wide)), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let q = 0; q < n; q++) { const s = (q + 0.5) / n, u = mix(a[0], b[0], s), v = mix(a[1], b[1], s); if (gap?.(u, v)) continue; k.item(kind, u, v, yaw); k.wall([mix(a[0], b[0], q / n), mix(a[1], b[1], q / n)], [mix(a[0], b[0], (q + 1) / n), mix(a[1], b[1], (q + 1) / n)], 2); } } }
// the stone or brick board by the street with a place's name on it
export function nameboard(k, u, v, text, { w = Math.min(12, 2.4 + text.length * 0.42), h = 1.7, brick = '#8a4632', stone = '#d8d0bf', ink = '#3b332a', yaw = 0, sub = '' } = {}) { k.at(u, v, yaw, () => { k.box(0, 0, w, 0.7, 0, h, brick, K.BRICK, { roof: stone }); k.box(0, 0, w + 0.24, 0.94, h, h + 0.16, stone, K.STONE); k.solid(rect(0, 0, w, 0.7), h); if (k.far) return; for (const s of [-1, 1]) k.at(0, 0, s > 0 ? 0 : Math.PI, () => { k.box(0, 0.38, w * 0.9, 0.06, h * 0.2, h * 0.88, stone, K.STONE); k.sign(text, 0, h * (sub ? 0.46 : 0.33), 0.43, 0, w * 0.84, h * (sub ? 0.34 : 0.42), { ink, lit: 0.5 }); if (sub) k.sign(sub, 0, h * 0.25, 0.43, 0, w * 0.7, h * 0.16, { ink, lit: 0.4 }); }); for (const x of [-1, 1]) k.item('shrub', x * (w / 2 + 0.9), 0.2, 0); }); }
export { rnd, spin };

// the inside of a room: floor, ceiling with lamps, four walls and what stops him. `gaps`:
// { n, s, w, e: [[middle along that wall from the room's middle, how wide, how high], …] }
export function room(k, u, v, w, d, h, { wall = '#ece8de', floor = '#8a6a48', kind = K.COURT, ceil = '#f1eee6', gaps = {}, trim = null, y = 0.12, lamps = 7, wallKind = K.PLAIN, solid = true } = {}) {
  if (k.far) return; if (floor) k.flat(rect(u, v, w, d), y, floor, kind); if (ceil) k.flat(rect(u, v, w, d), y + h, ceil, K.PLAIN, -1);
  for (const [side, L, at, face] of [['n', w, (t) => [u + t, v - d / 2], [0, 0, 1]], ['s', w, (t) => [u + t, v + d / 2], [0, 0, -1]], ['w', d, (t) => [u - w / 2, v + t], [1, 0, 0]], ['e', d, (t) => [u + w / 2, v + t], [-1, 0, 0]]]) {
    const put = (a, b, y0, y1, c = wall) => { const p = at(a), q = at(b); k.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c, c === wall ? wallKind : K.PLAIN, face); }; let t = -L / 2;
    for (const [m, wide, high] of [...(gaps[side] || [])].sort((a, b) => a[0] - b[0])) { if (m - wide / 2 > t) { put(t, m - wide / 2, y, y + h); if (solid) k.wall(at(t), at(m - wide / 2), h); } if (high < h) put(m - wide / 2, m + wide / 2, y + high, y + h); t = m + wide / 2; }
    if (t < L / 2 - 0.01) { put(t, L / 2, y, y + h); if (solid) k.wall(at(t), at(L / 2), h); } if (trim) { const o = 0.03; const s = at(-L / 2), e = at(L / 2); k.quad([s[0] + face[0] * o, y + h - 0.8, s[1] + face[2] * o], [e[0] + face[0] * o, y + h - 0.8, e[1] + face[2] * o], [e[0] + face[0] * o, y + h - 0.45, e[1] + face[2] * o], [s[0] + face[0] * o, y + h - 0.45, s[1] + face[2] * o], trim, K.PLAIN, face); }
  }
  if (lamps) { const was = k.glow; k.glow = 1; for (let x = u - w / 2 + lamps / 2; x < u + w / 2; x += lamps) for (let z = v - d / 2 + 3; z < v + d / 2 - 1; z += 6) k.box(x, z, Math.min(2.4, lamps * 0.4), 0.26, y + h - 0.14, y + h - 0.04, '#fff6e2', K.LAMP); k.glow = was; }
}
// a wall that faces south with a way through it: `w` wide, `gw` by `gh` left open in its middle (or at `gu`)
export function gapwall(k, u, v, w, y0, h, gw, gh, colour, kind = K.BRICK, gu = 0, glass = '#48606c') {
  const q = (a, b, y, z) => { if (b > a && z > y) k.quad([a, y, v], [b, y, v], [b, z, v], [a, z, v], colour, kind, [0, 0, 1]); }, a = u + gu - gw / 2, b = u + gu + gw / 2; if (k.far) { q(u - w / 2, u + w / 2, y0, h); k.quad([a, y0, v + 0.05], [b, y0, v + 0.05], [b, y0 + gh, v + 0.05], [a, y0 + gh, v + 0.05], glass, K.GLASS, [0, 0, 1]); return; }
  q(u - w / 2, a, y0, h); q(b, u + w / 2, y0, h); q(a, b, y0 + gh, h); k.wall([u - w / 2, v], [a, v], h); k.wall([b, v], [u + w / 2, v], h); for (const [x, s] of [[a, 1], [b, -1]]) k.quad([x, y0, v], [x, y0, v - 0.4], [x, y0 + gh, v - 0.4], [x, y0 + gh, v], colour, kind, [s, 0, 0]);
}
