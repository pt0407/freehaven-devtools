// A great aquarium: a ship of blue metal run aground, its prow a leaning wall of
// glass, a white wing curving out over the doors. Inside, a hall of blue light and
// one window taller than a house with a whale shark behind it.
import { K, TAU, mix, rect, circle, grow } from './kit.js';
import { stall, lounge, wallbits } from './fit.js';
import { curve } from './plan.js';

export default function* aquarium(k) {
  const { far } = k, navy = '#23415e', steel = '#4a6780', pale = '#dfe4e6', H = 21;
  k.glow = 0.08; k.grounds(); k.glow = 0;
  // the hull: a long curved plan, its sides leaning out as they rise, higher at the prow
  const plan = curve([[-82, -52], [-20, -60], [44, -56], [78, -36], [90, 0], [70, 28], [34, 36], [-30, 34], [-78, 30], [-90, -10]], true, far ? 2 : 7), n = plan.length, top = ([u]) => H + 9 * Math.max(0, (u - 10) / 80) ** 1.3 * 1.2, lean = (p, t) => { const f = 1 + 0.07 * t * (0.6 + 0.6 * Math.max(0, p[0] / 90)); return [p[0] * f, p[1] * f]; };
  const glassy = (i) => { const [u, v] = plan[i]; return u > 26 && v > -6; }, door = (i) => { const [u, v] = plan[i], [a, b] = plan[(i + 1) % n]; return !far && v > 20 && b > 20 && u > -13 && a > -13 && u < 14 && a < 14; };
  const layers = far ? 1 : 5; let run = 0;
  for (let i = 0; i < n; i++) {
    const a = plan[i], b = plan[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out = [b[1] - a[1], -0.4, -(b[0] - a[0])], s = out[0] * m[0] + out[2] * m[1] > 0 ? 1 : -1, g = glassy(i);
    for (let y = 0; y < layers; y++) { const t0 = y / layers, t1 = (y + 1) / layers, p = (q, t) => { const [u, v] = lean(q, t); return [u, 1 * t * top(q), v]; }; if (door(i) && y === 0) { const h = 4.2 / top(a); k.quad(p(a, h), p(b, h), p(b, t1), p(a, t1), navy, K.PANEL, out.map((v) => v * s)); continue; } k.quad(p(a, t0), p(b, t0), p(b, t1), p(a, t1), g ? '#4f7f9b' : (y % 2 ? steel : navy), g ? K.GLASS : K.PANEL, [out[0] * s, -0.3, out[2] * s], [[run, t0 * H], [run + l, t0 * H], [run + l, t1 * H], [run, t1 * H]]); }
    run += l;
  }
  // the ribs of the glass prow
  if (!far) for (let i = 0; i < n; i++) if (glassy(i) && i % 2 === 0) { const a = lean(plan[i], 0), b = lean(plan[i], 1); k.rod([a[0], 0, a[1]], [b[0], top(plan[i]), b[1]], 0.22, pale, 6); }
  const deck = plan.map((p) => lean(p, 1)), roof = plan.map((p, i) => [deck[i][0], top(p), deck[i][1]]), mid = [0, H + 2.5, -8];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; k.tri(roof[i], roof[j], mid, '#8d959b', K.SEAM, [0, 1, 0]); const lip = (q, d) => [q[0] * (1 + d / 90), q[1], q[2] * (1 + d / 60)]; k.quad(lip(roof[i], 1.2), lip(roof[j], 1.2), [lip(roof[j], 1.2)[0], roof[j][1] + 1.3, lip(roof[j], 1.2)[2]], [lip(roof[i], 1.2)[0], roof[i][1] + 1.3, lip(roof[i], 1.2)[2]], pale, K.PANEL, [roof[i][0], 0, roof[i][2] + 8]); k.quad(roof[i], roof[j], lip(roof[j], 1.2), lip(roof[i], 1.2), pale, K.PANEL, [0, -1, 0]); k.quad([lip(roof[i], 1.2)[0], roof[i][1] + 1.3, lip(roof[i], 1.2)[2]], [lip(roof[j], 1.2)[0], roof[j][1] + 1.3, lip(roof[j], 1.2)[2]], [roof[j][0] * 0.98, roof[j][1] + 1.3, roof[j][2] * 0.98], [roof[i][0] * 0.98, roof[i][1] + 1.3, roof[i][2] * 0.98], pale, K.PANEL, [0, 1, 0]); }
  if (!far) for (const [u, v, w, d, h] of [[-50, -22, 16, 11, 5], [-24, -34, 12, 8, 4], [12, -30, 18, 10, 5.5], [-46, 8, 9, 9, 4]]) k.box(u, v, w, d, H, H + h + 2, '#9da3a7', K.PANEL);
  yield;
  // the wing over the doors, white, held on leaning masts
  k.glow = 0.4; const wing = (t, s) => { const u = mix(-64, 58, t), bow = Math.sin(t * Math.PI), v = 36 + 7 * bow + s * (9 + 9 * bow), y = 8.6 + 5.2 * t ** 1.4 + s * 1.5; return [u, y, v]; };
  const g = (o) => Array.from({ length: far ? 2 : 4 }, (_, j, { length } = { length: far ? 2 : 4 }) => Array.from({ length: far ? 6 : 25 }, (_, i, { length: m } = { length: far ? 6 : 25 }) => { const [u, y, v] = wing(i / (m - 1), j / (length - 1)); return [u, y - o, v]; }));
  k.skin(g(0), '#e9ecee', K.PANEL, { toward: [0, -200, 40] }); k.skin(g(0.7), '#eef0f0', K.PANEL, { toward: [0, 200, 40] });
  for (const s of [0, 1]) for (let i = 0; i < 24; i++) { const a = wing(i / 24, s), b = wing((i + 1) / 24, s); k.quad([a[0], a[1] - 0.7, a[2]], [b[0], b[1] - 0.7, b[2]], b, a, '#f3f5f6', K.PANEL, [0, 0, s ? 1 : -1]); }
  k.glow = 0; for (let i = 0; i < 7; i++) { const t = (i + 0.6) / 7.2, p = wing(t, 0.72), u = p[0] + 2.6; k.rod([u, 0, p[2] + 1.4], [p[0], p[1] - 0.6, p[2]], 0.32, '#dfe3e6', far ? 4 : 10); if (!far) { k.rod([u, 0, p[2] + 1.4], [p[0] + 5, p[1] - 0.3, p[2] - 1], 0.22, '#dfe3e6', 8); k.post(u, p[2] + 1.4, 0.5, 5); } }
  k.letters(k.site.name, 2, 14.2, 46, 0, 3.6, '#f5fbff', { deep: 0.5, side: navy });
  if (!far) for (let i = -8; i <= 8; i++) k.rod([2 + i * 3.6, 12.6, 45.9], [2 + i * 3.6, 16.6, 45.8], 0.08, '#9fb0bc', 4);
  // waves of light set in the paving, and a fin of glass
  if (!far) { for (let i = 0; i < 4; i++) { const l = curve(Array.from({ length: 11 }, (_, q) => [q * 14 - 70, k.d / 2 - 24 + i * 4 + Math.sin(q * 1.1 + i) * 2.2])); k.strip(l, 0.35, 0.115, '#8fdcf2', K.LAMP); } for (const [u, h] of [[-58, 9], [-66, 6.5], [70, 11], [77, 7.5]]) k.sheet([[u - 2.2, 0, k.d / 2 - 28], [u + 2.4, 0, k.d / 2 - 28], [u + 3.4, h, k.d / 2 - 28.6], [u + 2.6, h * 0.98, k.d / 2 - 28.6]], '#79b7cf', K.GLASS); }
  if (far) return;
  yield;

  // ---- the hall ----
  k.solid(plan, 18, door);
  k.box(0, 35.6, 26, 0.5, 4.1, 4.7, pale, K.PANEL); k.sign('TICKETS   ·   WELCOME ABOARD', 0, 4.15, 35.9, 0, 16, 0.5, { ink: navy, lit: 1, day: 0.7 });
  k.enter(0.2); yield;
  const room = [[-46, -30], [46, -30], [52, 2], [30, 32.5], [-30, 32.5], [-52, 2]], blue = '#2f6288';
  k.flat(room, 0.056, '#7f9dab', K.TILES); k.flat(room, 13.5, '#24455f', K.PANEL, -1);
  room.forEach((a, i) => { const b = room[(i + 1) % 6], gap = i === 3; const wall = (p, q, y0, y1) => k.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], blue, K.PANEL, [-(p[0] + q[0]), 0, -(p[1] + q[1])]); if (gap) { wall([30, 32.5], [13, 32.5], 0, 13.5); wall([-13, 32.5], [-30, 32.5], 0, 13.5); wall([13, 32.5], [-13, 32.5], 4.2, 13.5); k.wall([30, 32.5], [13, 32.5], 13); k.wall([-13, 32.5], [-30, 32.5], 13); } else if (i === 0) { wall([-46, -30], [-20, -30], 0, 13.5); wall([20, -30], [46, -30], 0, 13.5); wall([-20, -30], [20, -30], 10.4, 13.5); wall([-20, -30], [20, -30], 0, 0.8); k.wall(a, b, 13); } else { wall(a, b, 0, 13.5); k.wall(a, b, 13); } });
  // the window: sixty centimetres of acrylic, and the sea behind it
  const sea = '#1b6f9c', deepest = '#0a2f4d'; k.glow = 0;
  k.quad([-24, 0, -52], [24, 0, -52], [24, 13, -52], [-24, 13, -52], deepest, K.WATER, [0, 0, 1]); k.shade = 0.05;
  k.quad([-24, 0, -52], [24, 0, -52], [24, 13, -52], [-24, 13, -52], '#5cb8e0', K.PLAIN, [0, 0, 1]); for (const s of [-1, 1]) k.quad([s * 24, 0, -52], [s * 20, 0, -30], [s * 20, 13, -30], [s * 24, 13, -52], sea, K.PLAIN, [-s, 0, 0]);
  k.quad([-24, 0.3, -52], [24, 0.3, -52], [20, 0.3, -30], [-20, 0.3, -30], '#8fa58c', K.CLAY2, [0, 1, 0]); k.quad([-24, 13, -52], [24, 13, -52], [20, 13, -30], [-20, 13, -30], '#bdf0ff', K.LAMP, [0, -1, 0]);
  for (let q = 0; q < 26; q++) { const u = Math.sin(q * 7.3) * 20, v = -33 - (q * 5.7) % 17, r = 0.6 + (q * 0.37) % 1.5; k.lathe(u, v, [[r, 0.2], [r * 1.1, r * 0.5], [r * 0.7, r * 1.1], [0.1, r * 1.3]], 9, ['#b0644e', '#8d7a55', '#5c8a72', '#a88fb0'][q % 4], K.CLAY2); }
  // what lives there goes round and round
  k.part((p) => { p.shade = 0.12; shark(p); }, { copies: 2, pose: (i, m, t) => { const a = t * 0.09 + i * Math.PI, R = i ? 9 : 12; m.makeRotationY(-a - Math.PI / 2 - Math.PI / 2); const z = i ? 0.62 : 1; m.scale({ x: z, y: z, z, isVector3: true }); m.setPosition(Math.cos(a) * R * 1.25, i ? 8.6 : 5.6 + Math.sin(t * 0.2), -41 + Math.sin(a) * 6.2); } });
  k.part((p) => { p.shade = 0.12; ray(p); }, { copies: 5, pose: (i, m, t) => { const a = -t * 0.13 + i * 1.257, R = 12 + i; m.makeRotationY(-a); m.setPosition(Math.cos(a) * R, 2.4 + i * 1.7 + Math.sin(t * 0.5 + i) * 0.5, -41 + Math.sin(a) * 6.5); } });
  k.part((p) => { p.shade = 0.12; for (let q = 0; q < 34; q++) { const u = Math.sin(q * 2.4) * 2.6, v = Math.cos(q * 3.9) * 1.8, y = Math.sin(q * 1.7) * 1.3; p.lathe(u, v, [[0.02, y - 0.1], [0.09, y], [0.02, y + 0.12]], 5, q % 3 ? '#e6c94a' : '#d9e6ee', K.PLAIN); p.sheet([[u - 0.05, y, v], [u - 0.35, y + 0.13, v], [u - 0.35, y - 0.13, v]], '#e6c94a', K.PLAIN); } }, { copies: 3, pose: (i, m, t) => { const a = t * 0.21 + i * 2.1; m.makeRotationY(-a - Math.PI / 2); m.setPosition(Math.cos(a) * (8 + i * 3), 4 + i * 2.4 + Math.sin(t * 0.7 + i), -40 + Math.sin(a) * 5.5); } });
  k.shade = 0.2;
  // steps to sit on before it, tanks like portholes along the walls, a tunnel's arch
  for (let r = 0; r < 4; r++) { k.box(0, -12 + r * 2, 34 - r * 1, 2, 0, 0.45 * (r + 1), '#4a7a98', K.PANEL, { roof: '#5b8ba8' }); k.deck(0, -12 + r * 2, 34 - r, 2, 0.45 * (r + 1)); }
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { const u = s * (48.8 - q * 0.1), v = -20 + q * 9; void u; const a = [s * 46, -30], b = [s * 52, 2], t = 0.2 + q * 0.3, x = mix(a[0], b[0], t) - s * 0.2, z = mix(a[1], b[1], t); void v; for (let e = 0; e < 24; e++) { const c = e / 24 * TAU, d = (e + 1) / 24 * TAU, f = (w, r) => [x - Math.cos(w) * r * 0.18 * s * -1, 4 + Math.sin(w) * r, z + Math.cos(w) * r * 0.98]; k.tri([x, 4, z], f(c, 2.4), f(d, 2.4), q % 2 ? '#49b3cf' : '#3f8fd0', K.LAMP, [-s, 0, 0]); k.quad(f(c, 2.4), f(d, 2.4), f(d, 2.8), f(c, 2.8), pale, K.METAL, [-s, 0, 0]); } }
  k.sign('OCEAN GIANTS', 0, 11.2, -29.8, 0, 16, 1.5, { ink: '#bff0ff', lit: 1.2, day: 1 }); k.sign('RIVER SCOUTS', -40, 7.8, 16.3, Math.PI - 0.95, 9, 1, { ink: '#bff0ff', lit: 1.1, day: 0.9 }); k.sign('COLD WATER QUEST', 40, 7.8, 16.3, Math.PI + 0.95, 11, 1, { ink: '#bff0ff', lit: 1.1, day: 0.9 });
  for (const s of [-1, 1]) { k.item('reception', s * 20, 24, 0, { words: '7', far: true, seed: 2 }); k.item('beltposts', s * 20, 28, 0, { words: '5 2' }); k.item('turnstiles', s * 6.4, 22, 0, { words: '3', far: true }); k.item('infodesk', s * 27, 8, 0, { far: true, seed: 1 }); lounge(k, s * 36, -6, s * 1.4, { seed: 2 + s, y: 0.06 }); k.item('totem', s * 11, 27, 0, { words: 'WHALE SHARKS', far: true }); for (let q = 0; q < 4; q++) k.item('greentub', s * (14 + q * 0), 30 - q * 0 - q * 7, 0, { seed: q, far: true }); }
  stall(k, -34, 12, 2.2, 'SEA SNACKS', { L: 6, tables: 3, seed: 1 }); stall(k, 34, 12, -2.2, 'COLD CURRENT', { L: 6, tables: 3, seed: 2 }); wallbits(k, 24, -29.7, 0, { set: ['waterfountain', 'bintrio'] }); wallbits(k, -24, -29.7, 0, { set: ['bintrio', 'waterfountain'] });
  for (let q = 0; q < 30; q++) { const a = q * 2.4, r = 4 + (q % 10) * 2.6; k.cone(Math.cos(a) * r * 1.4, 4 + Math.sin(a) * r * 0.8, 0.16, 0.16, 13.2, 13.4, 8, q % 3 ? '#a8e6ff' : '#fff3d8', K.LAMP); }
  k.leave();
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { k.item('bench', s * (20 + q * 13), k.d / 2 - 12, Math.PI); k.item('roadlamp', s * (28 + q * 16), k.d / 2 - 3, 0); }
}

