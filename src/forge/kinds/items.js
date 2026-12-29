// What fits in a pocket or a bag, at its real size: medicine, keys, papers, tools,
// armour, and what is worth stealing. Used on tables and shelves and in the bag.
import { PI, STEEL, BLACK, WHITE, BRASS, metal, cushion } from './parts.js';
import { noise } from '../form.js';

const ring = (f, R, r, o = {}) => { const n = o.n || 26, pts = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI * 2; return [Math.cos(a) * R, 0, Math.sin(a) * R]; }); return f.tube(pts, r, { sides: 7, closed: true }); };
const cross = (f, s, x, y, z, c) => { f.paint('SMOOTH', c); f.box(s, s * 0.32, 0.0012, { x, y: y - s * 0.16, z }); f.box(s * 0.32, s, 0.0012, { x, y: y - s / 2, z: z + 0.0002 }); };
// a tooth-edged key lying flat, its bow at the origin
const key = (f, len, bow) => {
  ring(f, bow * 0.72, bow * 0.26); f.box(len, 0.0022, 0.0062, { x: bow + len / 2 - 0.002, y: -0.0011 });
  for (let i = 0; i < 4; i++) f.box(len * 0.09, 0.0022, 0.002 + (i * 7 % 3) * 0.0012, { x: bow + len * (0.42 + i * 0.15), y: -0.0011, z: 0.0042 });
};
const flat = (f, w, d, y, t, bend = 0) => f.sheet((u, v) => [(u - 0.5) * w, y + bend * Math.sin(u * PI) + noise(u * 3, v * 2, w * 9) * bend * 0.4, (v - 0.5) * d], 14, 6, { two: true, thick: t });

