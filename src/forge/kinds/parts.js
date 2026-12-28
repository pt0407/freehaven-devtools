// Pieces that turn up in many kinds of furniture: cushions, legs, drawer fronts,
// books, packets and bottles. Everything faces +z and stands on y = 0.
import { arc, tint, blend, vec } from '../form.js';

export const PI = Math.PI;
export const WOODS = ['#6b4327', '#8a5c36', '#a97c50', '#4a2f20', '#c49a6c', '#d8bc92', '#3a2a22', '#7d6a55', '#5a3a2a', '#b58a5a'];
export const FABRIC = ['#6f7176', '#3f4a5a', '#8a7f70', '#b8ad9a', '#4d5a4a', '#7a3b33', '#2f3136', '#a8805a', '#5a6f7a', '#c9c0b0', '#8c5a6a', '#31473f', '#b06a3c', '#d6cfc0'];
export const HIDE = ['#3a2218', '#1d1a19', '#5a3520', '#7a4a2a', '#6e1a18', '#c8b99e', '#2a3a34'];
export const LINEN = ['#ece8df', '#d9d4c8', '#c9d2d6', '#b9c4b4', '#d8c0b0', '#8f9aa6', '#4a5668', '#a86a5a', '#59604e', '#caa86a'];
export const STEEL = ['#b9bcbe', '#9da1a4', '#c6c8c9'], BLACK = '#17181a', WHITE = '#e9e7e1', BRASS = '#b08a44';
export const BRIGHT = ['#a8382c', '#bd8330', '#3a668f', '#4a7550', '#e2dbcb', '#66486e', '#ab6476', '#2f6a69', '#c7ab42', '#1f2a44', '#a5502c', '#ece9e1', '#54301f', '#7a955c', '#c2a878', '#232427', '#ddd8c8', '#8fa3ad'];

// steel, brass or black iron, for legs, handles and frames
export const metal = (f, c = STEEL[0], m = 0.9) => f.paint('SMOOTH', c, { metal: c === BLACK ? 0.35 : m });

// an upholstered block: rounded corners, a crowned top, piping round the seam
export function cushion(f, w, h, d, { x = 0, y = 0, z = 0, r = 0.05, crown = 0.02, pipe = 0, edge = 0.03 } = {}) {
  if (f.small(w, h, d)) return f;
  const n = [4, 2, 1][f.detail], e = Math.min(edge, h * 0.4, w * 0.2, d * 0.2);
  const ring = (s, yy) => {
    const a = w / 2 - s, c = d / 2 - s, q = Math.max(0.003, Math.min(Math.max(0.01, r - s * 0.6), a, c)), out = [];
    for (const [sx, sz, from] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]]) for (let i = 0; i <= n; i++) { const t = from + i / n * PI / 2; out.push([x + sx * (a - q) + Math.cos(t) * q, y + yy, z + sz * (c - q) + Math.sin(t) * q]); }
    return out;
  };
  // the top is drawn in to its middle, rising as it goes
  const rim = ring(e, h), dome = (k) => rim.map((p) => [x + (p[0] - x) * k, y + h + crown * (1 - k * k), z + (p[2] - z) * k]), tops = crown ? (f.detail ? [0.6] : [0.86, 0.66, 0.42, 0.2]) : [];
  f.loft([ring(e, 0), ring(e * 0.3, e * 0.3), ring(0, e), ring(0, h - e), ring(e * 0.3, h - e * 0.3), rim, ...tops.map(dome)], { closed: true, caps: true, crease: 0.3 });
  if (pipe && !f.detail) for (const yy of [h - e * 0.35, e * 0.35]) { const p = ring(e * 0.25, yy); f.tube([...p, p[0]], pipe, { sides: 5, closed: true, caps: false }); }
  return f;
}
// a pillow: plump in the middle and thin at its corners
export function pillow(f, w, h, t, { x = 0, y = 0, z = 0, sag = 0.1 } = {}) {
  const side = (s) => (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = Math.max(0, 1 - Math.abs(a) ** 2.6) * Math.max(0, 1 - Math.abs(b) ** 2.6), pull = 1 - 0.07 * (1 - Math.abs(b) ** 2) * Math.abs(a) ** 3, pull2 = 1 - sag * (1 - Math.abs(a) ** 2) * Math.abs(b) ** 3; return [x + a * w / 2 * pull, y + (b * 0.5 + 0.5) * h * pull2 + (1 - pull2) * h * 0.5, z + s * (0.004 + t / 2 * k ** 0.5)]; };
  f.sheet(side(1), 12, 10); f.sheet(side(-1), 12, 10, { flip: true });
  return f;
}

