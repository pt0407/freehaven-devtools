// What moves about a New York street and is not a car or a person: the dogs that
// are walked, the lorry that comes for the bags, the sweeper, and what is hired by
// the minute. Those with moving parts are made in pieces, by their words, so that
// legs can swing and wheels turn. Sizes from the real things: a labrador 0.57 at
// the shoulder, a rear loader 8.4 x 2.5 x 3.4, a sweeper 5.2 x 2.3 x 2.8, a hire
// scooter 1.17 long on 0.25 wheels.
import { PI, BRIGHT, STEEL, BLACK, metal, arc, tint } from './parts.js';
import { bike } from './nyc.js';
import { DOGS, hip, legs } from '../dogs.js';

// a skin over ovals set along z: [z, y, half width, half height, how square]
const body = (f, list, o = {}, n = 16) => f.loft(list.map(([z, y, w, h, q = 1]) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** q * w, y + Math.sign(s) * Math.abs(s) ** q * h, z]; })), { closed: true, caps: true, ...o });

// words: '3 body' for one sort's body, '3 fore' or '3 hind' for a leg hung from its own top; none, a whole dog of any sort
function dog(f, r, words) {
  const [sort, part] = words ? words.split(' ') : [r.i(0, DOGS.length - 1)], b = DOGS[+sort];
  f.at(0, 0, 0, () => hound(f, r, b, part), { k: b.size });
}
function hound(f, r, b, part) {
  const [coat, second] = r.pick(b.coats), collar = r.pick(BRIGHT), HIP = hip(b) / b.size, up = HIP - 0.45, L = b.long, D = b.deep;
  const hide = (c) => f.paint(b.curl ? 'MOSS' : 'CLOTH', c, { k: b.curl ? 1.2 : 1 });
  const leg = (fore) => {
    const l = b.leg; hide(coat);
    if (fore) { f.ball(0.04, 0.09, 0.06, { y: 0.0, fine: 2 }); f.tube([[0, 0.02, 0], [0, -0.13 * l, -0.018], [0, -0.28 * l, 0.004], [0, -0.42 * l, 0.004]], 0.038, { r1: 0.018, bend: 0.05, sides: 10 }); }
    else { f.ball(0.046, 0.115, 0.082, { y: -0.01, z: 0.012, fine: 2 }); f.tube([[0, -0.04, 0.02], [0, -0.17 * l, 0.05], [0, -0.285 * l, -0.055], [0, -0.42 * l, -0.035]], 0.044, { r1: 0.017, bend: 0.035, sides: 10 }); }
    hide(b.curl ? coat : second).ball(0.025, 0.017, 0.04, { y: -HIP + 0.017, z: fore ? 0.018 : -0.02, fine: 2 });
  };
  if (part === 'fore' || part === 'hind') { leg(part === 'fore'); return; }
  // rump, tucked belly, deep chest, and a neck that climbs to the head
  hide(coat); body(f, [[-0.32 * L, 0.505 + up, 0.045, 0.05], [-0.29 * L, 0.5 + up, 0.078, 0.082], [-0.2 * L, 0.495 + up, 0.092, 0.098], [-0.08 * L, 0.505 + up, 0.08, 0.08], [0.06 * L, 0.485 + up, 0.092, 0.108 * D], [0.18 * L, 0.475 + up, 0.095, 0.13 * D], [0.25 * L, 0.505 + up, 0.076, 0.11], [0.25 * L + 0.055, 0.575 + up, 0.056, 0.075], [0.25 * L + 0.1, 0.65 + up, 0.05, 0.062]]);
  if (b.curl) for (let i = 0; i < 24; i++) f.ball(0.05, 0.045, 0.05, { x: r.n(-0.055, 0.055), y: 0.5 + up + r.n(-0.02, 0.07), z: r.n(-0.27, 0.24) * L, fine: 1, lump: 0.12, rough: 9, seed: i });
  if (second !== coat && b.ear === 'up' && b.size > 1) hide(second).ball(0.086, 0.07, 0.22 * L, { y: 0.545 + up, z: -0.03, fine: 3 });       // the saddle
  // the head, its muzzle, eyes and ears
  const hz = 0.25 * L + 0.11, hy = 0.695 + up, m = b.nose; hide(coat);
  body(f, [[hz - 0.055, hy - 0.012, 0.042, 0.046], [hz - 0.02, hy + 0.006, 0.06, 0.061], [hz + 0.04, hy + 0.01, 0.062, 0.06], [hz + 0.08, hy - 0.004, 0.05, 0.046], [hz + 0.1, hy - 0.016, 0.037, 0.035]], {}, 14);
  hide(second); body(f, [[hz + 0.075, hy - 0.018, 0.038, 0.036], [hz + 0.075 + 0.065 * m, hy - 0.026, 0.029, 0.028], [hz + 0.075 + 0.105 * m, hy - 0.026, 0.024, 0.023], [hz + 0.075 + 0.12 * m, hy - 0.026, 0.014, 0.014]], {}, 12);
  f.paint('SMOOTH', '#141110').ball(0.0145, 0.011, 0.01, { y: hy - 0.014, z: hz + 0.075 + 0.122 * m, fine: 2 }); for (const k of [-1, 1]) f.ball(0.0085, 0.0095, 0.006, { x: k * 0.034, y: hy + 0.018, z: hz + 0.079, fine: 2 });
  for (const k of [-1, 1]) f.bar([0, hy - 0.044, hz + 0.075 + 0.112 * m], [k * 0.023, hy - 0.044, hz + 0.075 + 0.05 * m], 0.0028);
  for (const k of [-1, 1]) {
    hide(b.ear === 'flop' ? second : coat);
    if (b.ear === 'flop') f.at(k * 0.056, hy + 0.042, hz + 0.006, () => f.ball(0.01, 0.055, 0.03, { y: -0.043, fine: 2 }), { roll: k * 0.22 });
    else { const h = b.ear === 'bat' ? 0.066 : 0.076; f.at(k * 0.036, hy + 0.045, hz, () => { f.prism([[-0.027, 0], [0.027, 0], [0.012, h * 0.75], [0, h], [-0.012, h * 0.75]], 0.01, { b: 0.0035 }); f.paint('CLOTH', '#a87a6c').prism([[-0.015, 0.006], [0.015, 0.006], [0, h * 0.72]], 0.002, { z: 0.0065, b: 0 }); }, { roll: -k * 0.2, yaw: k * 0.35 }); }
  }
  hide(coat); const t = [0, 0.545 + up, -0.31 * L], z0 = -0.31 * L;
  if (b.tail === 'otter') f.tube([t, [0, 0.55 + up, z0 - 0.11], [0, 0.61 + up, z0 - 0.25]], 0.02, { r1: 0.008, bend: 0.08 }); else if (b.tail === 'brush') f.tube([t, [0, 0.45 + up, z0 - 0.11], [0, 0.28 + up, z0 - 0.15]], 0.03, { r1: 0.018, bend: 0.08 });
  else if (b.tail === 'up') { f.tube([t, [0, 0.66 + up, z0 - 0.05], [0, 0.72 + up, z0 + 0.02]], 0.017, { r1: 0.01, bend: 0.05 }); if (b.curl) f.ball(0.042, 0.042, 0.042, { y: 0.74 + up, z: z0 + 0.02, fine: 2, lump: 0.12, rough: 9 }); } else f.ball(0.018, 0.018, 0.018, { y: t[1], z: t[2], fine: 2 });
  f.paint('CLOTH', collar); f.at(0, 0.605 + up, 0.25 * L + 0.072, () => f.tube(arc(0, 0, 1, 0, PI * 2, 18).map(([x, y]) => [x * 0.056, 0, y * 0.074]), 0.0075, { closed: true, caps: false, sides: 6 }), { pitch: 0.75 }); metal(f, STEEL[1]).ball(0.01, 0.01, 0.004, { y: 0.548 + up, z: 0.25 * L + 0.126, fine: 1 });
  if (!part) for (const [x, z, fore] of legs(b)) f.at(x / b.size, HIP, z / b.size, () => leg(fore));
}

