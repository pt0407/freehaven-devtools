// What the jobs are done with, made to its real size like everything he holds
// (acts/clay.js): shop, kitchen, café, garage, clinic, office and classroom.
import * as THREE from 'three';
import { addKinds, addPrint, PRINT } from '../acts/items.js';
import { LOOKS } from '../acts/clay.js';

export const L = LOOKS, PI = Math.PI, TAU = PI * 2;
const look = (c, r = 0.5, m = 0, g = 0) => ({ c, r, m, g, i: typeof c === 'function' ? 0xffffff : c });
export const STEEL = look(0xbfc3c7, 0.26, 1, 0.04), BRUSHED = look(0xa9adb1, 0.38, 1, 0.08), DARK = look(0x17181b, 0.42), RUBBER = look(0x1b1c1e, 0.82, 0, 0.2), CHROME = look(0xe2e4e6, 0.1, 1), CREAM = look(0xe7e2d5, 0.55, 0, 0.04), WHITE = look(0xf0f0ee, 0.35), WOOD = look(0x9a6a3e, 0.55, 0, 0.35), COPPER = look(0xb06a3a, 0.35, 1), BRASS = look(0xc9a24b, 0.28, 1);
export { look, addKinds, addPrint, PRINT };
const mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));

// the front of a box, printed; `yaw` 0 looks at him
export function face(c, id, w, h, at, yaw = 0, more = {}) {
  const s = Math.sin(yaw), k = Math.cos(yaw), p = (x, y) => [at[0] + x * k, at[1] + y, at[2] - x * s];
  c.sheet([...p(-w / 2, -h / 2), ...p(w / 2, -h / 2), ...p(-w / 2, h / 2), ...p(w / 2, h / 2)], [0, 0, 1, 0, 0, 1, 1, 1], [0, 1, 2, 2, 1, 3], PRINT[id], { r: 0.5, ...more });
}
export function top(c, id, w, d, at, more = {}) {
  c.sheet([at[0] - w / 2, at[1], at[2] + d / 2, at[0] + w / 2, at[1], at[2] + d / 2, at[0] - w / 2, at[1], at[2] - d / 2, at[0] + w / 2, at[1], at[2] - d / 2], [0, 0, 1, 0, 0, 1, 1, 1], [0, 1, 2, 2, 1, 3], PRINT[id], { r: 0.6, ...more });
}
const box = (hx, hy, hz) => [{ box: [0, hy, 0], half: [hx, hy, hz] }];
const can = (r, h) => [{ rod: [[0, r * 0.3, 0], [0, h - r * 0.3, 0]], r }];

// ---- what is printed on them ----

const bars = (g, x, y, w, h) => { g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.fillStyle = '#111'; let at = x + w * 0.08, n = 7; while (at < x + w * 0.92) { n = (n * 31 + 17) % 97; const wide = 1 + n % 4; if (n % 5 > 1) g.fillRect(at, y + h * 0.1, wide, h * 0.76); at += wide + 1; } };
const pack = (id, at, a, b, name, line, art, ink = '#fff') => addPrint(id, at, a, (g, w, h, say) => {
  const k = g.createLinearGradient(0, 0, w * 0.4, h); k.addColorStop(0, a); k.addColorStop(1, b); g.fillStyle = k; g.fillRect(0, 0, w, h);
  art(g, w, h);
  say(name, w / 2, h * 0.17, h * 0.13, ink, '900 {}px "Arial Rounded MT Bold", Arial', w * 0.88);
  say(line, w / 2, h * 0.285, h * 0.055, ink, '600 {}px Arial', w * 0.84);
  say('NET WT 14 OZ (397 g)', w / 2, h * 0.955, h * 0.034, ink, '600 {}px Arial', w * 0.6);
});
const rings = (colour, n = 13) => (g, w, h) => { for (let i = 0; i < n; i++) { const x = w * (0.2 + (i * 0.37) % 0.62), y = h * (0.46 + (i * 0.23) % 0.4), r = h * 0.055; g.strokeStyle = colour; g.lineWidth = r * 0.75; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x - 1, y - 1, r * 1.05, 3.4, 5); g.stroke(); } };
pack('cereal', [1030, 6, 240, 354], '#e9a21a', '#c8541a', 'HONEY LOOPS', 'toasted oat rings', (g, w, h) => { g.fillStyle = '#fff6e0'; g.beginPath(); g.ellipse(w / 2, h * 0.76, w * 0.42, h * 0.15, 0, 0, PI); g.fill(); rings('#b8741c')(g, w, h); });
pack('pasta', [1276, 6, 160, 354], '#1c4a8c', '#0f2f63', 'BELLINI', 'penne rigate no. 41', (g, w, h) => { for (let i = 0; i < 26; i++) { g.save(); g.translate(w * (0.18 + (i * 0.41) % 0.66), h * (0.42 + (i * 0.27) % 0.46)); g.rotate(i * 1.3); g.fillStyle = i % 2 ? '#e9c46a' : '#d9ab4a'; g.fillRect(-22, -6, 44, 12); g.fillStyle = 'rgba(90,60,10,.35)'; for (let k = -1; k < 2; k++) g.fillRect(-20, k * 4, 40, 1); g.restore(); } });
pack('pizzabox', [1442, 6, 300, 300], '#a8201c', '#6d1212', 'TONY & SON', 'four cheese, stone baked', (g, w, h) => { g.fillStyle = '#d99a3e'; g.beginPath(); g.arc(w / 2, h * 0.64, h * 0.27, 0, TAU); g.fill(); g.fillStyle = '#f0cf72'; g.beginPath(); g.arc(w / 2, h * 0.64, h * 0.235, 0, TAU); g.fill(); for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#e2a93f' : '#fbe7a8'; g.beginPath(); g.arc(w / 2 + Math.cos(i * 2.4) * h * 0.2 * ((i * 7 % 10) / 10), h * 0.64 + Math.sin(i * 2.4) * h * 0.2 * ((i * 7 % 10) / 10), 7 + i % 6, 0, TAU); g.fill(); } });
pack('chips', [1748, 6, 230, 300], '#d8262c', '#8f1218', 'CRUNCHERS', 'sea salt, thick cut', (g, w, h) => { for (let i = 0; i < 9; i++) { g.save(); g.translate(w * (0.25 + (i * 0.31) % 0.52), h * (0.5 + (i * 0.19) % 0.32)); g.rotate(i); g.fillStyle = '#f2c14e'; g.beginPath(); g.ellipse(0, 0, 30, 22, 0, 0, TAU); g.fill(); g.strokeStyle = '#c98a1d'; g.lineWidth = 2; g.stroke(); g.restore(); } });
pack('milk', [1030, 366, 190, 280], '#f4f7fb', '#dfeaf6', 'DAIRY LANE', 'whole milk, half gallon', (g, w, h) => { g.fillStyle = '#2f6fb8'; g.beginPath(); g.moveTo(0, h); g.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.95, w, h * 0.55); g.lineTo(w, h); g.fill(); }, '#1d4f8a');
pack('soup', [1226, 366, 420, 200], '#b3261e', '#7f1712', 'KETTLE & CO.', 'tomato soup', (g, w, h) => { g.fillStyle = '#f7efe0'; g.fillRect(0, h * 0.4, w, h * 0.6); for (const x of [0.25, 0.75]) { g.fillStyle = '#c8371f'; g.beginPath(); g.arc(w * x, h * 0.7, h * 0.2, 0, TAU); g.fill(); g.fillStyle = '#4c7a2c'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(w * x + Math.cos(i * 1.25) * 12, h * 0.52 + Math.sin(i * 1.25) * 5, 12, 4, i * 1.25, 0, TAU); g.fill(); } } });
pack('coffeecan', [1652, 312, 390, 210], '#3a2416', '#1d110a', 'NIGHT SHIFT', 'dark roast, ground', (g, w, h) => { g.fillStyle = '#e8b23a'; g.beginPath(); g.arc(w / 2, h * 0.66, h * 0.17, 0, TAU); g.fill(); g.fillStyle = '#1d110a'; g.beginPath(); g.arc(w / 2 + 16, h * 0.62, h * 0.15, 0, TAU); g.fill(); });
pack('bread', [1226, 572, 320, 150], '#f2c14e', '#e09a2a', 'HEARTHSIDE', 'soft white sandwich bread', (g, w, h) => { g.strokeStyle = 'rgba(160,80,20,.35)'; g.lineWidth = 6; for (let x = 10; x < w; x += 26) { g.beginPath(); g.moveTo(x, h * 0.55); g.lineTo(x - 18, h); g.stroke(); } }, '#7a2d12');
pack('eggs', [1552, 572, 300, 110], '#d9d2c2', '#c4baa5', 'SUNNY HENS', '12 large, cage free', (g, w, h) => { g.fillStyle = '#e9a21a'; g.beginPath(); g.arc(w * 0.1, h * 0.7, h * 0.2, 0, TAU); g.fill(); }, '#5a3a1c');
pack('cola2', [1030, 728, 420, 150], '#1234a8', '#0b1f66', 'FIZZLE COLA', 'two liters', (g, w, h) => { g.fillStyle = '#e9eef8'; g.beginPath(); g.moveTo(0, h * 0.75); g.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 1.05, w, h * 0.66); g.lineTo(w, h * 0.8); g.bezierCurveTo(w * 0.6, h * 1.15, w * 0.3, h * 0.66, 0, h * 0.9); g.fill(); });
pack('soap', [1858, 528, 180, 260], '#2a9d8f', '#17615a', 'BRIGHTLY', 'dish soap, lemon', (g, w, h) => { g.fillStyle = '#f4e04d'; g.beginPath(); g.ellipse(w / 2, h * 0.64, w * 0.22, h * 0.13, -0.4, 0, TAU); g.fill(); });
addPrint('code', [1456, 728, 150, 100], '#fff', (g, w, h) => bars(g, 0, 0, w, h));
addPrint('nutrition', [1612, 690, 130, 190], '#fff', (g, w, h, say) => { g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h - 12); say('Nutrition Facts', w / 2, 20, 15, '#111', '900 {}px Arial', w - 20); g.fillStyle = '#111'; g.fillRect(8, 32, w - 16, 5); for (let i = 0; i < 9; i++) { g.fillRect(12, 48 + i * 15, 40 + (i * 23) % 40, 5); g.fillRect(w - 34, 48 + i * 15, 20, 5); } });