// four legs under a top w by d. `style`: 0 square, 1 turned, 2 splayed, 3 hairpin, 4 tapered
export function legs(f, w, d, h, style, { t = 0.045, x = 0, z = 0, colour = null } = {}) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const X = x + a * (w / 2 - t * 0.9), Z = z + b * (d / 2 - t * 0.9);
    if (style === 0) f.board(t, h, t, { x: X, z: Z });
    else if (style === 1) f.lathe([[t * 0.3, 0], [t * 0.42, h * 0.04], [t * 0.3, h * 0.1], [t * 0.5, h * 0.5], [t * 0.55, h * 0.66], [t * 0.3, h * 0.7], [t * 0.55, h * 0.74], [t * 0.55, h]], { x: X, z: Z, sides: 14 });
    else if (style === 2) f.bar([X + a * h * 0.1, 0, Z + b * h * 0.1], [X - a * 0.02, h, Z - b * 0.02], t * 0.34, { r1: t * 0.55, sides: 10 });
    else if (style === 3) { metal(f, colour || BLACK); f.tube([[X - a * 0.07, h, Z], [X + a * 0.01, 0, Z], [X, 0, Z - b * 0.008], [X, h, Z - b * 0.08]], 0.0065, { sides: 6, bend: 0.02 }); }
    else f.lathe([[t * 0.36, 0], [t * 0.62, h]], { x: X, z: Z, sides: 4, square: 0.9 });
  }
  return f;
}

export const HANDLES = 5;
// what a drawer or door is pulled by, at (x, y) on a front at z
export function pull(f, style, x, y, z, c, { up = false, w = 0.12 } = {}) {
  metal(f, c);
  if (style === 0) f.at(x, y, z, () => f.lathe([[0.008, 0], [0.007, 0.012], [0.016, 0.018], [0.017, 0.026], [0.01, 0.032], [0, 0.033]], { sides: 14 }), { pitch: PI / 2 });
  else if (style === 1) { const a = up ? [0, w / 2] : [w / 2, 0]; f.tube([[x - a[0], y - a[1], z], [x - a[0], y - a[1], z + 0.028], [x + a[0], y + a[1], z + 0.028], [x + a[0], y + a[1], z]], 0.005, { sides: 7, bend: 0.008 }); }
  else if (style === 2) f.box(up ? 0.012 : w, up ? w : 0.012, 0.022, { x, y: y - (up ? w / 2 : 0.006), z: z + 0.011, b: 0.002 });
  else if (style === 3) f.sheet((u, v) => { const a = u * PI, b = v * PI / 2; return [x + Math.cos(a) * 0.045 * (0.5 + 0.5 * Math.cos(b * 0.6)), y + 0.012 - Math.sin(b) * 0.024, z + Math.sin(a) * 0.024 * Math.sin(b * 0.9 + 0.2)]; }, 10, 5, { two: true });
  else { f.at(x, y + 0.01, z, () => f.lathe([[0.02, 0], [0.02, 0.003], [0, 0.004]], { sides: 12 }), { pitch: PI / 2 }); f.tube(arc(0, 0, 0.026, PI * 1.05, PI * 1.95, 8).map(([a, b]) => [x + a, y + b + 0.008, z + 0.01]), 0.0035, { sides: 5 }); }
  return f;
}
// a door or drawer front: 0 plain, 1 framed panel, 2 raised panel, 3 planks
export function front(f, w, h, x, y, z, style, skin, c) {
  f.paint(skin, c);
  if (style === 1 || style === 2) {
    const t = Math.min(0.06, w * 0.2, h * 0.24);
    f.box(w, h, 0.012, { x, y, z: z + 0.006, b: 0 });
    f.board(t, h, 0.012, { x: x - w / 2 + t / 2, y, z: z + 0.016, b: 0.002 }); f.board(t, h, 0.012, { x: x + w / 2 - t / 2, y, z: z + 0.016, b: 0.002 });
    f.board(w - t * 2, t, 0.012, { x, y, z: z + 0.016, b: 0.002 }); f.board(w - t * 2, t, 0.012, { x, y: y + h - t, z: z + 0.016, b: 0.002 });
    if (style === 2 && w > t * 2 + 0.06 && h > t * 2 + 0.06) f.box(w - t * 2 - 0.03, h - t * 2 - 0.03, 0.008, { x, y: y + t + 0.015, z: z + 0.015, b: 0.006 });
  } else if (style === 3) { const n = Math.max(2, Math.round(w / 0.09)); for (let i = 0; i < n; i++) f.board(w / n - 0.003, h, 0.018, { x: x - w / 2 + (i + 0.5) * w / n, y, z: z + 0.009, b: 0.002 }); }
  else f.board(w, h, 0.018, { x, y, z: z + 0.009, b: 0.003 });
  return f;
}

