// The building generator: one record in, a whole building out. Real openings
// with depth, sashes, sills and lintels, cornices, shopfronts, doorways, stoops,
// fire escapes and everything on the roof.
import { TRADES, FROM, MANY } from '../glimpse/list.js';
import { rng, clamp } from '../util.js';
import { M } from './layers.js';
import { at } from './soup.js';
import { awningColours } from './signs.js';
import { roofOf } from './layout.js';

const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const STONE = [0.42, 0.4, 0.36], WOOD = [[0.13, 0.05, 0.03], [0.02, 0.05, 0.035], [0.03, 0.03, 0.035], [0.2, 0.02, 0.02], [0.03, 0.06, 0.13]];
const METAL = [0.24, 0.25, 0.26], DARK = [0.012, 0.013, 0.015], BRASS = [0.55, 0.36, 0.1];
export const STOOP_REACH = 1.75;

// a strip of wall with the openings left out; `holes` are [u0, u1] in order
function row(c, y0, y1, holes, col = c.s.wall, layer = c.s.layer) {
  if (y1 - y0 < 0.005) return;
  let from = 0;
  for (const [a, b] of holes) {
    if (a > from + 0.005) c.out.solid.face(c.f, from, a, y0, y1, 0, col, layer);
    from = Math.max(from, b);
  }
  if (c.f.len > from + 0.005) c.out.solid.face(c.f, from, c.f.len, y0, y1, 0, col, layer);
}

// the four inner faces of an opening, in shadow
function reveal(c, u0, u1, y0, y1, depth, col = c.s.wall, layer = c.s.layer) {
  const S = c.out.solid, f = c.f;
  S.box(f, u0, u0, y0, y1, -depth, 0, shade(col, 0.66), layer, 'r');
  S.box(f, u1, u1, y0, y1, -depth, 0, shade(col, 0.66), layer, 'l');
  S.box(f, u0, u1, y1, y1, -depth, 0, shade(col, 0.45), layer, 'b');
  S.box(f, u0, u1, y0, y0, -depth, 0, shade(col, 0.9), layer, 't');
}

// sash bars round and across a pane
function joinery(c, u0, u1, y0, y1, d, col, upright, level, wide = 0.065) {
  const S = c.out.solid, f = c.f;
  S.box(f, u0, u0 + wide, y0, y1, d - 0.03, d, col, M.PAINT, 'fr');
  S.box(f, u1 - wide, u1, y0, y1, d - 0.03, d, col, M.PAINT, 'fl');
  S.box(f, u0 + wide, u1 - wide, y0, y0 + wide, d - 0.03, d, col, M.PAINT, 'ft');
  S.box(f, u0 + wide, u1 - wide, y1 - wide, y1, d - 0.03, d, col, M.PAINT, 'fb');
  for (let i = 1; i <= upright; i++) {
    const u = u0 + ((u1 - u0) * i) / (upright + 1);
    S.face(f, u - 0.018, u + 0.018, y0 + wide, y1 - wide, d - 0.012, col, M.PAINT);
  }
  for (const y of level) S.box(f, u0 + wide, u1 - wide, y - 0.032, y + 0.032, d - 0.02, d + 0.012, col, M.PAINT, 'ftb');
}

// a round or segmental head over an opening: the corners filled and a ring of stone
function bow(c, u0, u1, y1, rise, col) {
  const S = c.out.solid, f = c.f, mid = (u0 + u1) / 2, r = (u1 - u0) / 2, base = y1 - rise;
  const n = [f.nx, 0, f.nz], steps = 10;
  const point = (i) => {
    const a = Math.PI * (1 - i / steps);
    return [mid + Math.cos(a) * r, base + Math.sin(a) * rise];
  };
  for (let i = 0; i < steps; i++) {
    const [ua, ya] = point(i), [ub, yb] = point(i + 1);
    const corner = i < steps / 2 ? u0 : u1;
    S.tri(at(f, corner, y1, 0.002), at(f, ua, ya, 0.002), at(f, ub, yb, 0.002), n, [corner, y1], [ua, ya], [ub, yb], c.s.wall, c.s.layer);
    S.slope(f, ua, ya, ub, yb, 0.17, 0, 0.055, col, M.STONE);
  }
  S.box(f, mid - 0.09, mid + 0.09, y1 - 0.04, y1 + 0.24, 0, 0.09, col, M.STONE);
}

function lintel(c, u0, u1, y1, kind) {
  const S = c.out.solid, f = c.f, t = c.s.trim, mid = (u0 + u1) / 2;
  if (kind === 'flat') S.box(f, u0 - 0.11, u1 + 0.11, y1, y1 + 0.24, 0, 0.045, t, M.STONE);
  else if (kind === 'hood') {
    S.box(f, u0 - 0.07, u1 + 0.07, y1, y1 + 0.17, 0, 0.05, t, M.STONE);
    S.box(f, u0 - 0.17, u1 + 0.17, y1 + 0.17, y1 + 0.27, 0, 0.17, t, M.STONE);
    S.box(f, u0 - 0.13, u0 - 0.01, y1 - 0.2, y1 + 0.17, 0, 0.1, t, M.STONE, 'flrb');
    S.box(f, u1 + 0.01, u1 + 0.13, y1 - 0.2, y1 + 0.17, 0, 0.1, t, M.STONE, 'flrb');
  } else if (kind === 'keystone') {
    S.box(f, u0 - 0.06, u1 + 0.06, y1, y1 + 0.2, 0, 0.03, shade(c.s.wall, 0.82), M.BRICK);
    S.box(f, mid - 0.1, mid + 0.1, y1 - 0.02, y1 + 0.3, 0, 0.08, t, M.STONE);
    for (const u of [u0 - 0.06, u1 - 0.08]) S.box(f, u, u + 0.14, y1, y1 + 0.22, 0, 0.05, t, M.STONE);
  } else if (kind === 'pediment') {
    S.box(f, u0 - 0.14, u1 + 0.14, y1 + 0.05, y1 + 0.15, 0, 0.16, t, M.STONE);
    S.slope(f, u0 - 0.14, y1 + 0.15, mid, y1 + 0.42, 0.08, 0, 0.16, t, M.STONE);
    S.slope(f, mid, y1 + 0.42, u1 + 0.14, y1 + 0.15, 0.08, 0, 0.16, t, M.STONE);
    const n = [f.nx, 0, f.nz];
    S.tri(at(f, u0, y1 + 0.15, 0.04), at(f, u1, y1 + 0.15, 0.04), at(f, mid, y1 + 0.42, 0.04), n, [u0, 0], [u1, 0], [mid, 0.27], shade(t, 0.9), M.STONE);
  } else if (kind === 'arch') {
    // bricks set on end in a shallow curve
    const n = 7, w = u1 - u0 + 0.16;
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n;
      S.slope(f, u0 - 0.08 + w * a, y1 + Math.sin(a * Math.PI) * 0.13, u0 - 0.08 + w * b - 0.012, y1 + Math.sin(b * Math.PI) * 0.13,
        0.24, 0, 0.035, shade(c.s.wall, 0.72 + (i % 2) * 0.12), M.BRICK);
    }
  }
}

