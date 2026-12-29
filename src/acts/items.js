// Things people hold: what they eat and drink, pay with and work with. Each is
// made to its real size and says how it is gripped, where it meets the lips,
// where the bites come out of it and what is left when it is finished.
//
// Eaten and drunk things point their +z at whoever has them, their top is +y.
import * as THREE from 'three';
import { BITES, Clay, clay, LOOKS, setSheet } from './clay.js';

const TAU = Math.PI * 2;
const L = LOOKS;
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
const bump = (x, y, z) => Math.sin(x * 131 + 1.3) * Math.sin(y * 117 + 0.4) * Math.sin(z * 123 + 2.1);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---- printing, one picture for everything ----

export const PRINT = {
  dunkers: [0.002, 0.002, 0.496, 0.2], deli: [0.502, 0.002, 0.496, 0.2], check: [0.002, 0.21, 0.24, 0.24], cola: [0.252, 0.21, 0.24, 0.24],
  water: [0.502, 0.21, 0.496, 0.12], bill: [0.502, 0.34, 0.3, 0.13], card: [0.002, 0.46, 0.2, 0.126], receipt: [0.81, 0.34, 0.12, 0.3],
  pad: [0.21, 0.46, 0.18, 0.24], burger: [0.4, 0.48, 0.24, 0.24], badge: [0.65, 0.48, 0.12, 0.12], parcel: [0.002, 0.6, 0.2, 0.14], juice: [0.002, 0.75, 0.24, 0.24],
};
// the old sheet is a quarter of the new one; the rest is for what other kits print
for (const id in PRINT) PRINT[id] = PRINT[id].map((v) => v / 2);
const MORE = [];
// `at`: x, y, wide, high in pixels of the 2048 sheet, right of or below its first quarter
export const addPrint = (id, at, back, draw) => { PRINT[id] = at.map((v) => v / 2048); MORE.push([id, back, draw]); };
function print() {
  const S = 2048, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  const on = (id, back, draw) => { const [x, y, w, h] = PRINT[id].map((k) => k * S); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = back; g.fillRect(0, 0, w, h); draw(w, h); g.restore(); };
  const say = (words, x, y, size, colour, font = '800 {}px "Arial Black", Arial, sans-serif', most) => { g.fillStyle = colour; g.font = font.replace('{}', size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, x, y, most); };
  on('dunkers', '#fbf7f0', (w, h) => { for (const x of [0.25, 0.75]) { say('DUNKERS’', w * x, h * 0.44, 46, '#e4581b', '900 {}px "Arial Rounded MT Bold", Arial', w * 0.44); say('hot. fast. holey.', w * x, h * 0.72, 18, '#c2306e', 'italic 700 {}px Arial'); } g.fillStyle = '#e4581b'; g.fillRect(0, 0, w, h * 0.08); g.fillStyle = '#c2306e'; g.fillRect(0, h * 0.9, w, h * 0.1); });
  on('deli', '#2a5aa8', (w, h) => {
    g.strokeStyle = '#d9b25a'; g.lineWidth = 5;
    for (const y of [10, h - 34]) for (let x = 0; x < w; x += 30) { g.beginPath(); g.moveTo(x, y + 24); g.lineTo(x, y); g.lineTo(x + 24, y); g.lineTo(x + 24, y + 17); g.lineTo(x + 9, y + 17); g.lineTo(x + 9, y + 9); g.stroke(); }
    for (const x of [0.25, 0.75]) { say('GLAD TO', w * x, h * 0.4, 30, '#fff', '700 {}px Georgia, serif'); say('FEED YOU', w * x, h * 0.6, 30, '#fff', '700 {}px Georgia, serif'); }
  });
  on('check', '#fffdf8', (w, h) => { const n = 10; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = i % 2 && j % 2 ? '#c8231b' : i % 2 || j % 2 ? 'rgba(200,35,27,.42)' : 'transparent'; g.fillRect(i * w / n, j * h / n, w / n, h / n); } });
  on('cola', '#1234a8', (w, h) => { g.fillStyle = '#e9eef8'; g.beginPath(); g.moveTo(0, h * 0.62); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.95, w, h * 0.6); g.lineTo(w, h * 0.72); g.bezierCurveTo(w * 0.6, h * 1.05, w * 0.3, h * 0.5, 0, h * 0.74); g.fill(); for (const x of [0.25, 0.75]) { say('COBALT', w * x, h * 0.3, 34, '#fff', 'italic 900 {}px Arial', w * 0.46); say('cola', w * x, h * 0.46, 26, '#bcd0ff', 'italic 700 {}px Georgia, serif'); } });
  on('water', '#eaf4fb', (w, h) => { g.fillStyle = '#7fb4d8'; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 12; i++) g.lineTo(i / 12 * w, h * (0.7 - (i % 2) * 0.28)); g.lineTo(w, h); g.fill(); for (const x of [0.25, 0.75]) say('CATSKILL', w * x, h * 0.36, 34, '#134d7a', '800 {}px Arial'); });
  on('bill', '#cdd8bd', (w, h) => {
    g.strokeStyle = '#48603f'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 1; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(w / 2, h / 2, 14 + i * 3.4, 10 + i * 1.6, 0, 0, TAU); g.globalAlpha = 0.35; g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = '#e3ead6'; g.beginPath(); g.ellipse(w / 2, h / 2, 38, 50, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#5b7050'; g.beginPath(); g.arc(w / 2, h / 2 - 12, 15, 0, TAU); g.fill(); g.beginPath(); g.ellipse(w / 2, h / 2 + 30, 27, 22, 0, Math.PI, TAU); g.fill();
    for (const [x, y] of [[32, 24], [w - 32, 24], [32, h - 24], [w - 32, h - 24]]) say('20', x, y, 26, '#3c5434', '800 {}px Georgia, serif'); say('FREEHAVEN RESERVE NOTE', w / 2, 15, 11, '#3c5434', '700 {}px Georgia, serif'); say('TWENTY', w * 0.8, h * 0.52, 15, '#2f6b46', '700 {}px Georgia, serif');
  });
  on('card', '#0e2f63', (w, h) => { const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, '#123c7e'); k.addColorStop(1, '#071a3a'); g.fillStyle = k; g.fillRect(0, 0, w, h); say('PURSUIT', 52, 22, 19, '#fff', '800 {}px Arial'); g.fillStyle = '#d9b75c'; g.fillRect(18, 46, 28, 21); say('4000 ···· ···· 0017', w / 2, 86, 16, '#e8eefc', '600 {}px Menlo, monospace'); say('R. MORALES', 54, 112, 12, '#cdd9f2', '600 {}px Arial'); });
  on('receipt', '#fdfdfa', (w, h) => { say('THANK YOU', w / 2, 20, 15, '#333', '700 {}px Menlo, monospace'); g.fillStyle = '#555'; for (let i = 0; i < 13; i++) { g.fillRect(10, 44 + i * 16, 40 + (i * 37) % 30, 4); g.fillRect(w - 34, 44 + i * 16, 22, 4); } g.fillStyle = '#222'; for (let i = 0; i < 26; i++) g.fillRect(14 + i * 3.6, h - 46, (i * 7) % 3 + 1, 30); });
  on('pad', '#fbf6d8', (w, h) => { g.strokeStyle = '#8fb0d6'; g.lineWidth = 1.5; for (let y = 26; y < h; y += 17) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#2b3a67'; g.lineWidth = 2; for (let r = 0; r < 8; r++) { g.beginPath(); for (let x = 12; x < w - 24 - (r * 31) % 50; x += 4) g.lineTo(x, 21 + r * 17 + Math.sin(x * 1.1 + r) * 3.4); g.stroke(); } });
  on('burger', '#fff4d6', (w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { say('BURGER', w * (i + 0.5) / 4 + (j % 2) * 18, h * (j + 0.4) / 4, 13, '#b02a25', '900 {}px Arial'); say('BLOCK', w * (i + 0.5) / 4 + (j % 2) * 18, h * (j + 0.4) / 4 + 13, 13, '#d98a1f', '900 {}px Arial'); } });
  on('badge', '#1a1c22', (w, h) => { g.fillStyle = '#d8b548'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? w * 0.34 : w * 0.46; g.lineTo(w / 2 + Math.sin(a) * r, h / 2 + Math.cos(a) * r); } g.fill(); say('FHPD', w / 2, h / 2, 24, '#1a2c50', '800 {}px Arial'); });
  on('parcel', '#fff', (w, h) => { say('BRAID BOOKS', w / 2, 22, 20, '#222', '800 {}px Arial'); g.fillStyle = '#222'; for (let i = 0; i < 40; i++) g.fillRect(18 + i * 4.2, 74, (i * 7) % 3 + 1, 46); for (let i = 0; i < 3; i++) g.fillRect(18, 40 + i * 10, 90 - i * 18, 4); });
  on('juice', '#ff9a1f', (w, h) => { for (const x of [0.25, 0.75]) { g.fillStyle = '#ffd37a'; g.beginPath(); g.arc(w * x, h * 0.62, 40, 0, TAU); g.fill(); g.strokeStyle = '#ff9a1f'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w * x - Math.cos(i * TAU / 8) * 40, h * 0.62 - Math.sin(i * TAU / 8) * 40); g.lineTo(w * x + Math.cos(i * TAU / 8) * 40, h * 0.62 + Math.sin(i * TAU / 8) * 40); g.stroke(); } say('ORCHARD', w * x, h * 0.24, 24, '#fff', '900 {}px Arial', w * 0.44); } });
  for (const [id, back, draw] of MORE) on(id, back, (w, h) => draw(g, w, h, say));
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// ---- shapes ----

