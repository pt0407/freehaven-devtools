// The clinic: what stands on the nurse's trolley, and a syringe that fills.
import * as THREE from 'three';
import { Item } from '../acts/items.js';
import { addKinds, addPrint, face, look, STEEL, BRUSHED, DARK, RUBBER, CHROME, WHITE, PI, TAU } from './kit.js';

const CLEAR = look(0xe6eef0, 0.12, 0, 0), BLUE = look(0x2c4a78, 0.75, 0, 0.35), PALE = look(0xdfe3e4, 0.4, 0, 0.03), ORANGE = look(0xe0662a, 0.45);
export const VIALS = { flu: ['FLU', '#2f6fb8', 0xe8eef2], pen: ['PENICILLIN', '#b8452f', 0xf0e6c8], sal: ['SALINE', '#3f8f55', 0xeef2f3] };
Object.entries(VIALS).forEach(([id, [name, ink]], i) => addPrint(`vial_${id}`, [8, 1590 + i * 96, 380, 88], '#fbfbf8', (g, w, h, say) => { g.fillStyle = ink; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 8, w, 8); say(name, w * 0.25, h * 0.52, name.length > 7 ? 25 : 38, ink, '900 {}px Arial', w * 0.44); say(name, w * 0.75, h * 0.52, name.length > 7 ? 25 : 38, ink, '900 {}px Arial', w * 0.44); say('10 mL multi-dose', w * 0.25, h * 0.79, 12, '#444', '600 {}px Arial'); say('10 mL multi-dose', w * 0.75, h * 0.79, 12, '#444', '600 {}px Arial'); }));
addPrint('plasterbox', [8, 1884, 380, 150], '#f7f4ec', (g, w, h, say) => { g.fillStyle = '#c8452f'; g.fillRect(0, 0, w, 40); say('STICKRITE', w / 2, 24, 30, '#fff', '900 {}px Arial'); say('30 fabric plasters', w / 2, 66, 19, '#333', '600 {}px Arial'); g.fillStyle = '#d9a67a'; g.beginPath(); g.roundRect(w * 0.26, 90, w * 0.48, 36, 18); g.fill(); g.fillStyle = '#efc8a4'; g.fillRect(w * 0.42, 94, w * 0.16, 28); });

const vial = (id) => ({ name: VIALS[id][0], make(c) {
  c.spin([[0, 0], [0.0125, 0], [0.0135, 0.002], [0.0135, 0.034], [0.011, 0.039], [0.0075, 0.041], [0.0075, 0.045]], look(VIALS[id][2], 0.1, 0, 0), null, null, null, 32); c.label(`vial_${id}`, 0.01365, 0.01365, 0.008, 0.029, 0, TAU);
  c.spin([[0.0088, 0.0438], [0.0092, 0.046], [0.0092, 0.051], [0.0082, 0.0522], [0.004, 0.0522]], BRUSHED, null, null, null, 32); c.rod(0.0042, 0.0042, 0.0006, look(0x8a8d90, 0.8), [0, 0.0523, 0]);
}, shape: [], grips: {} });