// a window in the wall, with the room behind it
function window_(c, u0, u1, y0, y1, { head = c.s.lintel, sill = c.s.sill, floorH = c.s.floorH, use = 0, plain = false } = {}) {
  const S = c.out.solid, f = c.f, s = c.s, depth = plain ? 0.12 : s.recess;
  reveal(c, u0, u1, y0, y1, depth);
  c.out.glass.add(f, u0, u1, y0, y1, -depth + 0.012, sill, floorH, c.seed++ * 131 + s.seed, s.stained ? 4 : use);
  const d = -depth + 0.075;
  if (s.sliding) joinery(c, u0, u1, y0, y1, d, s.frame, 2, [], 0.05);
  else if (s.curtain || s.kind === 'modern' || s.kind === 'condo') joinery(c, u0, u1, y0, y1, d, s.frame, 1, [y0 + (y1 - y0) * 0.72], 0.05);
  else if (s.stained) joinery(c, u0, u1, y0, y1, d, s.trim, 1, [y0 + (y1 - y0) * 0.55], 0.08);
  else if (s.panes === 3) joinery(c, u0, u1, y0, y1, d, s.frame, 2, [y0 + (y1 - y0) * 0.36, y0 + (y1 - y0) * 0.68]);
  else joinery(c, u0, u1, y0, y1, d, s.frame, s.panes - 1, [(y0 + y1) / 2]);
  S.box(f, u0 - 0.09, u1 + 0.09, y0 - 0.11, y0, -depth, plain ? 0.04 : 0.085, plain ? STONE : s.trim, M.STONE);
  if (plain) return;
  if (head === 'bow') bow(c, u0, u1, y1, Math.min((u1 - u0) / 2, (y1 - y0) * 0.33), s.trim);
  else lintel(c, u0, u1, y1, head);
}

// the box air conditioner of every summer
function cooler(c, u0, u1, y0) {
  const S = c.out.solid, f = c.f, m = (u0 + u1) / 2 + (c.r() - 0.5) * 0.2;
  const col = shade([0.55, 0.54, 0.5], 0.6 + c.r() * 0.5);
  S.box(f, m - 0.32, m + 0.32, y0 + 0.02, y0 + 0.42, -0.1, 0.36, col, M.PAINT);
  for (let k = 0; k < 4; k++) S.face(f, m - 0.27, m + 0.27, y0 + 0.07 + k * 0.08, y0 + 0.11 + k * 0.08, 0.362, shade(col, 0.45), M.PAINT);
  S.brace(f, m - 0.24, 0.03, 0.0, y0 - 0.28, 0.3, y0, 0.03, DARK, M.PAINT);
  S.brace(f, m + 0.21, 0.03, 0.0, y0 - 0.28, 0.3, y0, 0.03, DARK, M.PAINT);
}

// the doorway people live behind
function doorway(c, u, { y = 0.15, grand = false } = {}) {
  const S = c.out.solid, f = c.f, s = c.s, depth = 0.34;
  const top = y + 2.85, leaf = WOOD[s.seed % WOOD.length];
  reveal(c, u - 0.65, u + 0.65, y, top, depth, s.trim, M.STONE);
  S.face(f, u - 0.65, u + 0.65, y, top, -depth, shade(leaf, 0.8), M.WOOD);
  for (const side of [-1, 1]) {
    const a = u + (side < 0 ? -0.56 : 0.02), b = a + 0.54;
    S.box(f, a, b, y + 0.02, y + 2.28, -depth, -depth + 0.045, leaf, M.WOOD);
    S.box(f, a + 0.08, b - 0.08, y + 0.16, y + 0.82, -depth + 0.045, -depth + 0.075, shade(leaf, 1.35), M.WOOD);
    c.out.glass.add(f, a + 0.1, b - 0.1, y + 1.0, y + 2.1, -depth + 0.05, 1.0, 3, s.seed + side + 7, 3);
    S.box(f, side < 0 ? b - 0.1 : a + 0.06, side < 0 ? b - 0.06 : a + 0.1, y + 0.9, y + 1.14, -depth + 0.045, -depth + 0.1, BRASS, M.PAINT);
  }
  c.out.glass.add(f, u - 0.56, u + 0.56, y + 2.38, y + 2.76, -depth + 0.02, 2.4, 3, s.seed + 3, 3);
  joinery(c, u - 0.6, u + 0.6, y + 2.34, y + 2.8, -depth + 0.07, leaf, 1, [], 0.05);
  // the surround
  for (const a of [u - 0.84, u + 0.66]) {
    S.box(f, a, a + 0.18, y, top, 0, 0.11, s.trim, M.STONE);
    S.box(f, a - 0.02, a + 0.2, y, y + 0.34, 0, 0.14, shade(s.trim, 0.85), M.STONE);
  }
  S.box(f, u - 0.9, u + 0.9, top, top + 0.24, 0, 0.13, s.trim, M.STONE);
  S.box(f, u - 1.02, u + 1.02, top + 0.24, top + 0.36, 0, grand ? 0.34 : 0.24, s.trim, M.STONE);
  for (const a of [u - 0.82, u + 0.7]) S.box(f, a, a + 0.12, top - 0.26, top, 0.11, 0.22, s.trim, M.STONE, 'flrb');
  S.box(f, u - 0.8, u + 0.8, y - 0.17, y, 0, 0.34, STONE, M.STONE, 'flrt');
  // the intercom
  S.box(f, u + 0.69, u + 0.81, y + 1.2, y + 1.5, 0.11, 0.135, METAL, M.PAINT);
}