// notes of every value, and what is stamped on a coin
const NOTES = { 1: ['#cfd6c4', '#4a5a48'], 5: ['#d2cfdc', '#54476f'], 10: ['#ddd0b8', '#8a5a2a'], 20: ['#cfdcc4', '#3f6a44'], 50: ['#dccfd4', '#6f3a4e'] };
Object.entries(NOTES).forEach(([n, [back, ink]], i) => addPrint(`note${n}`, [1030 + (i % 3) * 326, 884 + Math.floor(i / 3) * 142, 320, 136], back, (g, w, h, say) => {
  g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(7, 7, w - 14, h - 14); g.lineWidth = 0.8; g.globalAlpha = 0.45; for (let k = 0; k < 34; k++) { g.beginPath(); g.ellipse(w / 2, h / 2, 16 + k * 3.7, 12 + k * 1.5, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = back; g.beginPath(); g.ellipse(w / 2, h / 2, 36, 48, 0, 0, TAU); g.fill(); g.lineWidth = 2; g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(w / 2, h / 2 - 11, 14, 0, TAU); g.fill(); g.beginPath(); g.ellipse(w / 2, h / 2 + 26, 24, 20, 0, PI, TAU); g.fill();
  for (const [x, y] of [[34, 28], [w - 34, 28], [34, h - 28], [w - 34, h - 28]]) say(n, x, y, 30, ink, '800 {}px Georgia, serif'); say('FREEHAVEN RESERVE NOTE', w / 2, 17, 11, ink, '700 {}px Georgia, serif');
}));
for (const [i, n] of [1, 5, 10, 25].entries()) addPrint(`coin${n}`, [1690 + i * 88, 1030, 84, 84], n === 1 ? '#b8703e' : '#c9ccd0', (g, w, h, say) => { const ink = n === 1 ? '#6d3a1a' : '#73777c'; g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, TAU); g.stroke(); say(`${n}¢`, w / 2, h / 2, 34, ink, '900 {}px Arial', w * 0.62); });

// ---- groceries ----

const carton = (id, w, h, d, side) => ({
  make(c) { c.box(w, h, d, look(side, 0.55), [0, h / 2, 0], null, 0.03); face(c, id, w * 0.99, h * 0.99, [0, h / 2, d / 2 + 0.0004]); face(c, id, w * 0.99, h * 0.99, [0, h / 2, -d / 2 - 0.0004], PI); face(c, 'nutrition', Math.min(d * 0.8, 0.08), Math.min(h * 0.55, 0.12), [w / 2 + 0.0004, h * 0.62, 0], PI / 2); face(c, 'code', Math.min(d * 0.8, 0.05), 0.026, [w / 2 + 0.0004, h * 0.16, 0], PI / 2); face(c, 'code', Math.min(d * 0.8, 0.05), 0.026, [-w / 2 - 0.0004, h * 0.16, 0], -PI / 2); },
  shape: box(w / 2, h / 2, d / 2),
});
const tin = (id, r, h, lid = STEEL) => ({
  make(c) { c.spin([[0, 0.002], [r - 0.002, 0.002], [r, 0], [r + 0.0012, 0.002], [r, 0.005], [r - 0.0008, 0.007], [r - 0.0008, h - 0.007], [r, h - 0.005], [r + 0.0012, h - 0.002], [r, h], [r - 0.003, h - 0.003], [0, h - 0.003]], lid); c.label(PRINT[id], r, r, 0.008, h - 0.008, 0, TAU * 0.999, { r: 0.45 }); },
  shape: can(r, h),
});
export const GOODS = {
  cereal: { name: 'Honey Loops', price: 4.99, weight: 1, ...carton('cereal', 0.19, 0.28, 0.06, 0xc8641a) },
  pasta: { name: 'Bellini penne', price: 1.89, weight: 1, ...carton('pasta', 0.088, 0.19, 0.045, 0x143a72) },
  pizzabox: { name: 'Frozen pizza', price: 7.49, weight: 2, ...carton('pizzabox', 0.29, 0.29, 0.038, 0x8a1a18) },
  soup: { name: 'Tomato soup', price: 2.29, weight: 3, ...tin('soup', 0.034, 0.102) },
  coffeecan: { name: 'Night Shift coffee', price: 9.79, weight: 3, ...tin('coffeecan', 0.052, 0.145, look(0xd8a93a, 0.35, 0.6)) },
  milk: {
    name: 'Milk', price: 3.65, weight: 3,
    make(c) {
      const w = 0.096, h = 0.19, s = w / 2, body = look(0xf2f5f8, 0.4);
      c.box(w, h, w, body, [0, h / 2, 0], null, 0.03);
      c.skin(6, 20, (u, v) => { const a = v * TAU, x = Math.max(-1, Math.min(1, Math.cos(a) * 1.5)), z = Math.max(-1, Math.min(1, Math.sin(a) * 1.5)), k = Math.min(1, u * 1.25); return [x * s * 0.985, h - 0.001 + Math.min(u, 0.8) / 0.8 * 0.036 + Math.max(0, u - 0.8) * 0.08, z * s * (1 - k * 0.965)]; }, body);
      c.box(w * 0.98, 0.017, 0.0035, body, [0, h + 0.044, 0], null, 0.2);
      c.rod(0.013, 0.0125, 0.012, look(0x2f6fb8, 0.35), [0, h + 0.022, 0.022], [0.72, 0, 0]);
      for (const yaw of [0, PI]) face(c, 'milk', w * 0.96, h * 0.98, [0, h / 2, (yaw ? -1 : 1) * (s + 0.0005)], yaw);
      face(c, 'code', 0.05, 0.028, [s + 0.0005, 0.03, 0], PI / 2); face(c, 'nutrition', 0.055, 0.08, [s + 0.0005, 0.12, 0], PI / 2);
    },
    shape: box(0.048, 0.118, 0.048),
    grips: { main: { on: [0, 0.12, 0], thumb: [0, 1, 0], fingers: [-0.3, 0, -0.95], thumbL: [0, 1, 0], fingersL: [0.3, 0, -0.95], r: 0.048, over: [0.7, 0.35] } },
  },
  bread: {
    name: 'Sandwich bread', price: 3.49, weight: 0,
    make(c) {
      // slices, brown on top and at the sides, seen through the bag
      const slice = (k) => { const a = k * TAU, x = Math.cos(a), y = Math.sin(a), up = y > 0; return [Math.sign(x) * Math.pow(Math.abs(x), 0.42) * 0.052 * (up ? 1.06 : 1), 0.05 + Math.sign(y) * Math.pow(Math.abs(y), up ? 0.62 : 0.3) * (up ? 0.062 : 0.049)]; };
      c.skin(66, 40, (u, v) => { const n = u * 11, cut = Math.pow(Math.abs(Math.sin(n * PI)), 0.35), end = Math.min(1, Math.min(u, 1 - u) * 26), [z, y] = slice(v), k = (0.965 + 0.035 * cut) * (0.25 + 0.75 * end); return [(u - 0.5) * 0.25, 0.05 + (y - 0.05) * k, z * k]; }, { ...look((p) => mixed(p.y > 0.085 ? 0x9a5a22 : 0xc98d48, 0xe8c78a, Math.max(0, 0.75 - p.y * 7) + 0.25 * Math.sin(p.x * 277)), 0.16), g: 0.25 });
      // the printed band round it, and the gathered end with its clip
      const pos = [], uvs = [], index = [], n = 44; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const [z, y] = slice(0.75 - i / n); pos.push(s * 0.078, 0.05 + (y - 0.05) * 1.022, z * 1.022); uvs.push(s > 0 ? 1 : 0, (i / n * 2) % 1.0001); if (i < n) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      c.sheet(pos, uvs, index, PRINT.bread, { r: 0.2 });
      c.skin(16, 22, (u, v) => { const a = v * TAU, pinch = Math.exp(-(((u - 0.42) / 0.2) ** 2)), r = (0.044 * (1 - u) ** 1.2 + 0.03 * u) * (1 - 0.8 * pinch), f = 1 + 0.14 * Math.sin(a * 6) * (0.4 + u); return [0.122 + u * 0.062, 0.05 + Math.sin(a) * r * f * (1 - 0.45 * u), Math.cos(a) * r * f]; }, look(0xeadfc4, 0.14));
      c.rod(0.0105, 0.0105, 0.004, look(0x2a7fc4, 0.4), [0.149, 0.05, 0], [0, 0, PI / 2]);
      face(c, 'code', 0.045, 0.028, [0.052, 0.03, 0.0545]);
    },
    shape: box(0.12, 0.055, 0.052),
  },
  eggs: {
    name: 'A dozen eggs', price: 4.25, weight: 0,
    make(c) {
      const pulp = { ...look(0xb9ad98, 0.92), g: 0.55 };
      for (let i = 0; i < 6; i++) for (const z of [-0.024, 0.024]) c.spin([[0, 0], [0.014, 0], [0.0225, 0.03], [0.0225, 0.034], [0, 0.034]], pulp, [-0.122 + i * 0.049, 0, z], null, null, 14);
      c.box(0.298, 0.034, 0.104, pulp, [0, 0.05, 0], null, 0.35);
      top(c, 'eggs', 0.25, 0.085, [0, 0.0674, 0], { r: 0.85 });
      face(c, 'code', 0.05, 0.02, [0.1, 0.05, 0.0525]);
    },
    shape: box(0.149, 0.034, 0.052),
  },
  chips: {
    name: 'Crunchers', price: 3.99, weight: 0,
    make(c) {
      c.skin(26, 40, (u, v) => { const s = u * 2 - 1, a = v * TAU, puff = Math.pow(Math.max(0, 1 - s * s), 0.42), x = Math.cos(a), z = Math.sin(a); return [Math.sign(x) * Math.pow(Math.abs(x), 0.7) * (0.088 + 0.004 * Math.sin(u * 40)), 0.012 + u * 0.25, z * 0.043 * puff * (1 + 0.05 * Math.sin(a * 7 + u * 20))]; }, { ...look((p) => mixed(0xc41f26, 0x9a141a, 0.5 + 0.5 * Math.sin(p.y * 60)), 0.22, 0.25), g: 0.05 });
      for (const y of [0.007, 0.267]) c.box(0.176, 0.016, 0.002, look(0xc9ccd0, 0.25, 0.8), [0, y, 0], null, 0.2);
      for (const [z, yaw] of [[1, 0], [-1, PI]]) { const n = 8, pos = [], uvs = [], index = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, w = j / n, s = w * 2 - 1, x = (u - 0.5) * 0.15; pos.push(x * z, 0.012 + 0.25 * (0.06 + w * 0.88), z * (0.0436 * Math.pow(1 - s * s * 0.77, 0.42) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / 0.09, 2.86))) + 0.0012)); uvs.push(u, w); if (i < n && j < n) { const a = i * (n + 1) + j; index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } c.sheet(pos, uvs, index, PRINT.chips, { r: 0.22 }); void yaw; }
    },
    shape: box(0.086, 0.137, 0.036),
  },
  cola2: {
    name: 'Fizzle Cola, 2 L', price: 2.49, weight: 3,
    make(c) {
      const r = 0.053;
      c.spin([[0, 0.004], [0.02, 0.0], [0.04, 0.003], [r - 0.002, 0.02], [r, 0.04], [r, 0.075], [r - 0.004, 0.082], [r - 0.004, 0.172], [r, 0.18], [r - 0.002, 0.205], [0.035, 0.25], [0.016, 0.285], [0.0135, 0.295], [0.0135, 0.302], [0, 0.302]], look(0x24120a, 0.08));
      c.spin([[0, 0.297], [0.0155, 0.297], [0.0155, 0.313], [0.0145, 0.315], [0, 0.315]], look(0x1234a8, 0.4));
      c.label(PRINT.cola2, r - 0.0035, r - 0.0035, 0.084, 0.171, 0, TAU * 0.999, { r: 0.35 });
    },
    shape: [{ rod: [[0, 0.03, 0], [0, 0.2, 0]], r: 0.053 }, { rod: [[0, 0.21, 0], [0, 0.3, 0]], r: 0.04, r1: 0.014 }],
    grips: { main: { on: [0, 0.14, 0], thumb: [0, 1, 0], fingers: [-0.3, 0, -0.95], thumbL: [0, 1, 0], fingersL: [0.3, 0, -0.95], r: 0.053, over: [0.75, 0.35] } },
  },
  soap: {
    name: 'Dish soap', price: 3.19, weight: 2,
    make(c) {
      c.skin(24, 32, (u, v) => { const a = v * TAU, y = u * 0.175, k = u < 0.06 ? u / 0.06 : 1, neck = Math.min(1, Math.max(0, (u - 0.78) / 0.22)), w = (0.036 - 0.004 * Math.sin(u * 7)) * k * (1 - neck) + 0.013 * neck, d = 0.021 * k * (1 - neck) + 0.013 * neck; return [Math.cos(a) * w, y, Math.sin(a) * d]; }, look(0x4cc2b2, 0.12));
      c.spin([[0, 0.172], [0.0145, 0.172], [0.0145, 0.19], [0.006, 0.196], [0.005, 0.212], [0, 0.214]], look(0xf4f4f0, 0.4));
      face(c, 'soap', 0.05, 0.085, [0, 0.082, 0.0222]); face(c, 'code', 0.036, 0.02, [0, 0.07, -0.0222], PI);
    },
    shape: [{ box: [0, 0.075, 0], half: [0.034, 0.075, 0.02] }],
    grips: { main: { on: [0, 0.09, 0], thumb: [0, 1, 0], fingers: [-0.35, 0, -0.94], thumbL: [0, 1, 0], fingersL: [0.35, 0, -0.94], r: 0.033, over: [0.85, 0.5] } },
  },
};