// a roll of bread split along the top
function bun(c, long, wide, high, look = {}) {
  c.skin(34, 40, (u, v) => {
    const s = u * 2 - 1, end = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 5)), 0.5), a = v * TAU - Math.PI / 2;
    const top = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
    const notch = 1 - 0.62 * Math.exp(-((top / 0.4) ** 2)) * Math.min(1, end * 1.4);
    const x = Math.cos(a) * wide * end * notch, y = Math.sin(a) * high * end * notch, z = s * long;
    return [x * (1 + 0.02 * bump(x, y, z)), y + 0.0006 * bump(x * 3, z * 2, y), z];
  }, { ...L.crust, c: (p, u, v) => { const a = v * TAU - Math.PI, open = Math.exp(-((a / 0.5) ** 2)); return mix(mix(0xc98a3e, 0x9c5a22, 0.5 + 0.5 * Math.sin(v * TAU * 2 + 1.5) + bump(p.x, p.y, p.z) * 0.3), 0xf1dcae, open * 1.2 + Math.max(0, Math.abs(u - 0.5) * 2 - 0.93) * 6); }, ...look });
}

function paperCup(c, { high = 0.11, top = 0.0435, foot = 0.03, wall = { ...L.paper, c: 0xfbf9f4 }, logo = 'dunkers', sleeve = true, lid = L.lid } = {}) {
  const at = (y) => foot + (top - foot) * (y / high);
  c.spin([[0, 0.004], [foot - 0.001, 0.004], [foot - 0.001, 0], [foot, 0], [at(high), high], [at(high) + 0.0016, high + 0.0008], [at(high) + 0.0012, high + 0.0024], [at(high) - 0.0014, high + 0.001], [0, high - 0.004]], wall);
  if (sleeve) {
    const [a, b] = [high * 0.3, high * 0.76];
    c.spin([[at(a) + 0.0002, a], [at(a) + 0.0016, a], [at(b) + 0.0016, b], [at(b) + 0.0002, b]], { ...L.kraft, c: (p) => mix(0xb08050, 0x9a6b3e, 0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 90)) });
    if (logo) c.label(PRINT[logo], at(a) + 0.0021, at(b) + 0.0021, a + 0.004, b - 0.004, 0, 2.6, { r: 0.75 });
  } else if (logo) c.label(PRINT[logo], at(high * 0.06) + 0.0005, at(high * 0.94) + 0.0005, high * 0.06, high * 0.94, 0, TAU * 0.999, { r: 0.55 });
  if (lid) {
    const y = high + 0.001, r = top;
    c.spin([[r + 0.0022, y - 0.004], [r + 0.0034, y - 0.002], [r + 0.0034, y + 0.003], [r + 0.001, y + 0.005], [r - 0.0015, y + 0.013], [r - 0.004, y + 0.0145], [r - 0.0075, y + 0.0135], [r - 0.0095, y + 0.007], [0, y + 0.0065]], lid);
    c.box(0.013, 0.0016, 0.0042, { ...L.black, r: 0.8 }, [0, y + 0.0147, r - 0.0052], [0.05, 0, 0], 0.3);
  }
}

const seeds = (c, n, at) => { for (let i = 0; i < n; i++) { const { p, turn } = at(i); c.ball(0.0016, { c: 0xf3e2b8, r: 0.5, i: 0xf3e2b8 }, p, [1, 0.6, 1.7], { bit: true }, 7); } };
const rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

// ---- each thing ----

const R = [0, 1, 0], F = [0, 0, -1];
const upright = (y, r, more) => ({ on: [0, y, 0], thumb: R, fingers: F, r, ...more });