// high steps up to the parlour floor, with iron either side
function stoop(c, u) {
  const S = c.out.solid, f = c.f, s = c.s, rise = s.ground, n = 8, run = STOOP_REACH / n;
  const stone = s.kind === 'brownstone' ? shade(s.wall, 0.8) : STONE;
  for (let i = 0; i < n; i++) S.box(f, u - 0.68, u + 0.68, 0, (rise * (i + 1)) / n, 0, STOOP_REACH - i * run, stone, M.STONE, 'flrt');
  for (const side of [-0.72, 0.64]) {
    const a = u + side, iron = s.iron;
    for (let i = 0; i < n; i++) {
      const d = STOOP_REACH - (i + 0.5) * run, y = (rise * (i + 1)) / n;
      S.box(f, a + 0.02, a + 0.05, y, y + 0.92, d - 0.015, d + 0.015, iron, M.PAINT, 'flr');
      S.box(f, a + 0.02, a + 0.05, y, y + 0.92, d + run / 2 - 0.012, d + run / 2 + 0.012, iron, M.PAINT, 'flr');
    }
    S.brace(f, a, 0.08, STOOP_REACH, rise / n + 0.92, 0, rise + 0.92 + rise / n, 0.07, iron, M.PAINT);
    S.box(f, a - 0.02, a + 0.1, 0, 1.15, STOOP_REACH - 0.06, STOOP_REACH + 0.06, iron, M.PAINT);
  }
  c.walls.push([u - 0.74, 0, u - 0.74, STOOP_REACH + 0.05], [u - 0.74, STOOP_REACH + 0.05, u + 0.74, STOOP_REACH + 0.05],
    [u + 0.74, STOOP_REACH + 0.05, u + 0.74, 0]);
}

// iron bars across a ground-floor window
function bars(c, u0, u1, y0, y1) {
  const S = c.out.solid, f = c.f;
  for (let u = u0 + 0.08; u < u1 - 0.05; u += 0.14) S.face(f, u, u + 0.022, y0 + 0.02, y1 - 0.06, 0.035, c.s.iron, M.PAINT);
  for (const y of [y0 + 0.06, (y0 + y1) / 2, y1 - 0.12]) S.box(f, u0 + 0.02, u1 - 0.02, y, y + 0.035, 0.01, 0.045, c.s.iron, M.PAINT, 'ftb');
}

// the rooms behind a shop's glass: what it trades in, and as many of them side by
// side as a wide front needs, never dividing at the door
function shopRooms(u0, u1, shop, door, seed) {
  const fits = TRADES[shop?.kind] || (seed % 17 ? TRADES.shop : TRADES.empty), w = u1 - u0, n = Math.max(1, Math.round(w / 6.4)), edge = [u0];
  for (let i = 1; i < n; i++) { let u = u0 + w * i / n; if (Math.abs(u - door) < 0.56) u = door + (u < door ? -0.56 : 0.56); edge.push(u); }
  edge.push(u1);
  return edge.slice(1).map((e, i) => ({ u0: edge[i], u1: e, layer: fits[(seed + i) % fits.length] }));
}
// a run of glass from a to b, parted where one room ends and the next begins
function glazed(c, a, b, y0, y1, d, sill, tall, seed, use, rooms) {
  for (const m of rooms) { const p = Math.max(a, m.u0), q = Math.min(b, m.u1); if (q - p > 0.02) c.out.glass.add(c.f, p, q, y0, y1, d, sill, tall, seed, use, m); }
}
// a storey of glass in rooms of about so many metres
function storey(count, wide, metres, first, many, seed) {
  const n = Math.max(1, Math.min(count, Math.round(Math.min(9.8, metres) / wide))), list = [];
  for (let i = 0; i < count; i += n) { const k = seed + i * 13; list.push({ u0: i * wide, u1: (i + n) * wide, layer: first + (Math.imul(k ^ (k >>> 5), 2654435761) >>> 8) % many }); }
  return (i) => list[Math.floor(i / n)];
}

// one shop's share of the ground floor
function shopfront(c, unit) {
  const S = c.out.solid, f = c.f, s = c.s;
  const { u0, u1, shop } = unit, a = u0 + 0.2, b = u1 - 0.2, depth = 0.2;
  const paint = shop ? s.paint : shade(s.paint, 0.55);
  for (const u of [u0 + 0.015, u1 - 0.195]) {
    S.box(f, u, u + 0.18, 0.15, 3.06, 0, 0.11, s.columns ? s.trim : paint, M.PAINT);
    S.box(f, u - 0.015, u + 0.195, 0.15, 0.5, 0, 0.14, shade(paint, 0.7), M.PAINT);
    S.box(f, u - 0.015, u + 0.195, 2.92, 3.06, 0, 0.15, paint, M.PAINT);
  }
  reveal(c, a, b, 0.15, 2.98, depth, paint, M.PAINT);
  if (!shop) {
    // shutters down and a name long gone
    S.face(f, a, b, 0.15, 2.66, -0.09, [0.19, 0.2, 0.21], M.GATE);
    S.box(f, a, b, 2.66, 2.98, -0.12, 0.1, [0.13, 0.14, 0.15], M.PAINT, 'fb');
    for (let i = c.r() * 5; i >= 1; i--) {
      const u = a + c.r() * Math.max(0.1, b - a - 0.9), y = 0.4 + c.r() * 1.3, hue = [[0.3, 0.02, 0.2], [0.02, 0.2, 0.4], [0.5, 0.45, 0.02], [0.6, 0.6, 0.6], DARK][Math.floor(c.r() * 5)];
      S.slope(f, u, y, u + 0.25 + c.r() * 0.6, y + (c.r() - 0.4) * 0.5, 0.03 + c.r() * 0.07, -0.088, -0.086, hue, M.PAINT);
    }
  } else {
    const du = clamp(unit.door, a + 0.5, Math.max(a + 0.5, b - 0.5)), seed = Math.abs(s.seed + Math.floor(u0 * 13)), rooms = shopRooms(u0, u1, shop, du, seed);
    const d = -depth + 0.06;
    // the door, set in the glass
    glazed(c, du - 0.4, du + 0.4, 0.32, 2.38, -depth + 0.015, 0.2, 3.4, seed, 1, rooms);
    joinery(c, du - 0.48, du + 0.48, 0.15, 2.46, d + 0.01, paint, 0, [1.05], 0.09);
    S.box(f, du + 0.24, du + 0.29, 0.95, 1.35, d, d + 0.08, BRASS, M.PAINT);
    for (const [from, to] of [[a, du - 0.5], [du + 0.5, b]]) {
      if (to - from < 0.25) continue;
      S.box(f, from, to, 0.15, 0.7, -depth, d, paint, M.PAINT, 'ftlr');
      S.face(f, from + 0.08, to - 0.08, 0.24, 0.61, d + 0.004, shade(paint, 0.6), M.PAINT);
      glazed(c, from, to, 0.7, 2.46, -depth + 0.015, 0.55, 3.4, seed, 1, rooms);
      joinery(c, from, to, 0.7, 2.46, d, paint, Math.max(0, Math.round((to - from) / 1.35) - 1), [], 0.06);
    }
    glazed(c, a, b, 2.5, 2.98, -depth + 0.015, 2.35, 3.4, seed, 1, rooms);
    joinery(c, a, b, 2.48, 2.98, d, paint, Math.max(0, Math.round((b - a) / 0.7) - 1), [], 0.05);
  }
  // the fascia, the name and the little cornice over it
  S.box(f, u0 + 0.02, u1 - 0.02, 3.06, 3.7, 0, 0.13, DARK, M.PAINT, 'flrb');
  if (shop?.name) c.out.sign(shop, f, u0 + 0.08, u1 - 0.08, 3.09, 3.67, 0.135);
  else S.face(f, u0 + 0.02, u1 - 0.02, 3.06, 3.7, 0.13, shade(s.paint, 0.4), M.PAINT);
  S.box(f, u0, u1, 3.7, 3.8, 0, 0.2, s.trim, M.PAINT);
  S.box(f, u0, u1, 3.8, 3.9, 0, 0.27, s.trim, M.PAINT);
  if (shop && c.r() < 0.45) awning(c, u0 + 0.12, u1 - 0.12, awningColours(shop, c.r));
}