// fruit, loose in a clear bag, sold by weight
const FRUIT = {
  apples: { name: 'Apples', perPound: 1.99, colour: [0xb3201c, 0xd9682a], r: 0.037, n: 5, long: 0.94 },
  oranges: { name: 'Oranges', perPound: 1.49, colour: [0xe8821a, 0xf0962a], r: 0.038, n: 5, long: 0.97 },
  lemons: { name: 'Lemons', perPound: 2.29, colour: [0xf0cf2a, 0xe8bf1c], r: 0.029, n: 6, long: 1.3 },
  bananas: { name: 'Bananas', perPound: 0.69, colour: [0xf0c832, 0xd9a81e] },
};
export const PRODUCE = Object.fromEntries(Object.entries(FRUIT).map(([id, f]) => [id, {
  ...f, weight: 1, pounds: 1.2,
  make(c) {
    if (id === 'bananas') {
      for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.27; c.tube(Array.from({ length: 9 }, (_, k) => { const u = k / 8, b = -0.75 + u * 1.7, R = 0.095; return [Math.sin(a) * (0.02 + u * 0.09) * 1.2, 0.022 + Math.cos(b) * 0.04 - 0.012 + Math.abs(i - 2) * -0.002, 0.075 - Math.sin(b) * R * 1.0 - 0.02]; }), 0.0165, { ...look((p) => mixed(f.colour[0], 0x8a8a2a, p.z > 0.115 ? 0.7 : 0), 0.45), g: 0.2 }, null, 8); }
      c.ball(0.017, look(0x5a4a22, 0.8), [0, 0.03, 0.148], [1, 0.8, 0.9]);
      return;
    }
    for (let i = 0; i < f.n; i++) { const a = i / Math.max(1, f.n - 1) * TAU, up = i === f.n - 1, at = up ? [0, f.r * 2.35, 0] : [Math.cos(a) * f.r * 1.3, f.r * 1.02, Math.sin(a) * f.r * 1.3]; c.ball(f.r, { ...look((p) => mixed(f.colour[0], f.colour[1], 0.5 + 0.5 * Math.sin(p.x * 60 + p.y * 90 + i)), 0.3), g: 0.15 }, at, [f.long, 0.94, 1]); if (id === 'apples') c.rod(0.0014, 0.0018, 0.014, look(0x4a3318, 0.8), [at[0], at[1] + f.r * 0.98, at[2]]); }
    // in a net, tied at the top
    const R = f.r * 2.33, H = f.r * 3.5, net = look({ apples: 0x3a8a3a, oranges: 0xc8321c, lemons: 0x2f8a4a }[id], 0.45), at2 = (a, u) => { const r = R * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, u * 1.02 - 0.12) / 0.92, 2.6)), 0.6) * Math.min(1, 0.62 + u * 2.4) + 0.004; return [Math.cos(a) * r, 0.003 + u * H * 1.05, Math.sin(a) * r]; };
    for (let i = 0; i < 16; i++) for (const s of [1, -1]) c.tube(Array.from({ length: 9 }, (_, k) => at2(i / 16 * TAU + s * k * 0.2, k / 8)), 0.0009, net, null, 4);
    c.tube([[0, H * 1.03, 0], [0.004, H * 1.12, 0], [0.014, H * 1.26, 0.006]], 0.0045, net, null, 7); c.ball(0.0085, net, [0, H * 1.07, 0]);
  },
  shape: id === 'bananas' ? box(0.06, 0.03, 0.08) : box(f.r * 2.2, f.r * 1.7, f.r * 2.2),
}]));
addKinds(GOODS); addKinds(PRODUCE);

