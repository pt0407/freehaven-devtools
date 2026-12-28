// An open-air football ground, from a school field with two banks of benches to
// ninety thousand seats between hedges. `rows`: [north side, south side, west end,
// east end]; `upper`: rows of a second deck over the sides; `hedge`, `track`, `brick`.
import { K, mix, rect, circle } from './kit.js';
import { stand, mast, board, fence, nameboard } from './parts.js';
import { stall } from './fit.js';

const L = 109.7, W = 48.8, YARD = 0.9144;

export function gridiron(k, [one, two], team, y = 0.1) {
  k.glow = 0.05; k.flat(rect(0, 0, L + 13, W + 9), y, '#386530', K.TURF); k.glow = 0; const white = '#e9ece6', line = (u0, v0, u1, v1) => k.flat([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y + 0.02, white, K.PLAIN);
  for (const s of [-1, 1]) { k.flat(rect(s * (L / 2 - 4.57), 0, 9.14, W), y + 0.012, one, K.TURF); line(s > 0 ? L / 2 - 0.1 : -L / 2 - 1.8, -W / 2 - 1.8, s > 0 ? L / 2 + 1.8 : -L / 2 + 0.1, W / 2 + 1.8); line(-L / 2, s * W / 2 - (s > 0 ? 0.1 : 1.8), L / 2, s * W / 2 + (s > 0 ? 1.8 : 0.1)); } if (k.far) return;
  for (let q = 0; q <= 20; q++) { const u = (q - 10) * 5 * YARD; line(u - 0.06, -W / 2, u + 0.06, W / 2); }
  for (let q = 1; q < 100; q++) if (q % 5) { const u = (q - 50) * YARD; for (const v of [-W / 2 + 0.7, -9.1, 9.1, W / 2 - 0.7]) line(u - 0.05, v - 0.3, u + 0.05, v + 0.3); }
  // names lying in the end zones, and the badge in the middle
  for (const s of [-1, 1]) k.lay(team, s * (L / 2 - 4.57), 0, s * Math.PI / 2, 5.4, white, y + 0.035, W * 0.84);
  k.flat(circle(0, 0, 6.2, 40), y + 0.024, two, K.TURF); k.flat(circle(0, 0, 5.4, 40), y + 0.028, one, K.TURF); k.lay(team[0], 0, 0, 0, 7, white, y + 0.036, 8);
  for (let q = 1; q < 10; q++) { const n = q > 5 ? 100 - q * 10 : q * 10; for (const s of [-1, 1]) k.lay(`${n / 10} 0`, (q - 5) * 10 * YARD, s * (W / 2 - 9), s > 0 ? 0 : Math.PI, 1.9, white, y + 0.032, 4); }
  // the posts, their pads, and the pylons
  for (const s of [-1, 1]) { const x = s * (L / 2 + 2); k.box(x, 0, 0.7, 0.7, 0, 1.9, one, K.PLAIN); k.rod([x, 0, 0], [x, 2.4, 0], 0.09, '#e8c52b', 8); k.rod([x, 2.4, 0], [s * L / 2, 3.05, 0], 0.09, '#e8c52b', 8); k.rod([s * L / 2, 3.05, -2.82], [s * L / 2, 3.05, 2.82], 0.08, '#e8c52b', 8); for (const e of [-1, 1]) k.rod([s * L / 2, 3.05, e * 2.82], [s * L / 2, 10.7, e * 2.82], 0.06, '#e8c52b', 7); for (const e of [-1, 1]) for (const g of [L / 2, L / 2 - 9.14]) k.box(s * g, e * (W / 2 + 0.1), 0.12, 0.12, y, y + 0.46, '#f0672a', K.PLAIN); }
}
export default function* bowl(k) {
  const { site, far } = k, [one, two] = site.colours, [north = 30, south = 20, west = 0, east = 0] = site.rows || [], up = site.upper || 0, brick = site.brick || null, run = 0.82, rise = site.rise || 0.4, off = (site.track ? 17.5 : 0) + W / 2 + (site.hedge ? 9.5 : 8), end = (site.track ? 25 : 0) + L / 2 + 12.5, y0 = site.hedge ? 2.1 : 1.2, long = site.long || L * 0.92, seat = (r, a) => (site.hedge ? ((r + a * 5) % 9 === 8 ? '#c9cdcf' : one) : r < 9 ? one : null);
  k.grounds();
  gridiron(k, [one, two], site.team);
  yield;
  if (site.track) { const ring = (r, n = 30) => { const out = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; out.push([42.2 + Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; out.push([-42.2 + Math.cos(a) * r, Math.sin(a) * r]); } return out; }; k.flat(ring(45.4), 0.075, '#9c4a36', K.CLAY2, 1, [ring(36)]); if (!far) for (let q = 0; q <= 8; q++) { const r = 36 + q * 1.17, a = ring(r - 0.03), b = ring(r + 0.03); for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; k.quad([a[i][0], 0.09, a[i][1]], [a[j][0], 0.09, a[j][1]], [b[j][0], 0.09, b[j][1]], [b[i][0], 0.09, b[i][1]], '#e4e0d8', K.PLAIN, [0, 1, 0]); } } }
  if (site.hedge) for (const [u, v, w, d] of [[0, off - 2.6, long + 6, 1.4], [0, -off + 2.6, long + 6, 1.4], [end - 4, 0, 1.4, W + 10], [-end + 4, 0, 1.4, W + 10]]) { k.box(u, v, w, d, 0, 1.45, '#33502a', K.LAWN, { roof: '#3f6031', roofKind: K.LAWN }); if (!far) k.solid(rect(u, v, w, d), 1.4); }
  yield;
  // the banks along the sides, the ends, and the decks over them
  const sides = [[north, 0, -off, 0], [south, 0, off, Math.PI], [west, -end, 0, Math.PI / 2], [east, end, 0, -Math.PI / 2]], deck = [];
  for (const [i, [rows, u, v, yaw]] of sides.entries()) {
    if (!rows) continue; const wide = i < 2 ? long : Math.min(W + 28, off * 1.9); k.at(u, v, yaw, () => stand(k, wide, rows, { y0, run, rise, seat, open: !brick && rows < 40, brick, aisles: Math.round(wide / (far ? 60 : 13)) })); yield;
    if (up && i < 2) { const D = rows * run, h = y0 + rows * rise * 0.62 + 5; k.at(u, v, yaw, () => { k.at(0, -D * 0.62, 0, () => { stand(k, wide, up, { y0: h, run, rise: 0.56, seat, open: false, aisles: Math.round(wide / (far ? 60 : 13)) }); }); if (!far) for (let q = 0; q <= 12; q++) { const x = (q / 12 - 0.5) * (wide - 4); k.box(x, -D * 0.72, 1.1, 1.4, 0, h, '#a9a59b', K.CONCRETE); k.beam([x, h - 0.1, -D * 0.62 - 0.2], [x, h + up * 0.56 - 0.4, -D * 0.62 - up * run], 0.8, 1.4, '#a19d93', K.CONCRETE); } }); deck.push(h + up * 0.56); yield; }
  }
  // corners closed, on a ground that has all four sides
  if (west && east) for (const a of [-1, 1]) for (const b of [-1, 1]) { const rows = Math.min(b < 0 ? north : south, a < 0 ? west : east); if (!rows) continue; const n = far ? 3 : 8; for (let r = 0; r < rows; r += far ? rows : 1) { const y = y0 + r * rise, d0 = r * run, d1 = (far ? rows : r + 1) * run, y1 = far ? y0 + rows * rise : y, P = (d, t) => { const q = t * Math.PI / 2, ax = mix(long / 2, end, 1 - Math.cos(q)), bz = mix(Math.min(W / 2 + 14, off * 0.95), off, Math.cos(q)); return [a * (ax + Math.sin(q) * d), b * (bz + Math.cos(q) * d)]; }; for (let i = 0; i < n; i++) { const p = P(d0, i / n), q = P(d0, (i + 1) / n), s = P(d1, (i + 1) / n), t = P(d1, i / n), inw = [-a, 0, -b]; if (brick && !far && r === rows - 1 && i % 2 === 0) { k.box(t[0] + a * 0.25, t[1] + b * 0.25, 0.9, 0.9, 0, y + rise + 1.1, brick, K.BRICK, { roof: '#d8d0bf' }); } if (far) { k.quad([p[0], y, p[1]], [q[0], y, q[1]], [s[0], y1, s[1]], [t[0], y1, t[1]], one, K.STANDS, [0, 1, 0]); continue; } k.quad([p[0], y, p[1]], [q[0], y, q[1]], [s[0], y, s[1]], [t[0], y, t[1]], '#96938b', K.CONCRETE, [0, 1, 0]); k.quad([t[0], y, t[1]], [s[0], y, s[1]], [s[0], y + rise, s[1]], [t[0], y + rise, t[1]], '#8d8a82', K.CONCRETE, inw); const m = (g, h, o, up_) => [mix(g[0], h[0], o), y + up_, mix(g[1], h[1], o)]; k.quad(m(p, t, 0.72, 0.4), m(q, s, 0.72, 0.4), m(q, s, 0.92, 0.86), m(p, t, 0.92, 0.86), seat(r, i) || '#b9bec1', K.SEATS, inw); k.quad(m(p, t, 0.28, 0.44), m(q, s, 0.28, 0.44), m(q, s, 0.74, 0.4), m(p, t, 0.74, 0.4), seat(r, i) || '#b9bec1', K.SEATS, [0, 1, 0]); if (r === 0) { k.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], y, q[1]], [p[0], y, p[1]], '#a8a49a', K.CONCRETE, inw); k.wall(p, q, y0 + 0.2); } if (r === rows - 1) { const top = y + rise + 1.1; k.quad([t[0], 0, t[1]], [s[0], 0, s[1]], [s[0], top, s[1]], [t[0], top, t[1]], brick || '#a8a49a', brick ? K.BRICK : K.CONCRETE, [a, 0, b]); k.quad([t[0], y, t[1]], [s[0], y, s[1]], [s[0], top, s[1]], [t[0], top, t[1]], '#a8a49a', K.CONCRETE, inw); k.wall(t, s, top); } } } yield; }
  // the press box over the home side, with the name along it
  const back = off + north * run, high = up ? deck[0] + 0.6 : y0 + north * rise, z = up ? -off - north * run * 0.62 - up * run - 0.4 : -back + 1.2, wide = Math.min(long * 0.66, up ? 84 : 26 + north * 0.7), tall = up ? 11 : north > 28 ? 6.4 : 3.4;
  k.box(0, z - 2.6, wide, 6.5, high + 0.6, high + 0.6 + tall, brick || '#c9c4b8', brick ? K.BRICK : K.PANEL, { under: true }); k.box(0, z + 0.66, wide - 1.6, 0.12, high + 1.6, high + tall - 0.6, '#3d525f', K.GLASS); k.box(0, z - 2.4, wide + 1.8, 8.4, high + 0.6 + tall, high + 1.1 + tall, '#dfe0dc', K.PANEL, { under: true }); if (!up) for (const q of [-0.42, -0.14, 0.14, 0.42]) k.box(q * wide, z - 4.6, 0.6, 0.6, 0, high + 0.6, '#8b8d8f', K.METAL);
  if (!far) { k.letters(site.name, 0, high + 1.3 + tall, z + 0.6, 0, Math.min(2.4, wide * 1.15 / site.name.length), '#f2f0ea', { deep: 0.2 }); k.letters(site.name, 0, high + 1.3 + tall, z - 5.4, Math.PI, Math.min(2.4, wide * 1.15 / site.name.length), '#f2f0ea', { deep: 0.2 }); for (const s of [-1, 1]) k.box(s * (wide / 2 + 1.4), z - 2.6, 2.4, 5, 0, high + tall * 0.9, brick || '#b7b2a6', brick ? K.BRICK : K.CONCRETE, { roof: '#8d8a82' }); }
  yield;
  // lights, the score, and the way in
  const mh = up ? 62 : north > 24 ? 38 : 26; for (const a of north > 20 ? [-0.36, 0.36] : [-0.3, 0.3]) for (const s of [-1, 1]) { const rows = s < 0 ? north : south; mast(k, a * long * 1.24, s * (off + rows * run + (up ? up * run * 0.5 : 0) + 3), mh, { rows: up ? 6 : 4, across: up ? 8 : 6 }); }
  k.at(end + (east ? east * run + 4 : 7), 0, -Math.PI / 2, () => k.at(0, 0, 0, () => board(k, up ? 34 : 15, up ? 13 : 6.4, east ? y0 + east * rise + 3 : 3.4, { name: site.team, town: site.town, colours: [one, two], brick, legs: 3 })));
  if (far) return;
  const gate = k.d / 2 - 7; for (const s of [-1, 1]) { nameboard(k, s * 26, gate, site.name, { brick: brick || '#8a4632', sub: site.sub?.replace('HOME OF THE ', '') || '' }); k.item('flagpole', s * 13, gate, 0); }
  k.item('gate', 0, gate - 1, 0, { words: 'GATE 1' });
  // what goes on under and behind the stands on the street side
  const under = off + south * run + (up ? up * run * 0.4 : 0), lane = Math.min(under + 4.5, gate - 7); for (let q = -3; q <= 3; q++) if (q) stall(k, q * long * 0.135, lane, 0, ['HOT DOGS', 'BOILED PEANUTS', 'POPCORN', 'BARBECUE', 'LEMONADE', 'PRETZELS', 'SOFT DRINKS'][q + 3], { L: 5, tables: 1, seed: q + 5 });
  for (const s of [-1, 1]) { k.item('turnstiles', s * 5, gate - 5, 0); k.item('litterbin', s * 9, lane + 2, 0); k.item('bintrio', s * long * 0.47, lane, 0); k.item('bench', s * long * 0.05, lane + 4.5, Math.PI); }
  // benches, coolers and mats on the sidelines
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { k.item('bench', -10 + q * 5, s * (W / 2 + 4.2), s > 0 ? Math.PI : 0); } for (const s of [-1, 1]) { k.item('watercooler', 13, s * (W / 2 + 4.4), 0); k.item('cart', 15, s * (W / 2 + 5), 0.5); }
  const edge = [[-k.w / 2 + 3, -k.d / 2 + 3], [k.w / 2 - 3, -k.d / 2 + 3], [k.w / 2 - 3, gate + 1.4], [-k.w / 2 + 3, gate + 1.4], [-k.w / 2 + 3, -k.d / 2 + 3]]; fence(k, edge, { kind: 'ironfence', wide: 2.4, gap: (u, v) => v > gate && Math.abs(u) < 36 });
  k.stroll([-long / 2, lane + 3], [long / 2, lane + 3]); k.stroll([0, k.d / 2], [0, lane + 3]); k.stroll([-long / 2 - 8, -off], [-long / 2 - 8, lane + 3], [long / 2 + 8, lane + 3], [long / 2 + 8, -off]);
}