// a row of books from x0 to x1, their spines out, some leaning, some lying flat
export function books(f, r, x0, x1, y, z, tall, deep = 0.17, full = 0.92) {
  let x = x0;
  while (x < x1 - 0.02) {
    if (r() > full) { x += r.n(0.04, 0.16); continue; }
    if (x1 - x > 0.26 && r.chance(0.06)) { const n = r.i(2, 5); let up = y; for (let i = 0; i < n; i++) { const t = r.n(0.018, 0.04); f.paint('CARD', r.pick(SPINES)).box(r.n(0.2, 0.24), t, r.n(0.13, 0.17), { x: x + 0.13, y: up, z: z + r.n(-0.01, 0.01), b: 0.002 }); up += t; } x += 0.26; continue; }
    // a set, or one on its own
    const set = r.chance(0.18) ? r.i(3, 8) : 1, c = r.pick(SPINES), h0 = tall * r.n(0.62, 0.95), t0 = r.n(0.016, 0.046), d0 = deep * r.n(0.75, 1), mark = r.i(0, 3), ink = r.pick(['#d8c078', '#e8e4d8', '#1a1a1c']);
    for (let i = 0; i < set && x < x1 - t0; i++) {
      const lean = set === 1 && r.chance(0.07) ? r.n(0.08, 0.2) : 0;
      f.at(x + t0 / 2 + lean * h0 * 0.5, y, z, () => { f.paint('CARD', c).box(t0, h0, d0, { b: 0.002 }); if (mark && !f.detail) { f.paint('CARD', ink).box(t0 * 0.72, h0 * [0, 0.2, 0.03, 0.34][mark], 0.001, { y: h0 * [0, 0.62, 0.8, 0.4][mark], z: d0 / 2 + 0.0006, b: 0 }); if (mark === 2) f.box(t0 * 0.72, h0 * 0.03, 0.001, { y: h0 * 0.14, z: d0 / 2 + 0.0006, b: 0 }); } }, { roll: lean });
      x += t0 + 0.0015 + lean * h0;
    }
  }
  return f;
}
const SPINES = ['#6a2a24', '#20344f', '#2f4a38', '#c9bfa8', '#1d1d20', '#8a6a3c', '#a8482c', '#d8d2c2', '#4a3a5a', '#3f6a78', '#b8902f', '#7a7a78', '#e6e2d6', '#5a1f2c', '#38506a', '#8f9a86'];

// ---- what is sold ----