// ---- the checkout ----

const COINS = { 1: [0.0095, 0.0015, look(0xb06a3a, 0.35, 0.9)], 5: [0.0106, 0.002, look(0xb9bcc0, 0.3, 0.9)], 10: [0.009, 0.0014, look(0xc4c7cb, 0.25, 0.9)], 25: [0.0121, 0.0018, look(0xbfc2c6, 0.28, 0.9)] };
const coin = (c, n, at, turn = 0) => { const [r, h, l] = COINS[n]; c.rod(r, r, h, l, at, null, null, 26); const y = at[1] + h / 2 + 0.0002, k = r * 0.93, a = 14, pos = [], uvs = [], index = []; pos.push(at[0], y, at[2]); uvs.push(0.5, 0.5); for (let i = 0; i <= a; i++) { const t = i / a * TAU; pos.push(at[0] + Math.cos(t) * k, y, at[2] + Math.sin(t) * k); uvs.push(0.5 + Math.cos(t + turn) * 0.46, 0.5 - Math.sin(t + turn) * 0.46); if (i) index.push(0, i + 1, i); } c.sheet(pos, uvs, index, PRINT[`coin${n}`], { r: 0.35, m: 0.8 }); };
const note = (c, n, y = 0, bend = 0.002) => { for (const s of [1, -1]) { const k = 10, pos = [], uvs = [], index = []; for (let i = 0; i <= k; i++) for (const j of [0, 1]) { const x = (i / k - 0.5) * 0.156; pos.push(x * s, y + bend * Math.cos(x * 24) + (s > 0 ? 0.0004 : 0), (j - 0.5) * -0.066); uvs.push(i / k, j); } for (let i = 0; i < k; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); c.sheet(pos, uvs, index, PRINT[`note${n}`], { r: 0.8 }); } };
const thin = { on: [0.05, 0.002, 0.006], thumb: [-0.5, 0.86, 0], fingers: [-0.86, -0.5, 0.1], thumbL: [0.5, 0.86, 0], fingersL: [-0.86, -0.5, 0.1], r: 0.002, along: 0.112, over: [0.75, 0.8], loose: 0.55 };
for (const n of [1, 5, 10, 20, 50]) {
  addKinds({
    [`note${n}`]: { name: `$${n}`, make(c) { note(c, n); }, shape: [{ box: [0, 0.002, 0], half: [0.078, 0.001, 0.033] }], grips: { main: thin } },
    // lengthways in the drawer, under its clip
    [`notes${n}`]: { name: `$${n} notes`, make(c) { for (let i = 0; i < 5; i++) note(c, n, i * 0.0016, 0.0008); c.box(0.02, 0.0018, 0.05, STEEL, [0.045, 0.0105, 0], [0, 0, 0.05], 0.3); c.rod(0.003, 0.003, 0.054, STEEL, [0.056, 0.012, 0], [PI / 2, 0, 0]); }, shape: [{ box: [0, 0.004, 0], half: [0.078, 0.004, 0.033] }], grips: { main: thin } },
  });
}
for (const n of [1, 5, 10, 25]) {
  addKinds({
    [`coin${n}`]: { name: `${n}¢`, make(c) { coin(c, n, [0, COINS[n][1] / 2, 0], 0); }, shape: [{ rod: [[0, 0, 0], [0, 0.002, 0]], r: COINS[n][0] }], grips: { main: { ...thin, on: [0, 0.001, 0] } } },
    [`coins${n}`]: { name: `${n}¢ coins`, make(c) { const h = COINS[n][1]; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i % 9) * 0.0085, tier = Math.floor(i / 9); coin(c, n, [Math.cos(a) * r, h * (0.7 + tier * 1.3) + (8 - i % 9) * 0.0003, Math.sin(a) * r], a); } }, shape: [{ box: [0, 0.004, 0], half: [0.03, 0.004, 0.03] }], grips: { main: { ...thin, on: [0, 0.004, 0] } } },
  });
}