export default {
  bandage: { group: 'item', grime: 0.05, make(f) {
    f.paint('CLOTH', '#e9e4d6'); f.at(0, 0.027, 0, () => f.at(0, 0, 0, () => f.lathe([[0.004, -0.036], [0.026, -0.036], [0.027, -0.034], [0.027, 0.034], [0.026, 0.036], [0.004, 0.036]], { sides: 34, soft: 0.002 }), { roll: PI / 2 }));
    for (const s of [-1, 1]) for (let k = 1; k < 6; k++) f.at(s * 0.0364, 0.027, 0, () => ring(f, 0.0045 * k, 0.0005, { n: 20 }), { roll: PI / 2 });
    f.sheet((u, v) => [(v - 0.5) * 0.071, 0.0012 + 0.0035 * Math.sin(u * 5) ** 2, 0.012 + u * 0.085], 18, 4, { two: true, thick: 0.001 });
    for (const x of [-0.018, 0.018]) metal(f, STEEL[2]).box(0.016, 0.0015, 0.005, { x, y: 0.0045, z: 0.088 });
  } },
  medkit: { group: 'item', grime: 0.12, make(f) {
    f.paint('SMOOTH', '#1f7a4a').box(0.27, 0.186, 0.092, { b: 0.012 }); f.paint('SMOOTH', '#155a36').box(0.274, 0.006, 0.0945, { y: 0.118, b: 0.002 });
    f.paint('SMOOTH', WHITE).box(0.1, 0.1, 0.002, { y: 0.024, z: 0.0465, b: 0.0005 }); cross(f, 0.066, 0, 0.074, 0.0485, '#1f7a4a');
    f.paint('SMOOTH', WHITE).text('FIRST AID', 0.017, { y: 0.142, z: 0.0466 });
    f.paint('RUBBER', '#1a1b1d').tube([[-0.052, 0.184, 0], [-0.05, 0.204, 0], [-0.03, 0.213, 0], [0.03, 0.213, 0], [0.05, 0.204, 0], [0.052, 0.184, 0]], 0.0062, { sides: 10, bend: 0.01 });
    for (const x of [-0.088, 0.088]) { metal(f, STEEL[0]).box(0.026, 0.034, 0.006, { x, y: 0.103, z: 0.047, b: 0.002 }); metal(f, STEEL[1]).box(0.018, 0.008, 0.004, { x, y: 0.128, z: 0.051, b: 0.001 }); }
    for (const x of [-0.12, 0.12]) for (const z of [-0.033, 0.033]) f.paint('RUBBER', BLACK).rod(x, z, -0.004, 0.003, 0.008, { sides: 12 });
  } },
  painkillers: { group: 'item', grime: 0.02, make(f) {
    f.paint('SMOOTH', '#d9701c').lathe([[0, 0], [0.0185, 0], [0.0195, 0.0015], [0.0195, 0.058], [0.0165, 0.063], [0.0165, 0.066]], { sides: 36, soft: 0.002 });
    f.paint('SMOOTH', '#f0eee8').lathe([[0.0198, 0.012], [0.02, 0.0125], [0.02, 0.0475], [0.0198, 0.048]], { sides: 36 });
    f.lathe([[0.0205, 0.064], [0.0212, 0.066], [0.0212, 0.08], [0.0195, 0.083], [0, 0.083]], { sides: 36, soft: 0.0015 });
    for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2; f.box(0.0009, 0.013, 0.0012, { x: Math.cos(a) * 0.0214, y: 0.0665, z: Math.sin(a) * 0.0214 }); }
    f.paint('SMOOTH', '#20407a'); f.text('RELEVA', 0.0072, { y: 0.034, z: 0.0204, gap: 0.12, wide: 0.42 }); f.box(0.022, 0.0018, 0.0006, { y: 0.029, z: 0.02 }); f.box(0.018, 0.0012, 0.0006, { y: 0.0245, z: 0.0201 }); f.box(0.02, 0.0012, 0.0006, { y: 0.021, z: 0.02 });
  } },
  softvest: { group: 'item', grime: 0.1, make: (f) => vest(f, '#23262c', false) },
  platevest: { group: 'item', grime: 0.15, make: (f) => vest(f, '#5a5a42', true) },
  helmet: { group: 'item', grime: 0.12, make(f) {
    f.paint('SMOOTH', '#4d5140'); f.sheet((u, v) => { const a = u * PI * 2, b = v * PI * 0.5, side = Math.abs(Math.cos(a)), low = -0.03 - 0.035 * side ** 3 + 0.02 * Math.max(0, Math.sin(a)); const r = Math.sin(b), y = Math.cos(b) * 0.145 + (v > 0.86 ? (v - 0.86) / 0.14 * low : 0); return [Math.cos(a) * r * 0.121, 0.09 + y, Math.sin(a) * r * 0.146]; }, 44, 20, { two: true, thick: 0.009, flip: true });
    f.paint('RUBBER', '#1a1c18'); f.box(0.05, 0.034, 0.012, { y: 0.15, z: 0.125, b: 0.004 });
    for (const s of [-1, 1]) { f.box(0.008, 0.02, 0.11, { x: s * 0.122, y: 0.108, b: 0.003 }); f.paint('CLOTH', '#2b2d25').tube([[s * 0.105, 0.06, 0.03], [s * 0.09, 0.02, 0.05], [s * 0.05, -0.02, 0.075], [0, -0.03, 0.082]], 0.008, { flat: 0.25, bend: 0.02, sides: 8 }); f.tube([[s * 0.105, 0.06, -0.05], [s * 0.098, 0.03, 0.0], [s * 0.09, 0.02, 0.05]], 0.007, { flat: 0.25, sides: 8 }); f.paint('RUBBER', '#1a1c18'); }
    f.paint('SMOOTH', '#15161a').box(0.03, 0.016, 0.012, { y: -0.036, z: 0.084, b: 0.003 });
  } },
  cutters: { group: 'item', grime: 0.3, make(f) {
    for (const s of [-1, 1]) {
      f.paint('SMOOTH', '#b5301f').tube([[s * 0.022, 0.014, -0.15], [s * 0.05, 0.014, 0.0], [s * 0.06, 0.014, 0.22]], 0.0105, { sides: 12, bend: 0.06 });
      f.paint('RUBBER', '#17181a').tube([[s * 0.0575, 0.014, 0.2], [s * 0.066, 0.014, 0.36]], 0.0152, { sides: 14 }); for (let k = 0; k < 7; k++) f.at(s * (0.0585 + k * 0.001), 0.014, 0.215 + k * 0.02, () => ring(f, 0.0148, 0.0012, { n: 14 }), { pitch: PI / 2 });
      metal(f, '#6b6e70'); f.at(0, 0.014, 0, () => f.prism([[s * 0.002, -0.27], [s * 0.026, -0.255], [s * 0.036, -0.2], [s * 0.03, -0.14], [s * 0.004, -0.15], [s * 0.004, -0.2]], 0.014, { b: 0.001 }), { pitch: PI / 2 });
      f.box(0.03, 0.02, 0.06, { x: s * 0.02, y: 0.004, z: -0.15, b: 0.003 }); metal(f, STEEL[1]).rod(s * 0.02, -0.165, 0.002, 0.028, 0.0075, { sides: 6 }); f.rod(s * 0.024, -0.13, 0.002, 0.028, 0.006, { sides: 6 });
      metal(f, '#8d9092'); f.box(0.02, 0.017, 0.075, { x: s * 0.0125, y: 0.0055, z: -0.215, b: 0.004 });
    }
    metal(f, STEEL[1]).box(0.056, 0.005, 0.03, { y: 0.024, z: -0.168, b: 0.002 });
  } },
  spoon: { group: 'item', grime: 0.05, make(f) {
    metal(f, STEEL[2]);
    f.sheet((u, v) => { const t = u, bowl = Math.max(0, 1 - t / 0.36), wide = t < 0.36 ? 0.021 * Math.sqrt(Math.max(0.004, 1 - ((t - 0.17) / 0.19) ** 2)) : 0.0042 + 0.0055 * Math.max(0, (t - 0.45) / 0.55) ** 1.6, q = v * 2 - 1; const deep = t < 0.36 ? -0.007 * (1 - q * q) * Math.sin(Math.min(1, t / 0.34) * PI) : 0; return [q * wide, 0.009 + deep + 0.012 * Math.sin(Math.max(0, t - 0.3) / 0.7 * PI) * 0.9 - bowl * 0.002, -0.09 + t * 0.18]; }, 46, 10, { two: true, thick: 0.0014 });
  } },
  keyring: { group: 'item', grime: 0.15, make(f, r) {
    metal(f, STEEL[1]); f.at(0, 0.004, 0, () => ring(f, 0.0245, 0.0014));
    [[0.3, 0.052, BRASS], [1.0, 0.06, STEEL[0]], [1.7, 0.048, BRASS], [2.5, 0.066, '#8a8d8f'], [3.2, 0.05, STEEL[2]]].forEach(([a, len, c], i) => { metal(f, c); f.at(Math.cos(a) * 0.03, 0.002 + i * 0.0018, -Math.sin(a) * 0.03, () => key(f, len, 0.0125), { yaw: a, roll: 0.03 }); });
    f.paint('SMOOTH', '#a8281e').at(-0.03, 0.002, 0.03, () => { f.box(0.05, 0.004, 0.026, { x: -0.022, b: 0.0015 }); f.paint('SMOOTH', WHITE).at(-0.022, 0.0042, 0.004, () => f.text('GATE', 0.009, { gap: 0.2 }), { pitch: -PI / 2 }); }, { yaw: -0.6 });
  } },
  keycard: { group: 'item', grime: 0.02, make(f) {
    f.at(0, 0.004, 0, () => { f.paint('SMOOTH', '#eceae3').box(0.054, 0.0012, 0.086, { b: 0.0004 }); f.paint('SMOOTH', '#1d3a5e').box(0.054, 0.0004, 0.022, { y: 0.0012, z: -0.032 }); f.paint('SMOOTH', '#b9a08a').box(0.024, 0.0004, 0.029, { x: -0.012, y: 0.0012, z: 0.0 }); f.paint('SMOOTH', '#2a2320').ball(0.0058, 0.0006, 0.007, { x: -0.012, y: 0.0016, z: -0.003, fine: 2 }); f.ball(0.0105, 0.0006, 0.006, { x: -0.012, y: 0.0016, z: 0.0115, fine: 2 });
      f.paint('SMOOTH', '#3a3c40'); for (const [k, w] of [0.018, 0.014, 0.017, 0.01].entries()) f.box(w, 0.0004, 0.0018, { x: 0.004 + w / 2, y: 0.0012, z: -0.01 + k * 0.006 }); f.box(0.044, 0.0004, 0.008, { y: 0.0012, z: 0.034 }); f.paint('SMOOTH', WHITE).at(0, 0.0018, -0.028, () => f.text('OFFICER', 0.0078, { gap: 0.16, wide: 0.44 }), { pitch: -PI / 2 }); });
    metal(f, STEEL[0]).box(0.012, 0.004, 0.012, { y: 0.0045, z: -0.047, b: 0.001 }); f.paint('CLOTH', '#1f4d86');
    f.tube([[0.002, 0.005, -0.053], [0.03, 0.004, -0.09], [0.075, 0.003, -0.085], [0.09, 0.003, -0.03], [0.062, 0.003, 0.02], [0.05, 0.003, 0.055], [0.07, 0.004, 0.09]], 0.0058, { flat: 0.18, bend: 0.03, sides: 8 }); f.tube([[-0.002, 0.005, -0.053], [-0.028, 0.004, -0.088], [-0.07, 0.003, -0.07], [-0.066, 0.003, 0.0], [-0.05, 0.003, 0.05], [-0.075, 0.003, 0.085]], 0.0058, { flat: 0.18, bend: 0.03, sides: 8 });
  } },
  sheetrope: { group: 'item', grime: 0.1, make(f) {
    f.paint('CLOTH', '#ded9cb'); const turns = 3.4, n = 90, pts = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = t * PI * 2 * turns, R = 0.135 - 0.022 * Math.sin(t * 9) - t * 0.02; return [Math.cos(a) * R, 0.024 + t * 0.075 + 0.006 * Math.sin(a * 3), Math.sin(a) * R * 0.86]; });
    f.tube(pts, 0.021, { sides: 12, flat: 0.85 });
    for (const i of [9, 29, 50, 71]) { const [x, y, z] = pts[i]; f.at(x, y, z, () => { f.ball(0.036, 0.031, 0.034, { lump: 0.2, rough: 5, seed: i, fine: 3 }); f.tube([[0, 0, 0], [0.03, 0.025, 0.03], [0.05, 0.012, 0.062]], 0.014, { flat: 0.35, bend: 0.02 }); }); }
  } },
  laundrysack: { group: 'item', grime: 0.1, make(f) {
    f.paint('CLOTH', '#cbc5b2'); f.sheet((u, v) => { const a = u * PI * 2, y = v, r = 0.21 * Math.pow(Math.sin(Math.min(1, y * 1.08 + 0.09) * PI * 0.93), 0.62) + 0.012, w = 1 + 0.07 * noise(Math.cos(a) * 2.2, y * 4, Math.sin(a) * 2.2) + 0.05 * Math.sin(a * 11) * Math.max(0, y - 0.72) * 3; return [Math.cos(a) * r * w, 0.004 + y * 0.52, Math.sin(a) * r * w * 0.86]; }, 48, 26, { two: true, thick: 0.004, flip: true });
    f.sheet((u, v) => { const a = u * PI * 2, r = 0.028 + v * 0.075 + 0.016 * Math.sin(a * 7) * v; return [Math.cos(a) * r, 0.512 + v * 0.075, Math.sin(a) * r]; }, 40, 6, { two: true, thick: 0.003, flip: true });
    f.paint('CLOTH', '#8a3a2a').at(0, 0.514, 0, () => { ring(f, 0.036, 0.006); f.tube([[0.036, 0, 0], [0.07, -0.05, 0.05], [0.09, -0.12, 0.06]], 0.0045, { bend: 0.03 }); });
    f.paint('SMOOTH', '#31466b').text('LAUNDRY', 0.036, { y: 0.24, z: 0.192, gap: 0.2, wide: 0.5 });
  } },
  uniform: { group: 'item', grime: 0.05, make(f) {
    f.paint('CLOTH', '#1c2533'); cushion(f, 0.32, 0.045, 0.25, { crown: 0.004, r: 0.018 }); f.paint('CLOTH', '#202b3c'); cushion(f, 0.3, 0.036, 0.24, { y: 0.045, crown: 0.006, r: 0.016 });
    for (const s of [-1, 1]) f.at(s * 0.036, 0.083, 0.07, () => f.prism([[-0.034 * s, -0.045], [0.03 * s, -0.045], [0.036 * s, 0.03], [-0.03 * s, 0.012]].map((q) => q), 0.005, {}), { pitch: -PI / 2 });
    metal(f, BRASS); f.at(0.075, 0.087, 0.0, () => { const star = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2 + PI / 2, q = i % 2 ? 0.0125 : 0.022; return [Math.cos(a) * q, Math.sin(a) * q]; }); f.prism(star, 0.004, {}); f.lathe([[0, -0.001], [0.008, 0], [0.007, 0.0045], [0, 0.005]], { sides: 18 }); }, { pitch: -PI / 2 });
    f.box(0.05, 0.003, 0.01, { x: -0.075, y: 0.084, z: 0.004 }); for (const z of [0.035, -0.02, -0.075]) f.paint('SMOOTH', '#0f141c').rod(0, z, 0.081, 0.0855, 0.005, { sides: 12 });
    f.paint('SMOOTH', '#17130f').at(0, 0.09, -0.09, () => f.tube([[-0.13, 0, 0.0], [-0.02, 0.004, 0.012], [0.06, 0.002, 0.004], [0.13, 0, 0.018]], 0.02, { flat: 0.16, bend: 0.03 })); metal(f, STEEL[0]).box(0.045, 0.006, 0.034, { x: -0.12, y: 0.0915, z: -0.09, b: 0.002 });
  } },
  wallet: { group: 'item', grime: 0.15, make(f) {
    f.paint('SMOOTH', '#4a2c1c'); f.box(0.112, 0.007, 0.088, { b: 0.0032 }); f.box(0.112, 0.006, 0.088, { y: 0.0135, b: 0.003 }); f.box(0.007, 0.019, 0.088, { x: -0.0545, y: 0.0005, b: 0.003 });
    for (let i = 0; i < 3; i++) { f.paint('CLOTH', ['#b9c7a6', '#a9b996', '#c2cdb0'][i]); f.box(0.108, 0.0014, 0.066, { x: 0.012 + i * 0.004, y: 0.0076 + i * 0.0018, z: -0.004 + i * 0.002 }); }
    f.paint('SMOOTH', '#1d4e89').box(0.05, 0.001, 0.03, { x: 0.012, y: 0.0196, z: 0.018 }); f.paint('SMOOTH', '#c9a13a').box(0.05, 0.001, 0.03, { x: 0.012, y: 0.0198, z: 0.004 }); f.paint('SMOOTH', '#5b3826').box(0.09, 0.0016, 0.05, { x: 0.006, y: 0.0195, z: -0.016 });
    f.paint('SMOOTH', '#7a5236'); for (let i = 0; i < 24; i++) for (const z of [-0.0405, 0.0405]) f.box(0.0026, 0.0004, 0.0007, { x: -0.05 + i * 0.0043, y: 0.0195, z });
  } },
  phone: { group: 'item', grime: 0.01, make(f) {
    f.paint('SMOOTH', '#24272c', { metal: 0.5 }).box(0.0745, 0.0078, 0.155, { b: 0.0036 }); f.paint('SMOOTH', '#0a0b0d').box(0.0705, 0.0006, 0.151, { y: 0.0076 });
    f.paint('SMOOTH', '#1b3a5c').box(0.067, 0.0004, 0.146, { y: 0.0082 }); const C = ['#e2574c', '#f0a63a', '#57b26a', '#3f86d6', '#9a6bd0', '#e8e6df', '#30343a', '#40b8b0'];
    for (let i = 0; i < 20; i++) f.paint('SMOOTH', C[(i * 5 + (i >> 2)) % 8]).box(0.0112, 0.0005, 0.0112, { x: -0.0238 + (i % 4) * 0.0159, y: 0.0085, z: -0.045 + Math.floor(i / 4) * 0.0185 });
    f.paint('SMOOTH', '#dfe6ee').at(0, 0.0091, -0.054, () => f.text('9:41', 0.009, { gap: 0.22, wide: 0.5 }), { pitch: -PI / 2 }); f.paint('SMOOTH', '#8d929a', { metal: 0.8 }).box(0.0012, 0.0034, 0.017, { x: 0.0377, y: 0.0022, z: -0.03 });
  } },
  carkey: { group: 'item', grime: 0.05, make(f) {
    f.paint('SMOOTH', '#17181b').ball(0.0195, 0.0072, 0.037, { y: 0.0075, square: 1.5, fine: 3 }); f.paint('SMOOTH', '#b9bcbe', { metal: 0.9 }); f.at(0, 0.0075, 0, () => f.at(0, 0, 0, () => ring(f, 0.0205, 0.0009, { n: 30 }), { k: 1 }));
    for (const [z, c] of [[-0.016, '#3a3c40'], [0.0, '#3a3c40'], [0.016, '#a8281e']]) f.paint('RUBBER', c).box(0.017, 0.003, 0.0105, { y: 0.0132, z, b: 0.001 });
    metal(f, STEEL[1]).at(0, 0.006, 0.044, () => ring(f, 0.0125, 0.0011)); f.paint('SMOOTH', '#5a3320').at(0, 0.004, 0.056, () => { f.box(0.02, 0.0036, 0.062, { z: 0.032, b: 0.0015 }); metal(f, BRASS).rod(0, 0.012, 0.0032, 0.0048, 0.0035, { sides: 12 }); }, { yaw: 0.25 });
  } },
  cashbundle: { group: 'item', grime: 0.05, make(f, r) {
    for (let k = 0; k < 3; k++) f.at((k - 1) * 0.012, k * 0.0135, (k - 1) * 0.006, () => { f.paint('CLOTH', '#b7c4a2'); for (let i = 0; i < 9; i++) f.box(0.156 + r.n(-0.002, 0.002), 0.00125, 0.066 + r.n(-0.0015, 0.0015), { x: r.n(-0.001, 0.001), y: i * 0.00145, z: r.n(-0.001, 0.001) }); f.paint('CLOTH', '#8a9c74').box(0.05, 0.0004, 0.05, { y: 0.0132 }); f.paint('CLOTH', '#e2ddcb').box(0.03, 0.0142, 0.0675, { x: 0.0, y: -0.0001 }); f.paint('SMOOTH', '#b0852a').box(0.0302, 0.0002, 0.012, { y: 0.0141 }); }, { yaw: (k - 1) * 0.16 });
  } },
  goldbar: { group: 'item', grime: 0.05, make(f) {
    for (const [x, y, z, a] of [[-0.045, 0, 0, 0.06], [0.05, 0, 0.004, -0.04], [0.002, 0.036, 0, 0.32]]) f.at(x, y, z, () => { f.paint('SMOOTH', '#d9a531', { metal: 1 }); f.loft([[0, 0.04, 0.12], [0.003, 0.0415, 0.1215], [0.032, 0.031, 0.11], [0.035, 0.029, 0.108]].map(([h, w, d]) => [[-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]]), { closed: true, caps: true, crease: 0.4 }); f.paint('SMOOTH', '#a8781c', { metal: 1 }).at(0, 0.0353, 0, () => { f.text('FINE GOLD', 0.013, { y: 0.006, gap: 0.18, wide: 0.46 }); f.text('999.9', 0.013, { y: -0.018, gap: 0.2, wide: 0.5 }); }, { pitch: -PI / 2, yaw: PI / 2 }); }, { yaw: a });
  } },
  jewels: { group: 'item', grime: 0.02, make(f) {
    f.paint('CLOTH', '#1d2438'); cushion(f, 0.2, 0.028, 0.16, { crown: 0.012, r: 0.012 }); metal(f, '#e4c36a', 1);
    const at = (a, R) => [Math.cos(a) * R, 0.041 - 0.05 * R, Math.sin(a) * R * 0.86]; f.tube(Array.from({ length: 34 }, (_, i) => at(i / 33 * PI * 1.72 - PI * 0.36, 0.066)), 0.0014, { sides: 7 });
    for (let i = 0; i < 9; i++) { const [x, y, z] = at(PI * 0.24 + i / 8 * PI * 0.52, 0.066), s = 0.0045 + 0.0032 * (1 - Math.abs(i - 4) / 4); metal(f, '#e4c36a', 1).rod(x, z, y - 0.002, y + 0.001, s * 1.12, { sides: 10 }); f.paint('SMOOTH', i === 4 ? '#0f7a55' : '#dfeaf2', { metal: 0.6 }).lathe([[0, y - 0.001], [s * 0.6, y], [s, y + s * 0.5], [s * 0.62, y + s * 0.95], [0, y + s * 0.95]], { sides: 8, x, z }); }
    metal(f, '#e4c36a', 1).at(0.0, 0.053, -0.016, () => ring(f, 0.0105, 0.0016), { pitch: 1.2 }); f.paint('SMOOTH', '#b3203a', { metal: 0.6 }).ball(0.0048, 0.004, 0.0048, { x: 0, y: 0.063, z: -0.02, fine: 1 });
  } },
  diploma: { group: 'item', grime: 0.03, make(f) {
    f.paint('CLOTH', '#efe6cd').at(0, 0.02, 0, () => f.lathe([[0.006, -0.125], [0.0195, -0.125], [0.02, -0.123], [0.02, 0.123], [0.0195, 0.125], [0.006, 0.125]], { sides: 30 }), { roll: PI / 2 });
    f.paint('CLOTH', '#8a1f2b').at(0, 0.02, 0, () => { f.lathe([[0.0204, -0.007], [0.0208, -0.0065], [0.0208, 0.0065], [0.0204, 0.007]], { sides: 30 }); }, { roll: PI / 2 });
    for (const s of [-1, 1]) f.tube([[0, 0.041, 0.002], [s * 0.022, 0.05, 0.014], [s * 0.026, 0.044, 0.03], [s * 0.006, 0.041, 0.012]], 0.0056, { flat: 0.2, bend: 0.012 }), f.tube([[0, 0.041, 0.006], [s * 0.014, 0.026, 0.03], [s * 0.022, 0.003, 0.052]], 0.0056, { flat: 0.2, bend: 0.012 });
    f.paint('SMOOTH', '#a8281e').lathe([[0, 0.041], [0.0115, 0.041], [0.0105, 0.0445], [0, 0.0448]], { sides: 24, z: 0.004 });
  } },
  mask: { group: 'item', grime: 0.1, make(f) {
    f.paint('CLOTH', '#5a2028'); f.sheet((u, v) => { const x = (u - 0.5) * 2, drop = 1 - Math.abs(x) * 0.92; return [x * 0.17, 0.115 - v * 0.115 * drop - 0.012 * (1 - x * x) * 0, 0.045 * (1 - x * x) + 0.006 * Math.sin(v * 9 + x * 4) * drop]; }, 34, 14, { two: true, thick: 0.0016 });
    for (const s of [-1, 1]) f.tube([[s * 0.17, 0.113, 0], [s * 0.2, 0.09, -0.012], [s * 0.215, 0.05, 0.0]], 0.008, { flat: 0.3, bend: 0.02 }); f.paint('CLOTH', '#e8dfd0'); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.032; f.at(x, 0.104, 0.0465 * (1 - (x / 0.17) ** 2) + 0.0032, () => f.ball(0.0042, 0.0042, 0.0006, { fine: 1 })); }
  } },
};