function awning(c, u0, u1, [main, second]) {
  const S = c.out.solid, f = c.f;
  const n = Math.max(1, Math.round((u1 - u0) / 0.34)), w = (u1 - u0) / n;
  const up = [f.nx * 0.4, 0.92, f.nz * 0.4], down = [0, -1, 0], out = [f.nx, 0, f.nz], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w, b = a + w, col = i % 2 ? second : main;
    const p = [at(f, a, 2.62, 1.12), at(f, b, 2.62, 1.12), at(f, b, 3.06, 0.14), at(f, a, 3.06, 0.14)];
    S.quad(p[0], p[1], p[2], p[3], up, uv, col, M.PAINT);
    S.quad(p[3], p[2], p[1], p[0], down, uv, shade(col, 0.45), M.PAINT);
    S.face(f, a, b, 2.42, 2.62, 1.12, col, M.PAINT);
    S.quad(at(f, b, 2.42, 1.118), at(f, a, 2.42, 1.118), at(f, a, 2.62, 1.118), at(f, b, 2.62, 1.118), [-out[0], 0, -out[2]], uv, shade(col, 0.45), M.PAINT);
  }
  for (const u of [u0, u1]) S.brace(f, u - 0.015, 0.03, 0.05, 2.5, 1.1, 2.6, 0.03, DARK, M.PAINT);
}

// balconies of iron and the stairs between them
function fireEscape(c, u0, u1) {
  const S = c.out.solid, f = c.f, s = c.s, iron = s.iron, reach = 0.98;
  for (let k = 0; k < s.floors; k++) {
    const y = s.ground + k * s.floorH + s.sill - 0.22;
    // the grating
    for (let i = 0; i < 6; i++) {
      const d = 0.1 + i * 0.16;
      S.box(f, u0, u1, y, y + 0.03, d, d + 0.07, iron, M.PAINT, 'ftb');
    }
    S.box(f, u0, u1, y - 0.07, y + 0.03, reach, reach + 0.04, iron, M.PAINT);
    for (const u of [u0, u1 - 0.04]) {
      S.box(f, u, u + 0.04, y - 0.07, y + 0.03, 0, reach, iron, M.PAINT, 'flrb');
      S.brace(f, u, 0.04, 0, y - 0.62, reach - 0.1, y - 0.07, 0.05, iron, M.PAINT);
      // the side rail
      S.box(f, u, u + 0.035, y + 0.98, y + 1.02, 0, reach, iron, M.PAINT, 'flrt');
      for (let d = 0.16; d < reach; d += 0.2) S.box(f, u + 0.008, u + 0.028, y, y + 0.98, d, d + 0.02, iron, M.PAINT, 'flr');
    }
    S.box(f, u0, u1, y + 0.98, y + 1.02, reach, reach + 0.045, iron, M.PAINT, 'ftb');
    S.face(f, u0, u1, y + 0.5, y + 0.53, reach + 0.02, iron, M.PAINT);
    for (let u = u0; u <= u1; u += 0.155) S.face(f, u, u + 0.022, y, y + 0.98, reach + 0.022, iron, M.PAINT);
    if (k < s.floors - 1) {
      // the stair to the landing above, turning about on each floor
      const left = k % 2 === 0, from = left ? u0 + 0.3 : u1 - 0.3, to = left ? u1 - 0.75 : u0 + 0.75;
      for (const d of [0.42, 0.9]) S.slope(f, from, y, to, y + s.floorH, 0.09, d, d + 0.03, iron, M.PAINT);
      for (let i = 1; i < 12; i++) {
        const u = from + ((to - from) * i) / 12, ty = y + (s.floorH * i) / 12;
        S.box(f, u - 0.1, u + 0.1, ty, ty + 0.025, 0.45, 0.9, iron, M.PAINT, 'ftb');
      }
    }
  }
  // the drop ladder under the lowest
  const low = s.ground + s.sill - 0.22, a = u1 - 0.55;
  if (c.out.climb) { const p = at(f, a + 0.2, 0, reach + 0.02); c.out.climb.push([p[0], p[2], f.nx, f.nz, low - 1.45, s.h, s.floorH]); }
  for (const u of [a, a + 0.38]) S.box(f, u, u + 0.03, low - 1.5, low, reach - 0.02, reach + 0.01, iron, M.PAINT, 'flr');
  for (let y = low - 1.45; y < low; y += 0.28) S.face(f, a, a + 0.4, y, y + 0.03, reach + 0.012, iron, M.PAINT);
}

