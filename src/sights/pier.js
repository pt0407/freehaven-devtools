// A pleasure pier: planks on piles out over the sea, a bait shop at the land end or a
// long house of games and fried fish, benches, anglers' tables and lamps along it, and
// a head to fish from. Its foot is on the beach: v runs from the far end (north) to the
// land (south). `kind`: fishing, or fun. The ground of a pier is the sea's own level.
import { K, TAU, mix, rect, circle, rnd } from './kit.js';
import { roof } from './parts.js';
import { stall } from './fit.js';

const WOOD = '#8d7a62', PILE = '#6b5a48', RAIL = '#a08c70';
export default function* pier(k) {
  const { site, far } = k, fun = site.kind === 'fun', D = 5.4, foot = site.foot || 1, L = k.d, wide = fun ? 9 : 6.4, end = -L / 2, ramp = Math.max(9, (D - foot) / 0.165 * 0.3), land = L / 2 - ramp, head = Math.min(k.w, fun ? 26 : 20), hd = 14;
  const W = (v) => (v < end + hd ? head : fun && v > land - 46 && v < land - 4 ? 24 : wide), cuts = fun ? [[end, end + hd], [end + hd, land - 46], [land - 46, land - 4], [land - 4, land]] : [[end, end + hd], [end + hd, land]];
  // the planks, on beams, on piles
  for (const [a, b] of cuts) { const w = W((a + b) / 2), m = (a + b) / 2, l = b - a; k.box(0, m, w, l, D - 0.14, D, WOOD, K.BOARDS, { roof: WOOD, roofKind: K.BOARDS, under: '#5d4e3e' }); k.deck(0, m, w, l, D); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.35), m, 0.28, l, D - 0.62, D - 0.14, PILE, K.BOARDS, { under: true }); }
  const gap = far ? 24 : 6; for (let v = end + 1; v < land; v += gap) { const w = W(v), rows = w > 12 ? 4 : 2; k.box(0, v, w + 0.5, 0.34, D - 0.95, D - 0.6, PILE, K.BOARDS, { under: true }); for (let i = 0; i < rows; i++) { const u = (i / (rows - 1) - 0.5) * (w - 0.9); k.rod([u * 1.05, -4, v], [u, D - 0.6, v], 0.19, PILE, far ? 3 : 8, K.BOARDS); if (!far) k.rod([u * 1.02, -0.5, v], [u * 1.02, 0.7, v], 0.215, '#3c4236', 8, K.PLAIN); } if (!far && Math.round((v - end) / gap) % 2 === 0) { k.rod([-w / 2 + 0.5, 0.9, v + 0.2], [w / 2 - 0.5, D - 1.1, v + 0.2], 0.07, PILE, 4, K.BOARDS); k.rod([w / 2 - 0.5, 0.9, v - 0.2], [-w / 2 + 0.5, D - 1.1, v - 0.2], 0.07, PILE, 4, K.BOARDS); } } yield;
  // rails, with a sloping board to lean a rod on
  const outline = []; { const right = [], left = []; for (const [a, b] of cuts) { const w = W((a + b) / 2) / 2; right.push([w, a], [w, b]); left.push([-w, a], [-w, b]); } outline.push([left.at(-1), ...left.slice(0, -1).reverse(), ...right]); }
  for (const line of outline) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; k.beam([a[0], D + 1.12, a[1]], [b[0], D + 1.12, b[1]], 0.24, 0.05, RAIL, K.BOARDS); if (far) continue; for (const y of [0.35, 0.72]) k.beam([a[0], D + y, a[1]], [b[0], D + y, b[1]], 0.05, 0.13, RAIL, K.BOARDS); const n = Math.max(1, Math.round(l / 2)); for (let q = 0; q <= n; q++) { const t = q / n; k.box(mix(a[0], b[0], t), mix(a[1], b[1], t), 0.11, 0.11, D, D + 1.1, RAIL, K.BOARDS); } k.rail(a, b, D); }
  yield;
  // up from the sand
  k.steps(0, L / 2, 0, land, Math.min(5, wide - 1), foot, D, '#9b9486', K.CONCRETE); if (!far) for (const s of [-1, 1]) { const u = s * (Math.min(5, wide - 1) / 2 + 0.1); k.rod([u, foot + 1, L / 2], [u, D + 1.05, land], 0.045, '#8d9398', 6); k.wall([u, L / 2], [u, land], D); }
  // the house at the root: games, fried fish, a sign across the front
  const box = (u, v, w, d, h, wall, top, kind = K.CLAP) => { k.box(u, v, w, d, D, D + h, wall, kind, { roof: null }); roof(k, u, v, w, d, D + h, Math.min(w, d) * 0.24, top, { eave: 0.9, kind: K.SEAM, gable: wall }); k.solid(rect(u, v, w, d), D + h + 2); };
  if (fun) {
    const v = land - 25; box(-5.6, v, 11, 40, 4.6, '#e9dfc6', '#3f8a8c'); if (far) k.box(-5.6, land - 4.4, 9, 0.4, D + 4.8, D + 7.4, '#d8432e'); else { k.front(0, v + 19, 0, v - 19, { y: D, h: 2.8, top: 3.7, trade: 'burger', name: 'THE CRAB TRAP   FRIED FISH   ARCADE   GAMES', colour: '#d8432e', seed: 4 }); k.box(-5.6, land - 4.4, 9, 0.4, D + 4.6, D + 7.6, '#d8432e', K.PANEL, { under: true }); k.letters(site.name.split(' ')[0], -5.6, D + 6.05, land - 4.15, 0, 1.25, '#fff3d0', { deep: 0.16 }); k.letters('PIER', -5.6, D + 4.75, land - 4.15, 0, 1.05, '#ffd35a', { deep: 0.16 }); for (let q = 0; q < 26; q++) { const t = q / 26, u = t < 0.5 ? -10 + t * 2 * 8.8 : -1.2 - (t - 0.5) * 2 * 8.8; k.glow = 1; k.box(u, land - 4.1, 0.14, 0.12, D + (t < 0.5 ? 7.42 : 4.66), D + (t < 0.5 ? 7.56 : 4.8), '#ffe9a8', K.LAMP); k.glow = 0; } for (let q = 0; q < 5; q++) k.item('picnictable', 6.4, v - 16 + q * 8, Math.PI / 2, { y: D }); stall(k, 8.4, v + 17, -Math.PI / 2, 'ICE CREAM', { L: 4, y: D, tables: 0, seed: 3 }); }
    // a straw hut with a bar at the end of it
    const hv = end + 6.5; for (const [x, z] of [[-6, -3.6], [6, -3.6], [6, 3.6], [-6, 3.6]]) k.rod([x, D, hv + z], [x, D + 2.7, hv + z], 0.13, '#7a5f3e', 7, K.LOG); k.prism(rect(0, hv, 16, 10.4), D + 2.5, D + 5.8, '#a98d57', K.SHINGLE, { top: rect(0, hv, 3, 0.4), roof: null, under: '#6b5532' }); if (!far) { k.box(0, hv, 7.4, 3.2, D, D + 1.08, '#8a6238', K.BOARDS, { roof: '#6d4a2a', roofKind: K.COURT }); k.solid(rect(0, hv, 7.4, 3.2), D + 1.1); k.box(0, hv, 5.6, 1.2, D + 1.08, D + 2.3, '#5a3c22', K.BOARDS); for (let q = -4; q <= 4; q++) for (const s of [-1, 1]) if (q) k.item('stool', q * 0.85, hv + s * 2.2, 0, { y: D }); for (const [u, c] of [[-1.8, '#e0803a'], [0, '#4fa0a8'], [1.8, '#d8b23c']]) { k.glow = 1; k.rod([u, D + 2.5, hv + 1.4], [u, D + 2.78, hv + 1.4], 0.12, c, 8, K.LAMP); k.glow = 0; } k.sign('TIKI BAR', 0, D + 2.35, hv + 5.25, 0, 4.4, 0.7, { ink: '#ffcf5a', lit: 1.4, day: 0.5 }); }
  } else {
    // a shop for bait, astride the way in; past it a turnstile
    const v = land - 6; box(-1.9, v, 2.6, 5.6, 2.7, '#dfe6e2', '#4a7f9a'); if (!far) { k.front(-0.6, v + 2.6, -0.6, v - 2.6, { y: D, h: 2.1, top: 2.7, trade: 'shop', name: 'BAIT  RODS  ICE', colour: '#1f5f7a', seed: 6 }); k.beam([-3.2, D + 3.9, land - 0.4], [3.2, D + 3.9, land - 0.4], 0.22, 0.9, '#eef0ea', K.PANEL); for (const s of [-1, 1]) k.rod([s * 3.05, D, land - 0.4], [s * 3.05, D + 3.9, land - 0.4], 0.12, '#eef0ea', 8); k.sign(site.name, 0, D + 3.16, land - 0.26, 0, Math.min(5.8, site.name.length * 0.5), 0.6, { ink: '#1f5f7a', lit: 0.8, day: 0.4 }); }
    // the shelter at the end
    const hv = end + hd / 2; for (const x of [-4, 4]) for (const z of [-2.6, 2.6]) k.rod([x, D, hv + z], [x, D + 2.8, hv + z], 0.1, '#e6e8e4', 6, K.BOARDS); roof(k, 0, hv, 9, 6, D + 2.8, 1.5, '#4a7f9a', { eave: 0.7, kind: K.SEAM });
    if (!far) for (const x of [-2.2, 2.2]) k.item('bench', x, hv, Math.PI, { y: D });
  }
  if (far) return; yield;
  // along the way: benches back to back, lamps, tables to clean fish on, pelicans' posts
  const from = end + hd + 8, to = fun ? land - 54 : land - 14; for (let v = from, i = 0; v < to; v += 13, i++) { const s = i % 2 ? 1 : -1; k.item('bench', s * (wide / 2 - 0.55), v, -s * Math.PI / 2, { y: D }); if (i % 2 === 0) k.item('lamppost', -s * (wide / 2 - 0.3), v + 6, 0, { y: D }); if (i % 5 === 2) { k.box(-s * (wide / 2 - 0.55), v, 0.7, 1.7, D + 0.86, D + 0.92, '#c9cfd0', K.METAL, { under: true }); for (const z of [-0.7, 0.7]) k.box(-s * (wide / 2 - 0.55), v + z, 0.5, 0.08, D, D + 0.86, RAIL, K.BOARDS); k.rod([-s * (wide / 2 - 0.3), D + 0.9, v + 0.6], [-s * (wide / 2 - 0.3), D + 1.5, v + 0.6], 0.02, '#c9cfd0', 5); k.solid(rect(-s * (wide / 2 - 0.55), v, 0.7, 1.7), D + 1); } if (i % 4 === 1) k.item('litterbin', -s * (wide / 2 - 0.4), v - 3, 0, { y: D }); }
  // rods left standing in the rail
  for (let i = 0; i < 26; i++) { const v = mix(end + 2, to, rnd(i, 3)), s = i % 2 ? 1 : -1, u = W(v) / 2; k.rod([s * (u - 0.1), D + 0.7, v], [s * (u + 1.6), D + 2.9, v], 0.012, '#33383b', 4); k.rod([s * (u + 1.6), D + 2.9, v], [s * (u + 2.1), 0.02, v + 0.1], 0.0035, '#dfe6ea', 3, K.PLAIN); }
  k.stroll([0, L / 2 - 1], [0, land], [fun ? 4 : 1.4, land - 6], [fun ? 4 : 1.4, land - (fun ? 48 : 12)], [0, land - (fun ? 52 : 16)], [0, end + hd + 1]); void circle; void TAU;
}