// a filled bag, seen from the front only
function pouch(f, w, h, t) { f.sheet((u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = Math.max(0, 1 - Math.abs(a) ** 2.6) * Math.max(0, 1 - Math.abs(b) ** 2.6); return [a * w / 2, (b * 0.5 + 0.5) * h, 0.004 + t / 2 * k ** 0.5]; }, 7, 6); }
// one line of goods: how it is packed, its colours, how big
export function product(r, sort = 'any') {
  const kind = r.pick({ any: ['box', 'box', 'can', 'bottle', 'jar', 'bag', 'carton'], dry: ['box', 'box', 'box', 'bag', 'bag', 'jar'], tins: ['can', 'can', 'can', 'jar'], drinks: ['bottle', 'bottle', 'tin', 'carton'], cold: ['bottle', 'tin', 'carton', 'tub'], home: ['bottle', 'box', 'jug', 'roll'], beauty: ['bottle', 'tube', 'jar', 'box'], toys: ['box', 'box', 'box', 'blister'], spirits: ['spirit'], sweets: ['bag', 'box', 'jar', 'bar'], tech: ['box', 'box', 'blister'] }[sort] || ['box']);
  const main = r.pick(BRIGHT), second = r.pick(BRIGHT.filter((c) => c !== main));
  const S = { box: [r.n(0.07, 0.2), r.n(0.12, 0.31), r.n(0.05, 0.09)], can: [r.pick([0.066, 0.075, 0.1]), 0.112, 0], tin: [0.062, r.pick([0.122, 0.155]), 0], bottle: [r.n(0.06, 0.095), r.n(0.19, 0.32), 0], jar: [r.n(0.06, 0.09), r.n(0.09, 0.16), 0], bag: [r.n(0.13, 0.23), r.n(0.18, 0.3), r.n(0.05, 0.09)], carton: [r.n(0.07, 0.095), r.n(0.18, 0.24), 0.08], jug: [r.n(0.1, 0.15), r.n(0.24, 0.31), 0.08], roll: [r.n(0.22, 0.3), r.n(0.2, 0.26), 0.11], tub: [0.095, 0.07, 0], tube: [0.045, 0.15, 0], blister: [r.n(0.1, 0.16), r.n(0.16, 0.24), 0.03], spirit: [r.n(0.07, 0.09), r.n(0.26, 0.32), 0], bar: [r.n(0.14, 0.18), 0.045, 0.07] }[kind];
  return { kind, main, second, w: S[0], h: S[1], d: S[2], look: r.i(0, 3), glass: r.pick(['#1d3a24', '#4a2a14', '#d8dcd6', '#8a4a1c', '#2a1410', '#c0a060']) };
}
// one of them, standing at x with its label to the front
export function pack(f, g, x, y, z, k = 1) {
  const { kind, main, second, look } = g, w = g.w * k, h = g.h * k, d = g.d * k, R = w / 2;
  if (kind === 'box' || kind === 'bar' || kind === 'blister' || kind === 'carton') {
    f.paint('CARD', main).box(w, h, d, { x, y, z, b: 0 });
    if (kind === 'carton') { f.paint('CARD', second).at(x, y + h, z, () => f.prism([[-d / 2, 0], [d / 2, 0], [0.004, d * 0.5], [0.004, d * 0.72], [-0.004, d * 0.72], [-0.004, d * 0.5]], w, { b: 0 }), { yaw: PI / 2 }); }
    if (f.detail) return;
    const q = z + d / 2 + 0.0008, e = 0.0006;
    f.paint('CARD', second);
    if (look === 0) f.box(w, h * 0.3, e, { x, y: y + h * 0.58, z: q, b: 0 }); else if (look === 1) f.prism(arc(0, 0, Math.min(w, h) * 0.36, 0, PI * 2, 12), e, { x, y: y + h * 0.44, z: q, b: 0 }); else if (look === 2) f.box(w, h * 0.14, e, { x, y: y + h * 0.1, z: q, b: 0 }); else f.prism([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.5], [-w / 2, h * 0.24]], e, { x, y, z: q, b: 0 });
    f.paint('CARD', '#f2efe6').box(w * 0.7, h * 0.09, e, { x, y: y + h * 0.69, z: q + 0.0008, b: 0 }); if (h > 0.12) f.box(w * 0.42, h * 0.035, e, { x: x - w * 0.12, y: y + h * 0.18, z: q + 0.0008, b: 0 });
  } else if (kind === 'can' || kind === 'tin') {
    // a wrapper, a band round it and the bright rim of the lid
    f.at(x, y, z, () => { f.paint('CARD', main).lathe([[R * 0.97, 0], [R * 0.99, h - 0.006]], { sides: 11 }); f.paint('CARD', look > 1 ? second : '#f2efe6').lathe([[R * 1.004, h * 0.34], [R * 1.004, h * (look > 1 ? 0.7 : 0.6)]], { sides: 11 }); metal(f, STEEL[2]).lathe([[R, h - 0.007], [R * 0.98, h], [0, h - 0.003]], { sides: 11 }); });
  } else if (kind === 'bag') {
    f.paint(look > 1 ? 'SMOOTH' : 'CARD', main); f.at(x, y, z, () => { pouch(f, w, h, d * 1.5); f.paint('CARD', second).sheet((u, v) => { const a = u * 2 - 1, b = 0.3 + v * 0.36, k2 = (1 - Math.abs(a * 0.78) ** 2.6) * (1 - Math.abs(b * 2 - 1) ** 2.6); return [a * w * 0.39, b * h, 0.006 + d * 0.75 * k2 ** 0.5]; }, 4, 2); });
  } else if (kind === 'roll') { f.paint('SMOOTH', '#eceae4'); for (const a of [-1, 1]) for (const b of [0, 1]) f.at(x + a * w / 4, y + b * h / 2, z, () => f.rod(0, 0, 0.002, h / 2 - 0.002, w / 4 - 0.002, { sides: 14 })); f.paint('CARD', main).box(w * 0.9, h * 0.3, 0.001, { x, y: y + h * 0.34, z: z + w / 4 + 0.001, b: 0 }); }
  else if (kind === 'jug') { f.paint('SMOOTH', main); f.at(0, y, 0, () => { f.lathe([[R * 0.8, 0], [R, 0.01], [R, h * 0.62], [R * 0.42, h * 0.84], [R * 0.3, h * 0.88]], { x, z, sides: 14, soft: 0.004 }); f.paint('SMOOTH', second).lathe([[R * 0.34, h * 0.87], [R * 0.34, h], [0, h]], { x, z, sides: 12 }); f.paint('CARD', '#f2efe6').lathe([[R * 1.01, h * 0.16], [R * 1.01, h * 0.52]], { x, z, sides: 14 }); f.paint('SMOOTH', main).tube([[x + R * 0.9, h * 0.5, z], [x + R * 1.5, h * 0.56, z], [x + R * 1.3, h * 0.78, z], [x + R * 0.4, h * 0.82, z]], 0.012, { sides: 6, bend: 0.03 }); }); }
  else {
    // bottles, jars, tubs and tubes, turned
    const spirit = kind === 'spirit', body = spirit || kind === 'bottle' && look < 2 ? g.glass : kind === 'jar' ? g.glass : main;
    const line = kind === 'jar' ? [[R * 0.9, 0], [R, 0.006], [R, h * 0.74], [R * 0.84, h * 0.82]] : kind === 'tub' ? [[R * 0.82, 0], [R, h * 0.86]] : kind === 'tube' ? [[R * 0.7, 0], [R * 0.72, h * 0.2], [R, h * 0.24], [R * 0.95, h * 0.9]] : spirit ? [[R * 0.9, 0], [R, 0.008], [R, h * 0.58], [R * 0.8, h * 0.68], [R * 0.34, h * 0.76], [R * 0.32, h * 0.9]] : [[R * 0.86, 0], [R, 0.01], [R * 0.97, h * 0.3], [R, h * 0.56], [R * 0.7, h * 0.72], [R * 0.32, h * 0.84], [R * 0.3, h * 0.9]];
    f.at(x, y, z, () => {
      f.paint('SMOOTH', body).lathe(line, { sides: 11 }); const top = line[line.length - 1];
      f.paint('SMOOTH', second).lathe([[top[0] * 1.12, top[1] - 0.002], [top[0] * 1.12, h - 0.002], [0, h]], { sides: 9 });
      f.paint('CARD', kind === 'jar' || spirit ? '#e8dfc8' : second).lathe([[R * 1.012, h * 0.16], [R * 1.012, h * (spirit ? 0.48 : 0.5)]], { sides: 11 });
      if (!f.detail) f.paint('CARD', main).lathe([[R * 1.02, h * 0.27], [R * 1.02, h * 0.38]], { sides: 11 });
    });
  }
}
// a shelf filled from x0 to x1: several of each side by side, as they are set out
export function stock(f, r, x0, x1, y, z, room, deep, sort, { full = 0.96, rows = 1 } = {}) {
  let x = x0;
  while (x < x1 - 0.05) {
    const g = product(r, sort); let k = Math.min(1, room / g.h, deep / (g.d || g.w)); if (g.kind === 'box' || g.kind === 'bag') k = Math.min(k, 1); if (k < 0.35) continue;
    const step = g.w * k + 0.006, n = Math.min(r.i(2, 6), Math.floor((x1 - x) / step)); if (n < 1) { if (x1 - x < 0.12) break; x += 0.03; continue; }
    const half = (g.d || g.w) * k / 2, up = g.h * k < room * 0.48 && g.kind !== 'bag' && g.kind !== 'bottle' ? 2 : 1;
    for (let i = 0; i < n; i++) { if (r() > full) continue; for (let l = 0; l < up; l++) for (let b = 0; b < rows; b++) pack(f, g, x + (i + 0.5) * step, y + l * g.h * k, z + deep / 2 - half - 0.012 - b * half * 2.1 - r() * 0.012, k); }
    x += n * step + r.n(0.004, 0.02);
  }
  return f;
}

