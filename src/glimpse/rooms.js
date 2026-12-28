// The rooms seen through the city's windows. Each is furnished with our own made
// models and lit by lamps, once, on a page of its own (studio.js): the game gets a
// picture of it with a depth to every point, and looks into that from any side.
// x runs from the left wall to the right one as seen from the street, `b` is how
// far back from the glass, y is up from the floor. Yaw 0 looks out at the street.
import { dice, hash, word } from '../forge/form.js';
import { tint } from '../forge/kinds/parts.js';

const PI = Math.PI, H2 = PI / 2, WARM = [1, 0.74, 0.46], SOFT = [1, 0.86, 0.68], COOL = [0.86, 0.94, 1], WHITE = [1, 0.95, 0.88];

// ---- the bare room ----

const FLOORS = {
  planks(f, r, W, D, c = '#9a6a40') { const w = r.pick([0.11, 0.14, 0.18]), n = Math.ceil(W / w); f.paint('WOOD', tint(c, 0.35)).box(W, 0.004, D, { x: W / 2, z: -D / 2, b: 0 }); for (let i = 0; i < n; i++) for (let z = -r() * 1.4; z < D;) { const l = r.n(0.9, 2.1), a = Math.max(0, z), b = Math.min(D, z + l); if (b - a > 0.02) f.paint('WOOD', tint(c, r.n(0.78, 1.18))).at((i + 0.5) * w, 0.002, -(a + b) / 2, () => f.board(b - a - 0.004, 0.012, w - 0.004, { b: 0.001 }), { yaw: H2 }); z += l; } },
  tiles(f, r, W, D, c = '#d8d4ca', s = 0.45, other = null) { f.paint('CONCRETE', tint(c, 0.5)).box(W, 0.004, D, { x: W / 2, z: -D / 2, b: 0 }); for (let i = 0; i * s < W; i++) for (let j = 0; j * s < D; j++) { const w = Math.min(s, W - i * s), d = Math.min(s, D - j * s); f.paint(other === 'stone' ? 'STONE' : 'SMOOTH', tint(other && other !== 'stone' && (i + j) % 2 ? other : c, r.n(0.94, 1.05))).box(w - 0.006, 0.012, d - 0.006, { x: i * s + w / 2, z: -j * s - d / 2, b: 0.001 }); } },
  carpet(f, r, W, D, c = '#5a6068') { f.paint('CLOTH', c).box(W, 0.012, D, { x: W / 2, z: -D / 2, b: 0 }); },
  concrete(f, r, W, D, c = '#8f8d88') { f.paint('CONCRETE', c).box(W, 0.012, D, { x: W / 2, z: -D / 2, b: 0 }); },
};
const wallsOf = (W, D) => [[0, -D / 2, H2, D], [W, -D / 2, -H2, D], [W / 2, -D, 0, W]];      // left, right, back: middle, the way it faces, length
const CLAD = {
  paint(f, r, L, H, c) { f.paint('SMOOTH', c).box(L, H, 0.02, { z: -0.01, b: 0 }); f.paint('SMOOTH', '#e8e4da').box(L, 0.11, 0.018, { z: 0.009, b: 0.003 }); },
  brick(f, r, L, H, c) { f.paint('BRICK', c).box(L, H, 0.02, { z: -0.01, b: 0 }); },
  concrete(f, r, L, H, c) { f.paint('CONCRETE', c).box(L, H, 0.02, { z: -0.01, b: 0 }); },
  stone(f, r, L, H, c) { const w = 1.2, h = H / 3, n = Math.ceil(L / w); f.paint('STONE', tint(c, 0.5)).box(L, H, 0.012, { z: -0.012, b: 0 }); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) f.paint('STONE', tint(c, r.n(0.9, 1.08))).box(L / n - 0.008, h - 0.008, 0.02, { x: (i - (n - 1) / 2) * L / n, y: j * h + 0.004, z: -0.004, b: 0.002 }); },
  panel(f, r, L, H, c, c2 = '#e6e0d2') { const h = Math.min(1.1, H * 0.35), n = Math.max(1, Math.round(L / 0.8)); f.paint('SMOOTH', c2).box(L, H, 0.02, { z: -0.01, b: 0 }); f.paint('WOOD', c).board(L, h, 0.02, { z: 0.004 }); f.board(L, 0.05, 0.05, { y: h, z: 0.015 }); f.board(L, 0.14, 0.035, { z: 0.01 }); for (let i = 0; i < n; i++) { const w = L / n; f.paint('WOOD', tint(c, 1.12)).board(w - 0.16, h - 0.34, 0.014, { x: (i - (n - 1) / 2) * w, y: 0.22, z: 0.02, b: 0.005 }); } },
  slats(f, r, L, H, c) { f.paint('SMOOTH', '#1c1a18').box(L, H, 0.02, { z: -0.01, b: 0 }); const n = Math.round(L / 0.09); f.paint('WOOD', c); for (let i = 0; i < n; i++) f.board(0.05, H, 0.03, { x: (i - (n - 1) / 2) * L / n, z: 0.015, b: 0.002 }); },
  tiled(f, r, L, H, c, c2 = '#e8e4da') { const h = 0.1, w = 0.2, top = Math.min(H, 1.9), n = Math.ceil(L / w); f.paint('SMOOTH', c2).box(L, H, 0.02, { z: -0.01, b: 0 }); f.paint('CONCRETE', '#b8b4aa').box(L, top, 0.006, { z: 0.003, b: 0 }); for (let j = 0; j < top / h; j++) for (let i = 0; i <= n; i++) { const a = Math.max(-L / 2, -L / 2 + (i - (j % 2 ? 0.5 : 0)) * w), b = Math.min(L / 2, -L / 2 + (i + 1 - (j % 2 ? 0.5 : 0)) * w); if (b - a > 0.02) f.paint('SMOOTH', tint(c, r.n(0.95, 1.05))).box(b - a - 0.004, h - 0.004, 0.012, { x: (a + b) / 2, y: j * h + 0.002, z: 0.004, b: 0 }); } },
};
const CEILS = {
  plain(f, r, W, H, D, c = '#e4e0d6') { f.paint('SMOOTH', c).box(W, 0.02, D, { x: W / 2, y: H, z: -D / 2, b: 0 }); for (const [x, z, , l] of wallsOf(W, D)) f.box(l === W ? W : 0.07, 0.07, l === W ? 0.07 : D, { x: x < W / 2 && l !== W ? 0.035 : l === W ? W / 2 : W - 0.035, y: H - 0.07, z: l === W ? -D + 0.035 : z, b: 0.01 }); },
  grid(f, r, W, H, D) { const s = 0.6; f.paint('CONCRETE', '#d8d6ce').box(W, 0.02, D, { x: W / 2, y: H, z: -D / 2, b: 0 }); f.paint('SMOOTH', '#eceae4'); for (let x = s; x < W; x += s) f.box(0.024, 0.012, D, { x, y: H - 0.012, z: -D / 2, b: 0 }); for (let z = s; z < D; z += s) f.box(W, 0.012, 0.024, { x: W / 2, y: H - 0.012, z: -z, b: 0 }); },
  open(f, r, W, H, D, c = '#26272a') { f.paint('CONCRETE', c).box(W, 0.02, D, { x: W / 2, y: H, z: -D / 2, b: 0 }); f.paint('SMOOTH', tint(c, 1.25)); for (let b = 0.8; b < D; b += 1.5) f.box(W, 0.22, 0.12, { x: W / 2, y: H - 0.22, z: -b, b: 0 }); f.paint('GALV', '#a8acae', { metal: 0.6 }).tube([[W * 0.24, H - 0.42, -0.1], [W * 0.24, H - 0.42, -D + 0.1]], 0.17, { sides: 16 }); for (const x of [0.62, 0.68]) f.paint('SMOOTH', '#b8503a').tube([[W * x, H - 0.3, 0], [W * x, H - 0.3, -D]], 0.025); },
  beams(f, r, W, H, D, c = '#6b4a2f') { f.paint('WOOD', tint(c, 0.8)).box(W, 0.02, D, { x: W / 2, y: H, z: -D / 2, b: 0 }); for (let b = 0.4; b < D; b += 0.85) f.paint('WOOD', c).board(W, 0.2, 0.13, { x: W / 2, y: H - 0.2, z: -b }); },
  coffer(f, r, W, H, D, c = '#e6e0d4') { f.paint('SMOOTH', c).box(W, 0.02, D, { x: W / 2, y: H, z: -D / 2, b: 0 }); const n = Math.max(2, Math.round(W / 1.6)), m = Math.max(2, Math.round(D / 1.6)); for (let i = 0; i <= n; i++) f.box(0.22, 0.2, D, { x: i * W / n, y: H - 0.2, z: -D / 2, b: 0.012 }); for (let j = 0; j <= m; j++) f.box(W, 0.2, 0.22, { x: W / 2, y: H - 0.2, z: -Math.max(0.13, j * D / m), b: 0.012 }); },
};

// ---- putting things in it ----

