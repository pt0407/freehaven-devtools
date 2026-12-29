// A county jail in the middle of town: a stone block on the street with a public lobby
// and a bail window, two slabs of cells behind it lit through slits, cages on the roofs
// to walk in, and a yard at the back where the cars come in through a rolling gate.
import { K, rect, rnd } from './kit.js';
import { sash, room, gapwall, nameboard } from './parts.js';

export default function* jailhouse(k) {
  const { far, site } = k, cast = '#b8ad98', dark = '#8f8674', stone = '#cfc6b2', steel = '#7d8488', W = Math.min(104, k.w - 34), front = k.d / 2 - 13, D = 24, H = 11.4, back = front - D;
  k.grounds();
  // ---- the block on the street ----
  const base = rect(0, front - D / 2, W, D);
  k.prism(base, 0, H, stone, K.ASHLAR, { roof: '#8b8880', roofKind: K.TAR, skip: (i) => i === 2 });
  gapwall(k, 0, front, W, 0, H, 13, 4.2, stone, K.ASHLAR);
  // the plinth stops either side of the way in
  for (const s of [-1, 1]) { k.box(s * (W / 2 + 6.5) / 2, front + 0.07, W / 2 - 6.5 + 0.28, 0.14, 0, 1, dark, K.STONE); k.box(s * (W / 2 + 0.07), front - D / 2, 0.14, D, 0, 1, dark, K.STONE); }
  k.band(base, H - 0.9, H + 0.5, 0.45, stone, K.STONE); k.band(base, 5.3, 5.7, 0.12, dark, K.STONE);
  k.solid(base, H, (i) => i === 2);
  if (!far) k.at(0, front, 0, () => {
    const n = Math.round((W / 2 - 9) / 4.6);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = s * (9.4 + (i + 0.5) * 4.6); sash(k, u, 0, 1.5, 1.7, 2.7, { bars: [2, 2], frame: '#4a4f52', stone: dark, use: 2, trade: 'office' }); if (Math.abs(u) > 15.5) sash(k, u, 0, 6.6, 1.7, 2.9, { bars: [2, 2], frame: '#4a4f52', stone: dark, use: 2, trade: 'office' }); for (let x = -0.68; x < 0.7; x += 0.34) k.box(u + x, 0.17, 0.035, 0.035, 1.5, 4.2, '#4a4f52', K.METAL); }
    // the way in: steps, a slab over them on two piers, glass doors
    for (const s of [-1, 1]) { k.box(s * 7.4, 2.4, 1.3, 1.3, 0, 5.2, stone, K.ASHLAR); k.solid(rect(s * 7.4, 2.4, 1.3, 1.3), 5); k.wall([s * 6.5, 0], [s * 2.2, 0], 4.2); for (const u of [2.2, 4.35, 6.4]) k.box(s * u, 0.04, 0.1, 0.14, 0, 4.2, '#3b4043', K.METAL); }
    k.box(0, 0.04, 13, 0.14, 2.9, 3.02, '#3b4043', K.METAL); k.box(0, 1.8, 18, 4.4, 5.2, 6, stone, K.STONE, { under: '#efe6d0' });
    for (const u of [-4.4, 0, 4.4]) k.box(u, 2, 1.1, 0.5, 5.12, 5.2, '#fff3da', K.LAMP);
  });
  k.glow = 0.35; k.letters(site.name, 0, H - 2.7, front + 0.1, 0, 1.25, '#efe9d8', { deep: 0.22, side: '#77705f' }); k.glow = 0;
  if (!far) { k.at(0, front + 0.34, 0, () => k.lathe(0, 0, [[0.01, 0]], 4, stone)); k.sign('SHERIFF  ·  INTAKE  ·  BAIL', 0, 5.32, front + 4.04, 0, 9, 0.5, { ink: '#2c2a26', lit: 0.5 }); }
  yield;

  // ---- the cells: two slabs across the back ----
  const slab = (u, v, w, d, floors, seed) => {
    const y0 = H - 0.4, h = 3.05, top = y0 + floors * h, ring = rect(u, v, w, d);
    k.prism(ring, 0, top, cast, K.CONCRETE, { roof: '#918d84', roofKind: K.TAR }); k.solid(ring, top); k.band(ring, top - 0.7, top + 0.5, 0.3, dark, K.CONCRETE);
    for (const [yaw, long, off] of [[0, w, d / 2], [Math.PI, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]]) k.at(u, v, yaw, () => {
      const n = Math.round(long / 2.7), step = long / n;
      if (far) { for (let f = 0; f < floors; f++) k.quad([-long / 2 + 1, y0 + f * h + 0.9, off + 0.05], [long / 2 - 1, y0 + f * h + 0.9, off + 0.05], [long / 2 - 1, y0 + f * h + 2.1, off + 0.05], [-long / 2 + 1, y0 + f * h + 2.1, off + 0.05], '#6f695e', K.CONCRETE, [0, 0, 1]); return; }
      for (let f = 0; f <= floors; f++) k.box(0, off + 0.09, long, 0.18, y0 + f * h - 0.16, y0 + f * h + 0.16, dark, K.CONCRETE, { under: true });
      for (let i = 0; i <= n; i++) k.box(-long / 2 + i * step, off + 0.15, 0.42, 0.3, y0, top, cast, K.CONCRETE);
      for (let i = 0; i < n; i++) for (let f = 0; f < floors; f++) {
        const x = -long / 2 + (i + 0.5) * step, y = y0 + f * h + 0.85, lit = rnd(i + seed, f, yaw) < 0.3;
        // two slits to a cell, the width of a hand
        k.glow = lit ? 0.32 : 0.03; for (const s of [-0.36, 0.36]) k.quad([x + s - 0.09, y, off + 0.02], [x + s + 0.09, y, off + 0.02], [x + s + 0.09, y + 1.35, off + 0.02], [x + s - 0.09, y + 1.35, off + 0.02], lit ? '#cbb98d' : '#2b3136', lit ? K.PLAIN : K.GLASS, [0, 0, 1]); k.glow = 0;
        k.box(x, off + 0.05, 1.3, 0.1, y - 0.16, y, dark, K.CONCRETE);
      }
    });
    if (far) return;
    // the walking cage on the roof, plant beside it
    const cw = w * 0.42, cd = d - 5, cu = u - w * 0.22; for (let a = 0; a <= 8; a++) for (const s of [-1, 1]) k.box(cu - cw / 2 + a * cw / 8, v + s * cd / 2, 0.12, 0.12, top, top + 4.4, steel, K.METAL);
    for (const y of [1.4, 2.8, 4.3]) for (const s of [-1, 1]) { k.box(cu, v + s * cd / 2, cw, 0.08, top + y, top + y + 0.08, steel, K.METAL, { under: true }); k.box(cu + s * cw / 2, v, 0.08, cd, top + y, top + y + 0.08, steel, K.METAL, { under: true }); }
    for (let a = 0; a < 26; a++) k.box(cu - cw / 2 + (a + 0.5) * cw / 26, v, 0.03, cd, top + 4.34, top + 4.38, steel, K.METAL); for (let a = 0; a < 10; a++) k.box(cu, v - cd / 2 + (a + 0.5) * cd / 10, cw, 0.03, top + 4.36, top + 4.4, steel, K.METAL);
    k.box(u + w * 0.24, v, 8, d - 7, top, top + 3.4, '#a9a498', K.PANEL, { roof: '#918d84' }); for (const s of [-1, 1]) k.box(u + w * 0.4, v + s * 3, 3.4, 2.4, top, top + 1.7, '#9aa0a3', K.PANEL);
    k.rod([u + w * 0.24, top + 3.4, v], [u + w * 0.24, top + 14, v], 0.09, steel, 6);
  };
  slab(-W * 0.23, back - 9.4, W * 0.5, 17, 9, 1); yield; slab(W * 0.27, back - 14, W * 0.4, 17, 6, 40); yield;
  if (far) return;

  // ---- the yard behind: a gate that rolls, a ramp of cars, wire on top ----
  const x0 = -k.w / 2 + 5, x1 = k.w / 2 - 5, z0 = -k.d / 2 + 5, z1 = back - 4, gate = x1 - 16;
  k.flat([[x0, z0], [x1, z0], [x1, z1 + 2], [x0, z1 + 2]], 0.068, '#56585a', K.ASPHALT);
  // three metres of concrete, piers along it, and bars across the way in
  for (const [a, b] of [[[-W / 2, z1], [x0, z1]], [[x0, z1], [x0, z0]], [[x0, z0], [gate - 4.7, z0]], [[gate + 4.7, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [W / 2, z1]]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), flat = a[1] === b[1], u = (a[0] + b[0]) / 2, v = (a[1] + b[1]) / 2, n = Math.max(1, Math.round(l / 5));
    k.box(u, v, flat ? l : 0.24, flat ? 0.24 : l, 0, 2.7, cast, K.CONCRETE, { roof: dark }); k.box(u, v, flat ? l + 0.3 : 0.36, flat ? 0.36 : l + 0.3, 2.7, 2.82, dark, K.CONCRETE, { under: true }); k.wall(a, b, 3.4);
    for (let q = 0; q <= n; q++) k.box(a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n, 0.42, 0.42, 0, 2.95, dark, K.CONCRETE);
  }
  for (let u = -4.5; u <= 4.5; u += 0.18) k.box(gate + u, z0, 0.035, 0.035, 0.1, 3, '#4a4f52', K.METAL); for (const y of [0.12, 1.5, 2.95]) k.box(gate, z0, 9.2, 0.07, y, y + 0.08, '#4a4f52', K.METAL, { under: true }); k.wall([gate - 4.7, z0], [gate + 4.7, z0], 3.2);
  // coils of wire along the top of it
  const coil = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l * 3), at = (i) => { const t = i / n, q = i * 1.35; return [a[0] + (b[0] - a[0]) * t + Math.cos(q) * 0.26 * (a[0] === b[0] ? 1 : 0), 3.1 + Math.sin(q) * 0.26, a[1] + (b[1] - a[1]) * t + Math.cos(q) * 0.26 * (a[1] === b[1] ? 1 : 0)]; }; for (let i = 0; i < n; i++) k.rod(at(i), at(i + 1), 0.014, '#a9afb3', 3); };
  for (const [a, b] of [[[x0, z1], [x0, z0]], [[x0, z0], [gate - 5, z0]], [[gate + 5, z0], [x1, z0]], [[x1, z0], [x1, z1]]]) coil(a, b);
  for (const s of [-1, 1]) { k.box(gate + s * 4.9, z0, 0.5, 0.5, 0, 4.6, steel, K.METAL); k.box(gate + s * 4.9, z0 - 0.1, 0.34, 0.3, 4.6, 4.9, '#fff3da', K.LAMP); }
  k.box(gate + 7.6, z0 + 4, 3, 3, 0, 2.9, cast, K.PANEL, { roof: dark }); k.solid(rect(gate + 7.6, z0 + 4, 3, 3), 3);
  for (let i = 0; i < 9; i++) if (rnd(i, 7) < 0.7) k.car(x0 + 8 + i * 3.2, z0 + 5, 0);
  for (const u of [-W * 0.4, 0, W * 0.4]) k.item('lightmast', u, z0 + 14, 0);
  // where they are brought in: a mouth in the wall with a rolling door
  k.box(W * 0.27, back - 14 - 8.7, 9, 0.5, 0, 5, dark, K.CONCRETE); for (let y = 0.1; y < 4.2; y += 0.28) k.box(W * 0.27, back - 14 - 9, 6.4, 0.08, y, y + 0.24, '#8d9498', K.METAL); k.at(W * 0.27, back - 14 - 9, Math.PI, () => k.sign('SALLY PORT', 0, 4.4, 0.06, 0, 4, 0.42, { ink: '#f3efe2', lit: 0.5 }));
  yield;

  // ---- the lobby, and the window where bail is paid ----
  k.enter(0.5); const lw = 40, ld = 15, mid = front - ld / 2 - 0.4; room(k, 0, mid, lw, ld, 5, { wall: '#d6d2c4', floor: '#a59f91', kind: K.TILES, ceil: '#e9e7de', gaps: { s: [[0, 4.4, 2.9]], n: [[-13, 1.4, 2.3], [13, 1.4, 2.3]] }, trim: '#3f5a4a', lamps: 6 });
  const wall = front - ld - 0.4 + 0.1; k.box(0, wall + 0.5, 15, 0.9, 0.12, 1.15, '#6d5a42', K.PLAIN, { roof: '#2f3133' }); k.solid(rect(0, wall + 0.5, 15, 0.9), 1.2);
  for (const u of [-5, 0, 5]) { k.box(u, wall + 0.1, 3.4, 0.12, 1.2, 2.7, '#2a3a40', K.GLASS); for (const s of [-1, 1]) k.box(u + s * 1.75, wall + 0.14, 0.12, 0.2, 1.15, 2.8, '#8d9498', K.METAL); k.box(u, wall + 0.14, 3.6, 0.2, 2.7, 2.84, '#8d9498', K.METAL); }
  k.at(0, wall + 0.2, 0, () => { for (const [u, w] of [[-5, 'BAIL'], [0, 'INFORMATION'], [5, 'PROPERTY']]) k.sign(w, u, 2.95, 0.06, 0, 3, 0.42, { ink: '#22261f', lit: 0.8, day: 0.4 }); });
  for (const s of [-1, 1]) { for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) { const u = s * (11.4 + q * 0.62), v = mid - 1.4 + r * 2.3; k.box(u, v, 0.52, 0.48, 0.5, 0.56, '#2f4a5c', K.PLAIN, { under: true }); k.box(u, v + 0.24, 0.52, 0.05, 0.56, 1, '#2f4a5c', K.PLAIN); if (q % 2 === 0) k.box(u, v, 0.05, 0.4, 0.12, 0.5, '#8d9498', K.METAL); } k.solid(rect(s * 12.6, mid + 0.9, 3.2, 5.2), 0.9); k.item('indoorpalm', s * 18.6, front - 2, 0, { words: '2.4', y: 0.12 }); }
  k.item('leaflets', -8.6, wall + 0.5, 0, { y: 0.12 }); k.leave(); yield;

  // ---- out on the pavement ----
  for (const s of [-1, 1]) { k.item('flagpole', s * 12, front + 9, 0); for (const u of [22, 34, 46]) if (u < k.w / 2 - 6) { k.item('planterbox', s * u, front + 8.6, 0); k.item('bench', s * (u + 5), front + 8, Math.PI); } }
  for (let u = -8; u <= 8; u += 2) k.item('bollard', u, k.d / 2 - 2.4, 0); nameboard(k, -27, k.d / 2 - 5, site.name, { sub: site.sub || '', w: 12, brick: dark, stone });
}
