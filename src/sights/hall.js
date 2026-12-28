// A convention centre: three great halls side by side under white trusses hung
// from masts, a concourse of glass along the front, and a show on inside.
import { K, TAU, mix, rect, rnd } from './kit.js';
import { stall, lounge, tables, wallbits } from './fit.js';

export default function* hall(k) {
  const { far, site } = k, white = '#e6e8e9', wall = '#b9b4a8', red = '#b5342a', W = 396, D = 118, N = -k.d / 2 + 14, back = N + D, front = back + 24, H = 21, halls = 3, each = W / halls;
  k.grounds();
  const body = rect(0, N + D / 2, W, D);
  k.prism(body, 0, 6, '#8d877b', K.CONCRETE, { roof: null, skip: (i) => i === 2 }); k.prism(body, 6, H, wall, K.PANEL, { roof: null, skip: (i) => i === 2 && !far });
  // a roof of long low vaults, one to each bay, skylights along their backs
  const bays = far ? 6 : 12, wide = W / bays;
  for (let b = 0; b < bays; b++) {
    const u = -W / 2 + b * wide, line = Array.from({ length: far ? 4 : 8 }, (_, i, { length: n } = { length: far ? 4 : 8 }) => { const t = i / (n - 1); return [u + t * wide, H + Math.sin(t * Math.PI) * 5]; });
    for (let i = 1; i < line.length; i++) { const [a, y] = line[i - 1], [c, z] = line[i], sky = !far && (i === 4); k.quad([a, y, N], [c, z, N], [c, z, back], [a, y, back], sky ? '#9db7c4' : '#c9cccd', sky ? K.GLASS : K.SEAM, [0, 1, 0], [[a, 0], [c, 0], [c, D], [a, D]]); }
    for (const [v, s] of [[N, -1], [back, 1]]) k.poly([[u, H, v], ...line.map(([a, y]) => [a, y, v]), [u + wide, H, v]].slice(1, -1), white, K.PANEL, [0, 0, s]);
    if (b % 2 === 0 && !far) k.box(u + wide / 2, N + 20, 10, 6, H + 4, H + 8, '#8e9396', K.PANEL);
  }
  yield;
  // masts through the roof, and the rods that carry it
  for (let m = 0; m <= halls; m++) for (const v of far ? [N + D * 0.5] : [N + D * 0.24, N + D * 0.76]) { const u = -W / 2 + m * each; k.rod([u, H, v], [u, H + 23, v], 0.9, white, far ? 4 : 10, K.METAL, 0.45); if (!far) for (const s of [-1, 1]) for (const r of [0.34, 0.68]) { const e = u + s * each * r * 0.5; if (Math.abs(e) > W / 2 + 1) continue; k.rod([u, H + 22, v], [e, H + 4.6, v], 0.14, white, 4); } if (!far) k.box(u, v, 1.8, 1.8, H + 23, H + 23.4, red, K.PANEL); }
  // the long front of glass, its roof thrown forward on trusses
  k.prism(rect(0, (back + front) / 2, W, front - back), far ? 0 : 4.4, 17, '#4f6e80', K.GLASS, { roof: null, skip: (i) => i === 0 });
  const doors = [-each, 0, each], open = (u) => doors.some((d) => Math.abs(u - d) < 7); if (!far) { for (let q = 0; q < 66; q++) { const a = -W / 2 + q * 6, m = a + 3; if (!open(m)) { k.quad([a, 0, front], [a + 6, 0, front], [a + 6, 4.4, front], [a, 4.4, front], '#4f6e80', K.GLASS, [0, 0, 1]); k.wall([a, front], [a + 6, front], 17); } } for (const s of [-1, 1]) { k.quad([s * W / 2, 0, back], [s * W / 2, 0, front], [s * W / 2, 4.4, front], [s * W / 2, 4.4, back], '#4f6e80', K.GLASS, [s, 0, 0]); k.wall([s * W / 2, back], [s * W / 2, front], 17); } }
  k.prism(rect(0, (back + front) / 2 + 6, W + 8, front - back + 14), 17, 19, white, K.PANEL, { roof: '#aeb3b5', under: true });
  for (let q = 0; q <= (far ? 6 : 24); q++) { const u = -W / 2 + q * W / (far ? 6 : 24); k.rod([u, 0, front + 10], [u, 17, front + 10], 0.42, white, far ? 4 : 12); if (far) continue; k.post(u, front + 10, 0.6, 6); k.truss([u, 17, front + 0.4], [u, 17, front + 12.5], 1.6, white, { bays: 6, r: 0.08 }); }
  for (const [i, u] of doors.entries()) { const c = ['A', 'B', 'C'][i]; k.box(u, front + 5, 17, 9.4, 5.2, 6.2, red, K.PANEL, { under: '#fff1d8' }); if (!far) k.sign(`HALL ${c}`, u, 5.28, front + 9.75, 0, 8, 0.84, { ink: '#fff', lit: 1.2, day: 0.4 }); }
  k.glow = 0.3; k.letters(site.name, 0, 19.4, front + 12.4, 0, 5, '#ffffff', { deep: 0.6, side: red }); k.glow = 0;
  if (far) return;
  k.solid(body, H, (i) => i === 2); for (const s of [-1, 1]) for (let q = 0; q < 6; q++) { const v = N + 12 + q * 18; k.box(s * (W / 2 + 0.1), v, 0.3, 5, 0, 5, '#6d7276', K.PANEL); } for (let q = 0; q < 12; q++) k.box(-W / 2 + 18 + q * 33, N - 0.1, 5, 0.3, 0, 5, '#6d7276', K.PANEL);
  yield;

  // ---- inside: the concourse ----
  k.enter(0.62); const conc = rect(0, (back + front) / 2, W - 0.6, front - back - 0.4); k.flat(conc, 0.07, '#b7b1a6', K.TILES); k.flat(conc, 16.9, '#dfe1e1', K.PANEL, -1);
  for (let h = 0; h < 3; h++) { const m = doors[h], l = m - each / 2, r = m + each / 2; for (const [a, b] of [[l, m - 16], [m + 16, r]]) { k.quad([a, 0, back], [b, 0, back], [b, 16.9, back], [a, 16.9, back], '#d5d1c7', K.PANEL, [0, 0, 1]); k.wall([a, back], [b, back], 17); } k.quad([m - 16, 7, back], [m + 16, 7, back], [m + 16, 16.9, back], [m - 16, 16.9, back], red, K.PANEL, [0, 0, 1]); k.sign(`HALL ${'ABC'[h]}`, m, 9, back + 0.1, 0, 26, 5.4, { ink: '#fff', lit: 0.9, day: 0.4 }); }
  for (let q = 0; q < 20; q++) { const u = -W / 2 + 10 + q * 19.8; k.sheet([[u, 8, front - 7], [u, 8, front - 3], [u, 15, front - 3], [u, 15, front - 7]], q % 3 ? (q % 3 === 1 ? '#1f4e79' : '#e0a02d') : red, K.PLAIN); k.bar(u, front - 12, 0.4, 14, 0, 16.6, 16.8, '#fff8ea', K.LAMP); }
  for (const u of [-each / 2, each / 2]) { for (const s of [-1, 1]) { k.item('reception', u + s * 4.2, back + 3.4, 0, { words: '7.6 REGISTRATION', far: true, seed: 1 }); k.item('beltposts', u + s * 4.2, back + 8, 0, { words: '5 3', far: true }); k.item('kiosk', u + s * 9.6, back + 3.6, 0, { words: 'BADGES' }); k.item('kiosk', u + s * 10.8, back + 3.6, 0, { words: 'BADGES' }); k.item('leaflets', u + s * 12.4, back + 2, 0, {}); } k.box(u, back + 0.2, 14, 0.2, 2.6, 6.6, '#1f4e79', K.SCREEN); }
  for (const m of doors) { k.item('badgegates', m, back + 1.6, 0, { words: '14', far: true, seed: 1 }); k.item('infodesk', m + 24, front - 15, 0, { far: true }); for (const s of [-1, 1]) { k.item('totem', m + s * 13, back + 7, 0, { words: 'THIS WAY IN', far: true }); lounge(k, m + s * 34, front - 9, Math.PI / 2 * s, { y: 0.07, seed: s + 2 }); k.item('indoorpalm', m + s * 18, front - 4, 0, { words: '4.6', far: true, seed: s + 1 }); wallbits(k, m + s * 42, back + 0.1, 0, { set: ['vending', 'vending', 'waterfountain', 'bintrio'] }); } }
  for (const [q, u] of [-each * 1.18, -each * 0.86, each * 0.14, each * 1.2].entries()) { stall(k, u, back + 3.2, 0, ['CONVENTION COFFEE', 'PEACH PRETZELS', 'NOODLE COUNTER', 'SMOKE & BISCUIT'][q], { L: 7, tables: 0, seed: q }); tables(k, u, back + 13, 4, 2, { y: 0.07 }); }
  yield;
  // the middle hall: a motor show without the engines running, stand after stand
  k.leave(); k.enter(0.4); const l = -each / 2, r = each / 2, cols = ['#1f4e79', '#b5342a', '#2d7a5a', '#e0a02d', '#54407c', '#22262b']; k.flat([[l, N + 0.3], [r, N + 0.3], [r, back], [l, back]], 0.066, '#77736c', K.CONCRETE);
  for (const [a, b, o] of [[[l, N + 0.4], [r, N + 0.4], [0, 0, 1]], [[l, N + 0.4], [l, back], [1, 0, 0]], [[r, N + 0.4], [r, back], [-1, 0, 0]]]) { k.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]], '#6b6e72', K.PANEL, o); k.wall(a, b, H); } k.quad([l, 16.8, back], [r, 16.8, back], [r, H + 5, back], [l, H + 5, back], '#6b6e72', K.PANEL, [0, 0, -1]); for (const [a, b] of [[l, -16], [16, r]]) k.quad([a, 0, back - 0.05], [b, 0, back - 0.05], [b, 17, back - 0.05], [a, 17, back - 0.05], '#6b6e72', K.PANEL, [0, 0, -1]);
  k.flat([[l, N + 0.3], [r, N + 0.3], [r, back], [l, back]], H, '#3b3e42', K.PANEL, -1); for (let q = 0; q < 6; q++) k.truss([l, H - 0.2, N + 10 + q * 20], [r, H - 0.2, N + 10 + q * 20], 2.4, '#c9cdd0', { bays: 24, r: 0.09, wide: 1.4 }); for (let a = 0; a < 9; a++) for (let b = 0; b < 7; b++) k.box(l + 9 + a * 14.3, N + 10 + b * 16.6, 1.6, 0.8, H - 3.2, H - 2.9, '#fffdf4', K.LAMP);
  const names = ['VOLTARA', 'KESSLER MARINE', 'PEACH STATE BOATS', 'BLUE RIDGE CAMPERS', 'ATLAS TOOLS', 'DIXIE KITCHENS', 'ORBIT DRONES', 'HARLAN SADDLES', 'COASTAL HOT TUBS', 'PINEWOOD CABINS', 'SKYLARK AUDIO', 'REDCLAY POTTERY'];
  for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) {
    const i = a * 4 + b, u = l + 14 + a * 21.4, v = N + 16 + b * 25, c = cols[i % 6], w = 13, d = 10; if (Math.abs(u) < 5 && b === 3) continue;
    k.flat(rect(u, v, w, d), 0.09, c, K.PLAIN); k.box(u, v - d / 2 + 0.2, w, 0.2, 0, 3.4, '#f0eee8', K.PLAIN); k.wall([u - w / 2, v - d / 2 + 0.2], [u + w / 2, v - d / 2 + 0.2], 3.4); k.box(u, v - d / 2 + 0.36, 5, 0.1, 1.1, 2.7, '#a9d4f2', K.SCREEN);
    for (const s of [-1, 1]) { k.box(u + s * (w / 2 - 0.2), v + d / 2 - 0.2, 0.25, 0.25, 0, 5, '#2b2e33', K.METAL); k.box(u + s * (w / 2 - 0.2), v - d / 2 + 0.2, 0.25, 0.25, 0, 5, '#2b2e33', K.METAL); } k.box(u, v + d / 2 - 0.2, w, 0.3, 4.2, 5.2, c, K.PANEL); k.box(u, v - d / 2 + 0.2, w, 0.3, 4.6, 5, '#2b2e33', K.METAL); k.sign(names[i % 12], u, 4.3, v + d / 2 - 0.02, 0, w - 1, 0.8, { ink: '#fff', lit: 1, day: 0.5 });
    k.box(u - w / 2 + 2, v + 1.4, 2.6, 0.9, 0, 1.05, '#f0eee8', K.PLAIN, { roof: c }); k.solid(rect(u - w / 2 + 2, v + 1.4, 2.6, 0.9), 1);
    const kind = i % 4, x = u + 2, z = v; if (kind === 0) { k.lathe(x, z, [[2.4, 0.09], [2.4, 0.4]], 28, '#d9dcde', K.METAL); boat(k, x, z, c); } else if (kind === 1) { k.box(x, z, 5.2, 2.2, 0.6, 2.7, '#ecebe5', K.PANEL, { roof: '#d9d7cf' }); k.box(x, z + 1.12, 1.6, 0.1, 1.4, 2.2, '#39454c', K.PLAIN); for (const s of [-1, 1]) for (const e of [-0.9, 0.9]) k.rod([x + s * 0.5, 0.42, z + e - 0.1], [x + s * 0.5, 0.42, z + e + 0.1], 0.33, '#191919', 12, K.PLAIN); k.box(x, z + 1.13, 5.2, 0.06, 1, 1.2, c, K.PLAIN); } else if (kind === 2) for (let e = 0; e < 5; e++) { k.box(x - 2 + e, z, 0.7, 0.7, 0, 1, '#f0eee8', K.PLAIN); k.lathe(x - 2 + e, z, [[0.12, 1], [0.24 + rnd(e, i) * 0.1, 1.25], [0.1, 1.6], [0.16, 1.7]], 12, cols[(e + i) % 6], K.PLAIN); } else { k.box(x, z, 4.4, 1, 0, 0.9, '#7a5433', K.BOARDS, { roof: '#d8d4ca' }); for (let e = 0; e < 4; e++) k.rod([x - 1.6 + e, 0, z + 1.2], [x - 1.6 + e, 0.7, z + 1.2], 0.05, '#999', 6), k.lathe(x - 1.6 + e, z + 1.2, [[0.2, 0.7], [0.2, 0.78]], 12, c, K.PLAIN); } k.solid(rect(x, z, 4.4, 1.8), 2); if (b === 3) yield;
  }
  k.leave(); yield;
  // the two others are shut today
  for (const m of [-each, each]) { k.quad([m - 16, 0, back + 0.05], [m + 16, 0, back + 0.05], [m + 16, 7, back + 0.05], [m - 16, 7, back + 0.05], '#7e858a', K.SEAM, [0, 0, 1]); k.wall([m - 16, back], [m + 16, back], 7); }
  for (let q = -4; q <= 4; q++) { k.item('flagpole', q * 22 + 8, k.d / 2 - 5, 0); k.item('planterbox', q * 44 + 22, k.d / 2 - 11, 0); if (q % 2) k.item('foodcart', q * 40, k.d / 2 - 9, 0); } for (let q = -6; q <= 6; q++) k.item('bench', q * 30 + 4, k.d / 2 - 14, Math.PI); void TAU; void mix;
}
function boat(k, u, v, c) { const st = [[-2.6, 0.9, 1.5], [-1.2, 1, 1.45], [0.6, 0.95, 1.5], [2, 0.55, 1.62], [2.9, 0.04, 1.75]]; for (let i = 1; i < st.length; i++) { const [a, w, y] = st[i - 1], [b, x, z] = st[i]; for (const s of [-1, 1]) { k.quad([u + a, 0.5 + i * 0.02, v], [u + b, 0.52 + i * 0.05, v], [u + b, z, v + s * x], [u + a, y, v + s * w], i % 2 ? '#f2f2ee' : '#f2f2ee', K.PANEL, [0, -0.4, s]); k.quad([u + a, y, v + s * w], [u + b, z, v + s * x], [u + b, z + 0.12, v + s * x], [u + a, y + 0.12, v + s * w], c, K.PLAIN, [0, 0, s]); } k.quad([u + a, y - 0.1, v - w], [u + b, z - 0.1, v - x], [u + b, z - 0.1, v + x], [u + a, y - 0.1, v + w], '#d8cfbd', K.PLAIN, [0, 1, 0]); } k.quad([u - 2.6, 0.5, v], [u - 2.6, 1.5, v - 0.9], [u - 2.6, 1.62, v], [u - 2.6, 1.5, v + 0.9], '#f2f2ee', K.PANEL, [-1, 0, 0]); k.box(u - 0.3, v, 0.9, 1, 1.4, 2, '#f2f2ee', K.PLAIN); k.sheet([[u + 0.2, 1.95, v - 0.7], [u + 0.2, 1.95, v + 0.7], [u - 0.1, 2.4, v + 0.6], [u - 0.1, 2.4, v - 0.6]], '#8fb0c0', K.PLAIN); k.box(u - 2.8, v, 0.4, 0.5, 0.7, 1.9, '#222428', K.PANEL); }
