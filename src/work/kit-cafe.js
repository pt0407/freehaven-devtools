// The café: machine, grinder, portafilter, tamper, pitcher, cups, syrups.
import * as THREE from 'three';
import { addKinds, addPrint, PRINT, look, face, top, L, STEEL, BRUSHED, DARK, RUBBER, CHROME, CREAM, WHITE, WOOD, BRASS } from './kit.js';

const PI = Math.PI, TAU = PI * 2, mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
const box = (hx, hy, hz) => [{ box: [0, hy, 0], half: [hx, hy, hz] }];
const BEAN = look((p) => mixed(0x2c1408, 0x54301a, 0.5 + 0.5 * Math.sin(p.x * 900) * Math.sin(p.z * 800)), 0.38), GROUNDS = look(0x3a1f10, 0.95, 0, 1), RED = look(0x8c1f1c, 0.22), ENAMEL = look(0xe9e4d6, 0.2);
const upright = (y, r, x = 0) => ({ main: { on: [x, y, 0], thumb: [0, 1, 0], fingers: [-0.3, 0, -0.95], thumbL: [0, 1, 0], fingersL: [0.3, 0, -0.95], r, over: [0.75, 0.4] } });

// printed: the café's mark on the cups, the syrup labels, the bag of beans
addPrint('cornerlogo', [8, 1034, 420, 130], '#1f4a42', (g, w, h, say) => { say('CORNER GRIND', w * 0.5, h * 0.42, h * 0.3, '#f4ead2', '900 {}px Georgia, serif', w * 0.9); say('COFFEE  ·  EST. NOW', w * 0.5, h * 0.74, h * 0.13, '#f4ead2', '600 {}px Arial', w * 0.8); g.strokeStyle = '#f4ead2'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.1, h * 0.6); g.lineTo(w * 0.9, h * 0.6); g.stroke(); });
const SYRUP = { vanilla: ['Vanilla', '#efe2b8', '#5a4418', 0xe8c878], caramel: ['Caramel', '#d08a34', '#fff4dc', 0x9a4f12], mocha: ['Dark chocolate', '#3a2016', '#f0dcc0', 0x2a120a] };
Object.entries(SYRUP).forEach(([id, [name, back, ink]], i) => addPrint(`syrup_${id}`, [436 + i * 146, 1034, 140, 130], back, (g, w, h, say) => { g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12); say(name, w / 2, h * 0.4, h * 0.2, ink, '800 {}px Georgia, serif', w * 0.84); say('SYRUP', w / 2, h * 0.64, h * 0.12, ink, '700 {}px Arial', w * 0.7); say('25.4 FL OZ', w / 2, h * 0.84, h * 0.09, ink, '600 {}px Arial', w * 0.7); }));

const CUP = { s: [0.0275, 0.0395, 0.092], m: [0.0295, 0.0445, 0.112], l: [0.0295, 0.0445, 0.14] };
export const CUPS = CUP, OZ = { s: 8, m: 12, l: 16 };
const cup = (r0, r1, h, at = [0, 0, 0], c, sleeve = true) => {
  const paper = look(0xf3efe6, 0.6), R = (y) => r0 + (r1 - r0) * y / h;
  c.spin([[0, 0.004], [r0 - 0.002, 0.004], [r0, 0], [r0 + 0.0004, 0.002], [r1, h - 0.003], [r1 + 0.0018, h - 0.002], [r1 + 0.0022, h], [r1 + 0.0006, h + 0.0012], [r1 - 0.0008, h - 0.001], [r0 - 0.0004, 0.006], [0, 0.006]], paper, at, null, null, 48);
  if (!sleeve) return;
  const y0 = h * 0.24, y1 = h * 0.72; c.spin([[R(y0) + 0.0012, y0], [R(y1) + 0.0012, y1], [R(y1) + 0.0002, y1], [R(y0) + 0.0002, y0], [R(y0) + 0.0012, y0]], look(0x1f4a42, 0.75, 0, 0.2), at, null, null, 48);
  for (const a of [0, PI]) c.label(PRINT.cornerlogo, R(y0 + 0.006) + 0.0016, R(y1 - 0.006) + 0.0016, y0 + 0.006, y1 - 0.006, a, 1.9, { r: 0.75 });
};
const lidOn = (c, r, at) => c.spin([[r + 0.003, -0.004], [r + 0.0045, 0], [r + 0.003, 0.004], [r + 0.0005, 0.005], [r - 0.002, 0.015], [r - 0.004, 0.0165], [r - 0.007, 0.0155], [r - 0.012, 0.011], [0, 0.011], [0, 0.0095], [r - 0.004, 0.0095], [r + 0.0015, -0.004], [r + 0.003, -0.004]], look(0x202022, 0.35), at, null, null, 48);