export class Room {
  constructor(name, spec, seed) {
    const [W, H, D] = spec.size; Object.assign(this, { name, W, H, D, seed, r: dice(hash(word(name) + seed * 977)), things: [], lamps: [], made: [], fill: spec.fill ?? 0.3 });
    spec.build(this, this.r);
  }
  // a model at x, b metres behind the glass
  put(kind, x, b, yaw = 0, { y = 0, k = 1, words = '', seed = null, wide = 1 } = {}) { this.things.push({ kind, seed: seed ?? this.r.i(0, 9999), words: String(words), x, y, z: -b, yaw, k, wide }); return this; }
  left(kind, b, deep, o) { return this.put(kind, deep, b, H2, o); }
  right(kind, b, deep, o) { return this.put(kind, this.W - deep, b, -H2, o); }
  back(kind, x, deep, o) { return this.put(kind, x, this.D - deep, 0, o); }
  // the same along a wall ('left', 'right', 'back') or the glass ('front'), from a to e
  run(wall, kinds, a, e, step, deep, o = {}) { const n = Math.max(1, Math.floor((e - a) / step + 0.01)), list = [].concat(kinds); for (let i = 0; i < n; i++) { const at = a + (i + 0.5) * (e - a) / n, k = list[i % list.length]; if (wall === 'front') this.put(k, at, deep, o.yaw ?? 0, o); else this[wall](k, at, deep, o); } return this; }
  // something drawn for this room alone
  own(draw) { this.made.push(draw); return this; }
  shell({ floor = ['planks'], walls = ['paint', '#d8d2c4'], back = walls, ceil = ['plain'], rug = null }) {
    const { W, H, D } = this;
    this.floor = floor[1] || '#8a7a66'; this.wall = walls[1]; this.own((f, r) => {
      FLOORS[floor[0]](f, r, W, D, ...floor.slice(1)); CEILS[ceil[0]](f, r, W, H, D, ...ceil.slice(1));
      wallsOf(W, D).forEach(([x, z, yaw, L], i) => { const [k, ...c] = i === 2 ? back : walls; f.at(x, 0, z, () => CLAD[k](f, r, L, H, ...c), { yaw }); });
    });
    if (rug) this.put('rug', ...rug);
    return this;
  }
  // light: where, how strong, its colour, how large the thing it comes from; `up` how much also goes up
  lamp(x, y, b, power = 1, colour = SOFT, size = 0.12, up = 0) { this.lamps.push({ x, y, z: -b, power, colour, size, up }); return this; }
  // flush lights in the ceiling, n by m: 'spot', 'panel', 'tube'
  lights(n, m, kind = 'spot', power = 1, colour = SOFT) {
    const { W, H, D } = this; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = (i + 0.5) * W / n, b = (j + 0.5) * D / m; this.lamp(x, H - (kind === 'tube' ? 0.16 : 0.05), b, power, colour, kind === 'panel' ? 0.45 : kind === 'tube' ? 0.5 : 0.05); }
    return this.own((f) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = (i + 0.5) * W / n, z = -(j + 0.5) * D / m; if (kind === 'panel') { f.paint('SMOOTH', '#f0eee8').box(1.2, 0.03, 0.6, { x, y: H - 0.03, z, b: 0 }); f.paint('GLOW', colour).box(1.12, 0.006, 0.52, { x, y: H - 0.036, z, b: 0 }); } else if (kind === 'tube') { f.paint('SMOOTH', '#d8d8d4').box(0.12, 0.05, 1.25, { x, y: H - 0.13, z, b: 0.004 }); f.paint('GLOW', colour).box(0.07, 0.03, 1.2, { x, y: H - 0.16, z, b: 0.004 }); } else { f.paint('GLOW', colour).at(x, H - 0.012, z, () => f.lathe([[0, 0], [0.06, 0], [0.06, 0.01]], { sides: 18 })); f.paint('SMOOTH', '#f0eee8').at(x, H - 0.016, z, () => f.lathe([[0.062, 0.004], [0.085, 0], [0.09, 0.014]], { sides: 18 })); } } });
  }
  // lamps hanging in a row at b, over a counter or tables
  hang(xs, b, drop = 1, power = 0.55, colour = WARM) { const seed = this.r.i(0, 999); for (const x of xs) { this.put('pendant', x, b, 0, { y: this.H - drop - 0.2, words: String(drop), seed }); this.lamp(x, this.H - drop - 0.23, b, power, colour, 0.07, 0.35); } return this; }
  // spots on a track along the ceiling
  track(b, n, power = 0.6, colour = WHITE, tilt = 0) { const { W, H } = this; this.own((f) => { f.paint('SMOOTH', '#1c1d1f').box(W - 0.4, 0.03, 0.035, { x: W / 2, y: H - 0.06, z: -b, b: 0 }); for (let i = 0; i < n; i++) { const x = (i + 0.5) * W / n; f.at(x, H - 0.2, -b, () => { f.paint('SMOOTH', '#1c1d1f').rod(0, 0, 0, 0.13, 0.035, { sides: 14 }); f.paint('GLOW', colour).rod(0, 0, -0.004, 0, 0.028, { sides: 14 }); }, { pitch: tilt }); } }); for (let i = 0; i < n; i++) this.lamp((i + 0.5) * W / n, H - 0.24, b, power, colour, 0.04); return this; }
  // words on the wall at the back, or a neon line of them
  sign(text, x, y, h, colour = '#f2ede0', neon = false) { return this.own((f) => { f.paint(neon ? 'GLOW' : 'SMOOTH', colour); f.at(x, y, -this.D + 0.05, () => f.text(text, h, { weight: neon ? 0.1 : 0.17 })); }); }
  // a door in the wall at the back
  way(x, c = '#6b4a2f', wall = 'back') { return this.own((f) => { const draw = () => { f.paint('SMOOTH', '#e6e2d8').box(1.06, 2.16, 0.05, { b: 0.006 }); f.paint('WOOD', c).board(0.88, 2.06, 0.06, { z: 0.005 }); for (const [y, h] of [[0.18, 0.72], [1.06, 0.84]]) for (const s of [-1, 1]) f.paint('WOOD', tint(c, 0.82)).board(0.3, h, 0.012, { x: s * 0.2, y, z: 0.036, b: 0.004 }); f.paint('SMOOTH', '#c9a35a', { metal: 0.8 }).ball(0.03, 0.03, 0.03, { x: 0.36, y: 1.0, z: 0.07 }); }; if (wall === 'back') f.at(x, 0, -this.D + 0.02, draw); else f.at(wall === 'left' ? 0.02 : this.W - 0.02, 0, -x, draw, { yaw: wall === 'left' ? H2 : -H2 }); }); }
  // a window in the wall at the back or side, with day or a street beyond it
  window(x, y, w, h, wall = 'back', c = '#8fa8bc') { return this.own((f) => { const draw = () => { f.paint('SMOOTH', '#ece8de').box(w + 0.16, h + 0.16, 0.06, { y: -0.08, b: 0.006 }); f.paint('GLOW', tint(c, 0.5)).box(w, h, 0.01, { z: 0.028, b: 0 }); f.paint('SMOOTH', '#ece8de').box(w, 0.04, 0.03, { y: h / 2, z: 0.04, b: 0 }).box(0.03, h, 0.03, { z: 0.04, b: 0 }); }; if (wall === 'back') f.at(x, y, -this.D + 0.01, draw); else f.at(wall === 'left' ? 0.01 : this.W - 0.01, y, -x, draw, { yaw: wall === 'left' ? H2 : -H2 }); }); }
}

// ---- shops ----

const S = [5.2, 3.4, 6.6], OAK = '#a8784a', WALNUT = '#5a3a26', PALE = '#cda878';
const till = (R, x, b, words = '1.6') => R.put('counter', x, b, 0, { words });