// laid flat, collar away from you
function vest(f, c, plates) {
  f.paint('CLOTH', c); f.at(0, 0, 0, () => {
    const half = [[0, 0.02], [0.05, 0.035], [0.066, 0.13], [0.13, 0.13], [0.125, 0.045], [0.142, -0.02], [0.2, -0.075], [0.2, -0.27], [0, -0.285]], poly = [...half.slice(1), ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y]), half[8]].filter((q, i, a) => i === a.findIndex((w) => w[0] === q[0] && w[1] === q[1]));
    f.prism([...half.slice(1, 8), ...half.slice(1, 8).reverse().map(([x, y]) => [-x, y])], 0.036, { b: 0.008 }); void poly;
    f.paint('CLOTH', plates ? '#4c4c37' : '#1b1e23'); f.box(0.27, 0.2, 0.012, { y: -0.255, z: 0.022, b: 0.005 });
    if (plates) { for (let i = 0; i < 4; i++) { f.paint('CLOTH', '#6b6a50').box(0.38, 0.02, 0.003, { y: -0.245 + i * 0.045, z: 0.0285 }); f.paint('CLOTH', '#3e3e2c'); for (let k = 0; k < 9; k++) f.box(0.003, 0.02, 0.0035, { x: -0.16 + k * 0.04, y: -0.245 + i * 0.045, z: 0.029 }); }
      for (const x of [-0.092, 0, 0.092]) { f.paint('CLOTH', '#5a5a42').box(0.076, 0.115, 0.03, { x, y: -0.25, z: 0.043, b: 0.007 }); f.paint('CLOTH', '#46462f').box(0.078, 0.036, 0.034, { x, y: -0.166, z: 0.043, b: 0.006 }); f.paint('RUBBER', '#1a1b16').box(0.02, 0.022, 0.004, { x, y: -0.182, z: 0.0615, b: 0.001 }); }
    } else { f.paint('CLOTH', '#30343c').box(0.12, 0.03, 0.004, { y: -0.1, z: 0.029 }); f.paint('SMOOTH', '#d8d8d2').text('SECURE', 0.018, { y: -0.094, z: 0.0325, gap: 0.2 }); }
    for (const s of [-1, 1]) { f.paint('CLOTH', plates ? '#3e3e2c' : '#15171b').box(0.07, 0.05, 0.014, { x: s * 0.097, y: 0.092, z: 0.0, b: 0.004 }); f.box(0.02, 0.075, 0.046, { x: s * 0.196, y: -0.22, b: 0.005 }); }
  }, { pitch: -PI / 2 * 0.98 });
}