export const KINDS = {
  hotdog: {
    name: 'Hot dog', eat: true, food: 26, bites: 6, warm: true,
    make(c) {
      bun(c, 0.076, 0.0265, 0.0225);
      c.tube([[0.0005, 0.011, -0.085], [0, 0.0085, -0.045], [0, 0.0075, 0], [0, 0.0085, 0.045], [-0.0005, 0.011, 0.085]], 0.0122, { ...L.sausage, c: (p) => mix(0xa8442a, 0x7d2a17, 0.5 + bump(p.x * 2, p.y * 2, p.z) * 0.9) }, null, 18);
      const line = (r, up, wide, beat, off) => Array.from({ length: 27 }, (_, i) => [Math.sin(i * beat + off) * wide, up + Math.cos(i * beat * 2) * 0.0004, -0.066 + i * 0.0051]);
      c.tube(line(0, 0.0205, 0.0072, 1.35, 0), 0.0021, L.mustard, { bit: true }, 8);
      c.tube(line(0, 0.0212, 0.0058, 1.1, 2), 0.0018, L.ketchup, { bit: true }, 8);
      for (let i = 0; i < 34; i++) c.box(0.003 + rnd(i) * 0.002, 0.0018, 0.004, i % 3 ? L.onion : { ...L.leaf, c: 0x5d7f22, i: 0x7c9a35 }, [(rnd(i + 40) - 0.5) * 0.021, 0.0185 + rnd(i + 80) * 0.0035, (rnd(i + 120) - 0.5) * 0.135], [rnd(i) * 3, rnd(i + 7) * 3, rnd(i + 3) * 3], 0.3, { bit: true });
    },
    // a paper boat round the back two thirds of it, pushed back as it is eaten
    paper(c) {
      const wall = (k) => (u, v) => { const s = u, a = -Math.PI / 2 + (v - 0.5) * Math.PI * 1.34, r = 0.0285 + k + 0.004 * u; return [Math.cos(a) * r * (0.94 + 0.12 * u), Math.sin(a) * (0.0252 + k) + 0.0015 * Math.sin(v * 40) * u, -0.078 + s * 0.108]; };
      const n = 26, pos = [], uvs = [], index = [];
      for (const k of [0, 0.0011]) for (let i = 0; i <= 8; i++) for (let j = 0; j <= n; j++) { pos.push(...wall(k)(i / 8, j / n)); uvs.push(j / n * 0.8, i / 8 * 0.9); }
      const w = n + 1, half = 9 * w;
      for (let i = 0; i < 8; i++) for (let j = 0; j < n; j++) { const a = i * w + j; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, half + a, half + a + w, half + a + 1, half + a + 1, half + a + w, half + a + w + 1); }
      c.sheet(pos, uvs, index, PRINT.check, { r: 0.75, g: 0.1 });
    },
    push: [[3, 0.016], [4, 0.02], [5, 0.02]],
    shape: [{ rod: [[0, 0.001, -0.074], [0, 0.001, 0.074]], r: 0.0275 }],
    grips: {
      main: { on: [0, 0.001, -0.024], thumb: [-0.44, 0.55, -0.65], fingers: [-0.42, 0.53, 0.73], thumbL: [0.44, 0.55, -0.65], fingersL: [0.42, 0.53, 0.73], r: 0.0275, over: [0.75, 0.25] },
      give: { on: [0, 0.001, -0.03], thumb: [0, -0.2, 1], fingers: [-0.6, -0.8, 0], thumbL: [0, -0.2, 1], fingersL: [0.6, -0.8, 0], r: 0.0275, over: [0.3, 0.3] },
    },
    mouth: { at: (n) => [0, 0.004, 0.088 - n * 0.0265], pitch: 0.12, yaw: 0.85 }, chunk: [0.045, 0.0415, 0.0265], solid: [[0, 0, -0.08], [0, 0.004, 0.08], 0.029],
  },
  coffee: {
    name: 'Coffee', drink: true, food: 2, energy: 16, sips: 8, warm: true,
    make(c) { paperCup(c); },
    shape: [{ rod: [[0, 0, 0], [0, 0.11, 0]], r: 0.0318, r1: 0.0452 }],
    grips: { main: upright(0.055, 0.0385, { over: [0.95, 0.3] }), give: upright(0.028, 0.0345, { over: [0.95, 0.3] }) },
    mouth: { at: () => [0, 0.1245, 0.0405], pitch: 0.1, tip: [0.42, 1.12] },
  },
  delicup: {
    name: 'Coffee, regular', drink: true, food: 3, energy: 16, sips: 7, warm: true,
    make(c) { paperCup(c, { high: 0.094, top: 0.04, foot: 0.028, logo: 'deli', sleeve: false }); },
    shape: [{ rod: [[0, 0, 0], [0, 0.094, 0]], r: 0.0285, r1: 0.0405 }],
    grips: { main: upright(0.045, 0.0345, { over: [0.95, 0.35] }), give: upright(0.024, 0.031, { over: [0.95, 0.35] }) },
    mouth: { at: () => [0, 0.1085, 0.037], pitch: 0.1, tip: [0.42, 1.12] },
  },
  soda: {
    name: 'Cobalt cola', drink: true, food: 4, energy: 9, sips: 8,
    make(c) {
      const r = 0.0331, h = 0.122;
      c.spin([[0, 0.006], [0.02, 0.0045], [0.0238, 0], [0.026, 0.0008], [r, 0.0095], [r, h - 0.0145], [0.0272, h - 0.0022], [0.0276, h], [0.0262, h + 0.0002], [0.0252, h - 0.005], [0, h - 0.0052]], { ...L.steel, r: 0.3 });
      c.label(PRINT.cola, r + 0.0003, r + 0.0003, 0.0105, h - 0.016, 0, TAU * 0.999, { r: 0.26, m: 0.35 });
      c.add(new THREE.TorusGeometry(0.0068, 0.0013, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 1.3), L.steel, [0, h - 0.0035, 0.004]);
      c.box(0.011, 0.0008, 0.012, { ...L.black, r: 0.9 }, [0, h - 0.0052, 0.0145], null, 0.4);
    },
    shape: [{ rod: [[0, 0.01, 0], [0, 0.112, 0]], r: 0.0331 }],
    grips: { main: upright(0.06, 0.0331, { over: [0.95, 0.4] }), give: upright(0.03, 0.0331, { over: [0.95, 0.4] }) },
    mouth: { at: () => [0, 0.1225, 0.0262], pitch: 0.1, tip: [0.35, 1.25] },
  },
  burger: {
    name: 'Cheeseburger', eat: true, food: 46, bites: 8, warm: true, both: true,
    make(c) {
      const wob = (a, k) => 1 + k * Math.sin(a * 5 + 1) + k * 0.7 * Math.sin(a * 9);
      const disc = (y0, y1, r, look, k = 0.012, n = 10) => c.skin(n, 44, (u, v) => { const a = v * TAU, s = u * Math.PI, e = Math.pow(Math.sin(s), 0.35), y = (y0 + y1) / 2 - Math.cos(s) * (y1 - y0) / 2; const q = r * e * wob(a, k); return [Math.sin(a) * q, y, Math.cos(a) * q]; }, look, { layer: true });
      disc(-0.03, -0.014, 0.0505, { ...L.crust, c: (p) => mix(0xe6c48a, 0xa8682b, (-0.016 - p.y) / 0.01) });
      disc(-0.0155, -0.012, 0.0485, L.ketchup, 0.03);
      disc(-0.0135, 0.0025, 0.0535, { ...L.patty, c: (p) => mix(0x5a3420, 0x2d1810, 0.5 + bump(p.x * 3, p.y * 4, p.z * 3) * 1.6) }, 0.022, 12);
      // the slice of cheese gives at the corners
      c.skin(6, 56, (u, v) => { const a = v * TAU, sq = 0.052 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))), s = u * Math.PI, q = Math.sin(s) ** 0.3 * Math.min(sq, 0.067), droop = Math.max(0, q - 0.05); return [Math.sin(a) * q, 0.0035 - Math.cos(s) * 0.0011 - droop * 0.75, Math.cos(a) * q]; }, L.cheese, { layer: true });
      for (const [x, z] of [[0.02, 0.014], [-0.021, 0.013], [0.001, -0.022]]) c.spin([[0, 0.0045], [0.0262, 0.0045], [0.0272, 0.0065], [0.0262, 0.0086], [0, 0.0086]], L.tomato, [x, 0, z], null, { layer: true });
      c.skin(8, 90, (u, v) => { const a = v * TAU, s = u * Math.PI, q = Math.sin(s) ** 0.4 * (0.055 + 0.0045 * Math.sin(a * 13)), y = 0.0102 - Math.cos(s) * 0.0009 + (q / 0.055) ** 3 * 0.0032 * Math.sin(a * 17 + Math.sin(a * 5) * 2); return [Math.sin(a) * q, y, Math.cos(a) * q]; }, { ...L.leaf, c: (p) => mix(0x9cc65a, 0x4f8d26, (Math.hypot(p.x, p.z) - 0.035) * 45) }, { layer: true });
      c.skin(18, 48, (u, v) => { const a = v * TAU, s = u * Math.PI, e = u < 0.5 ? Math.sin(s) ** 0.4 : Math.sin(s) ** 0.72, y = u < 0.5 ? 0.0128 + (1 - Math.cos(s)) * 0.004 : 0.0168 + -Math.cos(s) * 0.0265; const q = 0.053 * e; return [Math.sin(a) * q, y, Math.cos(a) * q]; }, { ...L.crust, r: 0.36, c: (p) => mix(0xe8c98f, 0xa85f22, (p.y - 0.016) / 0.012 + bump(p.x, p.y, p.z) * 0.25) }, { layer: true });
      seeds(c, 46, (i) => { const a = i * 2.4, q = 0.046 * Math.sqrt((i + 0.6) / 46), y = 0.0168 + 0.0265 * Math.sqrt(Math.max(0, 1 - (q / 0.053) ** 2.6)); return { p: [Math.sin(a) * q, y, Math.cos(a) * q] }; });
    },
    paper(c) {
      const n = 40, rows = 7, pos = [], uvs = [], index = [];
      for (const k of [0, 0.001]) for (let i = 0; i <= rows; i++) for (let j = 0; j <= n; j++) {
        const u = i / rows, a = Math.PI + (j / n - 0.5) * Math.PI * 1.5, crease = 0.0016 * Math.sin(j * 2.1) * u + 0.001 * Math.sin(j * 5.3 + i), y = -0.032 + u * (0.045 + 0.007 * Math.sin(j * 0.8)), r = u < 0.15 ? 0.05 * (u / 0.15) : 0.0565 + crease + k;
        pos.push(Math.sin(a) * r, y - k, Math.cos(a) * r); uvs.push(j / n, u);
      }
      const w = n + 1, half = (rows + 1) * w;
      for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = i * w + j; index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1, half + a, half + a + 1, half + a + w, half + a + 1, half + a + w + 1, half + a + w); }
      c.sheet(pos, uvs, index, PRINT.burger, { r: 0.7, g: 0.1 });
    },
    shape: [{ rod: [[0, -0.012, 0], [0, 0.02, 0]], r: 0.0525 }, { box: [0, 0.004, 0], half: [0.03, 0.036, 0.03], r: 0.012 }],
    grips: {
      main: { on: [0.024, 0.002, -0.012], thumb: [0, -0.35, 0.94], fingers: [-0.75, 0.6, 0.22], r: 0.034, along: 0.062, over: [0.2, 0.2], loose: 0.8 },
      other: { on: [-0.024, 0.002, -0.012], thumb: [0, -0.35, 0.94], fingers: [0.75, 0.6, 0.22], r: 0.034, along: 0.062, over: [0.2, 0.2], loose: 0.8 },
      give: { on: [0, 0, -0.01], thumb: [0, 0, 1], fingers: [-0.9, -0.42, 0], thumbL: [0, 0, 1], fingersL: [0.9, -0.42, 0], r: 0.05, over: [0.2, 0.2] },
    },
    mouth: { at: (n) => { const [x, z] = [[0, 0.054], [0.017, 0.043], [-0.017, 0.041], [0, 0.026], [0.024, 0.017], [-0.024, 0.015], [0, 0.002], [0, -0.016]][n] || [0, -0.02]; return [x, 0.002, z]; }, pitch: 0.1 }, chunk: [0.0285, 0.0195, 0.021], tall: 0.3, solid: [[0, -0.02, 0], [0, 0.02, 0], 0.0585],
  },
  pizza: {
    name: 'Slice', eat: true, food: 30, bites: 7, warm: true,
    make(c) {
      // folded down the middle, the way it is done, tip toward the mouth
      const long = 0.195, fold = 0.5;
      const lay = (x, y, z) => { const a = Math.abs(x) , drop = 0.028 * Math.max(0, z / long) ** 2; return [Math.sign(x) * a * Math.cos(fold), y + a * Math.sin(fold) - drop, z]; };
      const half = (z) => 0.066 * Math.max(0.02, 1 - z / long);
      const slab = (y0, y1, look, k = 1, from = -0.004, to = 0.992) => c.skin(40, 36, (u, v) => {
        const a = v * TAU, e = Math.min(1, Math.sin(Math.min(u, 1 - u) * Math.PI * 6 > Math.PI / 2 ? Math.PI / 2 : Math.min(u, 1 - u) * Math.PI * 6)), z = long * (from + (to - from) * u), x = Math.max(-1, Math.min(1, Math.cos(a) * 1.25)) * half(z) * k * (0.6 + 0.4 * e), y = (y0 + y1) / 2 + Math.max(-1, Math.min(1, Math.sin(a) * 1.6)) * (y1 - y0) / 2 * e;
        return lay(x, y + 0.0006 * bump(x * 4, 1, z * 3), z);
      }, look);
      slab(-0.004, 0.0004, { ...L.bread, c: (p) => mix(0xd9a55c, 0x7d4a1c, 0.45 + bump(p.x * 2, 1, p.z * 2) * 1.2) });
      slab(0.0002, 0.0018, L.ketchup, 0.965, 0.03, 0.965);
      slab(0.0014, 0.0038, { ...L.cheese, r: 0.3, g: 0.4, i: 0xf4dc94, c: (p) => mix(0xf3cf74, 0xc8702a, 0.3 + bump(p.x * 2.4, 2, p.z * 2.4) * 1.5) }, 0.93, 0.035, 0.95);
      for (const [x, z, r] of [[-0.027, 0.04, 0.0135], [0.029, 0.052, 0.0135], [-0.02, 0.088, 0.013], [0.018, 0.105, 0.0125], [-0.001, 0.143, 0.011]]) {
        const g = new THREE.SphereGeometry(r, 18, 10).scale(1, 0.11, 1); const q = lay(x, 0.0046, z);
        c.add(g, { ...L.sausage, c: (p) => mix(0xa63420, 0x7c1f12, Math.hypot(p.x - q[0], p.z - q[2]) / r) }, q, [0, 0, Math.sign(x) * fold]);
      }
      c.tube([[-0.0585, 0.0335, -0.004], [-0.036, 0.0205, -0.0085], [-0.012, 0.0065, -0.0105], [0, 0.0015, -0.011], [0.012, 0.0065, -0.0105], [0.036, 0.0205, -0.0085], [0.0585, 0.0335, -0.004]], 0.0105, { ...L.crust, c: (p) => mix(0xd8a054, 0x5d3212, 0.42 + bump(p.x * 1.6, p.y * 2, p.z * 2) * 1.4) }, null, 14);
    },
    shape: [{ rod: [[0, 0.004, -0.012], [0, -0.002, 0.06]], r: 0.0115 }, { rod: [[0, 0, -0.01], [0.055, 0.032, -0.003]], r: 0.0105 }, { rod: [[0, 0, -0.01], [-0.055, 0.032, -0.003]], r: 0.0105 }],
    grips: {
      main: { on: [0, 0.006, 0.004], thumb: [-0.44, 0.55, -0.65], fingers: [-0.42, 0.53, 0.73], thumbL: [0.44, 0.55, -0.65], fingersL: [0.42, 0.53, 0.73], r: 0.02, over: [0.7, 0.35] },
      give: { on: [0, 0.004, -0.004], thumb: [0, 0, 1], fingers: [-0.85, -0.5, 0], thumbL: [0, 0, 1], fingersL: [0.85, -0.5, 0], r: 0.022, over: [0.3, 0.3] },
    },
    mouth: { at: (n) => [0, -0.021 + n * 0.0043, 0.19 - n * 0.029], pitch: 0.06, yaw: 0.7 }, chunk: [0.04, 0.0345, 0.029],
  },
  doughnut: {
    name: 'Doughnut', eat: true, food: 14, energy: 8, bites: 6,
    make(c) {
      c.add(new THREE.TorusGeometry(0.0275, 0.0168, 22, 48).rotateX(Math.PI / 2).scale(1, 0.92, 1), { ...L.crust, c: (p) => mix(0xb9762f, 0xecca8f, 1 - Math.abs(p.y) / 0.0045), g: 0.25, i: 0xf7d793 });
      c.skin(16, 60, (u, v) => { const a = v * TAU, b = -0.25 + u * (Math.PI + 0.5) + (u < 0.1 || u > 0.9 ? 0.12 * Math.sin(a * 7) : 0), r = 0.0275 + Math.cos(b) * 0.0176, y = Math.sin(b) * 0.0172; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, { c: 0xf08fb4, r: 0.18, g: 0.03, i: 0xf5b5cd });
      for (let i = 0; i < 60; i++) { const a = rnd(i) * TAU, b = 0.5 + rnd(i + 60) * 2.1, r = 0.0275 + Math.cos(b) * 0.0182, y = Math.sin(b) * 0.0178; c.add(new THREE.CapsuleGeometry(0.0008, 0.0038, 3, 6), { c: [0xffffff, 0xffd23f, 0x3aa7e0, 0xe0413a, 0x58b947][i % 5], r: 0.3, i: 0xffffff }, [Math.sin(a) * r, y, Math.cos(a) * r], [Math.PI / 2, rnd(i + 9) * TAU, 0], { bit: true }); }
    },
    shape: [{ box: [0, 0, 0], half: [0.03, 0.004, 0.03], r: 0.0135 }],
    grips: { main: { on: [0, 0, -0.022], thumb: [0, 0.35, 0.94], fingers: [-0.86, 0.45, 0.1], thumbL: [0, 0.35, 0.94], fingersL: [0.86, 0.45, 0.1], r: 0.017, over: [0.55, 0.45] }, give: { on: [0, 0, -0.022], thumb: [0, 0, 1], fingers: [-1, 0, 0], thumbL: [0, 0, 1], fingersL: [1, 0, 0], r: 0.017, over: [0.5, 0.4] } },
    mouth: { at: (n) => { const [x, z] = [[0, 0.044], [0.019, 0.031], [-0.02, 0.029], [0.03, 0.006], [-0.03, 0.004], [0, -0.018]][n] || [0, -0.02]; return [x, 0, z]; }, pitch: 0.1 }, chunk: [0.028, 0.0205, 0.019],
  },
  sandwich: {
    name: 'Sandwich', eat: true, food: 36, bites: 7,
    make(c) {
      const layer = (y, h, w, look, ruff = 0) => c.skin(30, 40, (u, v) => { const s = u * 2 - 1, e = Math.pow(Math.max(0, 1 - Math.abs(s) ** 9), 0.5), a = v * TAU, cx = Math.max(-1, Math.min(1, Math.cos(a) * 1.35)), cy = Math.max(-1, Math.min(1, Math.sin(a) * 1.35)), z = s * 0.066; return [cx * (w + ruff * Math.sin(z * 260 + cx * 4)) * e, y + cy * h * (0.4 + 0.6 * e) + ruff * 0.5 * Math.sin(z * 330 + cx * 9), z * (1 + ruff)]; }, look, { layer: true });
      layer(-0.0195, 0.0085, 0.034, { ...L.crust, c: (p) => mix(0xefd9ab, 0x9d5f26, Math.max((-0.019 - p.y) / 0.007, (Math.abs(p.x) - 0.031) / 0.002)) });
      layer(0.0205, 0.0095, 0.034, { ...L.crust, c: (p) => mix(0xefd9ab, 0x9d5f26, Math.max((p.y - 0.021) / 0.007, (Math.abs(p.x) - 0.031) / 0.002)) });
      for (let i = 0; i < 6; i++) layer(-0.0098 + i * 0.0021, 0.0013, 0.0345 + rnd(i) * 0.003, { c: i % 2 ? 0xc9736a : 0xb95d55, r: 0.4, g: 0.3, i: 0xc9736a, h: 0.1 }, 0.0016);
      layer(0.0035, 0.0012, 0.035, L.cheese, 0.0005); layer(0.0062, 0.0013, 0.036, L.leaf, 0.003); layer(0.0092, 0.002, 0.0325, L.tomato, 0.0004);
    },
    paper(c) {
      const n = 32, rows = 8, pos = [], uvs = [], index = [];
      for (const k of [0, 0.001]) for (let i = 0; i <= rows; i++) for (let j = 0; j <= n; j++) { const u = i / rows, a = j / n * TAU, x = Math.max(-1, Math.min(1, Math.cos(a) * 1.3)), y = Math.max(-1, Math.min(1, Math.sin(a) * 1.3)), z = -0.072 + u * (0.078 + 0.006 * Math.sin(j * 1.7)); pos.push(x * (0.0375 + k + 0.001 * Math.sin(j * 3 + i)), y * (0.0325 + k + 0.001 * Math.sin(j * 5 + i * 2)), z); uvs.push(0.02, 0.02); }
      const w = n + 1, half = (rows + 1) * w;
      for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = i * w + j; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, half + a, half + a + w, half + a + 1, half + a + 1, half + a + w, half + a + w + 1); }
      c.sheet(pos, uvs, index, null, { c: 0xf6f3ea, r: 0.7, g: 0.25 });
    },
    push: [[3, 0.02], [4, 0.02], [5, 0.02]],
    shape: [{ box: [0, 0, -0.01], half: [0.028, 0.023, 0.05], r: 0.0095 }],
    grips: {
      main: { on: [0, 0, -0.032], thumb: [-0.44, 0.55, -0.65], fingers: [-0.42, 0.53, 0.73], thumbL: [0.44, 0.55, -0.65], fingersL: [0.42, 0.53, 0.73], r: 0.034, along: 0.066, over: [0.7, 0.1] },
      give: { on: [0, 0, -0.03], thumb: [0, 0, 1], fingers: [-0.8, -0.6, 0], thumbL: [0, 0, 1], fingersL: [0.8, -0.6, 0], r: 0.035, over: [0.3, 0.3] },
    },
    mouth: { at: (n) => [[0, 0.008, -0.008, 0, 0.006, -0.006, 0][n] || 0, 0, 0.068 - n * 0.0185], pitch: 0.12, yaw: 0.75 }, chunk: [0.048, 0.0445, 0.0185], tall: 0.5,
  },
  apple: {
    name: 'Apple', eat: true, food: 10, energy: 4, bites: 7,
    make(c) {
      c.skin(24, 40, (u, v) => { const s = u * Math.PI, a = v * TAU, r = 0.0375 * Math.sin(s) ** 0.82 * (1 + 0.025 * Math.sin(a * 5) * u), y = -Math.cos(s) * 0.0345 + 0.0085 * Math.exp(-((r / 0.012) ** 2)) * (u < 0.5 ? 1 : -1.25); return [Math.sin(a) * r, y, Math.cos(a) * r]; }, { r: 0.2, g: 0.12, i: 0xf7eaa8, h: 0.08, c: (p) => mix(mix(0xb11d22, 0xd9a441, Math.max(0, 0.32 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 1 + 1) - Math.abs(p.y) * 9)), 0x7a8f33, Math.max(0, 1 - Math.hypot(p.x, p.z) / 0.011) * (p.y > 0 ? 1 : 0.4)) });
      c.tube([[0, 0.02, 0], [0.001, 0.03, 0], [0.004, 0.038, 0.001]], 0.0012, { c: 0x4c3820, r: 0.8, i: 0x4c3820 }, { bit: true });
    },
    shape: [{ rod: [[0, -0.004, 0], [0, 0.004, 0]], r: 0.0355 }],
    grips: { main: { on: [0, 0, 0], thumb: [0.1, 0.72, 0.68], fingers: [-0.55, 0.2, -0.8], thumbL: [-0.1, 0.72, 0.68], fingersL: [0.55, 0.2, -0.8], r: 0.0355, over: [0.6, 0.35] }, give: { on: [0, 0, 0], thumb: [0, 0, 1], fingers: [-1, -0.2, 0], thumbL: [0, 0, 1], fingersL: [1, -0.2, 0], r: 0.0355, over: [0.5, 0.35] } },
    mouth: { at: (n) => { const a = [0, 0.75, -0.75, 0.35, -0.4, 1.2, -1.2][n] || 0, y = [0, 0.004, 0.002, -0.014, 0.015, 0, 0][n] || 0; return [Math.sin(a) * 0.036, y, Math.cos(a) * 0.036]; }, pitch: 0.05, turn: (n) => [0, 0.75, -0.75, 0.35, -0.4, 1.2, -1.2][n] || 0 }, chunk: [0.0215, 0.0135, 0.014], solid: [[0, -0.003, 0], [0, 0.002, 0], 0.0372],
  },

  taco: {
    name: 'Taco', eat: true, food: 16, bites: 5, warm: true,
    make(c) {
      // a soft shell folded up either side of what is in it, its length to the mouth
      c.skin(30, 40, (u, v) => {
        const s = u * 2 - 1, e = Math.sqrt(Math.max(0, 1 - s ** 6)), high = 0.05 * Math.sqrt(Math.max(0.02, 1 - s * s)), a = v < 0.5 ? v * 2 : 2 - v * 2, out = v < 0.5 ? 0.0016 : -0.0016;
        const k = a * 2 - 1, x = (0.021 * Math.sign(k) * Math.min(1, Math.abs(k) * 1.7) + out * Math.sign(k)) * (0.75 + 0.25 * e), y = Math.max(-0.018, -0.018 + (Math.abs(k) - 0.32) / 0.68 * high) - (Math.abs(k) < 0.35 ? out : 0);
        return [x, y, s * 0.066];
      }, { ...L.bread, c: (p) => mix(0xe8c98c, 0x9a6428, 0.25 + bump(p.x, p.y * 2, p.z * 2) * 1.5) });
      for (let i = 0; i < 70; i++) { const z = (rnd(i) - 0.5) * 0.112, up = 0.032 * Math.sqrt(Math.max(0, 1 - (z / 0.066) ** 2)), l = [L.patty, L.leaf, L.onion, L.tomato][i % 5 > 3 ? 0 : i % 4]; c.box(0.007 + rnd(i + 3) * 0.006, 0.004, 0.008 + rnd(i + 5) * 0.007, l, [(rnd(i + 9) - 0.5) * 0.026, -0.012 + rnd(i + 11) * up, z], [rnd(i) * 3, rnd(i + 1) * 3, rnd(i + 2) * 3], 0.3); }
    },
    shape: [{ rod: [[0, -0.002, -0.05], [0, -0.002, 0.05]], r: 0.0225 }],
    grips: {
      main: { on: [0, 0.002, -0.02], thumb: [-0.44, 0.55, -0.65], fingers: [-0.42, 0.53, 0.73], thumbL: [0.44, 0.55, -0.65], fingersL: [0.42, 0.53, 0.73], r: 0.024, over: [0.7, 0.3] },
      give: { on: [0, 0, -0.02], thumb: [0, -0.2, 1], fingers: [-0.6, -0.8, 0], thumbL: [0, -0.2, 1], fingersL: [0.6, -0.8, 0], r: 0.024, over: [0.3, 0.3] },
    },
    mouth: { at: (n) => [0, 0.006, 0.062 - n * 0.025], pitch: 0.1, yaw: 0.8 }, chunk: [0.045, 0.0415, 0.0245],
  },
  wrap: {
    name: 'Chicken wrap', eat: true, food: 48, bites: 7, warm: true,
    make(c) {
      c.skin(34, 34, (u, v) => { const s = u * 2 - 1, e = Math.pow(Math.max(0, 1 - Math.abs(s) ** 14), 0.5), a = v * TAU, r = 0.0265 * e * (1 + 0.05 * Math.cos(a * 2 + 0.6)) + (v > 0.47 && v < 0.53 ? 0.0014 : 0); return [Math.cos(a) * r, Math.sin(a) * r, s * 0.086]; }, { ...L.bread, c: (p) => mix(0xecd3a0, 0x8f5a26, 0.22 + bump(p.x * 1.5, p.y * 1.5, p.z * 1.7) * 1.7) });
      for (const [x, y, r, l] of [[0.006, 0.004, 0.0105, { ...L.patty, i: 0xc99a62 }], [-0.0085, 0.003, 0.0085, L.leaf], [0.002, -0.0105, 0.0075, L.tomato], [-0.004, 0.0125, 0.0055, { ...L.onion, i: 0xf6f0e0 }]]) c.tube([[x, y, -0.074], [x * 1.1, y, 0], [x, y * 1.1, 0.079]], r, { ...l, h: 0 }, null, 10);
    },
    paper(c) {
      const n = 30, rows = 8, pos = [], uvs = [], index = [];
      for (const k of [0, 0.0009]) for (let i = 0; i <= rows; i++) for (let j = 0; j <= n; j++) { const u = i / rows, a = j / n * TAU, r = (0.0278 + k + 0.0012 * Math.sin(j * 2.3 + i * 1.3)) * (i ? 1 : 0.3); pos.push(Math.cos(a) * r, Math.sin(a) * r, -0.09 + u * (0.1 + 0.008 * Math.sin(j * 1.9))); uvs.push(0.02, 0.02); }
      const w = n + 1, half = (rows + 1) * w;
      for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = i * w + j; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w, half + a, half + a + w, half + a + 1, half + a + 1, half + a + w, half + a + w + 1); }
      c.sheet(pos, uvs, index, null, { c: 0xc9ccd0, r: 0.3, m: 0.9, g: 0.3 });
    },
    push: [[3, 0.018], [4, 0.02], [5, 0.02]],
    shape: [{ rod: [[0, 0, -0.08], [0, 0, 0.075]], r: 0.0272 }],
    grips: {
      main: { on: [0, 0, -0.034], thumb: [-0.44, 0.55, -0.65], fingers: [-0.42, 0.53, 0.73], thumbL: [0.44, 0.55, -0.65], fingersL: [0.42, 0.53, 0.73], r: 0.0275, over: [0.75, 0.25] },
      give: { on: [0, 0, -0.036], thumb: [0, -0.2, 1], fingers: [-0.6, -0.8, 0], thumbL: [0, -0.2, 1], fingersL: [0.6, -0.8, 0], r: 0.0275, over: [0.3, 0.3] },
    },
    mouth: { at: (n) => [0, 0.002, 0.084 - n * 0.0235], pitch: 0.12, yaw: 0.8 }, chunk: [0.045, 0.0415, 0.0235], solid: [[0, 0, -0.08], [0, 0, 0.09], 0.0285],
  },
  energy: {
    name: 'Energy drink', drink: true, food: 2, energy: 28, sips: 6,
    make(c) {
      const r = 0.0265, h = 0.134;
      c.spin([[0, 0.006], [0.016, 0.0045], [0.0195, 0], [0.0215, 0.0008], [r, 0.0085], [r, h - 0.013], [0.0232, h - 0.002], [0.0236, h], [0.0222, h + 0.0002], [0.0214, h - 0.0045], [0, h - 0.0047]], { ...L.steel, r: 0.3 });
      c.label(PRINT.juice, r + 0.0003, r + 0.0003, 0.0095, h - 0.0145, 0, TAU * 0.999, { r: 0.26, m: 0.4 });
      c.box(0.0095, 0.0008, 0.0105, { ...L.black, r: 0.9 }, [0, h - 0.0046, 0.0122], null, 0.4);
    },
    shape: [{ rod: [[0, 0.01, 0], [0, 0.124, 0]], r: 0.0265 }],
    grips: { main: upright(0.062, 0.0265, { over: [0.95, 0.5] }), give: upright(0.03, 0.0265, { over: [0.95, 0.5] }) },
    mouth: { at: () => [0, 0.1345, 0.0222], pitch: 0.1, tip: [0.35, 1.25] },
  },
  // the squeeze bottle on every cart
  sauce: {
    name: 'Mustard',
    make(c) { c.spin([[0, 0], [0.024, 0], [0.0255, 0.003], [0.0255, 0.105], [0.022, 0.118], [0.0155, 0.122], [0.0155, 0.128], [0.009, 0.136], [0.0028, 0.168], [0.0018, 0.17], [0, 0.17]], { c: 0xe8b414, r: 0.4, i: 0xe8b414 }); },
    shape: [{ rod: [[0, 0.02, 0], [0, 0.1, 0]], r: 0.0255 }],
    grips: { main: upright(0.06, 0.0255, { over: [0.95, 0.5] }) },
  },

  // ---- to pay with ----
  cash: {
    name: 'Cash',
    make(c) {
      for (const [k, s] of [[0, 1], [0.0006, -1]]) {
        const n = 10, pos = [], uvs = [], index = [];
        for (let i = 0; i <= n; i++) for (const j of [0, 1]) { const x = (i / n - 0.5) * 0.156; pos.push(x * s, k * s + 0.004 * Math.cos(x * 26) + (s > 0 ? 0.0006 : 0), (j - 0.5) * -0.066); uvs.push(i / n, j); }
        for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
        c.sheet(pos, uvs, index, PRINT.bill, { r: 0.8 });
      }
    },
    shape: [{ box: [0, 0.003, 0], half: [0.078, 0.0012, 0.033] }],
    grips: { main: { on: [0.056, 0.003, 0.006], thumb: [-0.5, 0.86, 0], fingers: [-0.86, -0.5, 0.1], thumbL: [0.5, 0.86, 0], fingersL: [-0.86, -0.5, 0.1], r: 0.002, along: 0.112, over: [0.75, 0.8], loose: 0.55 }, give: { on: [-0.056, 0.003, 0.006], thumb: [0.5, 0.86, 0], fingers: [0.86, -0.5, 0.1], r: 0.002, along: 0.112, over: [0.75, 0.8], loose: 0.55 } },
  },
  card: {
    name: 'Card',
    make(c) {
      c.box(0.0856, 0.0009, 0.054, { c: 0x0b2346, r: 0.35, i: 0x0b2346 }, null, null, 0.4);
      c.sheet([-0.0425, 0.0006, 0.0267, 0.0425, 0.0006, 0.0267, -0.0425, 0.0006, -0.0267, 0.0425, 0.0006, -0.0267], [0, 0, 1, 0, 0, 1, 1, 1], [0, 1, 2, 2, 1, 3], PRINT.card, { r: 0.3 });
    },
    shape: [{ box: [0, 0, 0], half: [0.0425, 0.0008, 0.0267] }],
    grips: { main: { on: [0.03, 0, 0.004], thumb: [-0.5, 0.86, 0], fingers: [-0.86, -0.5, 0.1], thumbL: [0.5, 0.86, 0], fingersL: [-0.86, -0.5, 0.1], r: 0.002, along: 0.112, over: [0.75, 0.8], loose: 0.55 } },
  },
};