// a lorry's wheel, its axle along x. `twin`: two abreast
function tyre(f, x, z, R, w, twin = false) {
  const side = Math.sign(x); f.at(x, R, z, () => { for (const k of twin ? [0, -w - 0.03] : [0]) f.paint('RUBBER', '#17181a').lathe([[R * 0.6, k - w / 2], [R * 0.93, k - w / 2], [R, k - w * 0.4], [R, k + w * 0.4], [R * 0.93, k + w / 2], [R * 0.6, k + w / 2]], { sides: 30, soft: 0.01 });
    f.paint('SMOOTH', '#d8dad6', { metal: 0.2 }).lathe([[R * 0.6, w / 2 - 0.01], [R * 0.56, w * 0.32], [R * 0.4, twin ? -w * 0.1 : w * 0.3], [R * 0.24, twin ? -w * 0.05 : w * 0.42], [R * 0.2, w * 0.5], [0, w * 0.52]], { sides: 26 });
    metal(f, STEEL[0]); for (let i = 0; i < 8; i++) f.at(Math.cos(i * PI / 4) * R * 0.32, (twin ? -w * 0.08 : w * 0.36), Math.sin(i * PI / 4) * R * 0.32, () => f.lathe([[0.016, 0], [0.016, 0.03], [0, 0.032]], { sides: 6 })); }, { roll: -side * PI / 2 });
}
const lamp = (f, c, x, y, z, w, h, d = 0.02) => f.paint('GLOW', c).box(w, h, d, { x, y, z, b: 0.004 });
const stripes = (f, x, y, z, w, h, n, face) => { for (let i = 0; i < n; i++) f.paint('CARD', i % 2 ? '#c8281e' : '#e8c81c').box(w / n, h, 0.002, { x: x + (i - (n - 1) / 2) * w / n, y, z: z + face * 0.001, b: 0 }); };