addKinds({
  vial_flu: vial('flu'), vial_pen: vial('pen'), vial_sal: vial('sal'),
  // point down at the origin, the barrel above it
  syringe: { name: 'Syringe', make(c) {
    c.rod(0.00055, 0.00055, 0.034, STEEL, [0, 0.017, 0], null, null, 10); c.rod(0.0024, 0.0036, 0.012, look(0x3f9a6a, 0.35), [0, 0.039, 0], null, null, 16); c.rod(0.0028, 0.0028, 0.006, CLEAR, [0, 0.047, 0], null, null, 16);
    for (let k = 0; k < 11; k++) c.rod(0.00965, 0.00965, 0.0005, DARK, [0, 0.0535 + k * 0.0062, 0], null, null, 28); c.box(0.04, 0.0025, 0.017, CLEAR, [0, 0.1215, 0], null, 0.4);
  }, shape: [], grips: { main: { on: [0, 0.112, 0.002], thumb: [0, 0.96, -0.28], fingers: [-0.62, 0, -0.78], r: 0.0105, along: 0.1, over: [0.62, 0.6] } } },
  plunger: { name: 'Plunger', make(c) { c.rod(0.0088, 0.0088, 0.005, RUBBER, [0, 0.0025, 0], null, null, 26); c.box(0.013, 0.078, 0.0022, WHITE, [0, 0.043, 0]); c.box(0.0022, 0.078, 0.013, WHITE, [0, 0.043, 0]); c.rod(0.0115, 0.0115, 0.0025, WHITE, [0, 0.083, 0], null, null, 28); }, shape: [], grips: {} },
  thermometer: { name: 'Thermometer', make(c) {                                    // held like a pistol, looking away from him
    c.box(0.036, 0.042, 0.105, PALE, [0, 0, 0.03], null, 0.4); c.rod(0.0135, 0.016, 0.02, look(0x2f6fb8, 0.4), [0, 0.001, -0.031], [PI / 2, 0, 0]); c.rod(0.0085, 0.0085, 0.001, look(0x0a0a10, 0.15), [0, 0.001, -0.0412], [PI / 2, 0, 0]); c.skin(16, 10, (u, v) => { const a = u * TAU; return [Math.cos(a) * 0.0165, -0.014 - v * 0.09, 0.045 + v * 0.022 + Math.sin(a) * 0.019]; }, PALE); c.box(0.034, 0.008, 0.04, PALE, [0, -0.105, 0.067], null, 0.4); c.box(0.01, 0.02, 0.008, look(0x2f6fb8, 0.4), [0, -0.032, 0.023], null, 0.4);
  }, shape: [], grips: { main: { on: [0, -0.055, 0.056], thumb: [0, 1, -0.2], fingers: [-0.32, 0, -0.95], r: 0.0175, over: [0.85, 0.5] } } },
  cuff: { name: 'Cuff', make(c) { c.skin(40, 6, (u, v) => { const a = u * TAU * 1.7, r = 0.026 + u * 0.017; return [Math.cos(a) * r, v * 0.125, Math.sin(a) * r]; }, BLUE); c.skin(40, 6, (u, v) => { const a = (1 - u) * TAU * 1.7, r = 0.0225 + (1 - u) * 0.017; return [Math.cos(a) * r, v * 0.125, Math.sin(a) * r]; }, BLUE); c.box(0.03, 0.05, 0.003, WHITE, [0, 0.07, 0.0435], null, 0.2); c.tube([[0.03, 0.02, 0.03], [0.06, 0.01, 0.05], [0.07, 0.006, 0.0]], 0.0035, RUBBER, null, 8); }, shape: [], grips: { main: { on: [0.008, 0.075, 0], thumb: [0.1, 1, 0], fingers: [-0.32, 0, -0.95], r: 0.036, over: [0.55, 0.35] } } },
  // round the arm: the arm runs along y
  cuff_on: { name: 'Cuff', make(c) { c.skin(56, 12, (u, v) => { const a = u * TAU, e = Math.pow(Math.sin(v * PI), 0.25); return [Math.cos(a) * (0.0505 + 0.009 * e), (v - 0.5) * 0.135, Math.sin(a) * (0.0505 + 0.009 * e)]; }, BLUE); c.box(0.05, 0.13, 0.005, BLUE, [0.012, 0, 0.0605], [0, 0.1, 0], 0.3); c.box(0.03, 0.03, 0.002, WHITE, [-0.002, 0.03, 0.0635], null, 0.2); c.tube([[0.02, -0.05, 0.058], [0.022, -0.085, 0.066], [0.03, -0.12, 0.06]], 0.0035, RUBBER, null, 8); }, shape: [], grips: {} },
  bulb: { name: 'Pump', make(c) { c.spin([[0, 0], [0.012, 0.001], [0.022, 0.012], [0.026, 0.032], [0.022, 0.056], [0.011, 0.07], [0.008, 0.078]], RUBBER, [0, 0.0265, 0.03], [-PI / 2, 0, 0], null, 32); c.rod(0.0085, 0.0085, 0.022, CHROME, [0, 0.0265, -0.056], [PI / 2, 0, 0]); c.rod(0.0065, 0.0065, 0.014, CHROME, [0.014, 0.0265, -0.056], [0, 0, PI / 2]); c.rod(0.0095, 0.0095, 0.007, BRUSHED, [0.0245, 0.0265, -0.056], [0, 0, PI / 2]); c.tube([[0, 0.0265, -0.066], [0.02, 0.012, -0.1], [0.06, 0.005, -0.13], [0.09, 0.02, -0.17]], 0.0035, RUBBER, null, 8); }, shape: [], grips: { main: { on: [0, 0.028, 0.0], thumb: [-0.4, 0, -0.92], fingers: [-0.6, -0.5, -0.6], r: 0.026, over: [0.5, 0.4] } } },
  gaugebox: { name: 'Gauge', make(c) { c.box(0.24, 0.31, 0.05, look(0x2a3440, 0.45), [0, 0.2, -0.028], null, 0.18); c.box(0.03, 0.06, 0.03, DARK, [0, 0.03, -0.03]); c.box(0.16, 0.012, 0.12, DARK, [0, 0.006, -0.02], null, 0.4); }, shape: [], grips: {} },
  swabs: { name: 'Swabs', make(c) { c.box(0.085, 0.045, 0.06, look(0x3b78b0, 0.45), [0, 0.0225, 0], null, 0.12); c.box(0.05, 0.0012, 0.026, look(0xf6f8f8, 0.8), [0, 0.0455, 0]); c.box(0.034, 0.012, 0.004, look(0xffffff, 0.9), [0, 0.05, 0], [0.2, 0, 0], 0.4); face(c, 'plasterbox', 0.001, 0.001, [0, 0.02, 0.0301]); }, shape: [], grips: {} },
  swab: { name: 'Swab', make(c) { c.box(0.036, 0.006, 0.036, look(0xffffff, 0.92, 0, 0.5), [0, 0.003, 0], null, 0.45); }, shape: [], grips: { main: { on: [0.004, 0.006, 0.006], thumb: [-0.55, 0, 0.84], fingers: [-0.6, -0.55, -0.58], r: 0.004, along: 0.105, over: [0.6, 0.55] } } },
  plasterbox: { name: 'Plasters', make(c) { c.box(0.105, 0.04, 0.045, look(0xf7f4ec, 0.6), [0, 0.02, 0], null, 0.03); face(c, 'plasterbox', 0.103, 0.039, [0, 0.02, 0.0229]); c.box(0.07, 0.01, 0.002, look(0xd9a67a, 0.8), [0, 0.043, 0], null, 0.4); }, shape: [], grips: {} },
  plaster: { name: 'Plaster', make(c) { c.box(0.058, 0.0012, 0.019, look(0xd6a077, 0.85, 0, 0.3), [0, 0.0006, 0], null, 0.45); c.box(0.02, 0.0016, 0.018, look(0xe6b98f, 0.9, 0, 0.3), [0, 0.0009, 0], null, 0.2); }, shape: [], grips: { main: { on: [0.022, 0.002, 0], thumb: [-0.55, 0, 0.84], fingers: [-0.6, -0.55, -0.58], r: 0.003, along: 0.105, over: [0.62, 0.55] } } },
  // a padded board on a post for the patient's arm
  armrest: { name: 'Armrest', make(c) { c.rod(0.02, 0.02, 0.86, CHROME, [0, 0.47, 0]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.box(0.24, 0.02, 0.03, CHROME, [Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12], [0, -a, 0], 0.3); c.ball(0.022, RUBBER, [Math.cos(a) * 0.23, 0.022, Math.sin(a) * 0.23]); } c.box(0.15, 0.045, 0.44, look(0x31475a, 0.5, 0, 0.12), [0, 0.92, 0], null, 0.45); }, shape: [], grips: {} },
  trolley: { name: 'Trolley', make(c) { const S = look(0xc4c9cc, 0.32, 0.8, 0.05); c.box(0.68, 0.018, 0.5, S, [0, 0.906, 0], null, 0.2); for (const z of [-1, 1]) c.box(0.68, 0.022, 0.01, S, [0, 0.923, z * 0.245], null, 0.4); for (const x of [-1, 1]) c.box(0.01, 0.022, 0.5, S, [x * 0.335, 0.923, 0], null, 0.4); c.box(0.62, 0.001, 0.44, look(0xdce8ea, 0.95, 0, 0.25), [0, 0.9156, 0], null, 0.1); c.box(0.64, 0.016, 0.46, S, [0, 0.34, 0], null, 0.2); for (const x of [-1, 1]) for (const z of [-1, 1]) { c.rod(0.012, 0.012, 0.82, S, [x * 0.31, 0.49, z * 0.22]); c.rod(0.035, 0.035, 0.02, RUBBER, [x * 0.31, 0.036, z * 0.22], [0, 0, PI / 2]); } for (let k = 0; k < 3; k++) c.box(0.17, 0.09, 0.3, look([0xe8eceb, 0x8fb0c4, 0xd9ddd8][k], 0.6), [-0.2 + k * 0.2, 0.394, 0], null, 0.08); }, shape: [], grips: {} },
});