// what it is once it is done with, for the bin
KINDS.wrapper = {
  name: 'Wrapper', litter: true,
  make(c) { c.skin(16, 22, (u, v) => { const s = u * Math.PI, a = v * TAU, r = 0.024 * (1 + 0.16 * Math.sin(a * 5 + u * 9) + 0.12 * Math.sin(a * 9 - u * 17) + 0.1 * Math.sin(u * 31 + a * 3)); return [Math.sin(a) * Math.sin(s) * r, -Math.cos(s) * r * 0.85, Math.cos(a) * Math.sin(s) * r]; }, { c: (p) => (bump(p.x * 5, p.y * 5, p.z * 5) > 0.1 ? 0xd6554c : 0xf4efe6), r: 0.75, i: 0xf4efe6 }); },
  shape: [{ rod: [[0, 0, 0], [0, 0.001, 0]], r: 0.0225 }],
  grips: { main: { on: [0, 0, 0], thumb: [0, 0.5, 0.86], fingers: [-0.7, -0.5, -0.4], thumbL: [0, 0.5, 0.86], fingersL: [0.7, -0.5, -0.4], r: 0.0225, over: [0.7, 0.6] } },
};

// ---- one of them ----

let shared = null;
const made = new Map();
export const addKinds = (more) => Object.assign(KINDS, more);