addKinds({
  // the whole of the counter: belt end, scanner, bagging well, a shelf for the till
  checkout: {
    name: 'Checkout',
    make(c) {
      const skin = look(0x2c5a45, 0.5, 0, 0.05), H = 0.9;
      c.box(2.62, H - 0.1, 0.03, skin, [-0.12, (H - 0.1) / 2 + 0.06, -0.96], null, 0.2);
      c.box(2.62, 0.05, 0.035, STEEL, [-0.12, 0.3, -0.975], null, 0.3);
      c.box(1.36, H - 0.14, 0.03, skin, [-0.75, (H - 0.14) / 2 + 0.07, -0.3], null, 0.2);
      for (const x of [-1.42, 1.17]) c.box(0.03, H - 0.1, 0.66, skin, [x, (H - 0.1) / 2 + 0.06, -0.63], null, 0.2);
      c.box(2.6, 0.06, 0.6, RUBBER, [-0.12, 0.03, -0.63], null, 0.1);
      // the steel top round the belt and the scanner
      for (const [x0, x1, z0, z1] of [[-1.45, -0.3, -0.98, -0.9], [-1.45, -0.3, -0.38, -0.28], [-0.3, 0.3, -0.98, -0.83], [-0.3, 0.3, -0.43, -0.28], [-0.3, -0.19, -0.83, -0.43], [0.19, 0.3, -0.83, -0.43], [0.3, 0.66, -0.98, -0.86], [0.3, 0.66, -0.36, -0.28]]) c.box(x1 - x0, 0.022, z1 - z0, BRUSHED, [(x0 + x1) / 2, H - 0.011, (z0 + z1) / 2], null, 0.12);
      c.box(0.52, 0.03, 0.7, look(0x3a3d41, 0.6), [0.92, H - 0.015, -0.63], null, 0.2);
      // belt, with its lip of black brush
      c.box(1.16, 0.016, 0.52, RUBBER, [-0.89, H - 0.011, -0.64], null, 0.2);
      c.box(0.012, 0.01, 0.52, DARK, [-0.305, H - 0.004, -0.64], null, 0.3);
      // the scanner's plate and its glass
      c.box(0.36, 0.016, 0.4, STEEL, [0, H - 0.007, -0.63], null, 0.15);
      c.box(0.15, 0.003, 0.15, look(0x120406, 0.05), [0, H + 0.0015, -0.63], null, 0.1);
      for (const a of [0.4, -0.4, 1.57, 0]) c.box(0.13, 0.0008, 0.0026, look(0xd01818, 0.4), [0, H + 0.0034, -0.63], [0, a, 0], 0.1);
      // and the upright one behind it
      c.box(0.36, 0.15, 0.05, DARK, [0, H + 0.07, -0.87], [-0.12, 0, 0], 0.3);
      c.box(0.2, 0.09, 0.004, look(0x1c0608, 0.05), [0, H + 0.075, -0.843], [-0.12, 0, 0], 0.1);
      // the well the bag stands in
      c.box(0.36, 0.02, 0.5, BRUSHED, [0.48, 0.56, -0.61], null, 0.1);
      for (const x of [0.305, 0.655]) c.box(0.012, 0.34, 0.5, BRUSHED, [x, 0.73, -0.61], null, 0.1);
      for (const z of [-0.86, -0.36]) c.box(0.36, 0.34, 0.012, BRUSHED, [0.48, 0.73, z], null, 0.1);
      // where he stands
      c.box(1.6, 0.018, 0.7, RUBBER, [0.1, 0.009, 0.12], null, 0.25);
    },
    shape: [], grips: {},
  },
  drawer: {
    name: 'Cash drawer',
    make(c) {
      const tray = look(0x26282c, 0.45);
      c.box(0.44, 0.006, 0.4, tray, [0, 0.003, 0], null, 0.2);
      c.box(0.46, 0.105, 0.016, look(0x303338, 0.4), [0, 0.04, 0.205], null, 0.2);
      c.rod(0.007, 0.007, 0.003, STEEL, [0, 0.05, 0.2145], [PI / 2, 0, 0]);
      for (const x of [-0.22, 0.22]) c.box(0.008, 0.062, 0.4, tray, [x, 0.031, 0], null, 0.2);
      c.box(0.44, 0.062, 0.008, tray, [0, 0.031, -0.198], null, 0.2);
      c.box(0.44, 0.05, 0.007, tray, [0, 0.025, 0.05], null, 0.2);
      for (let i = 1; i < 4; i++) { c.box(0.006, 0.048, 0.25, tray, [-0.22 + i * 0.11, 0.024, -0.075], null, 0.2); c.box(0.006, 0.048, 0.148, tray, [-0.22 + i * 0.11, 0.024, 0.124], null, 0.2); }
    },
    shape: [], grips: {},
  },
  tillbox: { name: 'Till', make(c) { const s = look(0x303338, 0.45, 0, 0.05); c.box(0.47, 0.012, 0.43, s, [0, 0.129, 0], null, 0.3); for (const x of [-0.236, 0.236]) c.box(0.01, 0.13, 0.43, s, [x, 0.065, 0], null, 0.2); c.box(0.47, 0.13, 0.01, s, [0, 0.065, -0.21], null, 0.2); }, shape: [], grips: {} },
  tillpost: {
    name: 'Screen', make(c) { c.rod(0.06, 0.055, 0.014, DARK, [0, 0.007, 0]); c.rod(0.016, 0.016, 0.2, DARK, [0, 0.1, 0]); c.box(0.37, 0.25, 0.026, DARK, [0, 0.3, 0.012], [-0.32, 0, 0], 0.3); }, shape: [], grips: {},
  },
  receiptprinter: { name: 'Printer', make(c) { c.box(0.14, 0.13, 0.19, DARK, [0, 0.065, 0], null, 0.14); c.box(0.09, 0.004, 0.02, look(0x4a4d52, 0.4), [0, 0.131, 0.02], null, 0.3); c.box(0.08, 0.05, 0.0006, L.paper, [0, 0.152, 0.018], [-0.2, 0, 0], 0.1); c.box(0.004, 0.003, 0.02, look(0x4ade80, 0.4), [0.05, 0.131, 0.07], null, 0.3); }, shape: [], grips: {} },
  terminal: {
    name: 'Card reader',
    make(c) { c.box(0.082, 0.032, 0.17, DARK, [0, 0.03, 0], [0.18, 0, 0], 0.3); c.box(0.062, 0.002, 0.045, look(0x9fd0c0, 0.15), [0, 0.0552, -0.044], [0.18, 0, 0], 0.2); for (let i = 0; i < 12; i++) c.box(0.015, 0.004, 0.011, look(i === 11 ? 0x3a9a55 : i === 9 ? 0xb8302a : 0xb9bcc2, 0.5), [(i % 3 - 1) * 0.021, 0.0465 - Math.floor(i / 3) * 0.0031, 0.004 + Math.floor(i / 3) * 0.018], [0.18, 0, 0], 0.4); c.rod(0.04, 0.035, 0.012, DARK, [0, 0.006, 0]); },
    shape: [], grips: {},
  },
  paydish: { name: 'Change', make(c) { const s = look(0x26292d, 0.7, 0, 0.1); c.box(0.27, 0.003, 0.115, s, [0, 0.0015, 0], null, 0.3); for (const z of [-0.056, 0.056]) c.box(0.27, 0.007, 0.004, s, [0, 0.0035, z], null, 0.3); for (const x of [-0.133, 0.133]) c.box(0.004, 0.007, 0.115, s, [x, 0.0035, 0], null, 0.3); }, shape: [], grips: {} },
  divider: { name: 'Next customer', make(c) { c.box(0.03, 0.03, 0.42, look(0xe0b31c, 0.4), [0, 0.016, 0], null, 0.2); }, shape: [], grips: {} },
  // stood open, and only paper
  paperbag: {
    name: 'Paper bag',
    make(c) {
      const w = 0.31, h = 0.42, d = 0.18, t = 0.0012, k = { ...L.kraft, c: 0xb98a58 };
      c.box(w, t, d, k, [0, t / 2, 0], null, 0.1);
      for (const s of [-1, 1]) {
        c.box(w, h, t, k, [0, h / 2, s * d / 2], null, 0.1);
        c.box(t, h, d / 2 + 0.003, k, [s * (w / 2 - 0.004), h / 2, d / 4 - 0.0005], [0, s * -0.1, 0], 0.1);
        c.box(t, h, d / 2 + 0.003, k, [s * (w / 2 - 0.004), h / 2, -d / 4 + 0.0005], [0, s * 0.1, 0], 0.1);
        c.tube([[-0.05, h - 0.01, s * d / 2], [-0.048, h + 0.05, s * (d / 2 - 0.004)], [0, h + 0.075, s * (d / 2 - 0.012)], [0.048, h + 0.05, s * (d / 2 - 0.004)], [0.05, h - 0.01, s * d / 2]], 0.0022, k, null, 6);
      }
      c.box(w * 0.99, 0.02, 0.002, k, [0, h - 0.01, d / 2 + 0.001], null, 0.2);
    },
    shape: [{ box: [0, 0.2, 0], half: [0.155, 0.21, 0.09] }],
    grips: { main: { on: [0, 0.488, 0.075], thumb: [-1, 0, 0], fingers: [0, -0.3, -0.95], thumbL: [1, 0, 0], fingersL: [0, -0.3, -0.95], r: 0.006, over: [0.9, 0.8] } },
  },
});

// ---- the kitchen ----