function lorry(f, r) {
  const white = '#e6e7e2', green = r.pick(['#2a6a48', '#2a5a7a', '#7a3a24']), glass = '#0f161c', dark = '#1a1b1d';
  // frame, tanks and mudguards
  f.paint('SMOOTH', dark); for (const s of [-1, 1]) f.box(0.12, 0.26, 7.3, { x: s * 0.45, y: 0.62, z: -0.35, b: 0.006 }); f.box(1.5, 0.3, 0.6, { y: 0.6, z: 2.5 }); metal(f, STEEL[1]).at(-0.95, 0.72, 1.45, () => f.lathe([[0.27, -0.5], [0.29, -0.48], [0.29, 0.48], [0.27, 0.5], [0, 0.5]], { sides: 22 }), { pitch: PI / 2 }); f.paint('SMOOTH', dark).box(0.5, 0.42, 0.75, { x: 0.95, y: 0.55, z: 1.45, b: 0.02 });
  for (const s of [-1, 1]) { tyre(f, s * 1.0, 2.62, 0.52, 0.3); tyre(f, s * 1.08, -1.35, 0.52, 0.27, true); tyre(f, s * 1.08, -2.5, 0.52, 0.27, true); f.paint('RUBBER', '#1b1c1e').sheet((u, v) => { const a = u * PI; return [s * (0.72 + v * 0.52), 0.52 + Math.sin(a) * 0.66, 2.62 + Math.cos(a) * 0.68]; }, 14, 1, { two: true }); f.box(0.5, 0.45, 0.02, { x: s * 1.0, y: 0.16, z: -3.2, b: 0 }); }
  // the cab over its engine
  f.paint('SMOOTH', white, { metal: 0.1 }); f.at(0, 0, 0, () => f.prism([[2.0, 0.95], [3.62, 0.95], [3.7, 1.75], [3.5, 2.85], [3.3, 3.0], [2.0, 3.0]].map(([z, y]) => [-z, y]), 2.42, { b: 0.05 }), { yaw: PI / 2 });
  f.paint('SMOOTH', glass, { metal: 0.4 }); f.at(0, 1.8, 3.705, () => f.box(2.12, 1.0, 0.012, { b: 0.01 }), { pitch: -0.18 }); for (const s of [-1, 1]) { f.at(s * 1.215, 0, 0, () => f.prism([[-3.42, 1.8], [-2.4, 1.8], [-2.4, 2.7], [-3.3, 2.7]], 0.014, { b: 0 }), { yaw: PI / 2 });
    f.paint('SMOOTH', '#b8bab6'); f.box(0.006, 1.75, 0.012, { x: s * 1.214, y: 1.02, z: 2.34, b: 0 }).box(0.006, 1.75, 0.012, { x: s * 1.214, y: 1.02, z: 3.48, b: 0 }); metal(f, STEEL[0]).box(0.03, 0.03, 0.16, { x: s * 1.23, y: 1.62, z: 2.5 }); f.bar([s * 1.22, 1.3, 2.22], [s * 1.22, 2.6, 2.22], 0.014);
    f.paint('SMOOTH', dark); f.bar([s * 1.2, 2.75, 3.42], [s * 1.46, 2.7, 3.62], 0.014).bar([s * 1.2, 1.85, 3.5], [s * 1.46, 1.95, 3.62], 0.014).box(0.2, 0.62, 0.06, { x: s * 1.48, y: 2.02, z: 3.62, b: 0.02 }); f.box(0.5, 0.04, 0.32, { x: s * 1.0, y: 0.52, z: 3.3 }); f.paint('SMOOTH', glass, { metal: 0.4 }); }
  // the face: grille, bumper, lamps
  f.paint('SMOOTH', dark).box(1.5, 0.55, 0.02, { y: 1.12, z: 3.7, b: 0.004 }); metal(f, STEEL[1]); for (let i = 0; i < 6; i++) f.box(1.42, 0.018, 0.02, { y: 1.18 + i * 0.08, z: 3.715, b: 0.002 }); f.paint('SMOOTH', '#d8c020').box(2.46, 0.3, 0.2, { y: 0.55, z: 3.72, b: 0.03 }); stripes(f, 0, 0.62, 3.823, 2.3, 0.14, 14, 1);
  for (const s of [-1, 1]) { f.paint('SMOOTH', dark).box(0.36, 0.26, 0.05, { x: s * 0.98, y: 1.0, z: 3.68, b: 0.01 }); lamp(f, [1, 0.96, 0.84], s * 0.93, 1.05, 3.707, 0.16, 0.16); lamp(f, [1, 0.55, 0.1], s * 1.1, 1.05, 3.707, 0.08, 0.16); lamp(f, [1, 0.55, 0.1], s * 0.85, 3.02, 3.3, 0.24, 0.12, 0.2); } for (const x of [-0.4, 0, 0.4]) lamp(f, [1, 0.6, 0.14], x, 3.0, 3.42, 0.1, 0.05, 0.05);
  f.paint('SMOOTH', '#18191b'); for (const s of [-0.5, 0.35]) f.bar([s, 1.78, 3.735], [s + 0.55, 2.3, 3.66], 0.009);
  // the body, ribbed, with its band and name
  const top = 3.25; f.paint('SMOOTH', white, { metal: 0.12 }).prism([[-1.22, 1.0], [1.22, 1.0], [1.25, 1.3], [1.25, top - 0.25], [1.05, top], [-1.05, top], [-1.25, top - 0.25], [-1.25, 1.3]], 4.3, { z: -0.4, b: 0.02 }); for (let i = 0; i <= 6; i++) { const z = 1.68 - i * 0.69; f.paint('SMOOTH', tint('#d8d9d4', 0.92)); for (const s of [-1, 1]) f.box(0.05, top - 1.45, 0.1, { x: s * 1.265, y: 1.18, z, b: 0.006 }); f.box(2.1, 0.05, 0.1, { y: top - 0.01, z, b: 0.006 }); }
  for (const s of [-1, 1]) { f.paint('SMOOTH', green).box(0.012, 0.44, 4.2, { x: s * 1.258, y: 1.5, z: -0.4, b: 0 }); f.paint('SMOOTH', white).box(0.012, 0.62, 2.7, { x: s * 1.296, y: 1.98, z: -0.4, b: 0 }); f.at(s * 1.304, 2.17, -0.4, () => { f.paint('CARD', green); f.text('CITY SANITATION', 0.22, { weight: 0.18 }); }, { yaw: s * PI / 2 }); f.paint('CARD', '#c8281e'); for (let i = 0; i < 9; i++) f.box(0.003, 0.05, 0.22, { x: s * 1.262, y: 1.1, z: -2.3 + i * 0.48, b: 0 }); }
  metal(f, STEEL[0]).tube([[-0.98, 1.0, 1.9], [-0.98, 3.35, 1.9], [-0.98, 3.5, 1.78]], 0.055, { bend: 0.08 });
  // the hopper, open behind, and the blade that sweeps it
  f.paint('SMOOTH', white, { metal: 0.12 }); for (const s of [-1, 1]) f.at(s * 1.17, 0, 0, () => f.prism([[2.55, 0.95], [3.7, 0.7], [4.02, 0.95], [4.02, 1.35], [3.55, 2.1], [3.35, top + 0.05], [2.55, top + 0.05]], 0.1, { b: 0.012 }), { yaw: PI / 2 });
  f.box(2.3, 0.7, 0.08, { y: top - 0.66, z: -3.36, b: 0.01 }); f.box(2.3, 0.08, 0.85, { y: top - 0.03, z: -2.95, b: 0.01 }); f.paint('SMOOTH', '#3a3c3a', { metal: 0.5 }); f.sheet((u, v) => { const a = v * PI * 0.62; return [(u - 0.5) * 2.26, 1.42 - Math.sin(a) * 0.68, -3.98 + (1 - Math.cos(a)) * 0.86]; }, 2, 10, { two: true }); f.box(2.26, 1.3, 0.04, { y: 1.35, z: -2.75, b: 0 }); f.paint('SMOOTH', '#5a5c58', { metal: 0.5 }).at(0, 1.75, -3.1, () => f.box(2.2, 0.75, 0.07, { b: 0.01 }), { pitch: 0.5 }); f.box(2.34, 0.12, 0.1, { y: 1.3, z: -4.0, b: 0.02 });
  for (const s of [-1, 1]) { metal(f, STEEL[1]).bar([s * 1.28, 2.95, -2.7], [s * 1.28, 1.75, -3.5], 0.028); f.paint('SMOOTH', '#c8a01c').bar([s * 1.28, 2.95, -2.7], [s * 1.28, 2.3, -3.13], 0.046); metal(f, STEEL[1]).tube([[s * 1.33, 1.35, -3.9], [s * 1.4, 1.35, -3.9], [s * 1.4, 2.25, -3.72], [s * 1.33, 2.25, -3.68]], 0.018, { bend: 0.05 }); f.paint('SMOOTH', dark).box(0.4, 0.035, 0.36, { x: s * 1.02, y: 0.44, z: -4.02 }); stripes(f, s * 0.85, 0.72, -3.96, 0.7, 0.18, 6, -1); lamp(f, [0.9, 0.08, 0.05], s * 1.17, 2.2, -3.6, 0.09, 0.2, 0.05); lamp(f, [0.9, 0.08, 0.05], s * 1.17, 0.98, -4.03, 0.09, 0.2, 0.03); lamp(f, [1, 0.55, 0.1], s * 0.95, top - 0.16, -3.41, 0.2, 0.09, 0.03); }
  // a bag or two that did not go all the way in
  f.paint('SMOOTH', '#17181b'); for (let i = 0, n = r.i(2, 4); i < n; i++) f.ball(0.3, 0.24, 0.26, { x: (i - (n - 1) / 2) * 0.55 + r.n(-0.08, 0.08), y: 1.32 + r.n(0, 0.1), z: -3.55, fine: 3, lump: 0.22, rough: 3, seed: i });
}

