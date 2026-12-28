// An indoor arena. Its front is held up by leaning steel columns that spell the
// name of the city, as Atlanta's do; behind them glass, and inside a court with
// seats up both sides. The doors are open.
import { K, TAU, mix, rect, circle, oval, grow } from './kit.js';
import { by, stall, wallbits } from './fit.js';

export default function* arena(k) {
  const { site, far } = k, [red, dark, gold] = site.colours, W = 158, D = 124, H = 31, V = -14, front = V + D / 2, n = far ? 28 : 72, body = oval(0, V, W / 2, D / 2, 5, n);
  k.glow = 0.08; k.grounds(); k.glow = 0;
  const south = (i) => { const a = body[i], b = body[(i + 1) % n]; return (a[1] + b[1]) / 2 > front - 6 && Math.abs(a[0] + b[0]) / 2 < 62; }, door = (i) => south(i) && Math.abs(body[i][0] + body[(i + 1) % n][0]) / 2 < 13;
  // the drum: brick below, ribbed metal above, glass all across the front
  k.prism(body, 0, 7, '#8c5a45', K.BRICK, { roof: null, soft: true, skip: south }); k.prism(body, 7, H - 4, '#b9b7b0', K.PANEL, { roof: null, soft: true, skip: south });
  k.prism(body, far ? 0 : 4.4, H - 4, '#4b6272', K.GLASS, { roof: null, soft: true, skip: (i) => !south(i) }); if (!far) k.prism(body, 0, 4.4, '#4b6272', K.GLASS, { roof: null, soft: true, skip: (i) => !south(i) || door(i) });
  k.glow = 0.2; k.prism(grow(body, 0.8), H - 4, H - 1, dark, K.PANEL, { roof: null, soft: true }); k.band(body, H - 1, H, 2.2, '#d7dadd', K.PANEL); k.glow = 0;
  // the roof: a shallow vault with ribs over it
  const rows = Array.from({ length: far ? 5 : 11 }, (_, i, { length } = { length: far ? 5 : 11 }) => { const t = i / (length - 1) * Math.PI / 2, s = Math.cos(t); return oval(0, V, (W / 2 - 1) * s + 0.02, (D / 2 - 1) * s + 0.02, 5 - 3 * (i / (length - 1)), n).map(([u, v]) => [u, H + 13 * Math.sin(t), v]); });
  k.skin(rows, '#a9adb0', K.SEAM, { closed: true, toward: [0, 0, V] });
  if (!far) { for (let q = -4; q <= 4; q++) { const u = q * 17, line = Array.from({ length: 15 }, (_, i) => { const t = (i / 14 - 0.5) * 2, z = t * (D / 2 - 3) * (1 - Math.abs(u / (W / 2)) ** 5) ** 0.2, r = Math.min(1, Math.hypot(u / (W / 2), z / (D / 2))); return [u, H + 13 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.8, V + z]; }); for (let i = 1; i < 15; i++) k.rod(line[i - 1], line[i], 0.45, '#e5e7e8', 6); } for (const u of [-38, -12, 14, 40]) k.box(u, V - 12, 9, 6, H + 9, H + 15, '#8d9194', K.PANEL); }
  yield;

  // the great canopy, and the letters that hold it up
  const letters = site.letters || site.town || 'ARENA', lip = front + 19, top = 25, each = Math.min(18.5, 134 / letters.length);
  k.glow = 0.12; k.prism([[-72, front - 8], [72, front - 8], [72, lip + 3], [-72, lip + 3]], top, top + 2.6, '#d3d7da', K.PANEL, { roof: '#9a9ea2' }); k.flat([[-72, front - 8], [72, front - 8], [72, lip + 3], [-72, lip + 3]], top, '#eceef0', K.PANEL, -1);
  if (!far) for (let q = -7; q <= 7; q++) { k.rod([q * 10, top - 0.1, front - 2], [q * 10, top - 0.1, lip + 2], 0.22, '#c1c5c8', 6); k.bar(q * 10 + 5, front + 8, 0.4, 14, 0, top - 0.12, top - 0.04, '#fff3d8', K.LAMP); }
  k.glow = 0.55;
  [...letters].forEach((c, i) => { const u = (i - (letters.length - 1) / 2) * each; beamLetter(k, c, u, lip, each * 0.86, top, i % 2 ? 1 : -1); });
  k.glow = 0;
  k.letters(site.name, 0, top + 2.8, lip + 1.2, 0, 5.2, '#ffffff', { deep: 0.7, side: red });
  if (!far) for (let q = -7; q <= 7; q++) if (q % 7) k.rod([q * 9, top + 2.8, lip + 0.9], [q * 9, top + 6, lip + 0.9], 0.09, dark, 4);
  // a wall of lights over the doors
  if (!far) { k.quad([-16, 8, front + 1.2], [16, 8, front + 1.2], [16, 17, front + 1.2], [-16, 17, front + 1.2], red, K.SCREEN, [0, 0, 1], [[0, 0], [32, 0], [32, 9], [0, 9]]); k.box(0, front + 0.7, 33, 0.8, 7.6, 17.4, '#1c1d20', K.PLAIN); k.sign(`${site.town || letters} ${site.team}`, 0, 10.2, front + 1.3, 0, 28, 5, { ink: '#ffffff', lit: 1.3, day: 1 }); }
  if (far) return;
  yield;

  // ---- through the doors ----
  k.solid(body, H, door);
  k.box(0, front + 3, 30, 6, 5, 5.7, dark, K.PANEL); k.sign('MAIN ENTRANCE', 0, 5.05, front + 6.05, 0, 10, 0.6, { ink: '#fff', lit: 1, day: 0.3 });
  k.enter(0.24); yield;
  for (const s of [-1, 1]) { k.item('turnstiles', s * 4.4, front - 5, 0, { words: '4', far: true }); k.item('security', s * 6.2, front - 1.5 - 9, 0, { far: true }); k.item('totem', s * 9.4, front - 4, 0, { words: 'SECTIONS' }); }
  const inside = body.map(([u, v]) => [u * 0.994, V + (v - V) * 0.993]);
  k.skin([0, H].map((y) => inside.map(([u, v]) => [u, y, v])).map((r) => r), '#6f7277', K.PANEL, { closed: true, toward: [0, 10, V], inward: true });
  // (the doorway again, in that skin's place, is dark glass drawn open: the way in)
  k.flat(inside, 0.055, '#8f8b84', K.CONCRETE); k.skin(rows.map((r) => r.map(([u, y, v]) => [u * 0.985, y - 1.4, V + (v - V) * 0.985])), '#2a2c30', K.PANEL, { closed: true, toward: [0, 0, V], inward: true });
  // seats: two banks of them, on an oblong round the court
  const bank = function* (a, b, y, rows_, deep, rise, colour, cut) {
    const N = 64; let r0 = oval(0, V, a, b, 4.6, N, -TAU / N);
    for (let r = 0; r < rows_; r++) {
      const r1 = oval(0, V, a + (r + 1) * deep, b + (r + 1) * deep, 4.6, N, -TAU / N), h = y + r * rise; let run = 0;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, p = r0[i], q = r0[j], s = r1[j], t = r1[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), at = run, mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - V], m = Math.hypot(...mid), inw = [-mid[0] / m, 0, -mid[1] / m]; run += l;
        if (cut?.(mid, h)) continue;
        k.quad([p[0], h, p[1]], [q[0], h, q[1]], [s[0], h, s[1]], [t[0], h, t[1]], '#6d6c69', K.CONCRETE, [0, 1, 0]); k.quad([t[0], h, t[1]], [s[0], h, s[1]], [s[0], h + rise, s[1]], [t[0], h + rise, t[1]], '#5f5e5b', K.CONCRETE, inw);
        const lo = i % 4 ? 0 : 0.7 / l, f = (g, o, up) => [mix(mix(p[0], q[0], g), mix(t[0], s[0], g), o), h + up, mix(mix(p[1], q[1], g), mix(t[1], s[1], g), o)], e = (g, up) => [at + l * g, r * 0.9 + up];
        k.quad(f(lo, 0.74, 0.4), f(1, 0.74, 0.4), f(1, 0.94, 0.86), f(lo, 0.94, 0.86), colour, K.SEATS, inw, [e(lo, 0.1), e(1, 0.1), e(1, 0.6), e(lo, 0.6)]); k.quad(f(lo, 0.32, 0.44), f(1, 0.32, 0.44), f(1, 0.75, 0.4), f(lo, 0.75, 0.4), colour, K.SEATS, [0, 1, 0], [e(lo, 0.1), e(1, 0.1), e(1, 0.5), e(lo, 0.5)]);
      }
      r0 = r1; if (r % 5 === 4) yield;
    }
  };
  const aisle = ([u, v], h) => v > 0 && Math.abs(u) < 4.2 && h < 3.6;          // the way in from the doors
  yield* bank(20, 13.5, 0.5, 21, 0.86, 0.44, red, aisle); yield* bank(40, 33.5, 13.6, 18, 0.82, 0.62, '#6a6e74');
  const back = oval(0, V, 38.2, 31.7, 4.6, 48, -TAU / 48), tun = (i) => { const u = (back[i][0] + back[(i + 1) % 48][0]) / 2, v = (back[i][1] + back[(i + 1) % 48][1]) / 2 - V; return v > 0 && Math.abs(u) < 4.4; };
  k.prism(back, 0, 9.6, '#a39f97', K.PANEL, { roof: null, skip: tun }); k.solid(back, 9.6, tun);
  const lip2 = (a, b, y0, y1, c, kind) => { const r = oval(0, V, a, b, 4.6, 64); let run = 0; r.forEach((p, i) => { const q = r[(i + 1) % 64], l = Math.hypot(q[0] - p[0], q[1] - p[1]); k.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c, kind, [-(p[0] + q[0]), 0, -(p[1] + q[1] - 2 * V)], [[run, 0], [run + l, 0], [run + l, y1 - y0], [run, y1 - y0]]); run += l; }); };
  lip2(38.1, 31.6, 9.7, 11.6, '#3f4a55', K.GLASS); lip2(39.9, 33.4, 11.8, 14.3, red, K.SCREEN);
  // the walls of the way in under the seats
  for (const s of [-1, 1]) { k.quad([s * 4, 0, V + 14], [s * 4, 0, V + 32], [s * 4, 9.4, V + 32], [s * 4, 0.6, V + 14], '#3a3c40', K.PANEL, [-s, 0, 0]); k.wall([s * 4, V + 13.5], [s * 4, V + 32], 9); }
  k.quad([-4.2, 3.6, V + 20], [4.2, 3.6, V + 20], [4.2, 3.6, V + 32], [-4.2, 3.6, V + 32], '#2c2e32', K.PANEL, [0, -1, 0]); k.bar(0, V + 27, 0.4, 7, 0, 3.5, 3.58, '#f4f7ff', K.LAMP);
  k.floors.push({ u0: -38, u1: 38, v0: V - 32, v1: V + 32, at: (u, v, y) => { const f = (d) => Math.abs(u / (20 + d)) ** 4.6 + Math.abs((v - V) / (13.5 + d)) ** 4.6 - 1; if (f(0) < 0 || f(18.06) > 0) return null; let lo = 0, hi = 18.06; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return v > V && Math.abs(u) < 4 && y < 3 ? null : 0.5 + Math.floor(lo / 0.86) * 0.44; } });
  // the court
  const wood = '#b07a45', L = 14.33, C = 7.62, y = 0.075, line = (u, v, w, d, c = '#f3efe6') => k.flat(rect(u, V + v, w, d), y + 0.012, c, K.PLAIN);
  k.flat(rect(0, V, 34, 20.5), y - 0.006, '#7a4e2a', K.COURT); k.flat(rect(0, V, L * 2, C * 2), y, wood, K.COURT);
  for (const s of [-1, 1]) {
    line(s * L, 0, 0.06, C * 2); line(0, s * C, L * 2, 0.06); k.flat(rect(s * (L - 2.9), V, 5.8, 4.88), y + 0.006, red, K.COURT); line(s * (L - 5.8), 0, 0.06, 4.88); for (const e of [-1, 1]) { line(s * (L - 2.9), e * 2.44, 5.8, 0.06); line(s * (L - 2.1), e * 6.7, 4.2, 0.06); }
    for (let q = 0; q < 22; q++) { const a = (q / 22 - 0.5) * 2.36, b = ((q + 1) / 22 - 0.5) * 2.36, r = 7.24, c = s * (L - 1.6), p = (t, o) => [c - s * Math.cos(t) * (r + o), y + 0.012, V + Math.sin(t) * (r + o)]; k.quad(p(a, 0), p(b, 0), p(b, 0.06), p(a, 0.06), '#f3efe6', K.PLAIN, [0, 1, 0]); }
    // the hoop on its arm
    k.box(s * (L + 1.9), V, 1.4, 1, 0.07, 1.2, red, K.PANEL); k.rod([s * (L + 1.8), 1.2, V], [s * (L - 0.6), 3.3, V], 0.1, '#33363a', 7); k.box(s * (L - 1.2), V, 0.05, 1.83, 2.9, 3.97, '#e8eef2', K.PLAIN); for (let q = 0; q < 12; q++) { const t = q / 12 * TAU, u = (q + 1) / 12 * TAU, c = s * (L - 1.6); k.rod([c + Math.cos(t) * 0.23, 3.05, V + Math.sin(t) * 0.23], [c + Math.cos(u) * 0.23, 3.05, V + Math.sin(u) * 0.23], 0.012, '#e0562c', 4); k.rod([c + Math.cos(t) * 0.22, 3.05, V + Math.sin(t) * 0.22], [c + Math.cos(u) * 0.14, 2.62, V + Math.sin(u) * 0.14], 0.006, '#fff', 3); } k.post(s * (L + 1.9), V, 0.8, 2);
    k.sign(site.team, s * (L + 0.75), y + 0.01, V, s * Math.PI / 2, 11, 1.1, { ink: '#fff', lean: -Math.PI / 2, lit: 0.6, day: 0.3 });
  }
  line(0, 0, 0.06, C * 2); k.flat(circle(0, V, 1.86, 36), y + 0.01, dark, K.COURT); k.flat(circle(0, V, 1.7, 36), y + 0.014, gold, K.COURT); k.sign(site.team[0], 0, y + 0.02, V + 1.2, 0, 2.4, 2.4, { ink: red, lean: -Math.PI / 2, lit: 0.6, day: 0.3 });
  for (const s of [-1, 1]) for (let q = -5; q <= 5; q++) if (Math.abs(q) > 1) { k.box(q * 1.15, V - 9.4 * s * (s > 0 ? 1 : 0) + (s > 0 ? 0 : -9.4), 0.5, 0.5, 0.08, 0.5, dark, K.PLAIN); }
  k.box(0, V + 9.5, 2 * 1.2, 0.01, 0.1, 0.12, dark);
  // four screens over the middle, a ring under them
  for (let q = 0; q < 4; q++) { const t = q * Math.PI / 2, c = Math.cos(t), s = Math.sin(t), w = q % 2 ? 6.6 : 9, o = q % 2 ? 4.76 : 3.56; k.sign(site.team, s * o, 15.2, V + c * o, t, w, 5.6, { style: 'score', tally: ['98', '94', '4TH', '1:42'], colours: [red, dark], lit: 1.3, day: 1.1 }); }
  k.box(0, V, 9.4, 7, 15, 21, '#17181b', K.PANEL); k.prism(circle(0, V, 5.6, 40), 13.4, 14.6, red, K.SCREEN, { roof: '#17181b', soft: true }); k.flat(circle(0, V, 5.6, 40), 13.4, '#17181b', K.PLAIN, -1); for (const a of [-4, 4]) for (const b of [-3, 3]) k.rod([a, 21, V + b], [a * 1.4, H + 6, V + b * 1.4], 0.06, '#666', 4);
  for (let q = 0; q < 26; q++) { const u = (q % 13 - 6) * 5.6, v = V + (q < 13 ? -11 : 11); k.bar(u, v, 1.2, 0.7, 0, H - 3, H - 2.7, '#f6f9ff', K.LAMP); } for (const s of [-1, 1]) k.truss([-44, H - 2, V + s * 11], [44, H - 2, V + s * 11], 2.6, '#4a4d52', { bays: 22, r: 0.1, wide: 1.6 });
  // banners won long ago
  for (let q = 0; q < 8; q++) k.sheet([[(q - 3.5) * 4.4 - 1.4, H - 6, V - 24], [(q - 3.5) * 4.4 + 1.4, H - 6, V - 24], [(q - 3.5) * 4.4 + 1.4, H - 1.5, V - 24], [(q - 3.5) * 4.4 - 1.4, H - 1.5, V - 24]], q % 2 ? red : gold, K.PLAIN);
  // round the back of the seats: stalls, and a strip of light
  for (let q = 0; q < 10; q++) { const t = (q + 0.5) / 10 * TAU, bend = (x, r) => Math.sign(x) * Math.abs(x) ** (2 / 4.6) * r, u = bend(Math.cos(t), 41.2), v = V + bend(Math.sin(t), 34.7); if (v > V + 26 && Math.abs(u) < 12) continue; const yaw = Math.atan2(Math.sign(u) * (Math.abs(u) / 41.2) ** 3.6 / 41.2, Math.sign(v - V) * (Math.abs(v - V) / 34.7) ** 3.6 / 34.7); stall(k, u, v, yaw, ['COURTSIDE GRILL', 'TALON TEES', 'HOT WINGS', 'SWEET TEA CO', 'NACHO CART'][q % 5], { L: 6, tables: 3, seed: q % 3 }); { const [a, b] = by(u, v, yaw, 6.4, -1.2); wallbits(k, a, b, yaw, { set: q % 2 ? ['bintrio', 'waterfountain'] : ['vending', 'bintrio'] }); const [c, d] = by(u, v, yaw, -5.9, -1.2); if (q % 5 === 1 || q % 5 === 3) k.item('jerseywall', c, d, yaw, { words: `4 ${red} ${gold}`, far: true, seed: q % 3 }); } }
  for (let q = 0; q < 40; q++) { const t = q / 40 * TAU; k.bar(Math.cos(t) * 52, V + Math.sin(t) * 44, 0.35, 5, t, 9.4, 9.5, '#fff2d6', K.LAMP); }
  k.leave(); yield;
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { k.item('planterbox', s * (18 + q * 11), k.d / 2 - 7, 0); k.item('bollard', s * (3 + q * 3), k.d / 2 - 2, 0); }
}