export class Item {
  constructor(kind) {
    const spec = KINDS[kind];
    if (!shared) { setSheet(print()); shared = clay(); }
    Object.assign(this, { kind, spec, shape: spec.shape, grips: spec.grips, taken: 0, owner: null, settling: 1, t: Math.random() * 9 });
    if (!made.has(kind)) {
      const c = new Clay();
      spec.make(c);
      const parts = { body: c.build() };
      if (spec.paper) { const w = new Clay(); spec.paper(w); parts.paper = w.build(); }
      made.set(kind, parts);
    }
    const parts = made.get(kind);
    this.object = new THREE.Group();
    this.object.userData.item = this;
    this.mesh = new THREE.Mesh(parts.body, spec.eat ? clay(spec.tall, spec.solid) : shared);
    this.object.add(this.mesh);
    if (parts.paper) { this.paper = new THREE.Mesh(parts.paper, shared); this.object.add(this.paper); }
    for (const mesh of this.object.children) { mesh.castShadow = mesh.receiveShadow = true; }
    this.slide = 0;
  }

  get done() { return this.taken >= (this.spec.bites || this.spec.sips || 1); }
  get share() { return this.taken / (this.spec.bites || this.spec.sips || 1); }

  // teeth close at this place in the world: what was past them has gone
  bite(world, ahead) {
    const { bites, count } = this.mesh.material.userData, [r, off] = this.spec.chunk;
    if (this.taken < BITES) {
      const at = this.object.worldToLocal(world.clone());
      const way = ahead.clone().transformDirection(this.object.matrixWorld.clone().invert());
      // the round of it is centred well back in the mouth
      at.addScaledVector(way, -off);
      bites[this.taken].set(at.x, at.y, at.z, r);
      count.value = this.taken + 1;
    }
    // the shadow would still be that of the whole of it
    this.mesh.castShadow = false;
    this.taken++;
    const push = this.spec.push?.find(([n]) => n === this.taken);
    if (push && this.paper) this.slide += push[1];
    return this.done;
  }