function sweeper(f, r) {
  const white = '#e4e6e2', band = r.pick(['#2a6a48', '#d87a1c', '#2a5a7a']), glass = '#0f161c', dark = '#1a1b1d';
  f.paint('SMOOTH', dark).box(1.4, 0.24, 4.6, { y: 0.42, z: -0.1, b: 0.01 }); for (const s of [-1, 1]) { tyre(f, s * 0.86, 1.45, 0.42, 0.24); tyre(f, s * 0.86, -1.5, 0.42, 0.24); }
  // cab: mostly glass
  f.paint('SMOOTH', white, { metal: 0.08 }).box(1.98, 0.72, 1.5, { y: 0.62, z: 1.72, b: 0.05 }); f.box(1.9, 0.1, 1.5, { y: 2.42, z: 1.62, b: 0.04 }); for (const s of [-1, 1]) for (const z of [0.98, 2.38]) f.bar([s * 0.92, 1.3, z], [s * 0.9, 2.45, z - (z > 2 ? 0.18 : 0)], 0.04); f.paint('SMOOTH', glass, { metal: 0.4 }).at(0, 1.34, 2.43, () => f.box(1.76, 1.08, 0.012, { b: 0 }), { pitch: -0.16 }); for (const s of [-1, 1]) f.box(0.012, 1.06, 1.24, { x: s * 0.92, y: 1.36, z: 1.64, b: 0 }); f.box(1.76, 1.0, 0.012, { y: 1.38, z: 0.96, b: 0 });
  for (const s of [-1, 1]) { lamp(f, [1, 0.96, 0.84], s * 0.72, 0.92, 2.478, 0.2, 0.14); lamp(f, [1, 0.55, 0.1], s * 0.9, 0.92, 2.478, 0.08, 0.14); f.paint('SMOOTH', dark).bar([s * 0.95, 2.3, 2.2], [s * 1.2, 2.2, 2.35], 0.013).box(0.16, 0.42, 0.05, { x: s * 1.22, y: 1.78, z: 2.35, b: 0.015 }); } f.paint('SMOOTH', dark).box(1.9, 0.2, 0.12, { y: 0.46, z: 2.48, b: 0.02 });
  // the hopper and tank behind, and the pipe that sucks it all up
  f.paint('SMOOTH', white, { metal: 0.08 }); f.at(0, 0, 0, () => f.prism([[-0.85, 0.72], [2.45, 0.72], [2.5, 1.0], [2.42, 2.35], [2.2, 2.52], [-0.6, 2.52], [-0.85, 2.3]], 1.98, { b: 0.05 }), { yaw: PI / 2 }); for (const s of [-1, 1]) { f.paint('SMOOTH', band).box(0.01, 0.42, 3.1, { x: s * 0.996, y: 1.05, z: -0.8, b: 0 }); f.at(s * 1.004, 1.17, -0.8, () => f.paint('CARD', '#f2f0e6').text('STREET SWEEPING', 0.17, { weight: 0.18 }), { yaw: s * PI / 2 }); f.paint('SMOOTH', dark); for (let i = 0; i < 7; i++) f.box(0.012, 0.03, 0.7, { x: s * 0.994, y: 1.7 + i * 0.07, z: -1.8, b: 0 }); f.at(s * 0.6, 0.3, 0.1, () => f.tube([[0, 0.5, 0], [0, 0.25, 0.05], [0, -0.05, 0.2]], 0.13, { bend: 0.1, sides: 14 })); }
  f.paint('SMOOTH', '#3a3d40').rod(-0.6, -1.7, 2.5, 2.85, 0.06); lamp(f, [1, 0.5, 0.06], 0, 2.52, 1.4, 0.7, 0.12, 0.22); lamp(f, [1, 0.5, 0.06], 0, 2.52, -2.2, 0.2, 0.14, 0.2); for (const s of [-1, 1]) lamp(f, [0.9, 0.08, 0.05], s * 0.85, 1.0, -2.5, 0.14, 0.24); stripes(f, 0, 0.74, -2.505, 1.8, 0.2, 12, -1);
  // the gutter brooms, and the long one across
  for (const s of [-1, 1]) f.at(s * 0.98, 0, 1.0, () => { metal(f, STEEL[0]).rod(0, 0, 0.18, 0.34, 0.1); f.lathe([[0.2, 0.15], [0.2, 0.19], [0.05, 0.2]], { sides: 20 }); f.paint('HAY', '#4a5236'); const n = f.detail ? 26 : 60; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; f.bar([Math.cos(a) * 0.18, 0.16, Math.sin(a) * 0.18], [Math.cos(a + 0.2) * 0.43, 0.012, Math.sin(a + 0.2) * 0.43], 0.014, { sides: 4 }); } f.paint('SMOOTH', '#c8a01c').bar([0, 0.32, 0], [-s * 0.35, 0.55, 0.05], 0.03); }); f.paint('HAY', '#4a5236').at(0, 0.2, -0.75, () => f.lathe([[0, -0.85], [0.2, -0.85], [0.2, 0.85], [0, 0.85]], { sides: 18 }), { roll: PI / 2 });
}

