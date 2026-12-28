// Things people work with, made like the food is: to scale, in one draw each.
import { addKinds, PRINT } from './items.js';
import { LOOKS } from './clay.js';

const L = LOOKS, STEEL = { c: 0xc4c8cc, r: 0.22, m: 1, i: 0xc4c8cc }, DARK = { c: 0x16171a, r: 0.35, i: 0x16171a }, RUBBER = { c: 0x1d1e20, r: 0.75, i: 0x1d1e20 };
// lying in the palm with its face up and its top away
const palmed = { on: [0, 0, 0.018], thumb: [0.6, 0, -0.8], fingers: [-0.8, 0, -0.6], thumbL: [-0.6, 0, -0.8], fingersL: [0.8, 0, -0.6], r: 0.005, over: [0.55, 0.35] };
const ring = (r, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r * 0.86, 0, Math.sin(a) * r * 1.06]; });
const cuff = (c, x = 0, y = 0) => {
  const at = ([a, b, d]) => [a + x, b + y, d];
  c.tube(ring(0.0345).map(at), 0.0028, STEEL, null, 7, true);
  c.tube(ring(0.0345).map(([a, b, d]) => at([a, b + 0.0052, d])), 0.0022, STEEL, null, 6, true);
  // the lock, with its keyhole
  c.box(0.016, 0.0115, 0.026, STEEL, at([0.031, 0.0026, 0]), null, 0.3);
  c.rod(0.0022, 0.0022, 0.0012, DARK, at([0.0315, 0.0088, 0.003]), null, null, 10);
};

addKinds({
  phone: {
    name: 'Phone',
    make(c) {
      c.box(0.0715, 0.0074, 0.1476, { c: 0x23262b, r: 0.3, m: 0.6, i: 0x23262b }, null, null, 0.9);
      c.box(0.0676, 0.0006, 0.1436, { c: 0x0a0c10, r: 0.06, i: 0x0a0c10 }, [0, 0.0036, 0], null, 0.4);
      c.box(0.0615, 0.0004, 0.136, { c: 0x6d8fae, r: 0.1, i: 0x6d8fae }, [0, 0.0039, 0.001], null, 0.4);
      for (const z of [-0.05, -0.028]) c.rod(0.0068, 0.0064, 0.0024, DARK, [0.021, -0.0046, z], null, null, 18);
    },
    shape: [{ box: [0, 0, 0], half: [0.0355, 0.0037, 0.0738] }],
    grips: { main: palmed, give: { ...palmed, on: [0, 0, 0.05] } },
  },
  // folded together, as they come off the belt
  cuffs: {
    name: 'Handcuffs',
    make(c) { cuff(c, 0, 0); cuff(c, 0.006, 0.0135); for (let i = 0; i < 3; i++) c.tube(ring(0.0052, 9).map(([a, b, d]) => (i % 2 ? [0.043 + a, d + 0.004, b - 0.012 + i * 0.006] : [0.043 + a, b + 0.004 + i * 0.003, d - 0.01 + i * 0.006])), 0.0013, STEEL, null, 6, true); },
    shape: [{ box: [0.034, 0.008, 0], half: [0.009, 0.011, 0.016] }],
    grips: { main: { on: [0.034, 0.008, 0], thumb: [0, 1, 0], fingers: [0.9, 0, -0.4], thumbL: [0, 1, 0], fingersL: [0.9, 0, 0.4], r: 0.011, along: 0.09, over: [0.7, 0.5] } },
  },
  // one of them, shut round a wrist: the arm runs along its y
  cuff: { name: 'Handcuff', make(c) { cuff(c, 0, -0.0026); }, shape: [{ rod: [[0, 0, 0], [0, 0.005, 0]], r: 0.037 }], grips: { main: { on: [0.034, 0, 0], thumb: [0, 1, 0], fingers: [0.9, 0, -0.4], r: 0.011, over: [0.7, 0.5] } } },
  // what joins them, a metre long until it is told otherwise
  links: { name: 'Chain', make(c) { for (let i = 0; i < 5; i++) c.box(i % 2 ? 0.0085 : 0.0028, i % 2 ? 0.0028 : 0.0085, 0.24, STEEL, [0, 0, (i - 2) * 0.2], null, 0.45); }, shape: [], grips: {} },
  notebook: {
    name: 'Notebook',
    make(c) {
      c.box(0.076, 0.0022, 0.126, { c: 0x15181c, r: 0.7, i: 0x15181c }, [0, -0.0042, 0], null, 0.3);
      c.box(0.073, 0.0062, 0.121, L.paper, [0, 0, 0.001], null, 0.08);
      for (let i = 0; i < 9; i++) c.box(0.06, 0.0002, 0.0006, { c: 0x9fb4c8, r: 0.9, i: 0x9fb4c8 }, [0, 0.0032, -0.042 + i * 0.011], null, 0.1);
      for (let i = 0; i < 4; i++) c.box(0.034 + (i * 37 % 19) / 1000, 0.0002, 0.0011, { c: 0x27304a, r: 0.9, i: 0x27304a }, [-0.006 + (i % 2) * 0.003, 0.0033, -0.044 + i * 0.011], null, 0.1);
      for (let i = 0; i < 11; i++) c.tube(Array.from({ length: 8 }, (_, k) => { const a = k / 8 * Math.PI * 2; return [-0.0325 + i * 0.0065, Math.cos(a) * 0.0062 - 0.0005, -0.0615 + Math.sin(a) * 0.0052]; }), 0.0006, STEEL, null, 5, true);
    },
    shape: [{ box: [0, -0.001, 0], half: [0.038, 0.0045, 0.063] }],
    grips: { main: { ...palmed, on: [0, -0.001, 0.028], r: 0.0055 } },
  },
  // standing on its point
  pen: {
    name: 'Pen',
    make(c) {
      c.spin([[0, 0], [0.0007, 0.0008], [0.0011, 0.004], [0.0036, 0.016], [0.0043, 0.03], [0.0043, 0.118], [0.0036, 0.122], [0.0024, 0.1225], [0.0024, 0.131], [0, 0.1315]], { c: 0x14233f, r: 0.3, i: 0x14233f }, null, null, null, 16);
      c.box(0.0016, 0.036, 0.0026, STEEL, [0, 0.1, 0.0058], null, 0.3);
    },
    shape: [{ rod: [[0, 0.01, 0], [0, 0.12, 0]], r: 0.0043 }],
    // point down out of the fist, held by finger and thumb
    grips: { main: { on: [0, 0.03, 0], thumb: [0.42, -0.78, 0.46], fingers: [-0.5, -0.62, -0.6], thumbL: [-0.42, -0.78, 0.46], fingersL: [0.5, -0.62, -0.6], r: 0.0043, along: 0.128, over: [0.95, 0.5], loose: 0.62 } },
  },
});
void PRINT; void RUBBER;