export const ROOMS = {
  // `for`: the trades it stands in for
  grocery: { for: ['grocery', 'deli', 'shop'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#d8d6cc', 0.45], walls: ['paint', '#e6e2d4'], ceil: ['grid'] }).lights(2, 4, 'panel', 0.85, COOL);
    R.run('left', 'wallshelf', 1.4, 6.4, 1.25, 0.2, { words: '1.22 2.1 dry' }).run('right', 'cooler', 2.2, 6.4, 2.1, 0.42, { words: '3' }).put('gondola', 2.2, 3.0, H2, { words: '2.44 1.5 tins' }).put('gondola', 2.2, 5.3, H2, { words: '2.0 1.5 sweets' }).run('back', 'cooler', 0.5, 3.4, 1.5, 0.4, { words: '2' });
    R.put('producebin', 1.2, 0.75, 0, { words: '3' }).put('producebin', 3.0, 0.75, 0, { words: '2' }).put('counter', 4.3, 1.5, -H2, { words: '1.7' }).put('baskets', 3.4, 1.3).put('endcap', 2.2, 1.7, 0, { words: 'drinks' });
  } },
  market: { for: ['grocery', 'deli'], size: S, build(R, r) {
    R.shell({ floor: ['concrete', '#a09c92'], walls: ['tiled', '#e4e2d8'], ceil: ['open', '#2c2d30'] }).lights(2, 3, 'tube', 1.1, WHITE).hang([1.2, 2.6, 4.0], 0.9, 1.1, 0.4);
    R.run('front', 'producebin', 0.5, 4.7, 1.4, 0.8, { words: '2' }).left('delicase', 3.2, 0.5, { words: '2.4 meat' }).left('delicase', 5.4, 0.5, { words: '1.8 cheese' }).run('right', 'wallshelf', 1.6, 6.4, 1.25, 0.2, { words: '1.22 2.1 any' }).back('breadrack', 3.4, 0.3, { words: '1.5' }).back('cooler', 1.6, 0.42, { words: '2' }).put('gondola', 3.0, 3.9, H2, { words: '2.44 1.4 dry' }).put('counter', 2.0, 2.0, 0, { words: '1.4' });
  } },
  clothes: { for: ['clothing', 'shop'], size: S, build(R, r) {
    R.shell({ floor: ['planks', PALE], walls: ['paint', '#e8e4dc'], back: ['paint', '#c4a898'], ceil: ['plain'] }).track(1.0, 4, 0.75).track(3.4, 4, 0.75).track(5.4, 3, 0.7);
    for (const [x, b, y] of [[0.8, 0.75, 0.3], [1.6, 0.95, -0.2], [4.3, 0.8, -0.3]]) R.put('mannequin', x, b, y);
    R.run('left', 'clothesrail', 1.7, 6.3, 1.55, 0.35, { words: '1.4' }).run('right', 'clothesrail', 1.7, 5.0, 1.6, 0.35, { words: '1.4' }).put('foldtable', 2.6, 2.4, 0, { words: '1.6' }).put('foldtable', 2.6, 4.0, 0, { words: '1.5' }).back('mirror', 4.3, 0.03, { y: 1.2, words: '0.7 1.8' }).put('counter', 2.4, 5.7, 0, { words: '1.8' }).put('houseplant', 3.4, 0.6, 0, { words: '1.2' }).back('clothesrail', 0.9, 0.4, { words: '1.3' });
  } },
  boutique: { for: ['clothing', 'vintage'], size: S, build(R, r) {
    R.shell({ floor: ['concrete', '#b0aca2'], walls: ['brick', '#a86a4e'], back: ['paint', '#2f3a38'], ceil: ['open'] }).track(0.9, 4, 0.85, SOFT).track(3.2, 4, 0.8, SOFT).hang([1.6, 3.6], 5.2, 1.1, 0.7);
    for (const [x, b, y] of [[0.7, 0.7, 0.2], [3.6, 0.7, -0.1], [4.4, 1.0, -0.4]]) R.put('mannequin', x, b, y);
    R.put('sofa', 2.6, 4.4, PI, { words: '2' }).put('rug', 2.6, 3.6, 0, { words: '2.4 1.8' }).put('coffeetable', 2.6, 3.4).run('left', ['clothesrail', 'shoewall', 'clothesrail'], 1.4, 6.2, 1.6, 0.35).run('right', ['shoewall', 'clothesrail'], 1.6, 5.4, 1.8, 0.35).put('counter', 2.0, 5.8, 0, { words: '2' }).back('picture', 1.4, 0.03, { y: 2.0, words: '0.9 0.7' }).back('picture', 2.7, 0.03, { y: 2.0, words: '0.7 0.9' }).put('houseplant', 4.6, 5.9, 0, { words: '1.6' });
  } },
  books: { for: ['books', 'records'], size: S, build(R, r) {
    R.shell({ floor: ['planks', WALNUT], walls: ['paint', '#5a6a5c'], back: ['paint', '#4a584c'], ceil: ['beams'] }).hang([1.3, 2.6, 3.9], 1.2, 0.9, 0.6).hang([1.6, 3.6], 3.4, 0.9, 0.7).lights(2, 3, 'spot', 0.6, WARM);
    R.run('left', 'bookcase', 0.4, 6.5, 1.1, 0.17, { words: '1.05' }).run('right', 'bookcase', 0.4, 6.5, 1.1, 0.17, { words: '1.05' }).run('back', 'bookcase', 0.5, 3.6, 1.05, 0.17, { words: '1.0' }).put('booktable', 1.6, 1.1).put('booktable', 3.5, 1.3).put('booktable', 2.6, 3.0, H2).put('armchair', 1.4, 4.9, 0.7).put('floorlamp', 0.75, 5.3).lamp(0.75, 1.5, 5.3, 0.4, WARM, 0.08, 0.6).put('counter', 3.6, 5.2, -0.3, { words: '1.5' }).way(4.4);
  } },
  drugstore: { for: ['pharmacy', 'shop'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#e2e2dc', 0.6], walls: ['paint', '#e8ecea'], back: ['paint', '#2f6b5a'], ceil: ['grid'] }).lights(2, 4, 'panel', 0.95, COOL);
    R.run('left', 'wallshelf', 0.9, 6.3, 1.25, 0.2, { words: '1.22 2.1 beauty' }).run('right', 'wallshelf', 0.9, 6.3, 1.25, 0.2, { words: '1.22 2.1 home' }).put('gondola', 1.75, 2.5, H2, { words: '2.44 1.4 beauty' }).put('gondola', 3.45, 2.5, H2, { words: '2.44 1.4 dry' }).put('endcap', 1.75, 1.0, 0, { words: 'beauty' }).put('endcap', 3.45, 1.0, 0, { words: 'sweets' }).put('counter', 2.6, 5.4, 0, { words: '3' }).run('back', 'wallshelf', 0.7, 4.5, 1.25, 0.2, { words: '1.22 2.1 beauty' }).sign('PHARMACY', 2.6, 2.6, 0.3).put('cardrack', 0.8, 0.7);
  } },
  bakery: { for: ['bakery', 'cafe'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#e6dfd0', 0.3, '#3a3a3c'], walls: ['tiled', '#eeeae0', '#e8d8c0'], ceil: ['plain'] }).hang([1.2, 2.5, 3.8], 2.6, 1.2, 0.8).lights(2, 3, 'spot', 0.65, SOFT);
    R.put('delicase', 1.5, 2.4, 0, { words: '2.2 cake' }).put('delicase', 3.6, 2.4, 0, { words: '1.8 bread' }).run('back', 'breadrack', 0.5, 4.8, 1.4, 0.3, { words: '1.3' }).back('menuboard', 2.6, 0.05, { y: 2.15, words: '2.4 0.8' }).put('till', 4.6, 2.5, 0, { y: 1.0 }).put('cafetable', 0.9, 0.8).put('chair', 0.45, 0.9, H2).put('chair', 1.35, 0.8, -H2).put('cafetable', 4.2, 0.8).put('chair', 3.7, 0.8, H2).put('chair', 4.7, 0.9, -H2).put('espresso', 0.6, 5.6, 0, { y: 0.95 }).put('houseplant', 2.6, 0.5, 0, { words: '0.8' });
  } },
  coffee: { for: ['cafe', 'icecream'], size: S, build(R, r) {
    R.shell({ floor: ['planks', OAK], walls: ['brick', '#b87a5a'], back: ['tiled', '#2f4a44', '#23302c'], ceil: ['open'] }).hang([0.9, 2.1, 3.3], 4.0, 1.3, 0.75).hang([1.2, 3.9], 1.3, 1.2, 0.7).track(5.6, 4, 0.7);
    R.put('counter', 1.4, 4.3, 0, { words: '2.4 bare' }).put('delicase', 3.4, 4.3, 0, { words: '1.5 cake' }).put('espresso', 1.0, 4.35, PI, { y: 0.96 }).put('till', 2.0, 4.3, 0, { y: 0.96 }).back('backbar', 1.7, 0.3, { words: '2.4' }).back('menuboard', 3.9, 0.05, { y: 2.0, words: '1.6 0.9' });
    for (const [x, b] of [[1.0, 0.9], [3.9, 0.9], [4.2, 2.6]]) R.put('cafetable', x, b, 0).put('chair', x - 0.55, b, H2).put('chair', x + 0.55, b, -H2);
    R.left('sofa', 2.5, 0.5, { words: '2' }).put('coffeetable', 1.3, 2.5, H2).put('houseplant', 4.8, 3.7, 0, { words: '1.6' }).put('houseplant', 2.4, 0.5, 0, { words: '1.1' });
  } },
  diner: { for: ['restaurant', 'fastfood'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#e4e0d6', 0.3, '#26262a'], walls: ['tiled', '#d8e4e2', '#e8d8b8'], ceil: ['plain'] }).hang([0.9], 1.0, 1.4, 0.8).hang([0.9], 2.8, 1.4, 0.8).hang([0.9], 4.6, 1.4, 0.8).lights(2, 3, 'spot', 0.9, SOFT);
    for (const b of [1.0, 2.8, 4.6]) R.put('booth', 0.75, b - 0.62, PI, { seed: 5 }).put('booth', 0.75, b + 0.62, 0, { seed: 5 }).put('cafetable', 0.75, b, 0, { words: '1.1 0.7 laid' });
    R.put('bar', 3.9, 3.4, -H2, { words: '4.2', seed: 2 }); for (const b of [1.7, 2.4, 3.1, 3.8, 4.5]) R.put('stool', 3.2, b, 0, { words: '0.75', seed: 3 });
    R.right('backbar', 3.4, 0.25, { words: '3.4' }).back('menuboard', 2.4, 0.05, { y: 1.9, words: '2 0.9' }).put('jukebox', 2.4, 5.9).put('till', 3.9, 1.5, -H2, { y: 1.08 });
  } },
  trattoria: { for: ['restaurant'], size: S, build(R, r) {
    R.shell({ floor: ['planks', WALNUT], walls: ['panel', '#5a3a28', '#c8a070'], ceil: ['beams', '#4a3222'] }).hang([1.2, 3.9], 1.1, 1.3, 0.6).hang([1.2, 3.9], 3.0, 1.3, 0.6).hang([1.2, 3.9], 4.8, 1.3, 0.55).lights(1, 3, 'spot', 0.45, WARM);
    for (const x of [1.2, 3.9]) for (const b of [1.1, 3.0, 4.8]) { R.put('cafetable', x, b, 0, { words: '0.9 0.8 laid' }); for (const [dx, y] of [[-0.68, H2], [0.68, -H2]]) R.put('chair', x + dx, b, y, { words: '2', seed: 8 }); }
    R.back('bar', 2.6, 0.9, { words: '2.6' }).back('backbar', 2.6, 0.24, { words: '2.6' }).left('picture', 2.0, 0.03, { y: 1.8, words: '0.9 0.6' }).left('picture', 3.9, 0.03, { y: 1.8, words: '0.6 0.8' }).right('picture', 2.0, 0.03, { y: 1.8, words: '0.8 0.6' }).right('mirror', 4.0, 0.03, { y: 1.8, words: '0.9 0.7' }).put('houseplant', 2.55, 0.5, 0, { words: '1.2' });
  } },
  noodles: { for: ['restaurant', 'fastfood'], size: S, build(R, r) {
    R.shell({ floor: ['concrete', '#77736a'], walls: ['slats', '#c49a66'], back: ['tiled', '#8a2a20', '#2a1c18'], ceil: ['open', '#1e1d1c'] }).hang([1.0, 2.0, 3.0, 4.0], 3.9, 1.2, 0.6).hang([1.0, 2.6, 4.2], 1.3, 1.4, 0.6).track(5.3, 4, 0.6);
    R.put('bar', 2.4, 4.0, 0, { words: '4' }); for (let i = 0; i < 6; i++) R.put('stool', 0.7 + i * 0.68, 3.35, 0, { words: '0.75', seed: 4 });
    R.put('grillline', 1.6, 5.9, 0, { words: '2.4' }).put('hood', 1.6, 6.0, 0, { y: 2.1, words: '2.6' }).back('fridge', 3.7, 0.4).back('menuboard', 4.3, 0.05, { y: 2.0, words: '1.2 0.8' });
    for (const x of [1.0, 2.6, 4.2]) { R.put('cafetable', x, 1.3, 0, { words: '0.8 0.7 laid' }); for (const s of [-1, 1]) R.put('chair', x, 1.3 + s * 0.6, s > 0 ? 0 : PI, { words: '3', seed: 1 }); }
  } },
  slice: { for: ['fastfood', 'restaurant'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#c8bca8', 0.3], walls: ['tiled', '#f0ece2', '#b8281c'], ceil: ['grid'] }).lights(2, 3, 'panel', 0.95, WHITE);
    R.put('delicase', 1.6, 2.6, 0, { words: '2.6 pizza' }).put('counter', 3.7, 2.6, 0, { words: '1.5' }).put('pizzaoven', 1.4, 5.8).put('fridge', 3.0, 6.0).back('menuboard', 2.6, 0.05, { y: 2.05, words: '3.2 0.6' }).right('cooler', 4.6, 0.42, { words: '2 drinks' }).back('wallshelf', 4.0, 0.2, { words: '1.22 1.9 dry' });
    for (const x of [0.8, 4.2]) R.put('cafetable', x, 0.8, 0).put('stool', x - 0.5, 0.8).put('stool', x + 0.5, 0.8);
    R.sign('HOT SLICES', 2.6, 3.0, 0.2, '#ff6a3a', true);
  } },
  bar: { for: ['bar'], size: S, fill: 0.16, build(R, r) {
    R.shell({ floor: ['planks', '#4a3020'], walls: ['panel', '#3a2418', '#2a3a34'], ceil: ['plain', '#3a3028'] }).hang([3.7], 1.3, 1.3, 0.55).hang([3.7], 2.6, 1.3, 0.55).hang([3.7], 3.9, 1.3, 0.55).hang([3.7], 5.2, 1.3, 0.55).lights(1, 3, 'spot', 0.4, WARM);
    R.put('bar', 3.7, 3.4, -H2, { words: '5' }); for (let i = 0; i < 7; i++) R.put('stool', 3.0, 1.3 + i * 0.7, 0, { words: '0.75', seed: 7 }); R.right('backbar', 2.2, 0.25, { words: '2.4' }).right('backbar', 4.7, 0.25, { words: '2.4' });
    for (const b of [1.2, 3.0, 4.8]) R.put('cafetable', 0.8, b, 0, { words: '0.7 0.7 bare' }).put('chair', 0.8, b - 0.6, PI).put('chair', 0.8, b + 0.6, 0);
    R.back('jukebox', 1.0, 0.35).left('picture', 2.1, 0.03, { y: 1.8 }).left('picture', 3.9, 0.03, { y: 1.8 }).sign('LIQUOR', 2.6, 2.4, 0.26, '#ff3a4a', true).lamp(2.6, 2.4, 6.4, 0.4, [1, 0.2, 0.25], 0.3, 1).sign('BEER', 1.0, 2.1, 0.2, '#4aa8ff', true);
  } },
  lounge: { for: ['bar', 'restaurant'], size: S, fill: 0.16, build(R, r) {
    R.shell({ floor: ['planks', '#3a2a20'], walls: ['paint', '#1f3a3c'], back: ['slats', '#7a5434'], ceil: ['coffer', '#2a3032'], rug: [1.5, 2.2, 0, { words: '2.4 2.8' }] }).hang([1.4, 2.6, 3.8], 5.0, 1.2, 0.7).lights(2, 2, 'spot', 0.5, WARM);
    R.left('sofa', 1.7, 0.5, { words: '3' }).left('sofa', 3.8, 0.5, { words: '2' }).put('coffeetable', 1.5, 1.7, H2).put('armchair', 2.4, 1.4, -H2).put('armchair', 2.4, 2.4, -H2 - 0.3).put('coffeetable', 1.5, 3.7, H2).put('floorlamp', 0.4, 2.85).lamp(0.4, 1.5, 2.85, 0.55, WARM, 0.09, 0.8).put('bar', 2.6, 5.0, 0, { words: '4' }).back('backbar', 1.5, 0.25, { words: '2.4' }).back('backbar', 3.9, 0.25, { words: '2.2' });
    for (let i = 0; i < 5; i++) R.put('stool', 1.0 + i * 0.75, 4.35, 0, { words: '0.75', seed: 5 }); R.right('cafetable', 1.3, 0.8).put('chair', 4.4, 0.7, PI).put('chair', 4.4, 1.9, 0).right('cafetable', 3.2, 0.8).put('chair', 4.4, 2.6, PI).put('chair', 4.4, 3.8, 0).put('houseplant', 3.2, 0.5, 0, { words: '1.4' });
  } },
  barber: { for: ['barber', 'tattoo'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#e4e2da', 0.3, '#1f2022'], walls: ['paint', '#46585a'], ceil: ['plain'] }).lights(2, 4, 'spot', 0.85, WHITE);
    for (const b of [1.3, 2.9, 4.5]) R.left('barberstation', b, 0.2, { words: '1.3', seed: 3 }).put('barberchair', 1.25, b, 2.4, { seed: 6 }).lamp(0.4, 2.2, b, 0.35, WHITE, 0.2);
    for (let i = 0; i < 5; i++) R.right('chair', 1.0 + i * 0.6, 0.35, { words: '4', seed: 2 }); R.put('coffeetable', 3.7, 2.2, H2).right('picture', 1.6, 0.03, { y: 1.8 }).right('mirror', 3.6, 0.03, { y: 1.6, words: '1.6 1' }).put('counter', 3.6, 5.4, 0, { words: '1.6' }).way(1.4, '#e6e2d8').back('wallclock', 2.9, 0.03, { y: 2.3 }).put('houseplant', 4.7, 5.7, 0, { words: '1.5' });
  } },
  salon: { for: ['nails', 'barber'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#ece8e2', 0.6], walls: ['paint', '#e8d4d0'], back: ['paint', '#c89a98'], ceil: ['plain'] }).lights(3, 4, 'spot', 0.7, WHITE);
    for (const b of [1.4, 2.7, 4.0]) R.put('nailtable', 1.3, b, H2).put('chair', 0.7, b, H2, { words: '1', seed: 4 }).put('chair', 1.95, b, -H2, { words: '1', seed: 4 });
    for (const b of [1.5, 3.0, 4.5]) R.right('armchair', b, 0.6, { seed: 9 }).right('hooddryer', b + 0.6, 0.35); R.run('back', 'sweetjars', 0.4, 3.0, 1.3, 0.22, { words: '1.2' }).way(4.3, '#e6e2d8').put('counter', 2.8, 5.4, 0, { words: '1.5' }).left('mirror', 2.7, 0.03, { y: 1.6, words: '3 1' }).put('houseplant', 2.8, 0.5, 0, { words: '1.3' });
  } },
  washing: { for: ['laundry', 'cleaners'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#c8dce4', 0.3, '#f0f0ec'], walls: ['paint', '#e6ecea'], back: ['paint', '#3a7a98'], ceil: ['grid'] }).lights(2, 4, 'panel', 1, COOL);
    R.run('left', 'washer', 0.9, 6.3, 0.78, 0.4, { words: 'coin' }).run('right', 'dryerbank', 0.9, 6.3, 1.7, 0.5, { words: '2' }).run('back', 'washer', 1.4, 3.6, 0.76, 0.4, { words: 'coin' }).put('foldtable', 2.6, 2.4, H2, { words: '1.7' }).put('foldtable', 2.6, 4.4, H2, { words: '1.7' }).put('laundrycart', 2.6, 1.0, 0.4).put('laundrycart', 1.6, 5.4, 1.2).back('vending', 4.4, 0.5).sign('WASH  DRY  FOLD', 2.6, 2.6, 0.24);
  } },
  cleaners: { for: ['cleaners', 'post'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#cfcabd', 0.45], walls: ['paint', '#dfe4dc'], ceil: ['grid'] }).lights(2, 3, 'panel', 0.95, COOL);
    R.put('counter', 1.7, 2.2, 0, { words: '2.6' }).put('counter', 4.1, 2.2, 0, { words: '1.6 bare' }); for (const b of [3.3, 4.2, 5.1, 6.0]) R.put('clothesrail', 1.4, b, 0, { words: '2.2', y: 0.5 }).put('clothesrail', 3.8, b, 0, { words: '2.2', y: 0.5 });
    R.put('chair', 0.5, 0.9, H2).put('chair', 0.5, 1.5, H2).put('houseplant', 4.7, 0.7, 0, { words: '1.3' }).put('cardrack', 4.6, 1.5).sign('SAME DAY', 2.6, 2.75, 0.24, '#3a6a8a');
  } },
  liquor: { for: ['wine', 'smoke'], size: S, build(R, r) {
    R.shell({ floor: ['planks', OAK], walls: ['paint', '#d8ccb4'], back: ['panel', '#4a3020', '#7a2a2c'], ceil: ['plain'] }).track(1.2, 4, 0.75, SOFT).track(3.0, 4, 0.75, SOFT).track(4.9, 4, 0.75, SOFT);
    R.run('left', 'backbar', 0.6, 6.2, 1.9, 0.25, { words: '1.8' }).run('right', 'wallshelf', 0.8, 6.3, 1.25, 0.2, { words: '1.22 2.1 drinks' }).put('gondola', 2.5, 2.6, H2, { words: '2.44 1.4 drinks' }).put('endcap', 2.5, 1.1, 0, { words: 'drinks' }).put('counter', 2.8, 5.0, 0, { words: '2.2' }).run('back', 'backbar', 0.9, 4.4, 1.75, 0.25, { words: '1.7' }).put('crates', 3.9, 0.9, 0.2, { k: 0.4 });
  } },
  smokes: { for: ['smoke', 'shop'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#b8b4aa', 0.45], walls: ['paint', '#d2d6da'], ceil: ['grid'] }).lights(2, 3, 'panel', 0.9, COOL);
    R.put('gemcase', 1.0, 1.3, H2, { words: '1.4' }).put('gemcase', 1.0, 2.8, H2, { words: '1.4' }).put('gemcase', 1.9, 4.2, 0, { words: '1.6' }).put('counter', 3.7, 4.2, 0, { words: '1.6' }).run('left', 'wallshelf', 0.7, 6.3, 1.25, 0.2, { words: '1.22 2.1 sweets' }).run('back', 'wallshelf', 0.5, 4.7, 1.25, 0.2, { words: '1.22 2.1 any' }).right('cooler', 2.0, 0.42, { words: '2' }).put('cardrack', 3.4, 0.8).right('cashmachine', 0.7, 0.35).sign('OPEN LATE', 2.6, 2.65, 0.24, '#58e08a', true);
  } },
  flowers: { for: ['flowers'], size: S, build(R, r) {
    R.shell({ floor: ['concrete', '#a8a498'], walls: ['brick', '#c8b8a4'], back: ['paint', '#3a4a3a'], ceil: ['beams', '#8a6a48'] }).hang([1.4, 3.8], 1.6, 1.0, 0.7).hang([2.6], 4.2, 1.0, 0.8).lights(2, 3, 'spot', 0.7, WHITE);
    R.put('flowerstall', 1.3, 0.9).put('flowerstall', 3.8, 0.9).left('flowerstall', 2.9, 0.6).right('flowerstall', 2.9, 0.6).put('counter', 2.6, 4.7, 0, { words: '2.2' }).put('indoorpalm', 0.8, 5.2, 0, { words: '1.6 nopot', k: 0.8 }).put('greentub', 4.5, 4.6, 0, { seed: 2 }).put('houseplant', 2.6, 2.4, 0, { words: '1.4' }).put('houseplant', 3.4, 2.9, 0, { words: '1.0' }).put('houseplant', 1.9, 3.0, 0, { words: '0.8' }).back('greenwall', 2.6, 0.05, { y: 0.9, words: '3.4 1.8' }).left('houseplant', 4.4, 0.5, { words: '1.5' });
  } },
  glasses: { for: ['optician', 'clinic'], size: S, build(R, r) {
    R.shell({ floor: ['planks', PALE], walls: ['paint', '#eceae4'], back: ['paint', '#2a4a5a'], ceil: ['plain'] }).lights(3, 4, 'spot', 0.75, WHITE);
    const wall = (f, L) => { const n = Math.floor(L / 0.24); f.paint('WOOD', PALE).board(L, 1.7, 0.05, { y: 0.7 }); for (let j = 0; j < 6; j++) { f.paint('GLOW', [1, 0.95, 0.85]).box(L - 0.1, 0.012, 0.03, { y: 0.95 + j * 0.25, z: 0.05, b: 0 }); f.paint('SMOOTH', '#f2f0ea').box(L - 0.08, 0.015, 0.11, { y: 0.93 + j * 0.25, z: 0.07, b: 0 }); for (let i = 0; i < n; i++) { f.paint('SMOOTH', ['#1a1a1c', '#5a3420', '#7a1f2c', '#1f3a5a', '#c9a35a'][(i * 7 + j * 3) % 5]); for (const s of [-1, 1]) f.at(-L / 2 + 0.16 + i * 0.24 + s * 0.036, 0.985 + j * 0.25, 0.1, () => f.tube(Array.from({ length: 11 }, (_, q) => [Math.cos(q / 10 * 2 * PI) * 0.03, Math.sin(q / 10 * 2 * PI) * 0.023, 0]), 0.004, { closed: true, caps: false, sides: 5 })); } } };
    R.own((f) => { f.at(0.02, 0, -3.2, () => wall(f, 4.6), { yaw: H2 }); f.at(R.W - 0.02, 0, -2.6, () => wall(f, 3.2), { yaw: -H2 }); }).put('gemcase', 2.6, 1.6, 0, { words: '1.6' }).put('desk', 2.0, 4.2, 0, { words: '1.4 0.7 set' }).put('officechair', 2.0, 3.5, PI).put('chair', 1.6, 5.0, 0).put('chair', 2.4, 5.0, 0).right('sofa', 5.3, 0.5, { words: '2' }).way(1.2, '#e6e2d8').sign('EYES', 3.4, 2.4, 0.34).put('houseplant', 4.5, 0.6, 0, { words: '1.5' });
  } },
  tools: { for: ['hardware', 'garage', 'rental'], size: S, build(R, r) {
    R.shell({ floor: ['concrete', '#8a867c'], walls: ['paint', '#d8cfb4'], ceil: ['open', '#3a3a38'] }).lights(2, 3, 'tube', 1.2, WHITE);
    const peg = (f, L) => { f.paint('WOOD', '#b08a58').board(L, 1.5, 0.02, { y: 0.9 }); for (let i = 0; i < L * 9; i++) { const x = -L / 2 + 0.12 + (i % Math.floor(L * 3.4)) * 0.29, y = 1.0 + Math.floor(i / Math.floor(L * 3.4)) * 0.48, k = (i * 7) % 5; f.at(x, y, 0.03, () => { f.paint('SMOOTH', ['#c8281c', '#e0a020', '#24518a', '#1c1c1e', '#2f6b3a'][k]).box(0.03, 0.15, 0.025, { b: 0.006 }); f.paint('BRUSHED', '#c3c7c9', { metal: 0.8 }); if (k < 2) f.box(0.13, 0.04, 0.03, { y: 0.29, b: 0.005 }).rod(0, 0, 0.14, 0.3, 0.009); else if (k === 2) f.prism([[-0.02, 0.15], [0.02, 0.15], [0.05, 0.36], [-0.05, 0.36]], 0.004, { b: 0 }); else f.rod(0, 0, 0.14, 0.36, 0.008); }); } };
    R.own((f) => { f.at(0.02, 0, -3.4, () => peg(f, 5), { yaw: H2 }); f.at(R.W / 2, 0, -R.D + 0.03, () => peg(f, 4.6)); }).run('left', 'gondola', 1.0, 6.0, 2.4, 0.3, { words: '2.3 0.85 home' }).run('right', 'wallshelf', 0.8, 6.3, 1.25, 0.2, { words: '1.22 2.1 home' }).put('gondola', 2.9, 3.0, H2, { words: '2.44 1.5 home' }).put('counter', 2.7, 5.2, 0, { words: '2' }).put('drums', 4.4, 0.8).put('boxes', 1.2, 0.8).put('handtruck', 3.2, 1.0, 0.3).put('cardrack', 2.3, 1.1);
  } },
  gifts: { for: ['shop', 'vintage'], size: S, build(R, r) {
    R.shell({ floor: ['planks', PALE], walls: ['paint', '#d8e0d4'], back: ['paint', '#e0a884'], ceil: ['plain'] }).hang([1.3, 2.6, 3.9], 1.0, 0.9, 0.6).lights(2, 4, 'spot', 0.7, SOFT);
    R.put('booktable', 1.3, 1.0).put('teddy', 3.6, 0.8, 0, { k: 0.7 }).put('sweetjars', 0.4, 2.2, H2, { words: '1.8' }).left('sweetjars', 4.4, 0.22, { words: '1.8' }).run('right', 'bookcase', 1.0, 5.8, 1.15, 0.17).put('foldtable', 2.6, 2.6, 0, { words: '1.5' }).put('gadgets', 2.6, 4.2, 0, { words: '1.7 0.9' }).put('counter', 2.0, 5.7, 0, { words: '1.8' }).put('cardrack', 4.3, 1.6).put('cardrack', 3.9, 2.0).back('picture', 1.2, 0.03, { y: 1.9 }).back('picture', 2.4, 0.03, { y: 2.0 }).back('mirror', 3.6, 0.03, { y: 1.9 }).back('dresser', 4.2, 0.3);
  } },
  phones: { for: ['shop', 'records'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#e0deda', 0.6, 'stone'], walls: ['paint', '#eeecea'], back: ['slats', '#c49a6c'], ceil: ['plain', '#f2f0ec'] }).lights(3, 4, 'spot', 0.85, WHITE);
    R.put('gadgets', 1.6, 1.8, H2, { words: '2.2 1' }).put('gadgets', 3.6, 1.8, H2, { words: '2.2 1' }).put('gadgets', 1.6, 4.4, H2, { words: '2.2 1' }).put('gadgets', 3.6, 4.4, H2, { words: '2.2 1' }); for (const [b, y] of [[1.6, 1.3], [3.2, 1.3], [4.8, 1.3]]) R.left('tvwall', b, 0.03, { y, words: '1.3 0.75' }).right('tvwall', b, 0.03, { y, words: '1.3 0.75' });
    R.back('tvwall', 2.6, 0.06, { y: 1.3, words: '2.4 1.3' }).put('greentub', 0.6, 6.0, 0, { seed: 5 }).put('greentub', 4.6, 6.0, 0, { seed: 5 });
  } },
  gems: { for: ['shop', 'vintage'], size: S, build(R, r) {
    R.shell({ floor: ['carpet', '#4a5a68'], walls: ['panel', '#d8d0c0', '#cfe0dc'], back: ['stone', '#c8c0b2'], ceil: ['coffer'] }).lights(3, 4, 'spot', 0.85, WHITE).hang([2.6], 3.0, 0.7, 0.9);
    R.run('left', 'gemcase', 0.9, 6.0, 1.6, 0.9, { words: '1.5', seed: 3 }).run('right', 'gemcase', 0.9, 6.0, 1.6, 0.9, { words: '1.5', seed: 3 }).put('gemcase', 2.6, 5.3, 0, { words: '1.8', seed: 3 }).left('mirror', 2.4, 0.03, { y: 1.8, words: '0.8 1' }).right('mirror', 2.4, 0.03, { y: 1.8, words: '0.8 1' }).left('picture', 4.6, 0.03, { y: 1.8 }).put('roundtable', 2.6, 2.6, 0, { words: '0.8' }).put('chair', 2.6, 1.9, PI, { words: '2' }).sign('FINE THINGS', 2.6, 1.95, 0.2, '#8a6420');
  } },
  bank: { for: ['bank', 'post'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#cfc8ba', 0.6, 'stone'], walls: ['paint', '#e4e0d4'], back: ['panel', '#7a5434', '#24406a'], ceil: ['grid'] }).lights(2, 4, 'panel', 0.9, WHITE);
    R.put('reception', 2.6, 5.0, 0, { words: '3.8' }).put('ropeposts', 2.6, 3.2, 0, { words: '3' }).left('cashmachine', 1.0, 0.35).left('cashmachine', 1.8, 0.35).right('desk', 1.7, 1.2, { words: '1.5 0.75 set' }).right('officechair', 1.7, 0.5).put('chair', 3.3, 1.4, -H2).put('chair', 3.3, 2.0, -H2).left('sofa', 3.4, 0.5, { words: '2' }).put('leaflets', 4.8, 3.6, -H2).put('greentub', 0.5, 5.8).sign('PEOPLES TRUST', 2.6, 2.6, 0.26, '#f2ede0').put('totem', 0.9, 0.6, 0, { words: 'HOME LOANS', k: 0.8 });
  } },
  waiting: { for: ['clinic', 'optician'], size: S, build(R, r) {
    R.shell({ floor: ['tiles', '#cfd8d4', 0.45], walls: ['paint', '#dce8e6'], back: ['paint', '#5a9a98'], ceil: ['grid'] }).lights(2, 4, 'panel', 0.95, COOL);
    R.run('left', 'chair', 0.9, 4.4, 0.62, 0.4, { words: '4', seed: 2 }).run('right', 'chair', 0.9, 3.2, 0.62, 0.4, { words: '4', seed: 2 }).put('coffeetable', 2.6, 1.9).put('reception', 2.4, 5.0, 0, { words: '2.8', k: 0.95 }).back('filing', 0.6, 0.35).back('filing', 1.1, 0.35).way(4.4, '#d8d4c8').put('watercooler', 4.8, 4.2, -H2).left('picture', 2.0, 0.03, { y: 1.8 }).right('whiteboard', 2.0, 0.04, { y: 1.1, words: '1.4 1' }).put('houseplant', 0.6, 5.4, 0, { words: '1.5' }).sign('WALK IN', 2.2, 2.4, 0.28);
  } },
  gym: { for: ['gym'], size: S, build(R, r) {
    R.shell({ floor: ['concrete', '#3a3b3e'], walls: ['concrete', '#9a9a96'], back: ['paint', '#d8481c'], ceil: ['open', '#1c1c1e'] }).lights(2, 4, 'tube', 1.2, COOL);
    for (const x of [0.9, 2.1, 3.3, 4.4]) R.put('treadmill', x, 1.5, 0, { seed: 2 }); R.left('dumbbells', 4.0, 0.4).left('kettlebells', 5.6, 0.4).put('benchpress', 2.6, 4.0, 0).right('cablemachine', 4.2, 0.7).put('squatrack', 3.2, 5.6).left('mirror', 4.0, 0.03, { y: 1.7, words: '3 1.4' }).put('mats', 1.0, 5.9, 0.2, { k: 0.8 }).sign('NO DAYS OFF', 2.6, 2.5, 0.34, '#f2ede0');
  } },
  toLet: { for: ['empty'], size: S, fill: 0.5, build(R, r) {
    R.shell({ floor: ['concrete', '#8f8a7e'], walls: ['paint', '#c4beb0'], ceil: ['grid'] }).lights(1, 1, 'panel', 0.8, COOL);
    R.put('pallets', 1.2, 3.8, 0.2).put('boxes', 3.6, 4.6, 0.4).put('drums', 4.3, 2.6, 0, { k: 0.9 }).put('worksdrum', 0.8, 1.6).put('trolley', 3.0, 1.9, 1.1).way(4.2, '#8a8478').own((f) => { f.paint('WOOD', '#c49a66'); for (let i = 0; i < 6; i++) f.at(0.6 + i * 0.09, 0, -5.9, () => f.board(0.04, 2.4, 0.09), { roll: -0.12 }); f.paint('BRUSHED', '#c3c7c9', { metal: 0.7 }); for (const s of [-1, 1]) { f.bar([2.4 + s * 0.24, 0, -3.0], [2.4 + s * 0.18, 1.9, -3.5], 0.02); f.bar([2.4 + s * 0.24, 0, -4.1], [2.4 + s * 0.18, 1.9, -3.55], 0.016); } for (let i = 1; i < 6; i++) f.box(0.42, 0.03, 0.08, { x: 2.4, y: i * 0.31, z: -3.0 - i * 0.082, b: 0 }); });
  } },

  // ---- the ground floors of towers ----
  marble: { for: ['lobby'], size: [9, 4.6, 9], build(R, r) {
    R.shell({ floor: ['tiles', '#cfc8bc', 0.9, 'stone'], walls: ['stone', '#c8bda8'], back: ['stone', '#6a5a4c'], ceil: ['coffer'] }).lights(4, 4, 'spot', 1.1, SOFT).lamp(4.5, 3.6, 8.2, 1.2, WARM, 0.8, 0.6);
    R.put('reception', 4.5, 6.6, 0, { words: '4.4' }).left('liftdoors', 5.9, 0.06, { words: '3' }).right('liftdoors', 5.9, 0.06, { words: '3' }).put('sofa', 1.7, 2.6, H2, { words: '3', seed: 4 }).put('sofa', 3.7, 2.6, -H2, { words: '3', seed: 4 }).put('coffeetable', 2.7, 2.6, H2).put('rug', 2.7, 2.6, 0, { words: '3 3.2' }).put('indoorpalm', 0.9, 1.0, 0, { words: '2.6' }).put('indoorpalm', 8.1, 1.0, 0, { words: '2.6' }).put('sculpture', 6.9, 2.8, 0, { words: '2.4 0' }).back('mural', 4.5, 0.05, { y: 1.7, words: '4.2 1.9' });
  } },
  atrium: { for: ['lobby'], size: [9, 4.6, 9], build(R, r) {
    R.shell({ floor: ['tiles', '#e4e2de', 0.9, 'stone'], walls: ['paint', '#eae8e2'], back: ['slats', '#b08a5c'], ceil: ['plain', '#f2f0ea'] }).lights(4, 4, 'spot', 1.15, WHITE).own((f) => { f.paint('GLOW', [1, 0.95, 0.86]).box(7, 0.02, 0.16, { x: 4.5, y: 4.57, z: -2.4, b: 0 }).box(7, 0.02, 0.16, { x: 4.5, y: 4.57, z: -5, b: 0 }); }).lamp(3, 4.5, 2.4, 1, WHITE, 1.4).lamp(6, 4.5, 5, 1, WHITE, 1.4);
    R.put('badgegates', 6.3, 5.6, 0, { words: '4' }).put('reception', 2.4, 5.6, 0, { words: '3.6', seed: 1 }).back('liftdoors', 6.5, 0.06, { words: '2' }).left('greenwall', 4.2, 0.05, { y: 0.4, words: '4 3.2' }).put('sofa', 2.2, 1.8, PI, { words: '3', seed: 2 }).put('armchair', 3.9, 2.8, -0.9, { seed: 3 }).put('armchair', 1.2, 3.2, 0.6, { seed: 3 }).put('coffeetable', 2.5, 2.9).put('greentub', 8.3, 0.9).put('greentub', 7.2, 0.8, 0, { seed: 4 }).put('sculpture', 7.4, 3.2, 0, { words: '2.6 1' });
  } },
  slate: { for: ['lobby'], size: [9, 4.6, 9], build(R, r) {
    R.shell({ floor: ['tiles', '#4a4a4c', 0.9, 'stone'], walls: ['slats', '#8a5c36'], back: ['stone', '#3a3b3e'], ceil: ['plain', '#d8d4ca'] }).lights(4, 4, 'spot', 1.2, SOFT).hang([3.4, 4.5, 5.6], 6.2, 1.6, 0.9);
    R.put('reception', 4.5, 6.8, 0, { words: '4.8', seed: 3 }).back('liftdoors', 1.7, 0.06, { words: '1' }).back('liftdoors', 7.3, 0.06, { words: '1' }).put('gallerybench', 1.3, 2.2, H2, { words: '2' }).put('gallerybench', 1.3, 4.8, H2, { words: '2' }).right('mural', 3.6, 0.06, { y: 1.1, words: '4 2.2' }).put('sofa', 6.6, 3.6, -H2, { words: '3' }).put('armchair', 4.9, 3.0, H2).put('coffeetable', 5.7, 3.4, H2).put('rug', 5.8, 3.4, 0, { words: '3 2.8' }).put('greentub', 8.3, 1.0).put('greentub', 0.7, 1.0).put('flagstand', 2.9, 7.6, 0, { words: '2' }).sign('MERIDIAN', 4.5, 1.75, 0.34, '#d8c8a0');
  } },
  hotel: { for: ['lobby', 'hotel'], size: [9, 4.6, 9], build(R, r) {
    R.shell({ floor: ['tiles', '#e2dccd', 0.6, '#5a4a3c'], walls: ['panel', '#6b4327', '#d8c49c'], ceil: ['coffer', '#efe6d2'] }).hang([2.3, 4.5, 6.7], 3.2, 1.5, 1.3).hang([3.4, 5.6], 7.2, 1.6, 0.8).lights(3, 3, 'spot', 0.8, WARM);
    R.put('reception', 4.5, 7.4, 0, { words: '4.6', seed: 0 }).put('sofa', 1.5, 3.2, H2, { words: '3', seed: 7 }).put('armchair', 3.4, 2.5, -H2, { seed: 7 }).put('armchair', 3.4, 3.9, -H2, { seed: 7 }).put('coffeetable', 2.4, 3.2, H2).put('rug', 2.4, 3.2, 0, { words: '3.2 3' }).put('bagcarts', 7.6, 5.4, 0.3, { words: '1' }).put('suitcases', 6.6, 5.6, 0.4, { words: '3' }).put('roundtable', 6.3, 2.6, 0, { words: '1.2' }).put('greentub', 6.3, 2.6, 0, { y: 0.74, k: 0.7 }).put('indoorpalm', 0.8, 0.9, 0, { words: '2.4' }).put('indoorpalm', 8.2, 0.9, 0, { words: '2.4' }).left('picture', 3.2, 0.04, { y: 2.2, words: '1.6 1.1' }).right('picture', 3.2, 0.04, { y: 2.2, words: '1.6 1.1' }).right('sofa', 3.2, 0.6, { words: '3', seed: 7 });
  } },

  // ---- offices up in the glass ----
  desks: { for: ['office'], size: [8, 3.1, 7.5], build(R, r) {
    R.shell({ floor: ['carpet', '#565e68'], walls: ['paint', '#dcdad2'], back: ['paint', '#c8ccca'], ceil: ['grid'] }).lights(3, 4, 'panel', 0.95, COOL);
    for (const x of [1.4, 4.0, 6.6]) for (const b of [1.4, 3.6, 5.8]) R.put('desk', x, b, 0, { words: '1.5 0.75 set' }).put('officechair', x + r.n(-0.2, 0.2), b - 0.72, PI + r.n(-0.6, 0.6)).put('cubicle', x, b + 0.45, 0, { words: '1.6 1.25', seed: 3 });
    R.back('filing', 0.6, 0.35).back('filing', 1.1, 0.35).back('copier', 2.2, 0.4).back('watercooler', 5.4, 0.3).way(6.8, '#a8784a').put('houseplant', 7.6, 0.6, 0, { words: '1.5' }).back('whiteboard', 3.9, 0.04, { y: 1.0, words: '1.8 1.1' });
  } },
  meeting: { for: ['office'], size: [8, 3.1, 7.5], build(R, r) {
    R.shell({ floor: ['carpet', '#4a5560'], walls: ['paint', '#e2e0d8'], back: ['slats', '#a8784a'], ceil: ['plain'] }).hang([2.6, 4.0, 5.4], 3.4, 0.9, 1.0, WHITE).lights(3, 3, 'spot', 0.8, WHITE);
    R.put('diningtable', 4, 3.4, 0, { words: '4.2 1.3', seed: 3 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) R.put('officechair', 2.3 + i * 0.85, 3.4 + s * 1.05, s > 0 ? 0 : PI, { seed: 4 }); R.back('tvwall', 4, 0.06, { y: 1.1, words: '2.2 1.25' }).left('whiteboard', 3.4, 0.04, { y: 1.0, words: '2.4 1.2' }).put('greentub', 0.7, 6.6).put('greentub', 7.3, 6.6, 0, { seed: 3 }).right('sideboard', 3.4, 0.3).right('picture', 3.4, 0.03, { y: 1.8, words: '1.4 0.9' });
  } },
  studio: { for: ['office'], size: [8, 3.1, 7.5], build(R, r) {
    R.shell({ floor: ['planks', OAK], walls: ['brick', '#b8846a'], back: ['paint', '#2f4a4a'], ceil: ['open', '#d8d6d0'] }).lights(2, 4, 'tube', 1.2, WHITE);
    for (const b of [1.6, 4.4]) { for (const x of [1.8, 3.5]) R.put('desk', x, b, 0, { words: '1.6 0.8 set', seed: r.i(0, 99) }).put('desk', x, b + 0.82, PI, { words: '1.6 0.8 set' }).put('officechair', x, b - 0.75, PI + r.n(-0.4, 0.4)).put('officechair', x, b + 1.6, r.n(-0.4, 0.4)); }
    R.put('sofa', 6.4, 2.0, -H2, { words: '3' }).put('coffeetable', 5.5, 2.0, H2).right('bookcase', 4.6, 0.17, { words: '1.2' }).right('bookcase', 5.9, 0.17, { words: '1.2' }).put('houseplant', 7.3, 0.7, 0, { words: '1.8' }).put('houseplant', 0.6, 0.6, 0, { words: '1.3' }).back('whiteboard', 2.6, 0.04, { y: 1.0, words: '2.4 1.2' }).back('kitchen', 6.2, 0.32, { words: '2.4' });
  } },
  corner: { for: ['office'], size: [8, 3.1, 7.5], build(R, r) {
    R.shell({ floor: ['carpet', '#6a5a4c'], walls: ['panel', '#6b4327', '#d8ccb4'], ceil: ['plain'] }).lights(3, 3, 'spot', 0.8, SOFT);
    R.put('desk', 3.4, 4.4, PI, { words: '2 0.95 set', seed: 6 }).put('officechair', 3.4, 5.3, 0).put('armchair', 2.6, 3.0, 0, { seed: 2 }).put('armchair', 4.2, 3.0, 0, { seed: 2 }).run('back', 'bookcase', 1.6, 5.4, 1.2, 0.17, { words: '1.15' }).put('sofa', 6.9, 2.4, -H2, { words: '3' }).put('coffeetable', 5.9, 2.4, H2).put('rug', 5.7, 2.4, 0, { words: '2.4 2.6' }).put('floorlamp', 7.4, 4.2).lamp(7.4, 1.5, 4.2, 0.6, WARM, 0.1, 0.8).put('globe', 6.6, 6.2, 0, { y: 0.8 }).back('sideboard', 6.6, 0.3).left('picture', 2.4, 0.03, { y: 1.8, words: '1.2 0.8' }).left('picture', 4.4, 0.03, { y: 1.8, words: '0.8 1' }).put('houseplant', 0.6, 0.6, 0, { words: '1.6' });
  } },
  callroom: { for: ['office'], size: [8, 3.1, 7.5], build(R, r) {
    R.shell({ floor: ['carpet', '#3f4a52'], walls: ['paint', '#d2d8da'], back: ['paint', '#c8641c'], ceil: ['grid'] }).lights(3, 4, 'panel', 1, COOL);
    for (const b of [1.3, 3.2, 5.1]) for (let i = 0; i < 5; i++) R.put('desk', 0.9 + i * 1.5, b, 0, { words: '1.4 0.7 set' }).put('officechair', 0.9 + i * 1.5 + r.n(-0.2, 0.2), b - 0.7, PI + r.n(-0.8, 0.8));
    R.back('tvwall', 2.2, 0.04, { y: 1.3, words: '1.8 1' }).back('tvwall', 5.6, 0.04, { y: 1.3, words: '1.8 1' }).put('watercooler', 7.6, 6.4, -H2).back('serverrack', 0.6, 0.5);
  } },

  // ---- homes ----
  parlour: { for: ['flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['planks', OAK], walls: ['paint', '#c8c4a8'], ceil: ['plain'], rug: [2.2, 2.4, 0, { words: '2.6 1.9' }] }).lamp(0.45, 1.5, 3.7, 0.7, WARM, 0.1, 0.8).lamp(4.0, 1.2, 1.2, 0.45, WARM, 0.08, 0.8).lights(1, 1, 'spot', 0.8, WARM);
    R.back('sofa', 2.2, 0.55, { words: '3' }).put('coffeetable', 2.2, 2.6).put('floorlamp', 0.45, 3.7).left('armchair', 2.0, 0.6).right('bookcase', 2.9, 0.17, { words: '1.1' }).back('picture', 1.6, 0.03, { y: 1.75, words: '0.7 0.5' }).back('picture', 2.8, 0.03, { y: 1.75, words: '0.5 0.7' }).right('tvstand', 1.4, 0.3, { words: 'on' }).put('houseplant', 0.6, 0.6, 0, { words: '1.2' });
  } },
  sitting: { for: ['flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['carpet', '#a89a84'], walls: ['paint', '#a8b8bc'], back: ['paint', '#8a9ea4'], ceil: ['plain'], rug: [2.4, 2.2, 0, { words: '2.2 1.7' }] }).lamp(3.9, 1.5, 3.9, 0.75, WARM, 0.1, 0.8).lights(2, 1, 'spot', 0.55, WARM);
    R.left('sofa', 2.3, 0.55, { words: '3' }).put('coffeetable', 1.8, 2.3, H2).right('tvstand', 2.3, 0.3, { words: 'on' }).put('floorlamp', 3.9, 3.9).back('bookcase', 1.0, 0.17).back('sideboard', 2.6, 0.3).back('mirror', 2.6, 0.03, { y: 1.7 }).left('picture', 2.3, 0.03, { y: 1.7, words: '1 0.7' }).put('armchair', 2.5, 0.9, 2.8);
  } },
  bedroom: { for: ['flat', 'hotel'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['planks', PALE], walls: ['paint', '#d0c0b8'], back: ['paint', '#7a6a78'], ceil: ['plain'], rug: [2.2, 2.0, 0, { words: '2.6 1.8' }] }).lamp(0.95, 0.95, 4.2, 0.45, WARM, 0.07, 0.8).lamp(3.45, 0.95, 4.2, 0.45, WARM, 0.07, 0.8).lights(1, 1, 'spot', 0.6, WARM);
    R.back('bed', 2.2, 1.15, { words: 'double' }).back('nightstand', 0.95, 0.3).back('nightstand', 3.45, 0.3).left('dresser', 1.6, 0.3).left('mirror', 1.6, 0.03, { y: 1.6 }).right('wardrobe', 1.4, 0.32).back('picture', 2.2, 0.03, { y: 1.85, words: '1.1 0.7' });
  } },
  nursery: { for: ['flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['carpet', '#c0b49c'], walls: ['paint', '#a8c4c0'], ceil: ['plain'], rug: [2.4, 2.0, 0, { words: '2 1.6' }] }).lights(1, 1, 'spot', 0.9, SOFT).lamp(3.9, 1.0, 4.1, 0.45, WARM, 0.07, 0.8);
    R.left('bed', 3.2, 1.1, { words: 'single' }).back('bookcase', 2.2, 0.17).back('dresser', 3.5, 0.3).put('teddy', 1.9, 3.4, 0.4, { k: 0.55 }).right('desk', 1.9, 0.4, { words: '1.1 0.6 set' }).put('chair', 3.5, 1.9, H2).put('globe', 3.4, 4.2, 0, { y: 0.9 }).back('picture', 1.0, 0.03, { y: 1.7, words: '0.6 0.5' }).right('picture', 1.9, 0.03, { y: 1.7, words: '0.7 0.5' });
  } },
  kitchen: { for: ['flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['tiles', '#d8cdb8', 0.3], walls: ['paint', '#e2d8b8'], back: ['tiled', '#e8ece8', '#e2d8b8'], ceil: ['plain'] }).hang([2.0], 2.0, 0.8, 1.0).lights(2, 2, 'spot', 0.5, SOFT);
    R.back('kitchen', 1.5, 0.32, { words: '2.4' }).back('stove', 3.15, 0.36).back('rangehood', 3.15, 0.22, { y: 1.5 }).back('fridge', 4.0, 0.38).put('roundtable', 2.0, 2.0, 0, { words: '1.1' }).put('chair', 1.2, 2.0, H2, { words: '2', seed: 1 }).put('chair', 2.8, 2.0, -H2, { words: '2', seed: 1 }).put('chair', 2.0, 1.2, PI, { words: '2', seed: 1 }).left('picture', 2.0, 0.03, { y: 1.6 }).left('wallclock', 3.3, 0.03, { y: 1.9 }).put('houseplant', 3.9, 0.6, 0, { words: '1' });
  } },
  dining: { for: ['flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['planks', WALNUT], walls: ['panel', '#ece6d8', '#7a8a78'], ceil: ['plain'], rug: [2.2, 2.3, 0, { words: '3 2.2' }] }).hang([2.2], 2.3, 0.9, 1.3).lights(2, 1, 'spot', 0.35, WARM);
    R.put('diningtable', 2.2, 2.3, 0, { words: '1.9 0.95' }); for (const x of [1.6, 2.2, 2.8]) for (const s of [-1, 1]) R.put('chair', x, 2.3 + s * 0.75, s > 0 ? 0 : PI, { words: '5', seed: 3 }); R.back('sideboard', 2.2, 0.3).back('picture', 2.2, 0.03, { y: 1.8, words: '1.3 0.8' }).put('floorlamp', 0.5, 4.1).lamp(0.5, 1.5, 4.1, 0.5, WARM, 0.1, 0.8).right('bookcase', 3.4, 0.17).put('houseplant', 3.9, 0.6, 0, { words: '1.4' });
  } },
  den: { for: ['flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['planks', '#7a5434'], walls: ['paint', '#4a5a52'], back: ['paint', '#3f4e47'], ceil: ['plain'], rug: [2.0, 2.2, 0, { words: '2.2 1.8' }] }).lamp(2.0, 1.2, 3.4, 0.55, WARM, 0.08, 0.7).lamp(3.9, 1.5, 1.2, 0.5, WARM, 0.1, 0.8).lights(1, 1, 'spot', 0.5, WARM);
    R.run('back', 'bookcase', 0.3, 4.1, 1.25, 0.17, { words: '1.15' }).put('desk', 2.0, 3.2, PI, { words: '1.5 0.7 set' }).put('officechair', 2.0, 3.9, 0).put('armchair', 3.6, 1.6, -0.9).put('floorlamp', 3.95, 1.0).left('bookcase', 2.4, 0.17).put('piano', 0.8, 1.0, H2, { k: 0.9 });
  } },
  suite: { for: ['hotel', 'flat'], size: [4.4, 2.8, 4.6], build(R, r) {
    R.shell({ floor: ['carpet', '#5a4a52'], walls: ['paint', '#d8ccb4'], back: ['slats', '#7a5434'], ceil: ['plain'] }).lamp(0.6, 0.95, 4.2, 0.5, WARM, 0.07, 0.8).lamp(3.2, 0.95, 4.2, 0.5, WARM, 0.07, 0.8).lights(2, 1, 'spot', 0.5, WARM);
    R.back('bed', 1.9, 1.15, { words: 'king' }).back('nightstand', 0.6, 0.3).back('nightstand', 3.2, 0.3).right('tvstand', 2.0, 0.3, { words: 'on' }).put('armchair', 0.8, 1.0, 1.0).put('floorlamp', 0.4, 1.7).lamp(0.4, 1.5, 1.7, 0.4, WARM, 0.1, 0.8).back('picture', 1.9, 0.05, { y: 1.9, words: '1.6 0.6' });
  } },
};
export const NAMES = Object.keys(ROOMS);