const HIRE = '#2fb89a';
function scooter(f, r, part) {
  const wheel = (z) => f.at(0, 0.125, z, () => { f.paint('RUBBER', '#17181a').lathe([[0.075, -0.026], [0.11, -0.026], [0.125, -0.012], [0.125, 0.012], [0.11, 0.026], [0.075, 0.026]], { sides: 28, soft: 0.004 }); f.paint('SMOOTH', '#3a3e44', { metal: 0.5 }).lathe([[0, -0.03], [0.03, -0.03], [0.035, -0.012], [0.078, -0.016], [0.078, 0.016], [0.035, 0.012], [0.03, 0.03], [0, 0.03]], { sides: 22 }); }, { roll: PI / 2 });
  if (part === 'wheel') { f.at(0, -0.125, 0, () => wheel(0)); return; }
  if (!part) { wheel(0.47); wheel(-0.4); }
  f.paint('SMOOTH', '#1d2024', { metal: 0.3 }); f.box(0.17, 0.062, 0.6, { y: 0.115, z: 0.02, b: 0.02 }); f.paint('RUBBER', '#26282c').box(0.145, 0.006, 0.53, { y: 0.176, z: 0.02, b: 0 }); for (let i = 0; i < 12; i++) f.box(0.14, 0.003, 0.012, { y: 0.182, z: -0.2 + i * 0.04, b: 0 }); f.paint('SMOOTH', HIRE).box(0.174, 0.022, 0.5, { y: 0.128, z: 0.02, b: 0.006 });
  f.paint('SMOOTH', '#1d2024', { metal: 0.3 }).tube([[0, 0.145, 0.3], [0, 0.18, 0.37], [0, 0.27, 0.415]], 0.032, { bend: 0.04, sides: 12 }); f.paint('SMOOTH', HIRE, { metal: 0.15 }).bar([0, 0.24, 0.424], [0, 1.06, 0.325], 0.027, { sides: 14 }); for (const s of [-1, 1]) f.paint('SMOOTH', '#1d2024', { metal: 0.3 }).tube([[s * 0.02, 0.27, 0.425], [s * 0.044, 0.23, 0.44], [s * 0.044, 0.125, 0.47]], 0.013, { bend: 0.03 });
  // bars, grips, brake, bell, screen
  f.paint('SMOOTH', '#1d2024', { metal: 0.4 }).bar([-0.23, 1.075, 0.322], [0.23, 1.075, 0.322], 0.0145, { sides: 12 }); f.paint('RUBBER', '#101113'); for (const s of [-1, 1]) { f.bar([s * 0.15, 1.075, 0.322], [s * 0.255, 1.075, 0.322], 0.0185, { sides: 12 }); metal(f, STEEL[0]).tube([[s * 0.12, 1.07, 0.35], [s * 0.17, 1.055, 0.375], [s * 0.225, 1.05, 0.37]], 0.005, { bend: 0.02 }); f.paint('RUBBER', '#101113'); } f.paint('SMOOTH', '#15171a').box(0.09, 0.05, 0.075, { y: 1.055, z: 0.33, b: 0.014 }); f.paint('GLOW', [0.3, 0.8, 0.95]).at(0, 1.108, 0.33, () => f.box(0.055, 0.0015, 0.035, { b: 0 })); f.paint('CARD', '#f4f4ee').box(0.05, 0.05, 0.001, { y: 0.9, z: 0.372, b: 0 }); f.tube([[0.03, 1.06, 0.35], [0.05, 0.85, 0.4], [0.03, 0.3, 0.43]], 0.005, { bend: 0.1, sides: 5 });
  // guard, lamps, stand and the plate with its number
  f.paint('SMOOTH', '#1d2024').sheet((u, v) => { const a = 0.35 + u * 1.9; return [(v - 0.5) * 0.07, 0.125 + Math.sin(a) * 0.145, -0.4 + -Math.cos(a) * 0.145 * -1]; }, 10, 2, { two: true }); lamp(f, [0.9, 0.08, 0.05], 0, 0.245, -0.51, 0.05, 0.025, 0.012); lamp(f, [1, 0.97, 0.88], 0, 0.98, 0.367, 0.045, 0.03, 0.014); f.paint('CARD', '#f4f4ee').text(String(r.i(1000, 9999)), 0.03, { y: 0.66, z: 0.404 }); if (part !== 'frame') f.paint('SMOOTH', '#1d2024', { metal: 0.4 }).bar([0.03, 0.12, -0.12], [0.14, 0.006, -0.16], 0.009);
}
function skate(f, r, part) {
  const wheel = (x, z) => f.at(x, 0.028, z, () => f.paint('SMOOTH', '#efe9d6').lathe([[0, -0.017], [0.022, -0.017], [0.028, -0.01], [0.028, 0.01], [0.022, 0.017], [0, 0.017]], { sides: 18, soft: 0.002 }), { roll: PI / 2 });
  if (part === 'wheel') { f.at(0, -0.028, 0, () => wheel(0, 0)); return; }
  if (!part) for (const x of [-0.092, 0.092]) for (const z of [-0.22, 0.22]) wheel(x, z);
  const top = (u, v, up) => { const z = (v - 0.5) * 0.8, q = Math.max(0, Math.abs(z) - 0.27), w = 0.103 * Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(z) - 0.3) / 0.1) ** 2.4)), x = (u - 0.5) * 2 * w; return [x, 0.094 + up + q * q * 3.4 + x * x * 0.55, z]; }, c = r.pick(BRIGHT);
  f.paint('RUBBER', '#1b1c1f').sheet((u, v) => top(u, v, 0.0115), 6, 28, { flip: true }); f.paint('SMOOTH', c).sheet((u, v) => top(u, v, 0), 6, 28, {}); f.paint('WOOD', '#c89a5c'); for (const s of [0, 1]) f.sheet((u, v) => { const p = top(s, u, 0), q = top(s, u, 0.0115); return p.map((a, i) => a + (q[i] - a) * v); }, 28, 1, { two: true });
  for (const z of [-0.22, 0.22]) { metal(f, STEEL[1]).box(0.055, 0.008, 0.08, { y: 0.086, z, b: 0.001 }); f.prism([[-0.05, 0.028], [0.05, 0.028], [0.022, 0.07], [0.018, 0.088], [-0.018, 0.088], [-0.022, 0.07]], 0.032, { z, b: 0.004 }); f.bar([-0.112, 0.028, z], [0.112, 0.028, z], 0.004); }
}