const roundish = (r, h, y = 0, wob = 0.03, n = 5) => (u, v) => { const a = v * TAU, k = 1 + wob * Math.sin(a * n + 1) + wob * 0.6 * Math.sin(a * (n + 3)), s = u < 0.5 ? u * 2 : (1 - u) * 2, e = Math.pow(Math.min(1, s * 1.02), 0.32); return [Math.cos(a) * r * k * e, y + (u < 0.5 ? h * 0.5 * (1 - Math.sqrt(Math.max(0, 1 - (1 - (1 - s)) ** 2))) : h - h * 0.5 * (1 - Math.sqrt(Math.max(0, 1 - s ** 2)))), Math.sin(a) * r * k * e]; };
const slab = (r, h, l, more) => ({ make(c) { c.skin(26, 44, roundish(r, h, 0, 0.018), l, more); }, shape: [{ box: [0, h / 2, 0], half: [r * 0.9, h / 2, r * 0.9] }] });
const flatGrip = (r, y) => ({ main: { on: [r * 0.62, y, 0.004], thumb: [-0.55, 0.2, 0.8], fingers: [-0.8, -0.42, -0.42], r: 0.006, along: 0.1, over: [0.75, 0.65], loose: 0.6 } });
const BUN = look((p) => mixed(0xd9a158, 0x9c5a22, p.y * 34 - 0.1), 0.34, 0, 0.12);
addKinds({
  // meat is made white and takes its colour from how far it is done: jobs/cook.js
  pattyhalf: { name: 'Patty', make(c) { c.skin(26, 48, (u, v) => { const a = v * TAU, k = 1 + 0.02 * Math.sin(a * 5 + 1) + 0.014 * Math.sin(a * 11), e = u < 0.5 ? Math.sin(u * PI) : 1 - (u - 0.5) * 0.02; const r = u < 0.5 ? 0.056 * Math.pow(u * 2, 0.5) : 0.056 * (1.0 + 0.03 * Math.sin((u - 0.5) * PI * 2)); return [Math.cos(a) * r * k, u < 0.5 ? 0.0095 - 0.0024 * Math.pow(u * 2, 6) * e : 0.0071 - (u - 0.5) * 0.0142, Math.sin(a) * r * k]; }, look((p) => mixed(0xffffff, 0xb0a49c, 0.5 + 0.5 * Math.sin(p.x * 640) * Math.sin(p.z * 700 + 1)), 0.5, 0, 1)); }, shape: box(0.05, 0.005, 0.05), grips: flatGrip(0.056, 0.008) },
  bunbase: { name: 'Bun', make(c) { c.spin([[0, 0], [0.046, 0], [0.054, 0.004], [0.057, 0.011], [0.054, 0.0175], [0.05, 0.019]], BUN); c.spin([[0, 0.0192], [0.05, 0.0192], [0.052, 0.0178], [0, 0.0178]], { ...LOOKS.bread, c: 0xf0d8a4 }); }, shape: box(0.05, 0.0095, 0.05), grips: flatGrip(0.056, 0.014) },
  buntop: { name: 'Bun top', make(c) { c.spin([[0, 0], [0.05, 0], [0.057, 0.006], [0.058, 0.013], [0.053, 0.024], [0.041, 0.034], [0.022, 0.0405], [0, 0.0425]], BUN); for (let i = 0; i < 70; i++) { const a = i * 2.4, r = Math.sqrt(i / 70) * 0.045, y = 0.0425 - Math.pow(r / 0.057, 2.3) * 0.029; c.ball(0.0017, look(0xf6e8c4, 0.5), [Math.cos(a) * r, y, Math.sin(a) * r], [1, 0.6, 1.6], null, 7); } }, shape: box(0.05, 0.02, 0.05), grips: { main: { on: [0, 0.022, 0], thumb: [-1, 0, 0], fingers: [0, -0.6, -0.8], r: 0.02, along: 0.09, over: [0.6, 0.5] } } },
  cheese: { name: 'Cheese', ...slab(0.05, 0.003, LOOKS.cheese), make(c) { c.skin(2, 40, (u, v) => { const a = v * TAU, k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), q = Math.min(k, 1.36) * 0.049; const r = q * (u === 0.5 ? 1 : u < 0.5 ? 1 : 1), droop = Math.max(0, r - 0.055) * 0.9; return [Math.cos(a) * r, (u > 0.5 ? 0.003 : u < 0.5 ? 0 : 0.0015) - droop, Math.sin(a) * r]; }, LOOKS.cheese); const pos = [], index = [], uvs = []; pos.push(0, 0.0032, 0); uvs.push(0, 0); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = Math.min(1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), 1.36) * 0.049; pos.push(Math.cos(a) * r, 0.0031 - Math.max(0, r - 0.055) * 0.9, Math.sin(a) * r); uvs.push(0, 0); if (i) index.push(0, i + 1, i); } c.sheet(pos, uvs, index, [0.0005, 0.0005, 0.0005, 0.0005], { ...LOOKS.cheese, uv: null }); }, grips: flatGrip(0.05, 0.002) },
  lettuce: { name: 'Lettuce', make(c) { for (let k = 0; k < 3; k++) c.skin(10, 46, (u, v) => { const a = v * TAU, r = (u < 0.5 ? u * 2 : (1 - u) * 2) * (0.062 + 0.006 * Math.sin(a * 3 + k)), w = Math.pow(r / 0.06, 2.2); return [Math.cos(a) * r, 0.002 + k * 0.0022 + (u < 0.5 ? 0 : 0.0009) + w * 0.0052 * Math.sin(a * 11 + k * 2) + w * 0.0024 * Math.sin(a * 23), Math.sin(a) * r]; }, look((p) => mixed(0xcfe08a, 0x5f9a2c, Math.hypot(p.x, p.z) * 17), 0.42, 0, 0.3)); }, shape: box(0.05, 0.004, 0.05), grips: flatGrip(0.056, 0.004) },
  tomatoes: { name: 'Tomato', make(c) { for (const [x, z] of [[-0.024, 0.006], [0.024, -0.006]]) { c.spin([[0, 0], [0.029, 0], [0.0305, 0.0028], [0.029, 0.0056], [0, 0.0056]], look((p) => { const a = Math.atan2(p.z - z, p.x - x), r = Math.hypot(p.x - x, p.z - z); return mixed(0xd8402a, 0xf0a07a, r < 0.022 && r > 0.007 && Math.abs(Math.sin(a * 3)) > 0.35 ? 0.55 : 0); }, 0.18), [x, 0, z], null, null, 40); } }, shape: box(0.05, 0.003, 0.03), grips: flatGrip(0.05, 0.003) },
  onions: { name: 'Onion', make(c) { for (const [x, z, r] of [[-0.02, 0.01, 0.026], [0.022, -0.004, 0.024], [0, -0.012, 0.018], [0.004, 0.018, 0.016]]) for (const k of [1, 0.72]) c.add(new THREE.TorusGeometry(r * k, 0.0022, 8, 34).scale(1, 1, 1.2).rotateX(PI / 2), look(k === 1 ? 0xd8b8d8 : 0xf4eef0, 0.3), [x, 0.0026 + r * 0.04, z]); }, shape: box(0.045, 0.003, 0.03), grips: flatGrip(0.05, 0.003) },
  pickles: { name: 'Pickles', make(c) { for (const [x, z] of [[-0.02, 0.018], [0.022, 0.014], [0, -0.02], [-0.03, -0.012], [0.032, -0.014]]) c.spin([[0, 0], [0.0145, 0], [0.0155, 0.0016], [0.0145, 0.0032], [0, 0.0032]], look((p) => mixed(0xb8c24a, 0x55701c, Math.hypot(p.x - x, p.z - z) > 0.0135 ? 1 : 0.1), 0.25, 0, 0.2), [x, 0.001, z], [0.05, 0, 0.04]); }, shape: box(0.045, 0.003, 0.03), grips: flatGrip(0.05, 0.003) },
  bacon: { name: 'Bacon', make(c) { for (const z of [-0.016, 0.016]) c.skin(28, 4, (u, v) => { const x = (u - 0.5) * 0.118, w = 0.0035 * Math.sin(u * 22 + z * 90), s = v < 0.3 ? -1 : v < 0.6 ? 1 : v < 0.8 ? 1 : -1; return [x, 0.003 + w + (v < 0.5 ? 0 : 0.0018), z + s * 0.0145 + 0.002 * Math.sin(u * 13)]; }, look((p) => mixed(0x7a2016, 0xe0a07c, 0.5 + 0.5 * Math.sin(p.z * 420 + Math.sin(p.x * 50))), 0.3, 0, 0.5)); }, shape: box(0.055, 0.004, 0.03), grips: flatGrip(0.055, 0.004) },
  // steel tubs of what goes on, in their cold rail
  coldrail: { name: 'Cold rail', make(c) { const s = BRUSHED; c.box(1.02, 0.05, 0.24, s, [0, 0.0, 0], [0.12, 0, 0], 0.15); for (let i = 0; i < 6; i++) { const x = -0.415 + i * 0.166; for (const [w, d, ox, oz] of [[0.156, 0.004, 0, -0.104], [0.156, 0.004, 0, 0.104], [0.004, 0.208, -0.077, 0], [0.004, 0.208, 0.077, 0]]) c.box(w, 0.05, d, STEEL, [x + ox, 0.032, oz], null, 0.2); } }, shape: [], grips: {} },
  ...Object.fromEntries([['cheese', 0xf2a81d], ['lettuce', 0x6da83a], ['tomatoes', 0xcf3a22], ['onions', 0xe6d0e0], ['pickles', 0x86982e], ['bacon', 0x9a3a26]].map(([kind], i) => [`tub_${kind}`, { name: ['Cheese', 'Lettuce', 'Tomato', 'Onion', 'Pickles', 'Bacon'][i], make(c) {
    const at = (n, f) => { for (let k = 0; k < n; k++) f((Math.sin(k * 12.9) * 0.5) * 0.09, 0.006 + k * 0.0013, (Math.sin(k * 7.7 + 1) * 0.5) * 0.12, k); };
    if (kind === 'cheese') for (const [x, z] of [[0.012, 0.045], [-0.01, -0.045]]) for (let k = 0; k < 9; k++) c.box(0.094, 0.0026, 0.094, LOOKS.cheese, [x + Math.sin(k) * 0.003, 0.01 + k * 0.0031, z], [0, Math.sin(k * 3) * 0.05, 0], 0.3);
    if (kind === 'lettuce') at(26, (x, y, z, k) => c.skin(6, 22, (u, v) => { const a = v * TAU, r = (u < 0.5 ? u * 2 : (1 - u) * 2) * 0.034, w = (r / 0.034) ** 2; return [x + Math.cos(a) * r, y + (u < 0.5 ? 0 : 0.0008) + w * 0.006 * Math.sin(a * 6 + k), z + Math.sin(a) * r]; }, look((p) => mixed(0xcfe08a, 0x5f9a2c, Math.hypot(p.x - x, p.z - z) * 30), 0.42, 0, 0.3)));
    if (kind === 'tomatoes') at(18, (x, y, z, k) => c.spin([[0, 0], [0.029, 0], [0.0305, 0.0028], [0.029, 0.0056], [0, 0.0056]], look((p) => mixed(0xd8402a, 0xf0a07a, Math.sin((p.x - x) * 260) * Math.sin((p.z - z) * 260) > 0.35 ? 0.5 : 0), 0.18), [x, y, z], [Math.sin(k) * 0.3, 0, Math.cos(k * 2) * 0.3], null, 28));
    if (kind === 'onions') at(28, (x, y, z, k) => c.add(new THREE.TorusGeometry(0.014 + (k % 4) * 0.004, 0.0022, 7, 26).scale(1, 1, 1.2), look(k % 2 ? 0xd8b8d8 : 0xf4eef0, 0.3), [x, y + 0.004, z], [PI / 2 + Math.sin(k) * 0.4, 0, Math.cos(k) * 0.4]));
    if (kind === 'pickles') at(44, (x, y, z, k) => c.spin([[0, 0], [0.0145, 0], [0.0155, 0.0016], [0.0145, 0.0032], [0, 0.0032]], look((p) => mixed(0xb8c24a, 0x55701c, Math.hypot(p.x - x, p.z - z) > 0.012 ? 1 : 0.1), 0.25, 0, 0.2), [x, y * 0.8, z], [Math.sin(k) * 0.4, 0, Math.cos(k * 2) * 0.4], null, 18));
    if (kind === 'bacon') for (let k = 0; k < 10; k++) c.skin(24, 4, (u, v) => { const z = (u - 0.5) * 0.17, s = v < 0.3 ? -1 : v < 0.8 ? 1 : -1; return [Math.sin(k * 5) * 0.04 + s * 0.013, 0.012 + k * 0.0026 + 0.003 * Math.sin(u * 22 + k) + (v < 0.5 ? 0 : 0.0018), z]; }, look((p) => mixed(0x7a2016, 0xe0a07c, 0.5 + 0.5 * Math.sin(p.x * 420)), 0.3, 0, 0.5));
    c.box(0.15, 0.004, 0.2, STEEL, [0, 0.004, 0], null, 0.1);
  }, shape: [{ box: [0, 0.02, 0], half: [0.07, 0.02, 0.095] }], grips: {} }])),
  griddle: {
    name: 'Griddle',
    make(c) {
      const top = look((p) => mixed(0x34302c, 0x1c1a18, 0.5 + 0.5 * Math.sin(p.x * 23 + Math.sin(p.z * 31))), 0.34, 0.75, 0.25);
      c.box(0.74, 0.022, 0.52, top, [0, -0.011, 0], null, 0.12);
      c.box(0.78, 0.13, 0.012, BRUSHED, [0, 0.045, -0.268], null, 0.2); for (const x of [-0.384, 0.384]) c.box(0.012, 0.09, 0.54, BRUSHED, [x, 0.025, 0], null, 0.2);
      c.box(0.78, 0.09, 0.03, BRUSHED, [0, -0.065, 0.285], null, 0.2); c.box(0.74, 0.012, 0.03, look(0x15130f, 0.3), [0, -0.018, 0.262], null, 0.2);
      for (const x of [-0.24, 0, 0.24]) { c.rod(0.021, 0.024, 0.022, DARK, [x, -0.065, 0.311], [PI / 2, 0, 0]); c.box(0.005, 0.03, 0.006, WHITE, [x, -0.058, 0.323], null, 0.3); }
    }, shape: [], grips: {},
  },
  cookspatula: { name: 'Spatula', make(c) { c.box(0.086, 0.0016, 0.105, STEEL, [0, 0.0008, -0.16], null, 0.4); c.box(0.02, 0.0024, 0.14, STEEL, [0, 0.0135, -0.043], [0.18, 0, 0], 0.4); c.rod(0.0115, 0.0125, 0.13, look(0x1c1c1e, 0.5), [0, 0.0395, 0.084], [PI / 2 + 0.18, 0, 0]); for (const z of [0.05, 0.11]) c.rod(0.003, 0.003, 0.0255, STEEL, [0, 0.0395 + (z - 0.084) * 0.18, z], [0, 0, PI / 2]); }, shape: [{ rod: [[0, 0.028, 0.02], [0, 0.051, 0.148]], r: 0.0125 }], grips: { main: { on: [0, 0.038, 0.076], thumb: [0, -0.18, -0.98], fingers: [-0.92, -0.38, 0.07], r: 0.0125, over: [0.6, 0.35] } } },
  cutboard: { name: 'Board', make(c) { c.box(0.5, 0.018, 0.34, look((p) => mixed(0xe9e2d2, 0xd3c8b0, 0.5 + 0.5 * Math.sin(p.x * 60 + Math.sin(p.z * 14) * 3)), 0.6, 0, 0.15), [0, 0.009, 0], null, 0.25); }, shape: [], grips: {} },
  plate: { name: 'Plate', make(c) { c.spin([[0, 0.003], [0.055, 0.003], [0.06, 0], [0.066, 0], [0.07, 0.004], [0.095, 0.011], [0.124, 0.018], [0.127, 0.0195], [0.125, 0.021], [0.094, 0.014], [0.068, 0.0075], [0, 0.0065]], LOOKS.china, null, null, null, 56); c.spin([[0.112, 0.0181], [0.1135, 0.0186], [0.1175, 0.0197], [0.119, 0.0201], [0.1175, 0.0199]], look(0x2b5a8a, 0.2), null, null, null, 56); }, shape: [{ box: [0, 0.01, 0], half: [0.12, 0.01, 0.12] }], grips: { main: { on: [0.112, 0.012, 0.0], thumb: [-0.35, 0.5, 0.8], fingers: [-0.86, -0.5, -0.12], r: 0.007, along: 0.1, over: [0.9, 0.55], loose: 0.55 } } },
  fries: { name: 'Fries', make(c) { for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 0.036, y = 0.012 + (46 - i) * 0.0007; c.box(0.0078, 0.0078, 0.05 + (i * 7 % 5) * 0.006, look((p) => mixed(0xe8b84a, 0xc07a22, 0.5 + 0.5 * Math.sin(p.x * 400 + p.z * 90 + i)), 0.45, 0, 0.5), [Math.cos(a) * r, y, Math.sin(a) * r], [Math.sin(i * 3) * 0.4, i * 1.1, 0], 0.18); } }, shape: box(0.045, 0.02, 0.045), grips: flatGrip(0.045, 0.02) },
  fryer: { name: 'Fryer', make(c) { for (const [w, h, d, x, y, z] of [[0.36, 0.09, 0.02, 0, -0.045, 0.26], [0.36, 0.09, 0.02, 0, -0.045, -0.24], [0.02, 0.09, 0.5, -0.17, -0.045, 0.01], [0.02, 0.09, 0.5, 0.17, -0.045, 0.01]]) c.box(w, h, d, BRUSHED, [x, y, z], null, 0.15); c.box(0.36, 0.02, 0.54, BRUSHED, [0, -0.012, 0.01], null, 0.1, null); c.box(0.31, 0.004, 0.44, look(0x8a5a12, 0.05), [0, 0.0005, 0.01], null, 0.1); c.box(0.36, 0.22, 0.03, BRUSHED, [0, 0.1, -0.255], null, 0.2); c.rod(0.02, 0.022, 0.02, DARK, [0.1, 0.12, -0.232], [PI / 2, 0, 0]); }, shape: [], grips: {} },
  basket: { name: 'Fry basket', make(c) { const w = 0.075, d = 0.115, h = 0.09, wire = look(0xb9bcc0, 0.3, 0.95), P = (x, y, z) => [x * (0.86 + y / h * 0.14), y, z * (0.9 + y / h * 0.1)]; for (const y of [0.004, 0.047, h]) c.tube([P(-w, y, -d), P(w, y, -d), P(w, y, d), P(-w, y, d), P(-w, y, -d)].flatMap((p, i, all) => (i < 4 ? [p, [(p[0] + all[i + 1][0]) / 2, p[1], (p[2] + all[i + 1][2]) / 2]] : [])), y === h ? 0.0032 : 0.0014, wire, null, 6, true); for (let i = -6; i <= 6; i++) { const x = i / 6 * w * 0.97, z = i / 6 * d * 0.97; for (const s of [-1, 1]) { c.tube([P(x, 0.004, s * d), P(x, h, s * d)], 0.0009, wire, null, 5); c.tube([P(s * w, 0.004, z), P(s * w, h, z)], 0.0009, wire, null, 5); } c.tube([P(x, 0.004, -d), P(x, 0.004, d)], 0.0009, wire, null, 5); c.tube([P(-w, 0.004, z), P(w, 0.004, z)], 0.0009, wire, null, 5); } c.tube([[0, h, d], [0, h + 0.035, d + 0.03], [0, h + 0.045, d + 0.06]], 0.0045, wire, null, 8); c.rod(0.012, 0.012, 0.12, DARK, [0, h + 0.05, d + 0.115], [PI / 2 - 0.05, 0, 0]); }, shape: [{ rod: [[0, 0.143, 0.18], [0, 0.137, 0.28]], r: 0.012 }], grips: { main: { on: [0, 0.14, 0.228], thumb: [0, 0.05, -1], fingers: [-0.95, -0.3, 0], r: 0.012, over: [0.7, 0.5] } } },
  callbell: { name: 'Bell', make(c) { c.spin([[0, 0], [0.041, 0], [0.043, 0.004], [0.041, 0.008], [0, 0.008]], DARK); c.spin([[0.0365, 0.012], [0.0385, 0.013], [0.036, 0.026], [0.024, 0.041], [0.008, 0.0475], [0, 0.048], [0, 0.046]], CHROME); c.rod(0.0028, 0.0028, 0.014, CHROME, [0, 0.053, 0]); c.ball(0.0062, CHROME, [0, 0.062, 0]); }, shape: box(0.038, 0.03, 0.038), grips: {} },
  // the counter all this stands on, and the pass in front of it
  kitchenline: { name: 'Line', make(c) { const H = 0.9; for (const [x0, x1] of [[-1.35, -1.2], [-0.83, -0.79], [-0.01, 1.2]]) c.box(x1 - x0, 0.03, 0.72, BRUSHED, [(x0 + x1) / 2, H - 0.015, -0.6], null, 0.15); c.box(2.55, 0.03, 0.09, BRUSHED, [-0.075, H - 0.015, -0.28], null, 0.15); c.box(2.55, 0.03, 0.09, BRUSHED, [-0.075, H - 0.015, -0.92], null, 0.15); c.box(2.55, 0.68, 0.03, BRUSHED, [-0.075, 0.5, -0.27], null, 0.1); c.box(2.55, 0.1, 0.5, DARK, [-0.075, 0.05, -0.6], null, 0.1); for (let i = 0; i < 5; i++) { c.box(0.47, 0.5, 0.012, BRUSHED, [-1.1 + i * 0.51, 0.52, -0.25], null, 0.3); c.rod(0.006, 0.006, 0.3, CHROME, [-1.1 + i * 0.51, 0.72, -0.225], [0, 0, PI / 2]); }
    // the pass: a steel shelf at the height of the breast, with a lamp over it
    for (const x of [-1.3, 1.15]) for (const z of [-0.98, -1.28]) c.rod(0.013, 0.013, 1.25, STEEL, [x, 0.625, z]); c.box(2.55, 0.03, 0.34, STEEL, [-0.075, 1.2, -1.13], null, 0.2);
    c.box(2.55, 0.31, 0.012, BRUSHED, [-0.075, 1.045, -0.972], null, 0.2); }, shape: [], grips: {} },
});
for (const [id, colour, cap] of [['ketchup', 0xb01c12, 0xf0ece2], ['mustard', 0xe0aa14, 0xf0ece2]]) addKinds({ [`squeeze_${id}`]: { name: id === 'ketchup' ? 'Ketchup' : 'Mustard', make(c) { c.spin([[0, 0], [0.026, 0], [0.0285, 0.004], [0.0285, 0.125], [0.0265, 0.134], [0.022, 0.138], [0, 0.138]], look(colour, 0.32)); c.spin([[0, 0.136], [0.0235, 0.136], [0.0235, 0.146], [0.012, 0.155], [0.005, 0.185], [0.0025, 0.187], [0, 0.187]], look(cap, 0.4)); }, shape: [{ rod: [[0, 0.03, 0], [0, 0.11, 0]], r: 0.0285 }], grips: { main: { on: [0, 0.075, 0], thumb: [0, 1, 0], fingers: [-0.3, 0, -0.95], r: 0.0285, over: [0.75, 0.4] } } } });
addKinds({
  patty_tray: { name: 'Tray', make(c) { c.box(0.26, 0.004, 0.24, STEEL, [0, 0.004, 0], null, 0.3); for (const [w, d, x, z] of [[0.26, 0.004, 0, 0.119], [0.26, 0.004, 0, -0.119], [0.004, 0.24, 0.129, 0], [0.004, 0.24, -0.129, 0]]) c.box(w, 0.022, d, STEEL, [x, 0.013, z], null, 0.2); c.box(0.245, 0.0008, 0.225, LOOKS.paper, [0, 0.0068, 0], null, 0.1); }, shape: [], grips: {} },
  patty_pile: { name: 'Raw patties', make(c) { for (const [x, z, n] of [[-0.062, -0.052, 3], [0.062, -0.052, 3], [-0.062, 0.058, 2], [0.062, 0.058, 2]]) for (let k = 0; k < n; k++) { c.skin(16, 40, (u, v) => { const a = v * TAU, s = u < 0.5 ? u * 2 : (1 - u) * 2, r = 0.055 * Math.pow(s, 0.4) * (1 + 0.02 * Math.sin(a * 5 + k)); return [x + Math.cos(a) * r, k * 0.0195 + (u < 0.5 ? 0.001 + (1 - s) * 0.001 : 0.0175 - (1 - s) * 0.001) + (1 - Math.pow(s, 0.5)) * (u < 0.5 ? 0 : 0), z + Math.sin(a) * r]; }, look((p) => mixed(0xb0453c, 0xd88a7c, 0.5 + 0.5 * Math.sin(p.x * 640) * Math.sin(p.z * 700)), 0.42, 0, 0.9)); if (k < n - 1) c.box(0.1, 0.0006, 0.1, LOOKS.paper, [x, k * 0.0195 + 0.0188, z], [0, 0.3 * k, 0], 0.1); } }, shape: box(0.12, 0.03, 0.11), grips: {} },
  bun_tray: { name: 'Buns', make(c) { const t = look(0x8a3a24, 0.5); c.box(0.26, 0.006, 0.3, t, [0, 0.003, 0], null, 0.3); for (const [w, d, x, z] of [[0.26, 0.006, 0, 0.15], [0.26, 0.006, 0, -0.15], [0.006, 0.3, 0.13, 0], [0.006, 0.3, -0.13, 0]]) c.box(w, 0.07, d, t, [x, 0.035, z], null, 0.2); for (const [x, z] of [[-0.062, -0.07], [0.062, -0.07], [-0.062, 0.07], [0.062, 0.07]]) { c.spin([[0, 0.01], [0.046, 0.01], [0.055, 0.018], [0.056, 0.03], [0.054, 0.034], [0.057, 0.038], [0.058, 0.046], [0.053, 0.058], [0.041, 0.068], [0.022, 0.0745], [0, 0.0765]], look((p) => mixed(0xd9a158, 0x9c5a22, p.y * 17 - 0.25), 0.34, 0, 0.12), [x, 0, z]); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt(i / 34) * 0.042; c.ball(0.0017, look(0xf6e8c4, 0.5), [x + Math.cos(a) * r, 0.0765 - Math.pow(r / 0.057, 2.3) * 0.029, z + Math.sin(a) * r], [1, 0.6, 1.6], null, 6); } } }, shape: box(0.12, 0.04, 0.14), grips: {} },
  plate_pile: { name: 'Plates', make(c) { for (let k = 0; k < 6; k++) c.spin([[0, 0.003], [0.055, 0.003], [0.06, 0], [0.066, 0], [0.07, 0.004], [0.095, 0.011], [0.124, 0.018], [0.127, 0.0195], [0.125, 0.021], [0.094, 0.014], [0.068, 0.0075], [0, 0.0065]], LOOKS.china, [0, k * 0.007, 0], null, null, 48); }, shape: box(0.12, 0.03, 0.12), grips: {} },
});