// what crowns the front
function cornice(c, kind, e0, e1) {
  const S = c.out.solid, f = c.f, s = c.s, H = s.h, col = s.cornice, L = f.len;
  if (kind === 'bracket') {
    S.box(f, -e0 * 0.06, L + e1 * 0.06, H - 0.82, H - 0.7, 0, 0.09, col, M.PAINT);
    S.box(f, 0, L, H - 0.7, H - 0.2, 0, 0.05, shade(col, 0.9), M.PAINT, 'f');
    for (let u = 0.08; u < L - 0.1; u += 0.76) {
      S.box(f, u, u + 0.13, H - 0.52, H - 0.2, 0.05, 0.4, col, M.PAINT, 'flrb');
      S.box(f, u + 0.015, u + 0.115, H - 0.76, H - 0.52, 0.05, 0.22, col, M.PAINT, 'flrb');
      S.box(f, u + 0.28, u + 0.62, H - 0.64, H - 0.34, 0.05, 0.075, shade(col, 0.72), M.PAINT);
    }
    for (let u = 0.04; u < L - 0.06; u += 0.18) S.box(f, u, u + 0.09, H - 0.3, H - 0.2, 0.05, 0.19, col, M.PAINT, 'fbr');
    S.box(f, -e0 * 0.48, L + e1 * 0.48, H - 0.2, H + 0.02, 0, 0.48, col, M.PAINT);
    S.box(f, -e0 * 0.58, L + e1 * 0.58, H + 0.02, H + 0.15, 0, 0.58, shade(col, 1.15), M.PAINT);
  } else if (kind === 'modillion') {
    const t = s.trim;
    S.box(f, -e0 * 0.1, L + e1 * 0.1, H - 0.66, H - 0.5, 0, 0.1, t, M.STONE);
    for (let u = 0.1; u < L - 0.1; u += 0.44) S.box(f, u, u + 0.15, H - 0.32, H - 0.14, 0, 0.3, t, M.STONE, 'flrb');
    S.box(f, -e0 * 0.36, L + e1 * 0.36, H - 0.14, H + 0.04, 0, 0.36, t, M.STONE);
    S.box(f, -e0 * 0.42, L + e1 * 0.42, H + 0.04, H + 0.13, 0, 0.42, shade(t, 1.1), M.STONE);
  } else if (kind === 'corbel') {
    for (let u = 0.04; u < L - 0.1; u += 0.34) S.box(f, u, u + 0.17, H - 0.62, H - 0.4, 0, 0.06, shade(s.wall, 0.9), M.BRICK, 'flrb');
    for (let i = 0; i < 3; i++) S.box(f, 0, L, H - 0.4 + i * 0.13, H - 0.27 + i * 0.13, 0, 0.07 + i * 0.07, shade(s.wall, 1 - i * 0.06), M.BRICK, 'fb');
    S.box(f, -e0 * 0.26, L + e1 * 0.26, H - 0.01, H + 0.12, 0, 0.26, STONE, M.STONE);
  } else S.box(f, -e0 * 0.08, L + e1 * 0.08, H - 0.06, H + 0.1, 0, 0.08, STONE, M.STONE);
}

// the low wall round the roof
function parapet(c, tall, col, layer) {
  const S = c.out.solid, f = c.f, H = c.s.h, L = f.len;
  S.face(f, 0, L, H, H + tall, 0, col, layer);
  S.quad(at(f, L, H - 0.05, -0.24), at(f, 0, H - 0.05, -0.24), at(f, 0, H + tall, -0.24), at(f, L, H + tall, -0.24), [-f.nx, 0, -f.nz],
    [[0, 0], [L, 0], [L, tall], [0, tall]], shade(col, 0.8), layer);
  S.box(f, 0, L, H + tall, H + tall + 0.09, -0.29, 0.05, STONE, M.STONE, 'ftb');
}