export default {
  dog: { group: 'moving', grime: 0.02, make: dog },
  binlorry: { group: 'moving', stop: true, grime: 0.5, make: lorry },
  sweeper: { group: 'moving', stop: true, grime: 0.45, make: sweeper },
  hirescooter: { group: 'moving', grime: 0.15, make: scooter },
  hirebike: { group: 'moving', grime: 0.12, make(f, r, words) { bike(f, r, { c: '#2a62b8', kind: 2, part: words }); if (words !== 'wheel') { f.paint('SMOOTH', '#2a62b8', { metal: 0.15 }); for (const s of [0]) f.sheet((u, v) => { const a = 0.1 + u * PI * 0.95; return [(v - 0.5) * 0.062, 0.343 + Math.sin(a) * 0.372, -0.51 + Math.cos(a) * 0.372 + s]; }, 14, 2, { two: true }); f.box(0.1, 0.022, 0.36, { y: 0.715, z: -0.52, b: 0.008 }); f.paint('CARD', '#f2f0e6').box(0.002, 0.07, 0.24, { x: 0.036, y: 0.55, z: -0.55, b: 0 }); lamp(f, [0.9, 0.08, 0.05], 0, 0.66, -0.71, 0.05, 0.03, 0.02); } } },
  skateboard: { group: 'moving', grime: 0.1, make: skate },
};