// thirteen metres of whale shark, nose to +u
function shark(p) {
  const L = 12, N = 15, S = 14, spine = (t) => [L * (0.5 - t), 0.25 * Math.sin(t * 3), 0], girth = (t) => [1.05 * Math.min(1, (t * 7) ** 0.5) * (1 - t) ** 0.75 + 0.06, 0.92 * Math.min(1, (t * 9) ** 0.5) * (1 - t) ** 0.7 + 0.07];
  const rows = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), [x, y] = spine(t), [w, h] = girth(t); return Array.from({ length: S }, (_, j) => { const a = j / S * TAU; return [x, y + Math.sin(a) * h * (Math.sin(a) < 0 ? 0.8 : 1), Math.cos(a) * w]; }); });
  for (let i = 1; i < N; i++) for (let j = 0; j < S; j++) { const a = rows[i - 1][j], b = rows[i - 1][(j + 1) % S], c = rows[i][(j + 1) % S], d = rows[i][j], up = Math.sin((j + 0.5) / S * TAU); p.quad(a, b, c, d, up < -0.35 ? '#cfd6d6' : '#4c6474', K.PLAIN, [0, up, Math.cos((j + 0.5) / S * TAU)]); }
  p.quad(rows[0][0], rows[0][4], rows[0][7], rows[0][11], '#26343e', K.PLAIN, [1, 0, 0]);
  for (let q = 0; q < 70; q++) { const t = 0.1 + (q * 0.618) % 0.8, s = q % 2 ? 1 : -1, [x, y] = spine(t), [w, h] = girth(t), a = 0.35 + (q * 0.377) % 1.1, z = Math.cos(a) * w * 1.015 * s, v = y + Math.sin(a) * h * 1.015; p.quad([x - 0.08, v - 0.07, z], [x + 0.08, v - 0.07, z], [x + 0.08, v + 0.07, z * 0.97], [x - 0.08, v + 0.07, z * 0.97], '#e3ecee', K.PLAIN, [0, 0.4, s]); }
  const fin = (ps) => p.sheet(ps, '#4c6474', K.PLAIN); for (const s of [-1, 1]) fin([[2.6, -0.2, s * 0.9], [1.4, -0.3, s * 0.9], [0.2, -0.9, s * 3.1], [0.7, -0.85, s * 3.2]]);
  fin([[-0.7, 0.8, 0], [-2, 0.65, 0], [-2.3, 2, 0], [-1.9, 2.05, 0]]); fin([[-5.4, 0.1, 0], [-5.9, 0, 0], [-7.6, 2.6, 0], [-7, 2.5, 0]]); fin([[-5.4, 0, 0], [-5.9, 0.1, 0], [-7, -1.4, 0], [-6.5, -1.35, 0]]);
}
function ray(p) { for (const s of [-1, 1]) { p.sheet([[0.9, 0, 0], [0.2, 0.12, s * 0.2], [-0.2, 0.42, s * 1.7], [0.2, 0.3, s * 1.2]], '#33414b', K.PLAIN, null, '#d7dcdb'); p.sheet([[0.9, 0, 0], [-0.8, 0, 0], [-0.2, 0.42, s * 1.7], [0.2, 0.12, s * 0.2]], '#33414b', K.PLAIN, null, '#d7dcdb'); } p.rod([-0.8, 0, 0], [-2.6, 0.05, 0], 0.03, '#33414b', 4); }
void circle; void grow;