// one street wall
function frontWall(c, w) {
  const S = c.out.solid, f = c.f, s = c.s, L = f.len, H = s.h;
  const { n, bw, winW } = w.grid, door = w.front.door, units = w.front.units;
  const span = (i) => { const u0 = 0.25 + i * bw + (bw - winW) / 2; return [u0, u0 + winW]; };
  const hits = (i, a, b) => { const [u0, u1] = span(i); return u1 > a && u0 < b; };
  const baseLayer = s.rustic ? M.RUSTIC : s.layer;
  const baseColour = s.rustic ? shade(s.wall, 1.05) : s.wall;

  // ---- the ground floor ----
  const ground = s.floors ? s.ground : H;
  if (s.garage && !units.length) {
    const count = Math.max(1, Math.floor(L / 4)), wide = L / count, holes = [];
    for (let i = 0; i < count; i++) holes.push([i * wide + (wide - 3) / 2, i * wide + (wide + 3) / 2]);
    const fit = holes.filter(([a, b]) => a >= 0 && b <= L);
    row(c, 0, 3.1, fit);
    row(c, 3.1, ground, []);
    for (const [a, b] of fit) {
      reveal(c, a, b, 0.05, 3.1, 0.18);
      S.face(f, a, b, 0.05, 3.1, -0.18, shade(s.paint, 1.4), M.GATE);
      S.box(f, a - 0.12, b + 0.12, 3.1, 3.3, 0, 0.08, s.trim, M.STONE);
    }
  } else if (units.length) {
    const holes = units.map((x) => [x.u0 + 0.2, x.u1 - 0.2]);
    if (door != null) holes.push([door - 0.65, door + 0.65]);
    holes.sort((a, b) => a[0] - b[0]);
    row(c, 0, 0.15, []);
    row(c, 0.15, 2.98, holes);
    row(c, 2.98, 3.0, door != null ? [[door - 0.65, door + 0.65]] : []);
    row(c, 3.0, ground, []);
    for (const unit of units) shopfront(c, unit);
    if (door != null) doorway(c, door);
  } else if (s.stoop) {
    const at_ = door != null ? door : -9;
    const low = [];
    for (let i = 0; i < n; i++) if (!hits(i, at_ - 0.85, at_ + 0.85)) low.push(span(i));
    row(c, 0, 0.42, []);
    row(c, 0.42, 1.08, low);
    row(c, 1.08, ground, []);
    for (const [a, b] of low) {
      window_(c, a, b, 0.42, 1.08, { head: 'flat', sill: 0.5, floorH: 2.2, plain: true });
      bars(c, a, b, 0.42, 1.14);
    }
    if (door != null) stoop(c, door);
  } else if (ground > 2.4) {
    const y0 = 1.15, y1 = Math.min(ground - 0.55, 2.95), clear = door != null ? door : -9;
    const list = [];
    for (let i = 0; i < n; i++) if (!hits(i, clear - 0.95, clear + 0.95)) list.push(span(i));
    const doorHole = door != null ? [[door - 0.65, door + 0.65]] : [];
    const cut = (more) => [...doorHole, ...more].sort((a, b) => a[0] - b[0]);
    row(c, 0, 0.15, [], baseColour, baseLayer);
    row(c, 0.15, y0, cut([]), baseColour, baseLayer);
    row(c, y0, y1, cut(list), baseColour, baseLayer);
    row(c, y1, 3.0, cut([]), baseColour, baseLayer);
    row(c, 3.0, ground, [], baseColour, baseLayer);
    for (const [a, b] of list) {
      window_(c, a, b, y0, y1, { head: s.rustic ? 'keystone' : 'flat', sill: 0.9, floorH: 3.4 });
      if (!s.curtain) bars(c, a, b, y0, y1);
    }
    if (door != null) doorway(c, door, { grand: s.kind === 'prewar' || s.kind === 'school' });
    // the water table
    S.box(f, 0, door != null ? Math.max(0, door - 0.84) : L, 0.62, 0.78, 0, 0.08, shade(s.trim, 0.9), M.STONE);
    if (door != null && door + 0.84 < L) S.box(f, door + 0.84, L, 0.62, 0.78, 0, 0.08, shade(s.trim, 0.9), M.STONE);
  } else row(c, 0, ground, []);
  if (s.floors && !s.stoop && !units.length && ground > 3.2) S.box(f, 0, L, ground - 0.14, ground + 0.08, 0, 0.13, s.trim, M.STONE);

  // ---- the floors above ----
  let from = ground;
  for (let k = 0; k < s.floors; k++) {
    const floor = s.ground + k * s.floorH, parlour = s.stoop && k === 0;
    const sy = parlour ? floor + 0.4 : floor + s.sill;
    const hy = parlour ? Math.min(floor + s.floorH - 0.4, sy + s.winH + 0.25) : sy + s.winH;
    const enter = parlour && door != null ? [door - 0.6, door + 0.6] : null;
    const holes = [];
    for (let i = 0; i < n; i++) if (!enter || !hits(i, enter[0] - 0.15, enter[1] + 0.15)) holes.push(span(i));
    const cut = (list) => (enter ? [...list, enter].sort((a, b) => a[0] - b[0]) : list);
    const layer = s.rustic && k === 0 ? M.RUSTIC : s.layer;
    row(c, from, floor, [], s.wall, layer);
    row(c, floor, sy, cut([]), s.wall, layer);
    row(c, sy, hy, cut(holes), s.wall, layer);
    from = hy;
    if (enter) {
      const top = hy;
      reveal(c, enter[0], enter[1], floor, top, 0.3, s.trim, M.STONE);
      const leaf = WOOD[s.seed % WOOD.length];
      S.face(f, enter[0], enter[1], floor, top, -0.3, leaf, M.WOOD);
      c.out.glass.add(f, door - 0.36, door + 0.36, floor + 0.9, top - 0.5, -0.29, 0.9, 3, s.seed + 11, 3);
      joinery(c, door - 0.44, door + 0.44, floor + 0.8, top - 0.4, -0.26, leaf, 1, [], 0.08);
      for (const a of [enter[0] - 0.18, enter[1]]) S.box(f, a, a + 0.18, floor, top, 0, 0.12, s.trim, M.STONE);
      S.box(f, enter[0] - 0.28, enter[1] + 0.28, top, top + 0.2, 0, 0.14, s.trim, M.STONE);
      S.box(f, enter[0] - 0.4, enter[1] + 0.4, top + 0.2, top + 0.34, 0, 0.34, s.trim, M.STONE);
    }
    for (let i = 0; i < holes.length; i++) {
      const [a, b] = holes[i];
      const head = s.kind === 'prewar' && k !== 1 ? 'flat' : s.lintel;
      window_(c, a, b, sy, hy, { head, sill: sy - floor, use: s.kind === 'glass' ? 2 : 0 });
      if (!s.stained && !s.balcony && c.r() < (s.kind === 'postwar' ? 0.22 : 0.12)) cooler(c, a, b, sy);
    }
    // the slab carried out past the glass, a rail of tinted glass round it, a wall between neighbours
    if (s.balcony && holes.length) {
      const each = s.seed % 3 === 0 ? holes.length : 2, tint = s.seed % 2 ? [0.3, 0.44, 0.46] : [0.5, 0.58, 0.58], out = 1.5;
      for (let i = 0; i < holes.length; i += each) {
        const e = Math.min(holes.length - 1, i + each - 1), a = Math.max(0.05, holes[i][0] - 0.18), b = Math.min(L - 0.05, holes[e][1] + 0.18);
        S.box(f, a, b, floor - 0.2, floor + 0.02, 0, out, shade(s.wall, 1.04), M.PAINT);
        S.box(f, a, b, floor + 0.08, floor + 1.02, out - 0.05, out - 0.03, tint, M.PAINT); S.box(f, a, b, floor + 1.02, floor + 1.07, out - 0.08, out, METAL, M.PAINT);
        for (const u of [a, b - 0.05]) S.box(f, u, u + 0.05, floor + 0.02, floor + 1.02, 0, out - 0.05, tint, M.PAINT, 'lr');
      }
    }
    if (s.bands && (k === 0 || k === s.floors - 1 || s.columns)) S.box(f, 0, L, floor - 0.1, floor + 0.07, 0, s.columns ? 0.18 : 0.07, s.trim, M.STONE);
    if (s.columns) {
      for (let i = 0; i <= n; i++) {
        const u = clamp(0.25 + i * bw, 0.16, L - 0.16), [x, , z] = at(f, u, 0, 0.05);
        S.round(x, z, floor + 0.3, floor + s.floorH - 0.42, 0.105, 0.085, 8, s.trim, M.PAINT);
        S.box(f, u - 0.14, u + 0.14, floor + 0.05, floor + 0.3, 0, 0.2, s.trim, M.PAINT);
        S.box(f, u - 0.15, u + 0.15, floor + s.floorH - 0.42, floor + s.floorH - 0.24, 0, 0.22, s.trim, M.PAINT);
      }
      S.box(f, 0, L, floor + s.floorH - 0.24, floor + s.floorH - 0.1, 0, 0.19, s.trim, M.PAINT);
    }
    if (s.kind === 'postwar') for (const [a, b] of holes) S.box(f, a + 0.3, a + 0.9, sy - 0.55, sy - 0.2, 0, 0.04, METAL, M.GATE);
  }
  if (s.floors) row(c, from, H, []);
  if (s.piers && n) {
    for (let i = 0; i <= n; i++) {
      const u = 0.25 + i * bw, half = Math.max(0.18, (bw - winW) / 2 - 0.05);
      S.box(f, Math.max(0, u - half), Math.min(L, u + half), ground, H - 0.62, 0, 0.13, s.wall, s.layer, 'flr');
    }
  }
  if (s.quoins) {
    for (let y = ground; y < H - 1; y += 0.44) {
      const wide = Math.round((y - ground) / 0.44) % 2 ? 0.34 : 0.52;
      for (const u of [0, L - wide]) S.box(f, u, u + wide, y + 0.02, y + 0.42, 0, 0.055, shade(s.trim, 1.02), M.STONE);
    }
  }
  if (s.stained) {
    for (let i = 0; i <= n; i++) {
      const u = clamp(0.25 + i * bw, 0.3, L - 0.3);
      S.box(f, u - 0.28, u + 0.28, 0, H * 0.5, 0, 0.55, shade(s.wall, 0.95), s.layer);
      S.box(f, u - 0.22, u + 0.22, H * 0.5, H * 0.8, 0, 0.3, shade(s.wall, 0.95), s.layer);
    }
  }

  // ---- iron, crown and parapet ----
  if (s.escapes && n >= 2 && s.floors >= 2 && H < 30 && c.r() < 0.9) {
    const i = Math.max(0, Math.floor(n / 2) - 1);
    fireEscape(c, Math.max(0.05, span(i)[0] - 0.32), Math.min(L - 0.05, span(i + 1)[1] + 0.32));
  }
  cornice(c, L > 1.6 ? s.crown : 'coping', w.open0, w.open1);
  if (s.gable && L > 5 && L < 30) {
    const rise = Math.min(4.5, L * 0.3), n_ = [f.nx, 0, f.nz];
    S.tri(at(f, 0, H, 0), at(f, L, H, 0), at(f, L / 2, H + rise, 0), n_, [0, H], [L, H], [L / 2, H + rise], s.wall, s.layer);
    S.tri(at(f, L, H, -0.3), at(f, 0, H, -0.3), at(f, L / 2, H + rise, -0.3), [-f.nx, 0, -f.nz], [L, H], [0, H], [L / 2, H + rise], s.wall, s.layer);
    S.slope(f, 0, H, L / 2, H + rise, 0.22, -0.34, 0.16, s.trim, M.STONE);
    S.slope(f, L / 2, H + rise, L, H, 0.22, -0.34, 0.16, s.trim, M.STONE);
    const [x, , z] = at(f, L / 2, 0, 0.02);
    S.round(x, z, H + rise, H + rise + 1.1, 0.08, 0.06, 6, s.trim, M.STONE);
  } else parapet(c, s.kind === 'glass' ? 0.9 : 0.55, s.wall, s.layer);
}