// one letter made of square steel tubes, leaning, that carries what is over it
const STROKES = { A: [[-0.5, 0, 0, 1], [0.5, 0, 0, 1], [-0.27, 0.42, 0.27, 0.42]], T: [[0, 0, 0, 1], [-0.5, 1, 0.5, 1]], L: [[-0.4, 0, -0.4, 1], [-0.4, 0, 0.45, 0]], N: [[-0.42, 0, -0.42, 1], [-0.42, 1, 0.42, 0], [0.42, 0, 0.42, 1]] };
function beamLetter(k, c, u, v, w, h, lean) {
  const t = 1.25, at = (x, y) => [u + x * w, y * (h - 0.6) + 0.3, v - 3.5 + y * 3.2 + lean * 0];
  for (const [x0, y0, x1, y1] of STROKES[c] || [[-0.4, 0, -0.4, 1], [0.4, 0, 0.4, 1], [-0.4, 1, 0.4, 1]]) { const a = at(x0, y0), b = at(x1, y1); k.rod(a, b, t * 0.62, '#dfe3e6', 4, K.PANEL); if (!k.far && !y0) { k.box(a[0], a[2], 2.8, 2.8, 0, 0.7, '#7f7d78', K.CONCRETE); k.post(a[0], a[2], 1.5, 4); } }
}