// 5 mL; what is in it stands under the plunger
export class Syringe {
  constructor() {
    const body = new Item('syringe'), plunger = new Item('plunger');
    this.object = new THREE.Group(); this.object.add(body.object, plunger.object); this.parts = [body, plunger]; this.grips = body.grips; this.spec = {}; this.settling = 1; this.owner = null; this.kind = 'syringe'; this.shape = [{ rod: [[0, 0.056, 0], [0, 0.118, 0]], r: 0.0095 }];
    this.fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.0086, 0.0086, 1, 24).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xdfe6e6, roughness: 0.15 })); this.fluid.position.y = 0.0505;
    this.glass = new THREE.Mesh(new THREE.CylinderGeometry(0.0094, 0.0094, 0.071, 28, 1, true).translate(0, 0.086, 0), new THREE.MeshStandardMaterial({ color: 0xeaf4f6, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false }));
    this.object.add(this.fluid, this.glass); this.plunger = plunger.object; this.set(0);
  }
  set(ml, colour = null) { this.ml = Math.max(0, Math.min(5, ml)); const y = this.ml * 0.0124; this.plunger.position.y = 0.0505 + y; this.fluid.scale.y = Math.max(1e-4, y); this.fluid.visible = y > 0.0003; if (colour != null) this.fluid.material.color.set(colour); }
  tick() {}
  dispose() { for (const p of this.parts) p.dispose?.(); this.fluid.geometry.dispose(); this.fluid.material.dispose(); this.glass.geometry.dispose(); this.glass.material.dispose(); }
}