// a wall of panes hung on the frame
function curtainWall(c, w) {
  const S = c.out.solid, f = c.f, s = c.s, L = f.len, H = s.h;
  const count = Math.max(1, Math.round(L / s.bay)), wide = L / count, dark = shade(s.frame, 0.8);
  const ground = s.floors ? s.ground : H;
  const door = w.front.door, halls = storey(count, wide, 9, FROM[1], MANY[1], s.seed), floors = Array.from({ length: s.floors }, (_, k) => storey(count, wide, 8, FROM[2], MANY[2], s.seed + k * 31));
  for (let i = 0; i < count; i++) {
    const a = i * wide, b = a + wide;
    for (let k = 0; k < s.floors; k++) {
      const y = s.ground + k * s.floorH;
      c.out.glass.add(f, a, b, y + 0.2, y + s.floorH - 0.3, 0.005, 0.2, s.floorH, s.seed + k * 31 + Math.floor(floors[k](i).u0 * 7), 2, floors[k](i));
    }
    if (door == null || Math.abs((a + b) / 2 - door) > 1.2) c.out.glass.add(f, a, b, 0.35, ground - 0.55, -0.05, 0.3, ground, s.seed, 3, halls(i));
  }
  for (let k = 0; k <= s.floors; k++) {
    const y = Math.min(H - 0.3, s.ground + k * s.floorH);
    S.box(f, 0, L, y - 0.3, y + 0.2, 0, 0.035, dark, M.PAINT, 'ftb');
  }
  for (let i = 0; i <= count; i++) {
    const u = clamp(i * wide, 0.03, L - 0.03);
    S.box(f, u - 0.03, u + 0.03, ground, H, 0, 0.09, METAL, M.PAINT, 'flr');
    if (i % 3 === 0) S.box(f, u - 0.16, u + 0.16, 0, ground - 0.3, -0.05, 0.1, STONE, M.STONE);
  }
  row(c, 0, 0.35, [], dark, M.PAINT);
  row(c, ground - 0.55, ground - 0.3, [], dark, M.PAINT);
  // the glass stands a little behind them: close the slot over and under it
  S.box(f, 0, L, ground - 0.55, ground - 0.3, -0.07, 0, dark, M.PAINT, 'b'); S.box(f, 0, L, 0, 0.35, -0.07, 0, dark, M.PAINT, 't');
  if (door != null) {
    for (const a of [door - 1.0, door + 0.02]) {
      c.out.glass.add(f, a, a + 0.98, 0.15, 2.6, -0.05, 0.1, ground, s.seed, 3, halls(Math.min(count - 1, Math.floor(a / wide))));
      joinery(c, a, a + 0.98, 0.15, 2.6, 0, METAL, 0, [], 0.06);
    }
    S.box(f, door - 1.5, door + 1.5, 2.9, 3.05, 0, 1.5, METAL, M.PAINT);
  }
  S.box(f, 0, L, H - 0.06, H + 0.1, 0, 0.1, METAL, M.PAINT);
  parapet(c, 0.9, dark, M.PAINT);
}

// the back of a building, or a side open to the yard: plain windows and brick
function backWall(c, w) {
  const s = c.s, f = c.f, { n, bw, winW } = w.grid;
  const wall = shade(s.wall, 0.9), layer = s.curtain ? M.PAINT : s.layer === M.ASHLAR ? M.BRICK : s.layer;
  const holes = [];
  for (let i = 0; i < n; i += 1) {
    const u0 = 0.25 + i * bw + (bw - winW) / 2;
    holes.push([u0, u0 + Math.min(winW, 1.1)]);
  }
  const was = c.s;
  c.s = { ...s, wall, layer, recess: 0.14, sliding: false, curtain: false, stained: false, kind: 'back', panes: 1 };
  let from = 0;
  for (let k = 0; k < s.floors; k++) {
    const sy = s.ground + k * s.floorH + s.sill, hy = sy + Math.min(s.winH, 1.6);
    row(c, from, sy, []);
    row(c, sy, hy, holes);
    from = hy;
    for (const [a, b] of holes) window_(c, a, b, sy, hy, { sill: s.sill, plain: true });
  }
  row(c, from, s.h, []);
  parapet(c, 0.45, wall, layer);
  c.s = was;
  return f;
}

