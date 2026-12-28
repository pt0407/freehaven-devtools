// A big wheel: 61 metres of white steel, 42 glass cabins that hang level as it turns.
import { K, TAU, rect, circle } from './kit.js';

export default function* wheel(k) {
  const { far, site } = k, R = 26, hub = 32.5, white = '#eef1f3', N = 42, cabs = far ? 21 : N;
  k.glow = 0.1; k.grounds(); k.glow = 0;
  // the legs, spread like a tent, and the axle
  for (const s of [-1, 1]) { for (const t of [-1, 1]) k.rod([t * 15, 0, s * 8.5], [0, hub, s * 2.6], 0.62, white, far ? 5 : 14, K.METAL, 0.42); k.rod([-8.6, 14, s * 5.9], [8.6, 14, s * 5.9], 0.2, white, 8); if (!far) { for (const t of [-1, 1]) { k.box(t * 15, s * 8.5, 3, 3, 0, 0.9, '#8f8c86', K.CONCRETE); k.post(t * 15, s * 8.5, 1.6, 6); } } }
  k.rod([0, hub, -3.4], [0, hub, 3.4], 1.1, white, far ? 6 : 20);
  // the wheel itself: two rims, laced together, and spokes as thin as cable
  k.part((p) => {
    p.glow = 0.75; const m = far ? 28 : 84, at = (i, r, z) => { const t = i / m * TAU; return [Math.cos(t) * r, Math.sin(t) * r, z]; };
    for (const z of [-1.25, 1.25]) for (let i = 0; i < m; i++) { p.rod(at(i, R, z), at(i + 1, R, z), 0.17, white, far ? 3 : 6); if (!far) { p.rod(at(i, R - 1.7, z), at(i + 1, R - 1.7, z), 0.11, white, 5); p.rod(at(i, i % 2 ? R : R - 1.7, z), at(i + 1, i % 2 ? R - 1.7 : R, z), 0.06, white, 4); } }
    for (let i = 0; i < m; i += far ? 2 : 2) { if (!far) p.rod(at(i, R, -1.25), at(i, R, 1.25), 0.09, white, 5); p.rod(at(i, 1.2, i % 4 ? 2.6 : -2.6), at(i, R - 1.6, i % 4 ? 1.2 : -1.2), far ? 0.08 : 0.035, '#d6dadd', far ? 3 : 4); }
    for (const z of [-2.8, 2.8]) { p.rod([0, 0, z - 0.3], [0, 0, z + 0.3], 1.7, white, far ? 6 : 24); if (!far) for (let i = 0; i < 24; i++) p.rod(at(i * 3.5, 2.4, z), at(i * 3.5 + 1.2, 8, z * 0.75), 0.07, '#7fd4ff', 4, K.LAMP); }
  }, { pose: (i, m, t) => { m.makeRotationZ(-t * 0.045); m.setPosition(0, hub, 0); } });
  k.part((p) => {
    // a cabin hangs from its pin: white shell, glass all round, a bench, a door
    p.rod([0, 0, -1.3], [0, 0, 1.3], 0.09, '#9aa1a7', far ? 3 : 8); if (far) { p.box(0, 0, 1.6, 2, -2.3, -0.3, '#7f97a6', K.GLASS, { roof: white }); return; }
    const ring = (r) => [[-0.95, -0.7], [-0.7, -1.05], [0.7, -1.05], [0.95, -0.7], [0.95, 0.7], [0.7, 1.05], [-0.7, 1.05], [-0.95, 0.7]].map(([a, b]) => [a * r, b * r]);
    p.glow = 0.5; p.prism(ring(0.86), -2.55, -2.2, white, K.PANEL, { top: ring(1), roof: null }); p.prism(ring(1), -2.2, -1.75, white, K.PANEL, { roof: '#40464c' }); p.glow = 0; p.prism(ring(0.99), -1.75, -0.62, '#86a3b4', K.GLASS, { roof: null }); p.glow = 0.5; p.prism(ring(1), -0.62, -0.42, white, K.PANEL, { top: ring(0.94), roof: null, under: true }); p.prism(ring(0.94), -0.42, -0.16, white, K.PANEL, { top: ring(0.55) }); p.flat(ring(0.86), -2.55, '#9aa1a7', K.PLAIN, -1);
    for (const [a, b] of ring(1)) p.rod([a, -1.75, b], [a, -0.62, b], 0.045, white, 4); p.rod([0, -0.16, 0], [0, 0, 0], 0.12, '#9aa1a7', 6); p.box(0, 0.98, 0.5, 0.2, -0.5, -0.44, '#ffeccb', K.LAMP);
  }, { copies: cabs, pose: (i, m, t) => { const a = i / cabs * TAU - t * 0.045; m.makeTranslation(Math.cos(a) * R, hub + Math.sin(a) * R, 0); } });
  k.box(0, 0, 14, 6, 0, 3.4, '#d9dde0', K.PANEL, far ? {} : { roof: '#7f8386' });
  if (far) return;
  yield;
  // where they get on, the ticket window, and the queue
  k.flat(rect(0, 0, 14, 6), 3.42, '#7b7f83', K.METAL); for (const s of [-1, 1]) { k.steps(s * 17, 0, s * 7, 0, 3, 0, 3.4, '#9a9da0', K.METAL); for (const v of [-1.5, 1.5]) k.rod([s * 17, 1, v], [s * 7, 4.4, v], 0.04, white, 5); }
  k.deck(0, 0, 14, 6, 3.42); for (const v of [-3, 3]) { k.rod([-7, 4.4, v], [7, 4.4, v], 0.045, white, 5); for (let u = -7; u <= 7; u += 1.75) k.rod([u, 3.4, v], [u, 4.4, v], 0.035, white, 4); k.wall([-7, v], [7, v], 3.3); }
  k.box(-34, 22, 9, 5, 0, 3.4, '#e9ecee', K.PANEL, { roof: '#4a4f55' }); k.box(-34, 22, 11, 7, 3.4, 3.8, '#1f6fa8', K.PANEL, { under: true }); k.solid(rect(-34, 22, 9, 5), 3.4); for (const u of [-37, -34, -31]) k.box(u, 24.55, 2, 0.1, 1.1, 2.3, '#ffe6b8', K.LAMP); k.sign('TICKETS', -34, 2.5, 24.6, 0, 6, 0.7, { ink: '#1f6fa8', lit: 1, day: 0.5 });
  k.letters(site.name, 0, 4, 25, 0, 2.2, '#ffffff', { deep: 0.35, side: '#1f6fa8' }); for (const u of [-11, 0, 11]) k.rod([u, 0, 24.9], [u, 4, 24.9], 0.14, white, 8); k.rod([-13, 4, 24.9], [13, 4, 24.9], 0.12, white, 8); k.wall([-13, 24.9], [13, 24.9], 0);
  for (let r = 0; r < 4; r++) for (let u = 0; u < 7; u++) { k.rod([-22 + u * 2.4, 0, 12 + r * 2], [-22 + u * 2.4, 1, 12 + r * 2], 0.035, '#c2c6c9', 5); if (u < 6) k.rod([-22 + u * 2.4, 0.94, 12 + r * 2], [-19.6 + u * 2.4, 0.94, 12 + r * 2], 0.02, '#1f6fa8', 4); }
  for (const s of [-1, 1]) { k.item('bench', s * 24, -20, 0); k.item('bench', s * 32, -20, 0); k.item('foodcart', s * 26, 24, 0); k.item('planterbox', s * 18, -26, 0); for (const v of [-30, 0, 30]) k.item('roadlamp', s * 52, v, s * -Math.PI / 2); }
  k.lathe(0, 0, [[0.1, 0]], 4, white); void circle;
}