  sip() { this.taken++; return this.done; }

  tick(dt) {
    this.t += dt;
    if (this.paper && this.slide) this.paper.position.z += (-this.slide - this.paper.position.z) * (1 - Math.exp(-dt * 7));
  }

  // where it stands when it is at the lips: `n` bites in, tipped by `tip`
  atLips(mouth, tip = 0, back = 0, side = 'R') {
    const spec = this.spec.mouth, at = V(...spec.at(this.taken));
    // its z runs into the mouth, against the way the face looks
    const into = mouth.ahead.clone().negate(), up = mouth.up.clone(), straight = into.clone();
    // long things come in from the side of the hand that has them
    if (spec.yaw) into.applyAxisAngle(up, -spec.yaw * (side === 'R' ? 1 : -1));
    const across = V().crossVectors(up, into).normalize();
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, V().crossVectors(into, across), into));
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (spec.pitch || 0) + tip));
    if (spec.turn) turn.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -spec.turn(this.taken)));
    const place = mouth.at.clone().addScaledVector(straight, -back).sub(at.applyQuaternion(turn));
    return new THREE.Matrix4().compose(place, turn, V(1, 1, 1));
  }

  dispose() {
    this.object.removeFromParent();
    if (this.mesh.material !== shared) this.mesh.material.dispose();
  }
}
