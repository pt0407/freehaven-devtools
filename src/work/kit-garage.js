// The garage: wheels with their nuts, brakes, the wrenches, the cart they lie on
// and the lift the car stands on. Wheels, nuts and brakes have their axle along z,
// the outer face toward him.
import * as THREE from 'three';
import { addKinds, look, STEEL, BRUSHED, DARK, RUBBER, CHROME, PI, TAU } from './kit.js';

const mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
const RED = look(0xa61c1c, 0.35, 0, 0.05), YELLOW = look(0xe0a512, 0.45, 0, 0.1), IRON = look((p) => mixed(0x4a4543, 0x7a4a30, 0.5 + 0.5 * Math.sin(p.x * 160 + Math.sin(p.y * 90) * 3)), 0.7, 0.55, 0.3), BLACK = look(0x101113, 0.55, 0, 0.1);
const FACE = [PI / 2, 0, 0];                                                       // a turned thing laid with its axle toward him
export const WHEEL = { r: 0.335, half: 0.112, rim: 0.232, ring: 0.0572, seat: 0.046 };
export const stud = (i, n = 5) => { const a = PI / 2 - i / n * TAU; return [Math.cos(a) * WHEEL.ring, Math.sin(a) * WHEEL.ring]; };

// a tyre on an alloy wheel; `wear` 0 new, 1 bald
function roadwheel(c, wear) {
  const { r, half: h, rim: R } = WHEEL, old = wear > 0.5, tread = 0.0085 * (1 - wear * 0.88), dust = old ? 0.9 : 0.1;
  const rubber = look((p) => mixed(0x17181a, 0x6b6156, dust * (0.24 + 0.07 * Math.sin(p.x * 41 + p.y * 33) * Math.sin(p.y * 57 - p.z * 40) + 0.05 * Math.sin(Math.hypot(p.x, p.y) * 260))), 0.86, 0, 0.25), alloy = look((p) => { const d = Math.hypot(p.x, p.y); return mixed(0xb9bdc2, 0x4d443c, dust * (0.22 + 0.5 * Math.max(0, d - 0.12) * 5 * (0.5 + 0.5 * Math.sin(p.x * 77 + p.y * 53)))); }, old ? 0.42 : 0.2, 0.85, 0.05);
  // round the tread: four grooves, and slanted cuts across the blocks between them
  c.skin(260, 46, (u, v) => {
    const a = u * TAU, x = v * 2 - 1, e = Math.abs(x), z = x * h, round = r - 0.012 * Math.pow(e, 7) - 0.004 * e * e;
    const groove = [-0.58, -0.2, 0.2, 0.58].some((g) => Math.abs(x - g) < 0.055), cut = e < 0.98 && e > 0.24 && ((u * 64 + Math.abs(x) * 1.7 + (x > 0 ? 0.5 : 0)) % 1) < 0.17, q = round - (groove ? tread : cut ? tread * 0.7 : 0);
    return [Math.cos(a) * q, Math.sin(a) * q, z];
  }, rubber);
  for (const s of [-1, 1]) c.skin(150, 16, (u, v) => {
    const a = (s > 0 ? u : 1 - u) * TAU, q = r - 0.012 - v * (r - 0.012 - R), bulge = Math.sin(v * PI) * 0.011, rib = v > 0.86 ? 0.003 : Math.abs(v - 0.44) < 0.16 && (u * 50 % 1) < 0.36 && (u * 5 % 1) < 0.55 ? 0.0016 : Math.abs(v - 0.7) < 0.02 ? 0.0014 : 0;
    return [Math.cos(a) * q, Math.sin(a) * q, s * (h - 0.004 + bulge + rib)];
  }, rubber);
  // the rim: barrel, lip, ten spokes in pairs, the middle with its five holes
  c.spin([[R - 0.02, -h * 0.96], [R + 0.004, -h * 0.94], [R + 0.002, -h * 0.7], [R - 0.016, -h * 0.5], [R - 0.022, h * 0.4], [R - 0.012, h * 0.75], [R + 0.006, h * 0.93], [R + 0.004, h * 1.0], [R - 0.006, h * 1.0], [R - 0.014, h * 0.8]], alloy, null, FACE, null, 80);
  for (let k = 0; k < 10; k++) {
    const mid = Math.floor(k / 2) / 5 * TAU + PI / 2 + PI / 5, side = k % 2 ? 1 : -1;
    c.skin(16, 14, (u, v) => { const q = u * TAU, d = 0.058 + v * (R - 0.066), w = 0.0135 - 0.002 * v, t = 0.013 - 0.003 * v, off = side * (0.017 + 0.02 * v), sq = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.55), x = off + sq(Math.cos(q)) * w, z = 0.03 + 0.062 * v * v * v + 0.012 * v + sq(Math.sin(q)) * t, ca = Math.cos(mid), sa = Math.sin(mid); return [ca * d - sa * x, sa * d + ca * x, z]; }, alloy);
  }
  c.spin([[0.0, 0.0], [0.084, 0.0], [0.086, 0.024], [0.08, 0.04], [0.074, 0.043], [0.036, 0.043], [0.034, 0.05], [0.028, 0.0535], [0, 0.0545]].map(([a, b]) => [a, b]), alloy, null, FACE, null, 60);
  c.spin([[0, 0.0548], [0.0265, 0.0542]], look(0x121316, 0.25), null, FACE, null, 40); c.spin([[0.0265, 0.0544], [0.0285, 0.0538]], CHROME, null, FACE, null, 40);
  for (let i = 0; i < 5; i++) { const [x, y] = stud(i); c.rod(0.0155, 0.0155, 0.0024, look(0x1a1a1b, 0.6, 0.4), [x, y, 0.0428], FACE, null, 24); c.rod(0.007, 0.007, 0.004, look(0x050506, 0.9), [x, y, 0.0428], FACE, null, 14); }
  c.rod(0.0035, 0.0028, 0.03, BLACK, [Math.cos(0.32) * (R - 0.03), Math.sin(0.32) * (R - 0.03), h * 0.84], [PI / 2, 0, 0]);
  if (!old) { c.box(0.075, 0.0006, 0.09, look(0xf2f0e8, 0.6), [0, r - 0.0002, 0.04], null, 0.02); c.box(0.06, 0.0008, 0.024, look(0x1c4a8c, 0.5), [0, r, 0.066], null, 0.02); for (const [z, k] of [[-0.012, 0xc62f2f], [0.012, 0x2f58c6]]) c.spin([[r + 0.0004, z - 0.002], [r + 0.0004, z + 0.002]], look(k, 0.7), null, FACE, null, 90); } else { c.rod(0.006, 0.006, 0.002, CHROME, [r * 0.99 * Math.cos(1.1), r * 0.99 * Math.sin(1.1), 0.05], [0, 0, 1.1 - PI / 2]); }
}
const grab = { on: [WHEEL.r - 0.036, 0.02, 0.0], thumb: [0.1, 1, 0], fingers: [-0.18, 0, -0.98], r: 0.036, over: [0.35, 0.3], loose: 0.5 };
const hex = (c, r, long, at, l) => c.rod(r, r, long, l, at, FACE, null, 6);