// tanks, stair heads, chimneys and the rest of the roof
function roof(c, plan) {
  const S = c.out.solid, s = c.s, H = s.h - 0.02;
  const top = roofOf(s);
  for (const [a, b, d] of plan.roof) {
    S.tri([a.x, H, a.y], [b.x, H, b.y], [d.x, H, d.y], [0, 1, 0], [a.x, a.y], [b.x, b.y], [d.x, d.y], top, M.TAR);
  }
  const { x0, x1, z0, z1 } = plan.box, taken = [];
  const find = (radius) => {
    for (let tries = 0; tries < 14; tries++) {
      const x = x0 + c.r() * (x1 - x0), z = z0 + c.r() * (z1 - z0);
      if (![[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]].every(([i, k]) => plan.inside(x + i, z + k))) continue;
      if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + radius)) continue;
      taken.push([x, z, radius]);
      return [x, z];
    }
    return null;
  };
  const yaw = plan.yaw;
  // the wooden tanks are New York's and Chicago's; `dry` elsewhere (giga/towns.js)
  if (s.h > 19 && !s.dry && c.r() < (s.h > 27 ? 0.9 : 0.35)) {
    const p = find(2.1);
    if (p) {
      const [x, z] = p, wood = shade([0.16, 0.1, 0.065], 0.7 + c.r() * 0.6), iron = [0.03, 0.03, 0.033];
      for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.block(x + i * 1.05, z + k * 1.05, H, H + 2.3, 0.13, 0.13, 0, iron, M.PAINT);
      S.block(x, z, H + 1.1, H + 1.18, 2.3, 0.08, 0.785, iron, M.PAINT);
      S.block(x, z, H + 1.1, H + 1.18, 2.3, 0.08, -0.785, iron, M.PAINT);
      S.block(x, z, H + 2.2, H + 2.38, 2.6, 2.6, 0, iron, M.PAINT);
      S.round(x, z, H + 2.38, H + 5.4, 1.55, 1.48, 16, wood, M.WOOD);
      for (let y = H + 2.6; y < H + 5.3; y += 0.62) S.round(x, z, y, y + 0.06, 1.58 - (y - H - 2.4) * 0.022, 1.58 - (y - H - 2.4) * 0.022, 16, iron, M.PAINT);
      S.round(x, z, H + 5.4, H + 6.5, 1.68, 0.06, 16, shade(wood, 0.7), M.WOOD);
      for (const i of [-0.2, 0.2]) S.block(x + i, z + 1.62, H, H + 5.4, 0.04, 0.04, 0, iron, M.PAINT);
      for (let y = H + 0.3; y < H + 5.4; y += 0.32) S.block(x, z + 1.62, y, y + 0.03, 0.44, 0.03, 0, iron, M.PAINT);
    }
  }
  const stair = find(1.7);
  if (stair) {
    S.block(stair[0], stair[1], H, H + 2.45, 2.3, 2.9, yaw, shade(s.wall, 0.85), s.layer === M.PAINT ? M.PAINTED : M.BRICK);
    S.block(stair[0], stair[1], H + 2.45, H + 2.57, 2.5, 3.1, yaw, [0.1, 0.1, 0.11], M.TAR);
    S.block(stair[0] + Math.sin(yaw) * 1.46, stair[1] + Math.cos(yaw) * 1.46, H, H + 2.05, 0.95, 0.05, yaw, [0.07, 0.08, 0.09], M.PAINT);
  }
  if (!s.curtain && s.kind !== 'postwar') {
    for (let i = 1 + Math.floor(c.r() * 3); i > 0; i--) {
      const p = find(0.6);
      if (!p) continue;
      S.block(p[0], p[1], H, H + 1.35, 0.95, 0.55, yaw, shade(s.wall, 0.8), M.BRICK);
      S.block(p[0], p[1], H + 1.35, H + 1.45, 1.08, 0.68, yaw, STONE, M.STONE);
      for (const k of [-0.22, 0.22]) S.round(p[0] + Math.cos(yaw) * k, p[1] - Math.sin(yaw) * k, H + 1.45, H + 1.8, 0.13, 0.11, 8, [0.25, 0.08, 0.04], M.STONE);
    }
  }
  for (let i = Math.floor(c.r() * (s.curtain ? 6 : 3)); i > 0; i--) {
    const p = find(0.8);
    if (!p) continue;
    S.block(p[0], p[1], H, H + 0.75, 1.2, 0.9, yaw, METAL, M.PAINT);
    S.round(p[0], p[1], H + 0.75, H + 0.8, 0.36, 0.36, 10, DARK, M.PAINT);
    S.round(p[0], p[1], H + 0.8, H + 0.81, 0.36, 0, 10, [0.08, 0.08, 0.09], M.PAINT);
  }
  for (let i = 1 + Math.floor(c.r() * 4); i > 0; i--) {
    const p = find(0.3);
    if (p) S.round(p[0], p[1], H, H + 0.5 + c.r() * 0.5, 0.09, 0.09, 7, [0.1, 0.1, 0.11], M.PAINT);
  }
}

// `out`: solid and glass soups, and sign(shop, frame, u0, u1, y0, y1, d).
// Returns what should stop a walker, as wall segments in the world.
export function generate(plan, out) {
  const work = steps(plan, out);
  for (;;) { const { done, value } = work.next(); if (done) return value; }
}

// the same a wall at a time, so a big building can be spread over several frames
export function* steps(plan, out) {
  const c = { out, s: plan.spec, r: rng(plan.spec.seed * 3 + 5), seed: 1, f: null, walls: [] };
  const stops = [];
  for (const w of plan.walls) {
    c.f = w.f;
    c.walls = [];
    if (w.type === 'front') (c.s.curtain ? curtainWall : frontWall)(c, w);
    else if (w.type === 'back') backWall(c, w);
    else {
      // shared with the neighbour: blank brick
      const layer = c.s.layer === M.ASHLAR || c.s.curtain ? M.BRICK : c.s.layer;
      row(c, 0, c.s.h, [], shade(c.s.wall, 0.82), layer);
      parapet(c, 0.4, shade(c.s.wall, 0.82), layer);
    }
    for (const [ua, da, ub, db] of c.walls) {
      const a = at(w.f, ua, 0, da), b = at(w.f, ub, 0, db);
      stops.push(a[0], a[2], b[0], b[2], c.s.ground);
    }
    yield;
  }
  roof(c, plan);
  return stops;
}