// ---- small things that stand on others ----

export function mug(f, r, x, y, z) { f.paint('SMOOTH', r.pick([WHITE, '#3a5a6a', '#8a3a2a', '#2a2a2c', '#c9b48c'])); f.at(x, y, z, () => { f.lathe([[0.034, 0], [0.04, 0.005], [0.041, 0.09], [0.037, 0.09], [0.036, 0.02], [0, 0.02]], { sides: 18 }); f.tube([[0.039, 0.075, 0], [0.068, 0.07, 0], [0.068, 0.03, 0], [0.039, 0.022, 0]], 0.006, { sides: 6, bend: 0.018 }); f.paint('SMOOTH', '#2a1408').lathe([[0.036, 0.07], [0, 0.0701]], { sides: 14 }); }, { yaw: r() * 6 }); }
export function vase(f, r, x, y, z, h = 0.24) { const k = h / 0.24; f.paint(r.pick(['CLAY', 'SMOOTH', 'STONE']), r.pick(['#a8623e', '#e0dacb', '#4a6470', '#2b2b2d', '#c8b28a'])); const s = r.i(0, 2); f.at(x, y, z, () => f.lathe(s === 0 ? [[0.05, 0], [0.085, 0.06], [0.09, 0.12], [0.04, 0.19], [0.05, 0.24], [0.044, 0.24], [0.034, 0.19]] : s === 1 ? [[0.045, 0], [0.05, 0.02], [0.06, 0.23], [0.055, 0.235], [0.045, 0.06]] : [[0.04, 0], [0.1, 0.08], [0.1, 0.12], [0.03, 0.17], [0.03, 0.22], [0.045, 0.24], [0.02, 0.22]], { sides: 22, soft: 0.002 }), { k }); }
// leaves in a pot. h: how tall the whole plant stands
export function potted(f, r, x, y, z, h) {
  const R = Math.min(0.2, h * 0.17), P = Math.min(0.36, h * 0.3), kind = r.i(0, 3), green = tint(r.pick(['#3f6a34', '#2f5a34', '#5a7a3c', '#4a6f4a']));
  f.at(x, y, z, () => {
    f.paint(r.pick(['CLAY', 'SMOOTH', 'CONCRETE', 'WICKER']), r.pick(['#a8623e', '#e4e0d6', '#3a3d42', '#c2b196', '#8a8f8c'])).lathe([[R * 0.7, 0], [R * 0.74, 0.01], [R, P], [R * 0.9, P], [R * 0.86, P * 0.85]], { sides: 26, soft: 0.006 });
    f.paint('SOIL', '#4a3828').lathe([[R * 0.88, P * 0.88], [0, P * 0.9]], { sides: 16 });
    const up = h - P;
    if (kind === 0) for (let i = 0; i < 15; i++) { const a = i * 2.4 + r(), t = r.n(0.12, 0.55), l = up * r.n(0.75, 1); f.card([Math.cos(a) * R * 0.25, P * 0.85, Math.sin(a) * R * 0.25], [Math.cos(a) * t, 1, Math.sin(a) * t], [Math.cos(a), 0.2, Math.sin(a)], 0.1 * h + 0.03, l, 'LONG', green.map((v) => v * r.n(0.8, 1.2)), { sway: 0, curl: 0.4 * t }); }
    else if (kind === 1) { f.paint('BARK', '#6a5240').bar([0, P * 0.8, 0], [r.n(-0.03, 0.03), P + up * 0.55, 0], 0.014, { r1: 0.008 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, q = (i + 1) / 16, y0 = P + up * (0.2 + 0.6 * q); f.card([0, y0, 0], [Math.cos(a), 0.55, Math.sin(a)], [Math.cos(a) * -0.3, 1, Math.sin(a) * -0.3], up * 0.36, up * 0.42, 'BROAD', green.map((v) => v * r.n(0.8, 1.25)), { sway: 0, mid: false }); } }
    else if (kind === 2) for (let i = 0; i < 20; i++) { const a = i * 2.4 + r() * 0.5, t = r.n(0.5, 1.2); f.card([0, P * 0.86, 0], [Math.cos(a) * t, 1, Math.sin(a) * t], [Math.cos(a) * -1, t, Math.sin(a) * -1], up * 0.3, up * r.n(0.7, 1.05), 'FERN', green.map((v) => v * r.n(0.8, 1.2)), { sway: 0, curl: 0.5 }); }
    else for (let i = 0; i < 11; i++) { const a = i * 2.4 + r(), t = r.n(0.25, 0.7), l = up * r.n(0.55, 0.8), tip = [Math.cos(a) * t * l * 0.6, P + l, Math.sin(a) * t * l * 0.6]; f.paint('SMOOTH', '#5a7a3c').bar([0, P * 0.85, 0], tip, 0.005, { sides: 5 }); f.card(tip, [Math.cos(a), 0.2, Math.sin(a)], [Math.cos(a) * -0.2, 1, Math.sin(a) * -0.2], up * 0.4, up * 0.42, 'FAN', green.map((v) => v * r.n(0.85, 1.2)), { sway: 0 }); }
  });
}
// a flat screen, `on`: showing something
export function display(f, r, w, h, { x = 0, y = 0, z = 0, on = false, t = 0.03, rim = 0.008 } = {}) {
  f.paint('SMOOTH', '#141518').box(w, h, t, { x, y, z, b: 0.004 });
  const q = z + t / 2 + 0.0008;
  if (!on) { f.paint('SMOOTH', '#08090b').box(w - rim * 2, h - rim * 2, 0.001, { x, y: y + rim, z: q, b: 0 }); return f; }
  // a page on it: a window or two, a strip, some lines of writing
  const back = tint(r.pick(['#1f3f66', '#dfe6ec', '#14202c', '#2f5a4a', '#e8e4da'])), light = back[1] > 0.4, ink = light ? tint('#3a4a5c') : tint('#cfe0ee'), W = w - rim * 2, H = h - rim * 2, k = 0.8;
  f.paint('GLOW', back.map((v) => v * k)).box(W, H, 0.001, { x, y: y + rim, z: q, b: 0 });
  if (f.detail) return f;
  const put = (a, b, c, e, col) => f.paint('GLOW', col.map((v) => v * k)).box(c * W, e * H, 0.0006, { x: x - W / 2 + (a + c / 2) * W, y: y + rim + b * H, z: q + 0.0008, b: 0 });
  put(0, 0.93, 1, 0.07, blend(back, ink, 0.35)); const accent = tint(r.pick(['#d98a1c', '#c0392b', '#2f6fb0', '#3f8a4a'])), n = r.i(5, 9);
  if (r.chance(0.5)) { put(0.04, 0.42, 0.42, 0.44, accent); put(0.04, 0.06, 0.42, 0.3, blend(back, ink, 0.2)); for (let i = 0; i < n; i++) put(0.52, 0.84 - i * 0.82 / n, r.n(0.2, 0.44), 0.03, ink); } else { put(0, 0, 0.16, 0.93, blend(back, ink, 0.18)); for (let i = 0; i < n; i++) put(0.2, 0.84 - i * 0.82 / n, r.n(0.3, 0.74), 0.028, i === 0 ? accent : ink); }
  return f;
}
export { arc, tint, blend, vec };