addKinds({
  ...Object.fromEntries(Object.entries(CUP).map(([id, [r0, r1, h]]) => [`cup_${id}`, { name: 'Cup', make(c) { cup(r0, r1, h, [0, 0, 0], c); }, shape: [{ rod: [[0, r0, 0], [0, h - r0, 0]], r: (r0 + r1) / 2 }], grips: upright(h * 0.48, (r0 + r1) / 2 + 0.001) }])),
  ...Object.fromEntries(Object.entries(CUP).map(([id, [r0, r1, h]]) => [`cups_${id}`, { name: 'Cups', make(c) { for (let i = 0; i < 11; i++) cup(r0, r1, h, [0, i * 0.0105, 0], c, i === 0); }, shape: [], grips: {} }])),
  cuplid: { name: 'Lid', make(c) { lidOn(c, 0.0445, [0, 0.004, 0]); c.box(0.009, 0.0012, 0.004, look(0x0a0a0a, 0.8), [0, 0.0202, -0.0395], null, 0.3); }, shape: box(0.045, 0.01, 0.045), grips: { main: { on: [0.02, 0.012, 0.01], thumb: [-0.55, 0.2, 0.8], fingers: [-0.8, -0.42, -0.42], r: 0.02, along: 0.1, over: [0.75, 0.65], loose: 0.5 } } },
  cuplids: { name: 'Lids', make(c) { for (let i = 0; i < 16; i++) lidOn(c, 0.0445, [0, 0.004 + i * 0.0062, 0]); }, shape: [], grips: {} },
  ...Object.fromEntries(Object.entries(SYRUP).map(([id, [name, , , colour]]) => [`syrup_${id}`, { name, make(c) { c.spin([[0, 0.003], [0.034, 0.003], [0.0365, 0], [0.0375, 0.006], [0.0375, 0.165], [0.033, 0.186], [0.017, 0.205], [0.0145, 0.214], [0.0145, 0.236], [0, 0.236]], look(colour, 0.07), null, null, null, 44); c.label(PRINT[`syrup_${id}`], 0.038, 0.038, 0.035, 0.125, 0, 2.5, { r: 0.6 }); c.spin([[0.0165, 0.226], [0.0175, 0.228], [0.0175, 0.245], [0.006, 0.249], [0.0055, 0.25], [0, 0.25]], DARK); }, shape: [{ rod: [[0, 0.04, 0], [0, 0.16, 0]], r: 0.0375 }], grips: {} }])),
  pumphead: { name: 'Pump', make(c) { c.rod(0.0042, 0.0042, 0.05, STEEL, [0, 0.025, 0]); c.spin([[0, 0.046], [0.013, 0.046], [0.0145, 0.05], [0.013, 0.058], [0, 0.0605]], DARK); c.tube([[0, 0.052, 0.008], [0, 0.0535, 0.03], [0, 0.05, 0.052], [0, 0.038, 0.06]], 0.0042, DARK); }, shape: [], grips: {} },
  portafilter: {
    name: 'Portafilter',
    make(c) {
      c.spin([[0, -0.031], [0.026, -0.031], [0.029, -0.027], [0.0295, -0.004], [0.031, 0], [0.0335, 0.0005], [0.0345, -0.002], [0.0345, -0.012], [0.0325, -0.016], [0.0325, -0.03], [0.026, -0.038], [0.012, -0.041], [0, -0.041]], CHROME, null, null, null, 44);
      for (const s of [-1, 1]) { c.box(0.012, 0.005, 0.016, CHROME, [s * 0.036, -0.007, 0], null, 0.3); c.tube([[0, -0.04, 0], [s * 0.007, -0.047, 0], [s * 0.011, -0.052, 0], [s * 0.011, -0.06, 0]], 0.0045, CHROME, null, 9); }
      c.tube([[0, -0.018, 0.03], [0, -0.018, 0.045], [0, -0.0195, 0.06]], 0.007, CHROME, null, 10);
      c.spin([[0, 0], [0.0105, 0], [0.0115, 0.006], [0.0115, 0.022], [0.0135, 0.055], [0.0145, 0.09], [0.0125, 0.106], [0.006, 0.112], [0, 0.113]], look(0x1a1512, 0.32), [0, -0.019, 0.058], [PI / 2 + 0.1, 0, 0]);
      c.spin([[0.0122, 0], [0.013, 0.002], [0.013, 0.006], [0.0122, 0.008]], BRASS, [0, -0.0195, 0.062], [PI / 2 + 0.1, 0, 0]);
    },
    shape: [{ rod: [[0, -0.022, 0.075], [0, -0.028, 0.165]], r: 0.0135 }],
    grips: { main: { on: [0, -0.026, 0.125], thumb: [0, 0.05, -1], fingers: [-0.95, -0.3, 0], r: 0.0135, over: [0.7, 0.5] } },
  },
  grounds: { name: 'Coffee', make(c) { c.spin([[0, -0.026], [0.028, -0.026], [0.029, -0.008], [0.027, -0.002], [0.017, 0.006], [0.007, 0.0105], [0, 0.0115]], GROUNDS, null, null, null, 30); }, shape: [], grips: {} },
  puck: { name: 'Coffee', make(c) { c.spin([[0, -0.026], [0.028, -0.026], [0.0288, -0.009], [0.028, -0.0082], [0, -0.0082]], look(0x35200f, 0.7, 0, 0.35), null, null, null, 30); }, shape: [], grips: {} },
  tamper: { name: 'Tamper', make(c) { c.spin([[0, 0], [0.0285, 0], [0.029, 0.001], [0.029, 0.011], [0.0265, 0.0145], [0.011, 0.0185], [0.0085, 0.026], [0.0085, 0.032]], CHROME, null, null, null, 44); c.spin([[0.0085, 0.031], [0.0125, 0.034], [0.0145, 0.048], [0.0195, 0.066], [0.0205, 0.078], [0.0165, 0.088], [0.008, 0.0925], [0, 0.093]], WOOD, null, null, null, 36); }, shape: [{ rod: [[0, 0.055, 0], [0, 0.075, 0]], r: 0.019 }], grips: { main: { on: [0, 0.072, 0], thumb: [-0.9, -0.35, 0.2], fingers: [-0.25, -0.62, -0.74], r: 0.0205, along: 0.09, over: [0.75, 0.55] } } },
  tampmat: { name: 'Tamping stand', make(c) { c.box(0.15, 0.012, 0.2, RUBBER, [0, 0.006, 0.02], null, 0.4); for (const s of [-1, 1]) c.box(0.016, 0.034, 0.05, DARK, [s * 0.047, 0.028, 0], null, 0.25); c.box(0.09, 0.02, 0.014, DARK, [0, 0.021, 0.046], null, 0.3); }, shape: [], grips: {} },
  knockbox: { name: 'Knock box', make(c) { c.spin([[0, 0.004], [0.07, 0.004], [0.075, 0], [0.079, 0.004], [0.083, 0.11], [0.086, 0.114], [0.084, 0.118], [0.079, 0.114], [0.074, 0.01], [0, 0.01]], look(0x232326, 0.3, 0.6), null, null, null, 44); c.rod(0.0125, 0.0125, 0.158, RUBBER, [0, 0.096, 0], [0, 0, PI / 2]); for (let i = 0; i < 5; i++) c.spin([[0, 0], [0.026, 0], [0.027, 0.012], [0.024, 0.016], [0, 0.0165]], look(0x2f1b0e, 0.8, 0, 0.8), [Math.sin(i * 2.3) * 0.036, 0.012 + i * 0.006, Math.cos(i * 2.3) * 0.036], [Math.sin(i) * 0.5, 0, Math.cos(i * 3) * 0.5], null, 20); }, shape: box(0.08, 0.055, 0.08), grips: {} },
  pitcher: {
    name: 'Milk pitcher',
    make(c) {
      const R = (y) => 0.0455 - 0.0095 * Math.pow(y / 0.105, 1.6), H = 0.105;
      const wall = (u, v) => { const a = v * TAU, out = u < 0.5, y = out ? u * 2 * H : (1 - (u - 0.5) * 2) * (H - 0.003) + 0.003, s = Math.max(0, Math.cos(a - PI)), k = Math.pow(s, 14) * Math.pow(y / H, 7); const r = R(y) + (out ? 0 : -0.0012) + k * 0.013; return [Math.cos(a) * r, y + k * 0.004, Math.sin(a) * r]; };
      c.skin(30, 64, wall, look(0xc9ccd0, 0.2, 1, 0.03)); c.spin([[0, 0], [0.0445, 0], [0.0455, 0.002]], STEEL, null, null, null, 40); c.spin([[0, 0.004], [0.0442, 0.004]], STEEL, null, null, { open: true }, 40);
      c.tube([[0.036, 0.092, 0], [0.05, 0.096, 0], [0.066, 0.09, 0], [0.071, 0.07, 0], [0.069, 0.045, 0], [0.06, 0.028, 0], [0.045, 0.024, 0]], 0.0048, STEEL, null, 10);
    },
    shape: [{ rod: [[0.0705, 0.04, 0], [0.0705, 0.08, 0]], r: 0.0055 }], grips: upright(0.06, 0.0075, 0.071),
  },
  espressomachine: {
    name: 'Espresso machine',
    make(c) {
      // feet, the drip tray with its grille, the back, the hood with the groups under it
      for (const x of [-0.31, 0.31]) for (const z of [-0.2, 0.2]) c.rod(0.016, 0.019, 0.03, DARK, [x, 0.015, z]);
      c.box(0.72, 0.045, 0.5, RED, [0, 0.05, 0], null, 0.25); c.box(0.6, 0.006, 0.23, look(0x26272a, 0.5, 0.8), [0, 0.0735, 0.115], null, 0.2);
      for (let i = 0; i < 25; i++) c.box(0.006, 0.0045, 0.215, CHROME, [-0.288 + i * 0.024, 0.0765, 0.115], null, 0.4);
      c.box(0.62, 0.0045, 0.006, CHROME, [0, 0.0765, 0.222], null, 0.4);
      c.box(0.68, 0.28, 0.2, STEEL, [0, 0.21, -0.13], null, 0.08); c.box(0.6, 0.2, 0.004, look(0xd6d8da, 0.12, 1), [0, 0.2, -0.0285], null, 0.2);
      c.box(0.74, 0.12, 0.42, RED, [0, 0.39, -0.03], null, 0.22); c.box(0.66, 0.05, 0.02, look(0x141416, 0.2), [0, 0.392, 0.176], null, 0.3);
      for (const s of [-1, 1]) { c.box(0.018, 0.37, 0.44, RED, [s * 0.362, 0.245, -0.03], null, 0.4); c.box(0.004, 0.3, 0.32, CHROME, [s * 0.3725, 0.25, -0.03], null, 0.3); }
      // cups warming on top, behind their rail
      c.tube([[-0.34, 0.485, 0.15], [0, 0.485, 0.16], [0.34, 0.485, 0.15]], 0.0045, CHROME); for (const x of [-0.34, 0, 0.34]) c.rod(0.004, 0.004, 0.04, CHROME, [x, 0.466, x ? 0.15 : 0.16]);
      for (let i = 0; i < 12; i++) { const at = [-0.29 + (i % 6) * 0.115, 0.451, i < 6 ? 0.08 : -0.03]; c.spin([[0, 0], [0.017, 0], [0.019, 0.003], [0.03, 0.03], [0.032, 0.05], [0.0305, 0.05], [0.027, 0.03], [0.015, 0.006], [0, 0.006]], L.china, at, null, null, 26); c.tube([[at[0] + 0.03, at[1] + 0.04, at[2]], [at[0] + 0.045, at[1] + 0.034, at[2]], [at[0] + 0.028, at[1] + 0.017, at[2]]], 0.0032, L.china, null, 7); }
      // two groups
      for (const x of [-0.14, 0.15]) { c.rod(0.041, 0.043, 0.042, CHROME, [x, 0.312, 0.11], null, null, 40); c.rod(0.05, 0.05, 0.016, CHROME, [x, 0.337, 0.11], null, null, 40); c.rod(0.037, 0.037, 0.012, DARK, [x, 0.291, 0.11]); c.box(0.07, 0.03, 0.12, CHROME, [x, 0.33, 0.04], null, 0.3); }
      // gauges, lights, the badge
      for (const x of [-0.04, 0.045]) { c.rod(0.024, 0.024, 0.012, CHROME, [x, 0.392, 0.186], [PI / 2, 0, 0], null, 34); c.rod(0.0205, 0.0205, 0.0125, WHITE, [x, 0.392, 0.1865], [PI / 2, 0, 0], null, 30); for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; c.box(0.0012, 0.004, 0.001, DARK, [x + Math.sin(a) * 0.0168, 0.392 + Math.cos(a) * 0.0168, 0.1932], [0, 0, -a], 0.2); } c.box(0.0016, 0.017, 0.001, look(0xb0201a, 0.4), [x + 0.004, 0.3985, 0.1936], [0, 0, -0.6], 0.2); }
      for (const [x, colour] of [[-0.24, 0x2fae5a], [0.25, 0x2fae5a]]) { c.rod(0.0145, 0.0145, 0.012, CHROME, [x, 0.392, 0.187], [PI / 2, 0, 0]); c.rod(0.0105, 0.0105, 0.013, look(colour, 0.3), [x, 0.392, 0.1885], [PI / 2, 0, 0]); }
      // hot water in the middle, a steam wand on the right
      c.tube([[0.005, 0.33, 0.12], [0.005, 0.31, 0.15], [0.005, 0.27, 0.158], [0.005, 0.245, 0.158]], 0.0055, CHROME); c.rod(0.0085, 0.0085, 0.014, CHROME, [0.005, 0.24, 0.158]);
      c.tube([[0.325, 0.345, 0.17], [0.34, 0.335, 0.2], [0.352, 0.27, 0.212], [0.36, 0.2, 0.216], [0.364, 0.128, 0.218]], 0.0045, CHROME); c.ball(0.0062, CHROME, [0.3642, 0.126, 0.218]); c.tube([[0.345, 0.31, 0.206], [0.355, 0.25, 0.2135]], 0.0085, RUBBER);
      c.rod(0.0195, 0.021, 0.03, look(0x1a1512, 0.4), [0.325, 0.392, 0.195], [PI / 2, 0, 0], null, 12); c.rod(0.007, 0.007, 0.032, CHROME, [0.325, 0.392, 0.196], [PI / 2, 0, 0]);
    }, shape: [], grips: {},
  },
  coffeegrinder: {
    name: 'Grinder',
    make(c) {
      c.box(0.17, 0.028, 0.29, DARK, [0, 0.014, 0.02], null, 0.3); c.box(0.13, 0.3, 0.13, RED, [0, 0.17, -0.05], null, 0.2); c.box(0.15, 0.07, 0.19, RED, [0, 0.33, -0.02], null, 0.3); c.rod(0.055, 0.062, 0.03, CHROME, [0, 0.378, -0.03]);
      // beans in their hopper, up to the brim
      c.spin([[0.034, 0], [0.036, 0.0], [0.082, 0.12], [0.084, 0.165], [0.0815, 0.165], [0.08, 0.121], [0.034, 0.002]], look(0x57626a, 0.05), [0, 0.392, -0.03], null, null, 40); c.spin([[0, 0.15], [0.05, 0.148], [0.081, 0.138], [0.0805, 0.13]], BEAN, [0, 0.392, -0.03], null, null, 30);
      for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90) * 0.076; c.ball(0.0052, BEAN, [Math.cos(a) * r, 0.392 + 0.152 - r * r * 1.6 + (i % 3) * 0.0016, -0.03 + Math.sin(a) * r], [1, 0.62, 1.45], null, 6); }
      // the chute, the fork the portafilter hangs in, the button behind it
      c.box(0.05, 0.05, 0.05, DARK, [0, 0.29, 0.085], [0.3, 0, 0], 0.3); c.rod(0.016, 0.02, 0.022, DARK, [0, 0.258, 0.094]);
      for (const s of [-1, 1]) c.tube([[s * 0.02, 0.19, 0.01], [s * 0.04, 0.19, 0.05], [s * 0.043, 0.19, 0.115]], 0.0042, CHROME); c.rod(0.012, 0.012, 0.01, CHROME, [0.045, 0.335, 0.078], [PI / 2, 0, 0]); c.rod(0.009, 0.009, 0.012, look(0x2fae5a, 0.3), [0.045, 0.335, 0.079], [PI / 2, 0, 0]);
    }, shape: [], grips: {},
  },
  cafecounter: {
    name: 'Counter',
    make(c) {
      const slate = look((p) => mixed(0x3b3a38, 0x54524e, 0.5 + 0.5 * Math.sin(p.x * 31 + Math.sin(p.z * 22) * 2)), 0.32, 0, 0.25), plank = look((p) => mixed(0x7a4f2c, 0x5c3a1e, 0.5 + 0.5 * Math.sin(p.y * 60 + Math.sin(p.x * 9) * 2)), 0.5, 0, 0.35);
      c.box(2.72, 0.04, 0.78, slate, [0, 0.9, -0.63], null, 0.2); c.box(2.66, 0.86, 0.68, DARK, [0, 0.44, -0.62], null, 0.02);
      for (let i = 0; i < 18; i++) c.box(0.146, 0.86, 0.02, plank, [-1.258 + i * 0.148, 0.45, -0.975], null, 0.2);
      for (let i = 0; i < 5; i++) { c.box(0.5, 0.66, 0.018, look(0x2b2c2e, 0.45), [-1.06 + i * 0.53, 0.47, -0.272], null, 0.3); c.rod(0.006, 0.006, 0.26, BRASS, [-1.06 + i * 0.53, 0.74, -0.25], [0, 0, PI / 2]); }
    }, shape: [], grips: {},
  },
  napkins: { name: 'Napkins', make(c) { c.box(0.13, 0.09, 0.13, look(0x232326, 0.35, 0.6), [0, 0.045, 0], null, 0.1); for (let i = 0; i < 9; i++) c.box(0.118, 0.0014, 0.118, look(i % 2 ? 0xd8c4a0 : 0xceb88f, 0.9, 0, 0.3), [Math.sin(i) * 0.001, 0.091 + i * 0.0017, 0], [0, Math.sin(i * 3) * 0.03, 0], 0.2); }, shape: [], grips: {} },
  tipjar: { name: 'Tips', make(c) { c.spin([[0, 0.003], [0.045, 0.003], [0.049, 0], [0.052, 0.008], [0.052, 0.12], [0.046, 0.132], [0.046, 0.142], [0.0485, 0.145], [0.044, 0.145], [0.043, 0.132], [0.049, 0.119], [0.049, 0.01], [0, 0.008]], look(0x9fb4b4, 0.05), null, null, null, 40); for (let i = 0; i < 9; i++) c.box(0.06, 0.0012, 0.026, look(0xb8c4a8, 0.8), [Math.sin(i * 2) * 0.012, 0.03 + i * 0.013, Math.cos(i * 3) * 0.012], [Math.sin(i * 5) * 0.8, i * 1.3, Math.cos(i * 4) * 0.7], 0.2); for (let i = 0; i < 26; i++) c.rod(0.011, 0.011, 0.0016, look(i % 3 ? 0xb9bcc0 : 0xb06a3a, 0.3, 1), [Math.sin(i * 2.4) * 0.032 * Math.sqrt(i / 26), 0.012 + (i % 7) * 0.003, Math.cos(i * 2.4) * 0.032 * Math.sqrt(i / 26)], [Math.sin(i) * 0.4, 0, Math.cos(i) * 0.4], null, 16); }, shape: [], grips: {} },
});
// a round button, faintly lit
addKinds({ syrup_cap: { name: 'Button', make(c) { c.rod(0.0098, 0.0098, 0.006, look(0x37c268, 0.25), [0, 0, 0], [PI / 2, 0, 0]); }, shape: [], grips: {} } });