addKinds({
  wheel_old: { name: 'Worn wheel', make(c) { roadwheel(c, 0.95); }, shape: [], grips: { main: grab } },
  wheel_new: { name: 'New wheel', make(c) { roadwheel(c, 0); }, shape: [], grips: { main: grab } },
  lugnut: { name: 'Wheel nut', make(c) { c.spin([[0.0085, 0.0], [0.0118, 0.004], [0.0122, 0.0065]], CHROME, null, FACE, null, 28); hex(c, 0.0112, 0.02, [0, 0, 0.0155], CHROME); c.spin([[0.0098, 0.0245], [0.006, 0.0285], [0, 0.0295]], CHROME, null, FACE, null, 28); }, shape: [], grips: { main: { on: [0, 0, 0.018], thumb: [-0.2, 0.5, -0.85], fingers: [-0.45, 0.1, -0.88], r: 0.0105, along: 0.1, over: [0.7, 0.62] } } },
  capbolt: { name: 'Caliper bolt', make(c) { hex(c, 0.0095, 0.011, [0, 0, 0.0065], STEEL); c.rod(0.0125, 0.0125, 0.002, STEEL, [0, 0, 0.001], FACE); c.rod(0.005, 0.005, 0.034, BRUSHED, [0, 0, -0.017], FACE, null, 14); }, shape: [], grips: { main: { on: [0, 0, 0.008], thumb: [-0.2, 0.5, -0.85], fingers: [-0.45, 0.1, -0.88], r: 0.0095, along: 0.1, over: [0.72, 0.64] } } },
  // the disc on its hub, the five studs, the bracket the pads sit in
  brakedisc: { name: 'Brake disc', make(c) {
    const swept = look((p) => { const d = Math.hypot(p.x, p.y); return d > 0.147 || d < 0.092 ? mixed(0x6d5344, 0x8a6a50, 0.5 + 0.5 * Math.sin(p.x * 130 + p.y * 90)) : mixed(0xb4b6b8, 0x8f9193, 0.5 + 0.5 * Math.sin(d * 2400)); }, 0.32, 0.9, 0.06);
    c.spin([[0.086, 0.0], [0.15, 0.0], [0.15, -0.008], [0.086, -0.008]], swept, null, FACE, null, 90); c.spin([[0.086, -0.016], [0.15, -0.016], [0.15, -0.024], [0.086, -0.024]], swept, null, FACE, null, 90);
    for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; c.box(0.05, 0.004, 0.008, IRON, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.012], [0, 0, a], 0.1); }
    c.spin([[0.088, -0.004], [0.086, 0.022], [0.08, 0.028], [0.034, 0.028]], IRON, null, FACE, null, 60); c.spin([[0.034, 0.02], [0.033, 0.042], [0.026, 0.046], [0, 0.047]], look(0x8b8d8f, 0.4, 0.9, 0.1), null, FACE, null, 40);
    for (let i = 0; i < 5; i++) { const [x, y] = stud(i); c.rod(0.006, 0.006, 0.042, BRUSHED, [x, y, 0.049], FACE, null, 14); for (let k = 0; k < 9; k++) c.rod(0.0066, 0.0066, 0.0016, look(0x7d8083, 0.4, 1), [x, y, 0.036 + k * 0.0038], FACE, null, 12); }
    for (const y of [-1, 1]) c.box(0.032, 0.026, 0.066, IRON, [0.126 - Math.abs(y) * 0.012, 0.045 + y * 0.08, -0.016], [0, 0, y * 0.45], 0.25);
  }, shape: [], grips: {} },
  caliper: { name: 'Brake caliper', make(c) {
    const paint = look((p) => mixed(0xa81d1b, 0x5a1512, 0.3 + 0.3 * Math.sin(p.x * 90 + p.y * 70)), 0.42, 0.1, 0.12);
    c.box(0.066, 0.118, 0.024, paint, [0, 0, 0.026], null, 0.35); c.box(0.034, 0.112, 0.07, paint, [0.032, 0, -0.008], null, 0.35); c.box(0.074, 0.1, 0.03, paint, [-0.002, 0, -0.05], null, 0.35); c.rod(0.028, 0.028, 0.02, paint, [0, 0, -0.07], FACE);
    for (const y of [-1, 1]) { c.box(0.026, 0.034, 0.02, paint, [0.004, y * 0.072, 0.02], null, 0.4); c.rod(0.0125, 0.0125, 0.008, BRUSHED, [0.004, y * 0.076, 0.0325], FACE); }
    c.tube([[0.03, -0.03, -0.06], [0.07, -0.02, -0.09], [0.1, 0.05, -0.13], [0.08, 0.13, -0.16]], 0.0055, BLACK, null, 8); c.rod(0.004, 0.003, 0.014, BRUSHED, [0.03, 0.062, -0.046]);
  }, shape: [], grips: { main: { on: [0.02, 0.0, 0.02], thumb: [0.05, 1, 0.1], fingers: [-0.55, 0, -0.83], r: 0.03, over: [0.55, 0.42] } } },
  pads_old: { name: 'Worn pads', make(c) { for (const z of [-1, 1]) { c.box(0.052, 0.104, 0.005, IRON, [0, 0, z * 0.0185 - 0.012], null, 0.2); c.box(0.046, 0.09, 0.0025, look(0x2b2624, 0.95, 0, 0.5), [0, 0, z * 0.0148 - 0.012], null, 0.2); } }, shape: [], grips: { main: { on: [0.012, 0, -0.012], thumb: [0.1, 1, 0], fingers: [-0.5, 0, -0.86], r: 0.024, over: [0.6, 0.5] } } },
  pads_new: { name: 'New pads', make(c) { for (const z of [-1, 1]) { c.box(0.052, 0.104, 0.005, look(0x15161a, 0.4), [0, 0, z * 0.0215 - 0.012], null, 0.2); c.box(0.046, 0.09, 0.008, look(0x6c6459, 0.9, 0, 0.5), [0, 0, z * 0.0148 - 0.012], null, 0.2); } c.box(0.05, 0.004, 0.034, look(0xb8bcc0, 0.3, 0.9), [0, 0.054, -0.012], null, 0.2); }, shape: [], grips: { main: { on: [0.012, 0, -0.012], thumb: [0.1, 1, 0], fingers: [-0.5, 0, -0.86], r: 0.026, over: [0.55, 0.45] } } },
  padbox: { name: 'Box of pads', make(c) { c.box(0.15, 0.052, 0.11, look(0xd9512a, 0.7), [0, 0.026, 0], null, 0.03); c.box(0.13, 0.001, 0.05, look(0xf6f2e8, 0.7), [0, 0.0525, -0.02], null, 0.02); c.box(0.1, 0.0012, 0.018, look(0x1b1b1d, 0.7), [0, 0.0528, -0.02], null, 0.02); }, shape: [], grips: {} },
  // cordless: the socket is at the origin and looks away from him
  impactwrench: { name: 'Impact wrench', make(c) {
    c.rod(0.0165, 0.0165, 0.05, look(0x3c3f43, 0.35, 0.9), [0, 0, 0.022], FACE); c.rod(0.0128, 0.0128, 0.0012, look(0x08080a, 0.9), [0, 0, -0.0036], FACE, null, 6); c.rod(0.011, 0.011, 0.03, STEEL, [0, 0, 0.058], FACE);
    c.spin([[0.02, 0.062], [0.03, 0.07], [0.036, 0.095], [0.037, 0.13]].map(([a, b]) => [a, b]), look(0x55595e, 0.4, 0.8), null, FACE, null, 32); c.spin([[0.0385, 0.128], [0.04, 0.15], [0.04, 0.225], [0.034, 0.242], [0, 0.246]], RED, null, FACE, null, 32); for (let k = 0; k < 5; k++) c.box(0.05, 0.003, 0.004, BLACK, [0, 0.012 - k * 0.007, 0.2435], null, 0.2);
    c.skin(18, 14, (u, v) => { const a = u * TAU; return [Math.cos(a) * (0.0175 + 0.003 * Math.sin(v * 9)), -0.03 - v * 0.115, 0.182 + v * 0.026 + Math.sin(a) * (0.023 + 0.003 * Math.sin(v * 7 + 1))]; }, BLACK); c.box(0.013, 0.028, 0.012, look(0xc22a22, 0.4), [0, -0.055, 0.16], [0.15, 0, 0], 0.4);
    c.box(0.07, 0.03, 0.1, BLACK, [0, -0.156, 0.2], null, 0.25); c.box(0.072, 0.052, 0.115, look(0x1d1f22, 0.5), [0, -0.194, 0.2], null, 0.2); c.box(0.05, 0.014, 0.002, RED, [0, -0.19, 0.2585], null, 0.2); for (let k = 0; k < 3; k++) c.box(0.007, 0.004, 0.002, look(0x49d06a, 0.3), [-0.012 + k * 0.012, -0.174, 0.2585], null, 0.2);
  }, shape: [], grips: { main: { on: [0, -0.078, 0.192], thumb: [0, 1, -0.12], fingers: [-0.32, 0, -0.95], r: 0.021, over: [0.85, 0.5] } } },
  // the drive at the origin looking away from him, the handle out to the right
  torquewrench: { name: 'Torque wrench', make(c) {
    c.rod(0.0155, 0.0155, 0.036, look(0x3c3f43, 0.35, 0.9), [0, 0, 0.015], FACE); c.rod(0.012, 0.012, 0.0012, look(0x08080a, 0.9), [0, 0, -0.0036], FACE, null, 6); c.rod(0.021, 0.021, 0.026, CHROME, [0, 0, 0.044], FACE); c.rod(0.012, 0.012, 0.004, look(0x2a2c30, 0.4), [0, 0, 0.0585], FACE);
    const side = [0, 0, PI / 2]; c.rod(0.0105, 0.0105, 0.28, CHROME, [0.155, 0, 0.044], side); c.rod(0.0145, 0.0145, 0.075, look(0x2a2c30, 0.45), [0.27, 0, 0.044], side); c.rod(0.0125, 0.0165, 0.12, BLACK, [0.365, 0, 0.044], side); for (let k = 0; k < 11; k++) c.rod(0.0172, 0.0172, 0.0035, RUBBER, [0.316 + k * 0.0098, 0, 0.044], side); c.rod(0.015, 0.015, 0.012, RED, [0.431, 0, 0.044], side); c.box(0.05, 0.001, 0.012, look(0xf4f4f0, 0.5), [0.27, 0.0148, 0.044], null, 0.1);
  }, shape: [], grips: { main: { on: [0.365, 0, 0.044], thumb: [-1, 0, 0], fingers: [0, -0.35, -0.94], r: 0.0172, over: [0.85, 0.5] } } },
  nuttray: { name: 'Magnetic tray', make(c) { c.spin([[0, 0.004], [0.066, 0.004], [0.074, 0.02], [0.077, 0.02], [0.07, 0], [0, 0]], STEEL, null, null, null, 48); c.rod(0.03, 0.03, 0.002, BLACK, [0, 0.005, 0]); }, shape: [], grips: {} },
  toolcart: { name: 'Tool cart', make(c) {
    c.box(0.62, 0.03, 0.44, look(0x17181a, 0.85, 0, 0.3), [0, 0.905, 0], null, 0.2); c.box(0.6, 0.62, 0.42, RED, [0, 0.58, 0], null, 0.03); for (let k = 0; k < 5; k++) { const y = 0.83 - k * 0.118; c.box(0.56, 0.106, 0.012, RED, [0, y, 0.211], null, 0.1); c.box(0.5, 0.014, 0.018, BRUSHED, [0, y + 0.036, 0.221], null, 0.3); }
    for (const x of [-1, 1]) { c.box(0.014, 0.03, 0.44, STEEL, [x * 0.307, 0.925, 0], null, 0.2); for (const z of [-1, 1]) { c.rod(0.05, 0.05, 0.03, RUBBER, [x * 0.24, 0.05, z * 0.16], [0, 0, PI / 2]); c.box(0.03, 0.2, 0.03, DARK, [x * 0.24, 0.17, z * 0.16], null, 0.1); } } c.box(0.6, 0.03, 0.014, STEEL, [0, 0.925, -0.215], null, 0.2);
  }, shape: [], grips: {} },
  wheelstand: { name: 'Wheel stand', make(c) { for (const z of [-0.09, 0.09]) c.rod(0.016, 0.016, 0.62, STEEL, [0, 0.5, z], [0, 0, PI / 2]); for (const x of [-0.29, 0.29]) { for (const z of [-0.11, 0.11]) c.box(0.03, 0.52, 0.03, YELLOW, [x, 0.26, z], null, 0.1); c.box(0.03, 0.03, 0.26, YELLOW, [x, 0.49, 0], null, 0.1); c.box(0.03, 0.03, 0.26, YELLOW, [x, 0.12, 0], null, 0.1); } c.box(0.58, 0.02, 0.24, BRUSHED, [0, 0.13, 0], null, 0.1); }, shape: [], grips: {} },
  // two posts and the arms under the sills; the car is put on it by the job
  carlift: { name: 'Lift', make(c) {
    for (const x of [-1, 1]) { const px = x * 1.62; c.box(0.3, 3.1, 0.05, YELLOW, [px, 1.55, 0.13], null, 0.05); for (const z of [-0.12, 0.1]) c.box(0.05, 3.1, 0.24, YELLOW, [px + x * 0.125, 1.55, z * 0.2], null, 0.05); c.box(0.5, 0.03, 0.62, YELLOW, [px + x * 0.05, 0.015, 0], null, 0.05); c.box(0.2, 0.62, 0.17, BLACK, [px, 0.86, -0.01], null, 0.1); c.rod(0.02, 0.02, 2.9, BRUSHED, [px, 1.5, 0]); for (let k = 0; k < 4; k++) c.rod(0.012, 0.012, 0.012, STEEL, [px - 0.1 + (k % 2) * 0.2, 0.034, k < 2 ? -0.24 : 0.24]); }
  }, shape: [], grips: {} },
  scrapbin: { name: 'Scrap', make(c) { c.spin([[0, 0.01], [0.15, 0.01], [0.17, 0.44], [0.18, 0.45], [0.18, 0.46], [0.165, 0.46], [0.14, 0.03], [0, 0.03]], look(0x3b5a3e, 0.6, 0, 0.2), null, null, null, 40); c.spin([[0.168, 0.3], [0.172, 0.31], [0.17, 0.32]], look(0x2d4630, 0.6), null, null, null, 40); }, shape: [], grips: {} },
});
