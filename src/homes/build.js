// Makes one building model from its recipe: outside, inside and what stands in
// it. No renderer here, so the same code runs in the worker (homes/worker.js),
// the workbench and node. The front looks along +z and y = 0 is the ground.
import { Soup, Panes, frame, at } from '../bldgen/soup.js';
import { M } from '../bldgen/layers.js';

// which of a house's own colours a surface takes (homes/material.js)
const OWN = { wall: 32, roof: 64, accent: 96 }, PANE = 160;
const LAYERS = { clap: M.CLAP, brick: M.BRICK, stucco: M.STONE, log: M.LOG, seam: M.SEAM, board: M.BATTEN };
const WHITE = [0.78, 0.78, 0.75], DARK = [0.03, 0.03, 0.034], STEEL = [0.3, 0.31, 0.32], CONCRETE = [0.4, 0.39, 0.37], WOOD = [0.3, 0.17, 0.09], PALE = [0.42, 0.28, 0.16], GLASSY = [0.045, 0.06, 0.08];
const FULL = [0.95, 0.95, 0.95];
const T = 0.17, IN = 0.12;           // outside and inside walls

// ---- the plan ----

// rooms as [use, x0, x1, z0, z1], measured inside the outer walls
function planOf(m) {
  const x = m.w / 2 - T, z = m.d / 2 - T, floors = [], f = m.flip ? -1 : 1, mirror = (rooms) => (f > 0 ? rooms : rooms.map(([u, a, b, c, d]) => [u, -b, -a, c, d]));
  let door = 0, stair = null;
  switch (m.recipe.plan) {
    case 'hall': {
      const h = 1.15, mid = z * 0.08;
      stair = { x0: -h + 0.1, x1: -h + 1.05, z0: -z + 1.1, z1: z - 2.1 };
      floors.push(mirror([['hall', -h, h, -z, z], ['living', -x, -h, -z, z], ['dining', h, x, mid, z], ['kitchen', h, x, -z, mid]]));
      if (m.floors > 1) floors.push(mirror([['hall', -h, h, -z, z], ['bed', -x, -h, mid, z], ['bed', -x, -h, -z, mid], ['bed', h, x, mid - 0.6, z], ['bath', h, x, -z, mid - 0.6]]));
      if (f < 0) stair = { ...stair, x0: -stair.x1, x1: -stair.x0 };
      break;
    }
    case 'side': {
      const s = -x + 2.0, a = z * 0.28, b = -z * 0.3;
      stair = { x0: -x + 0.06, x1: -x + 1.0, z0: b + 0.2, z1: z - 2.1 };
      floors.push(mirror([['hall', -x, s, b, z], ['living', s, x, a, z], ['dining', s, x, b, a], ['kitchen', -x, x, -z, b]]));
      floors.push(mirror([['hall', -x, s, b, z], ['bed', s, x, a, z], ['bed', s, x, b, a], ['bed', -x + 2.5, x, -z, b], ['bath', -x, -x + 2.5, -z, b]]));
      if (f < 0) stair = { ...stair, x0: -stair.x1, x1: -stair.x0 };
      door = (-x + 1.35) * f;
      break;
    }
    case 'small': {
      const s = x * 0.12, a = -z * 0.08;
      floors.push(mirror([['living', -x, s, a, z], ['kitchen', -x, s, -z, a], ['bed', s, x, a + 0.9, z], ['bath', s, s + 2.5, -z, a + 0.9], ['bed', s + 2.5, x, -z, a + 0.9]]));
      door = (s - 1.4) * f;
      break;
    }
    case 'ranch': {
      const a = -x * 0.36, b = x * 0.24, c = -z * 0.06;
      floors.push(mirror([['living', a, b, c, z], ['kitchen', a, b, -z, c], ['dining', -x, a, -z, z], ['hall', b, x, c - 0.6, c + 0.55], ['bed', b, (b + x) / 2, c + 0.55, z], ['bed', (b + x) / 2, x, c + 0.55, z], ['bath', b, b + 2.4, -z, c - 0.6], ['bed', b + 2.4, x, -z, c - 0.6]]));
      door = (b - 1.0) * f;
      break;
    }
    case 'flat': {
      const s = -x + 1.9, a = z * 0.42, b = -z * 0.05, c = -z * 0.52;
      stair = { x0: -x + 0.06, x1: -x + 0.98, z0: a - 3.0, z1: z - 1.3 };
      for (let i = 0; i < m.floors; i++) floors.push(mirror([['hall', -x, s, a - 3.4, z], ['living', s, x, a, z], ['dining', s, x, b, a], ['bath', -x, s, c, a - 3.4], ['kitchen', s, x, c, b], ['bed', -x, 0.1, -z, c], ['bed', 0.1, x, -z, c]]));
      if (f < 0) stair = { ...stair, x0: -stair.x1, x1: -stair.x0 };
      door = (-x + 1.35) * f;
      break;
    }
    case 'strip': floors.push(mirror([['bed', -x, -x * 0.52, -z, z], ['bath', -x * 0.52, -x * 0.3, -z, z * 0.3], ['hall', -x * 0.52, -x * 0.3, z * 0.3, z], ['living', -x * 0.3, x * 0.22, -z, z], ['kitchen', x * 0.22, x * 0.6, -z, z], ['bed', x * 0.6, x, -z, z]])); door = x * 0.12 * f; break;
    case 'shop': { const b = -z * 0.42; floors.push([[m.recipe.use === 'shop' ? 'shop' : m.recipe.use, -x, x, b, z], ['store', -x, x, -z, b]]); break; }
    case 'shops': { const n = Math.round(m.w / 10), list = []; for (let i = 0; i < n; i++) { const a = -x + 2 * x * i / n, b = -x + 2 * x * (i + 1) / n; list.push(['shop', a, b, -z * 0.45, z], ['store', a, b, -z, -z * 0.45]); } floors.push(list); door = -x + x / n; break; }
    case 'motel': { const n = Math.round(m.w / 4.3); for (let i = 0; i < m.floors; i++) { const list = []; for (let k = 0; k < n; k++) { const a = -x + 2 * x * k / n, b = -x + 2 * x * (k + 1) / n; list.push(['motelroom', a, b, -z * 0.42, z], ['bath', a, b, -z, -z * 0.42]); } floors.push(list); } door = -x + x / n - 1.1; break; }
    // one room behind another, so a shot through the front door leaves by the back
    case 'shotgun': { const a = z * 0.42, b = -z * 0.06, c = -z * 0.42; floors.push(mirror([['living', -x, x, a, z], ['bed', -x, x, b, a], ['bath', -x, -0.1, c, b], ['hall', -0.1, x, c, b], ['kitchen', -x, x, -z, c]])); door = x * 0.45 * f; break; }
    // a county courthouse: offices either side of a long hall, the courtroom over them
    case 'court': { const h = 1.9; stair = { x0: -h + 0.1, x1: -h + 1.3, z0: -z + 2.2, z1: z - 3.4 }; floors.push([['hall', -h, h, -z, z], ['office', -x, -h, 0, z], ['office', -x, -h, -z, 0], ['office', h, x, 0, z], ['office', h, x, -z, 0]], [['hall', -h, h, -z, z], ['court', h, x, -z, z], ['office', -x, -h, 0, z], ['office', -x, -h, -z, 0]]); break; }
    default: floors.push([[m.recipe.use || 'open', -x, x, -z, z]]);
  }
  return { floors, door, stair };
}

// where rooms meet there is a wall, with a way through it or not
const OPENS = { office: ['hall'], court: ['hall'], living: ['dining', 'kitchen', 'hall'], dining: ['kitchen', 'living', 'hall'], kitchen: ['dining', 'living', 'hall'], hall: ['living', 'dining', 'kitchen', 'bed', 'bath'], shop: ['store'], diner: ['store'], burger: ['store'], gas: ['store'], motelroom: ['bath'] };
function partitions(rooms) {
  const out = [], joined = rooms.map((_, i) => i), root = (i) => { while (joined[i] !== i) i = joined[i]; return i; };
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const [a, ax0, ax1, az0, az1] = rooms[i], [b, bx0, bx1, bz0, bz1] = rooms[j];
    let w = null;
    const z0 = Math.max(az0, bz0), z1 = Math.min(az1, bz1), x0 = Math.max(ax0, bx0), x1 = Math.min(ax1, bx1);
    if (z1 - z0 > 0.3 && (Math.abs(ax1 - bx0) < 0.01 || Math.abs(bx1 - ax0) < 0.01)) { const x = Math.abs(ax1 - bx0) < 0.01 ? ax1 : ax0; w = { ax: x, az: z0, bx: x, bz: z1, len: z1 - z0 }; }
    else if (x1 - x0 > 0.3 && (Math.abs(az1 - bz0) < 0.01 || Math.abs(bz1 - az0) < 0.01)) { const z = Math.abs(az1 - bz0) < 0.01 ? az1 : az0; w = { ax: x0, az: z, bx: x1, bz: z, len: x1 - x0 }; }
    if (!w) continue;
    w.rooms = [i, j]; w.gap = null;
    const link = OPENS[a]?.includes(b) || OPENS[b]?.includes(a);
    if (link && w.len > 1.05) { const arch = !['bed', 'bath', 'store'].includes(a) && !['bed', 'bath', 'store'].includes(b) && w.len > 2.4; w.gap = arch ? Math.min(1.9, w.len - 0.8) : 0.86; joined[root(i)] = root(j); }
    out.push(w);
  }
  // nobody is walled in
  for (const w of [...out].sort((p, q) => q.len - p.len)) { const [i, j] = w.rooms; if (!w.gap && w.len > 1.05 && root(i) !== root(j) && !(rooms[i][0] === 'shop' && rooms[j][0] === 'shop') && rooms[i][0] !== 'motelroom') { w.gap = 0.86; joined[root(i)] = root(j); } }
  for (const w of out) if (w.gap) { const mid = w.gap > 1 ? w.len / 2 : Math.min(w.len - 0.62, Math.max(0.62, w.len * (0.25 + 0.5 * ((w.rooms[0] * 7 + w.rooms[1] * 3) % 3) / 2))); w.g0 = mid - w.gap / 2; w.g1 = mid + w.gap / 2; }
  return out;
}

// ---- putting it up ----

export function build(m, detail = 0) {
  const s = new Soup(), panes = new Panes(), inside = new Soup(), r = m.recipe, plan = planOf(m), out = { things: [], walls: [], doors: [], floors: [], lamps: [] };
  const wallAs = LAYERS[r.wall] + OWN.wall, trimAs = M.PAINT, roofAs = (m.roof.clay ? M.CLAY : m.roof.metal ? M.SEAM : M.SHINGLE) + OWN.roof, accent = M.PAINT + OWN.accent;
  const { w, d, base, eave, high, floors } = m, hw = w / 2, hd = d / 2, home = -((m.garage + m.wing) / 2) * (m.flip ? -1 : 1), H = (x) => x + home;
  const flat = m.roof.type === 'flat', shopfront = r.front === 'shop' || r.front === 'diner' || r.front === 'bigbox';
  const parts = plan.floors.map(partitions), level = (i) => base + i * high;
  // corners of the body, and its four walls seen from outside: front, right, back, left
  const C = [[H(-hw), hd], [H(hw), hd], [H(hw), -hd], [H(-hw), -hd]];
  const F = [frame(C[1], C[0]), frame(C[2], C[1]), frame(C[3], C[2]), frame(C[0], C[3])];
  const [winW, winH] = r.window, sill = shopfront ? 0.5 : winH > 1.9 ? 0.5 : Math.min(0.95, 2.18 - winH);

  // -- openings --
  const holes = F.map(() => []);
  const crossing = (side, i) => {           // where inside walls run into this outside one, along it
    const f = F[side], list = [];
    for (const p of parts[Math.min(i, parts.length - 1)] || []) for (const [x, z] of [[p.ax, p.az], [p.bx, p.bz]]) { const u = (H(x) - f.ox) * f.tx + (z - f.oz) * f.tz, off = Math.abs((H(x) - f.ox) * f.nx + (z - f.oz) * f.nz); if (off < T + 0.05) list.push(u); }
    if (plan.stair && side % 2) for (const z of [plan.stair.z0, plan.stair.z1]) list.push(-1);
    return list;
  };
  const windows = (side, i, every, wide = winW, tall = winH, low = sill, skip = []) => {
    const f = F[side], n = Math.max(1, Math.round((f.len - 1.2) / every)), step = f.len / n, stops = crossing(side, i), y = level(i);
    for (let k = 0; k < n; k++) {
      let u = step * (k + 0.5);
      for (const q of stops) if (Math.abs(q - u) < wide / 2 + 0.24) u = q + Math.sign(u - q || 1) * (wide / 2 + 0.26);
      if (u < wide / 2 + 0.3 || u > f.len - wide / 2 - 0.3 || skip.some(([a, b]) => u + wide / 2 + 0.15 > a && u - wide / 2 - 0.15 < b) || holes[side].some((h) => h.i === i && Math.abs((h.u0 + h.u1) / 2 - u) < (h.u1 - h.u0 + wide) / 2 + 0.2)) continue;
      holes[side].push({ i, u0: u - wide / 2, u1: u + wide / 2, y0: y + low, y1: y + low + tall, kind: 'window' });
    }
  };
  const doorAt = (side, u, wide = 0.94, tall = 2.08, i = 0, kind = 'door') => { const h = { i, u0: u - wide / 2, u1: u + wide / 2, y0: level(i), y1: level(i) + tall, kind }; holes[side].push(h); return h; };
  const du = plan.door + hw;               // the front door, along the front

  if (r.front === 'shop' && r.plan !== 'shops') {
    // glass from knee height up either side of the way in
    doorAt(0, du, 1.0, 2.3, 0, 'glassdoor');
    for (const [a, b] of [[0.35, du - 0.62], [du + 0.62, w - 0.35]]) if (b - a > 0.8) holes[0].push({ i: 0, u0: a, u1: b, y0: base + 0.45, y1: base + 2.75, kind: 'shop' });
    for (let i = 1; i < floors; i++) windows(0, i, 2.1);
    for (let i = 0; i < floors; i++) windows(2, i, 3, 0.95, 1.3, 1.0);
    if (!m.party) for (const side of [1, 3]) windows(side, 0, 5, 1.2, 0.7, 1.9);
  } else if (r.plan === 'shops') {
    for (const [use, a, b] of plan.floors[0]) if (use === 'shop') { const c = (a + b) / 2 + hw; doorAt(0, c, 1.0, 2.3, 0, 'glassdoor'); holes[0].push({ i: 0, u0: a + hw + 0.4, u1: c - 0.62, y0: base + 0.4, y1: base + 2.9, kind: 'shop' }, { i: 0, u0: c + 0.62, u1: b + hw - 0.4, y0: base + 0.4, y1: base + 2.9, kind: 'shop' }); }
  } else if (r.front === 'diner') {
    doorAt(0, du, 1.0, 2.25, 0, 'glassdoor');
    for (const side of [0, 1, 3]) windows(side, 0, 2.3, 1.95, 1.5, 0.85, side ? [] : [[du - 0.6, du + 0.6]]);
  } else if (r.front === 'bigbox') {
    for (const k of [-1.1, 1.1]) doorAt(0, du + k, 1.9, 2.4, 0, 'glassdoor');
    holes[0].push({ i: 0, u0: du - 9, u1: du - 2.4, y0: base + 0.4, y1: base + 3.2, kind: 'shop' }, { i: 0, u0: du + 2.4, u1: du + 9, y0: base + 0.4, y1: base + 3.2, kind: 'shop' });
  } else if (r.front === 'docks') {
    doorAt(0, 2.2); for (let u = 6; u < w - 3; u += 5.4) doorAt(0, u, 3.0, 3.3, 0, 'roller');
    windows(1, 0, 5, winW, winH, 4.6); windows(3, 0, 5, winW, winH, 4.6);
  } else if (r.front === 'rooms') {
    for (let i = 0; i < floors; i++) for (const [use, a] of plan.floors[i]) if (use === 'motelroom') { doorAt(0, a + hw + 0.75, 0.92, 2.05, i); holes[0].push({ i, u0: a + hw + 1.65, u1: a + hw + 3.35, y0: level(i) + 0.75, y1: level(i) + 2.1, kind: 'window' }); }
    for (let i = 0; i < floors; i++) windows(2, i, 4.3, 0.6, 0.5, 1.6);
  } else if (r.use === 'barn') {
    doorAt(0, w / 2, 3.4, 3.6, 0, 'barndoor'); doorAt(2, w / 2, 3.4, 3.6, 0, 'barndoor'); windows(1, 0, 3.6, winW, winH, 1.7); windows(3, 0, 3.6, winW, winH, 1.7);
  } else if (r.use === 'church') {
    doorAt(0, w / 2, 1.7, 2.5); windows(1, 0, 3.2); windows(3, 0, 3.2);
  } else {
    for (let i = 0; i < floors; i++) {
      if (i === 0) doorAt(0, du);
      windows(0, i, r.plan === 'hall' ? 2.35 : 2.8, winW, winH, sill, i ? [] : [[du - 0.6, du + 0.6]]);
      if (i === 0) { const kitchen = plan.floors[0].find((q) => q[0] === 'kitchen'); if (kitchen && r.plan !== 'strip') doorAt(2, hw - (Math.abs(kitchen[1]) < Math.abs(kitchen[2]) ? kitchen[1] + 0.75 : kitchen[2] - 0.75), 0.9, 2.05, 0, 'back'); }
      windows(2, i, 3.0); if (!m.party) { windows(1, i, 3.4, winW * 0.9); windows(3, i, 3.4, winW * 0.9); }
    }
    // the side the garage or wing stands against has no windows below
    const by = (m.garage || m.wing) ? (m.flip ? 3 : 1) : -1;
    if (by > 0) holes[by] = holes[by].filter((h) => h.i > 0);
  }

  // -- outside walls --
  const top = flat ? eave : level(floors - 1) + high + (r.high ? 0 : 0.12), foot = -2.4;
  const sheet = (soup, f, y0, y1, list, off, col, layer, inner = false) => {
    // the wall as upright strips between the openings
    const cuts = [...new Set([0, f.len, ...list.flatMap((h) => [h.u0, h.u1])].map((v) => +v.toFixed(3)))].sort((a, b) => a - b);
    for (let k = 1; k < cuts.length; k++) {
      const a = cuts[k - 1], b = cuts[k], mid = (a + b) / 2, here = list.filter((h) => h.u0 < mid && h.u1 > mid).sort((p, q) => p.y0 - q.y0);
      let y = y0;
      const strip = (lo, hi) => { if (hi - lo < 0.005) return; if (!inner) soup.face(f, a, b, lo, hi, off, col, layer); else soup.quad(at(f, b, lo, off), at(f, a, lo, off), at(f, a, hi, off), at(f, b, hi, off), [-f.nx, 0, -f.nz], [[b, lo], [a, lo], [a, hi], [b, hi]], col, layer); };
      for (const h of here) { strip(y, Math.min(y1, h.y0)); y = Math.max(y, h.y1); }
      strip(y, y1);
    }
  };
  const near = detail === 0, seed = m.seed;
  F.forEach((f, side) => {
    const list = holes[side], brick = r.wall === 'brick', skirt = m.skirt || (m.stone && side === 0) ? base + 0.95 : null;
    if (detail < 2) sheet(s, f, base - 0.02, top, near ? list : [], 0, FULL, wallAs);
    else s.face(f, 0, f.len, base - 0.02, top, 0, FULL, wallAs);
    // the foundation, or a band of stone or brick
    s.face(f, -0.03, f.len + 0.03, foot, base - 0.02, 0.03, CONCRETE, M.STONE);
    if (near && skirt) for (const [a, b] of [[0, du - 0.55], [du + 0.55, f.len]].filter(() => side === 0)) s.box(f, a, b, base - 0.4, skirt - 0.1, 0, 0.07, [0.42, 0.39, 0.35], M.FIELD, 'flrt');
    if (near && !brick && r.wall !== 'stucco' && r.wall !== 'log' && !r.lot) for (const [a, b] of [[-0.03, 0.12], [f.len - 0.12, f.len + 0.03]]) s.box(f, a, b, base - 0.02, top, 0, 0.03, WHITE, trimAs, 'flr');
    for (const h of list) opening(f, h, side);
  });

  function opening(f, h, side) {
    const { u0, u1, y0, y1, kind } = h, wide = u1 - u0, tall = y1 - y0, use = r.use === 'church' ? 4 : shopfront && h.i === 0 ? 1 : 0;
    if (detail) {
      const face = kind === 'window' || kind === 'shop' || kind === 'glassdoor' ? GLASSY : kind === 'roller' || kind === 'garage' ? [0.55, 0.55, 0.53] : [0.7, 0.7, 0.7];
      s.face(f, u0, u1, y0, y1, 0.02, face, kind === 'door' || kind === 'barndoor' || kind === 'back' ? accent : face === GLASSY ? M.PAINT + PANE : M.PAINT);
      if (detail === 1 && kind === 'window' && r.wall !== 'stucco') s.face(f, u0 - 0.09, u1 + 0.09, y1, y1 + 0.13, 0.025, WHITE, M.PAINT);
      if (detail === 1 && kind === 'window' && m.shutters) for (const [a, b] of [[u0 - 0.46, u0 - 0.07], [u1 + 0.07, u1 + 0.46]]) s.face(f, a, b, y0, y1, 0.03, [0.8, 0.8, 0.8], accent);
      return;
    }
    const deep = 0.11, trim = r.wall === 'stucco' ? 0.05 : r.wall === 'brick' ? 0.06 : 0.1 * (r.trim || 1), frameCol = shopfront ? [0.12, 0.12, 0.125] : WHITE;
    // the thickness of the wall, all round
    const rev = (a, b, c, e, n) => s.quad(a, b, c, e, n, [[0, 0], [T, 0], [T, 1], [0, 1]], [0.6, 0.6, 0.58], trimAs);
    rev(at(f, u0, y0, 0), at(f, u0, y0, -T), at(f, u0, y1, -T), at(f, u0, y1, 0), [f.tx, 0, f.tz]);
    rev(at(f, u1, y0, -T), at(f, u1, y0, 0), at(f, u1, y1, 0), at(f, u1, y1, -T), [-f.tx, 0, -f.tz]);
    rev(at(f, u0, y1, 0), at(f, u0, y1, -T), at(f, u1, y1, -T), at(f, u1, y1, 0), [0, -1, 0]);
    rev(at(f, u0, y0, -T), at(f, u0, y0, 0), at(f, u1, y0, 0), at(f, u1, y0, -T), [0, 1, 0]);
    // casing outside it
    if (kind !== 'roller' && kind !== 'barndoor') {
      s.box(f, u0 - trim, u0, y0 - 0.02, y1, 0, 0.035, frameCol, trimAs, 'fl'); s.box(f, u1, u1 + trim, y0 - 0.02, y1, 0, 0.035, frameCol, trimAs, 'fr');
      if (r.wall === 'brick') s.box(f, u0 - 0.12, u1 + 0.12, y1, y1 + 0.2, 0, 0.03, [0.5, 0.47, 0.42], M.STONE); else s.box(f, u0 - trim - 0.03, u1 + trim + 0.03, y1, y1 + trim * 1.35, 0, 0.055, frameCol, trimAs);
    }
    if (kind === 'window' || kind === 'shop') {
      s.box(f, u0 - trim - 0.03, u1 + trim + 0.03, y0 - 0.07, y0, 0, 0.09, frameCol, trimAs);
      const b = 0.045, bars = (a0, a1, b0, b1, d0 = 0.05) => s.box(f, a0, a1, b0, b1, -deep - 0.01, -deep + d0, frameCol, trimAs, 'flrtb');
      bars(u0, u0 + b, y0, y1); bars(u1 - b, u1, y0, y1); bars(u0 + b, u1 - b, y0, y0 + b); bars(u0 + b, u1 - b, y1 - b, y1);
      if (kind === 'shop') { const n = Math.max(1, Math.round(wide / 1.9)); for (let k = 1; k < n; k++) bars(u0 + wide * k / n - 0.025, u0 + wide * k / n + 0.025, y0 + b, y1 - b); } else {
        // two sashes, and glazing bars where the style has them
        bars(u0 + b, u1 - b, y0 + tall / 2 - 0.025, y0 + tall / 2 + 0.025, 0.065);
        const cols = r.grid >= 6 ? 3 : r.grid >= 4 ? 2 : wide > 1.25 ? 2 : 1, rows = r.grid >= 4 ? 2 : 1, thin = 0.011;
        for (let k = 1; k < cols; k++) bars(u0 + wide * k / cols - thin, u0 + wide * k / cols + thin, y0 + b, y1 - b, 0.025);
        if (rows > 1) for (const q of [0.25, 0.75]) bars(u0 + b, u1 - b, y0 + tall * q - thin, y0 + tall * q + thin, 0.025);
        if (m.shutters) for (const [a, e] of [[u0 - trim - 0.42, u0 - trim - 0.03], [u1 + trim + 0.03, u1 + trim + 0.42]]) {
          s.box(f, a, e, y0 - 0.02, y1 + 0.02, 0, 0.035, [0.8, 0.8, 0.8], accent);
          for (let y = y0 + 0.08; y < y1 - 0.05; y += tall > 1.7 ? 0.13 : 0.085) if (Math.abs(y - (y0 + y1) / 2) > 0.06) s.slope(f, a + 0.05, y, e - 0.05, y, 0.035, 0.035, 0.05, [0.95, 0.95, 0.95], accent);
        }
      }
      panes.add(f, u0 + b, u1 - b, y0 + b, y1 - b, -deep + 0.005, y0 - level(h.i) + b, high, seed * 31 + side * 97 + Math.round(u0 * 13) + h.i * 7, use);
      return;
    }
    if (kind === 'roller' || kind === 'garage') { for (let y = y0; y < y1 - 0.02; y += 0.55) s.box(f, u0, u1, y + 0.012, Math.min(y1, y + 0.54), -T, -T + 0.05, [0.62, 0.62, 0.6], M.PAINT, 'ftb'); return; }
    if (kind === 'barndoor') { for (const [a, e] of [[u0 - 0.1, (u0 + u1) / 2 - 0.02], [(u0 + u1) / 2 + 0.02, u1 + 0.1]]) { s.box(f, a, e, y0 + 0.05, y1 + 0.1, 0, 0.06, [0.85, 0.85, 0.85], M.BATTEN + OWN.wall); for (const y of [y0 + 0.1, y1 - 0.12]) s.box(f, a, e, y, y + 0.16, 0.06, 0.09, WHITE, trimAs); s.slope(f, a + 0.04, y0 + 0.26, e - 0.04, y1 - 0.3, 0.15, 0.06, 0.085, WHITE, trimAs); } return; }
    // a door hangs by itself so that it can swing: homes/index.js draws it
    if (h.i === 0 || r.front === 'rooms') {
      const hinge = at(f, u0 + 0.01, y0 + 0.01, -0.07);
      out.doors.push({ x: hinge[0], y: hinge[1], z: hinge[2], nx: f.nx, nz: f.nz, tx: f.tx, tz: f.tz, w: wide - 0.02, h: tall - 0.02, kind });
      if (wide > 1.2 && kind === 'glassdoor') out.doors.at(-1).pair = true;
    }
    s.box(f, u0 - 0.05, u1 + 0.05, y0 - 0.05, y0 + 0.012, -T, 0.06, [0.3, 0.29, 0.28], M.STONE, 'ft');
  }

  // -- roof --
  const over = m.roof.over || 0, slab = (soup, a, b, c, e, thick) => {           // four corners, the eave first
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1, U = Math.hypot(ux, uy, uz), V = Math.hypot(vx, vy, vz), k = n.map((v) => v / l);
    const cu = (p) => ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy + (p[2] - a[2]) * uz) / U, cv = (p) => { const q = cu(p); return Math.hypot(p[0] - a[0] - ux / U * q, p[1] - a[1] - uy / U * q, p[2] - a[2] - uz / U * q); };
    soup.quad(a, b, c, e, k, [a, b, c, e].map((p) => [cu(p), cv(p)]), FULL, roofAs);
    if (detail < 2) { const down = (p) => [p[0], p[1] - thick, p[2]]; soup.quad(down(b), down(a), down(e), down(c), k.map((v) => -v), [[U, 0], [0, 0], [0, V], [U, V]], WHITE, trimAs); const lip = (p, q, nn) => soup.quad(down(p), down(q), q, p, nn, [[0, 0], [1, 0], [1, thick], [0, thick]], WHITE, trimAs); const hl = Math.hypot(k[0], k[2]) || 1; lip(a, b, [k[0] / hl, 0, k[2] / hl]); lip(b, c, [ux / U, 0, uz / U]); lip(e, a, [-ux / U, 0, -uz / U]); }
  };
  // a pitched roof over the box x0..x1, z0..z1. `along` 'x': the ridge runs that way
  const gable = (x0, x1, z0, z1, y, pitch, along, o = over, wallCol = FULL, wallLayer = wallAs, inner = 0) => {       // `inner`: the side that runs into the house has no eave
    const X = along === 'x', half = (X ? z1 - z0 : x1 - x0) / 2, mid = X ? (z0 + z1) / 2 : (x0 + x1) / 2, peak = y + half * pitch, drop = y - o * pitch, P = (a, b, yy) => (X ? [a, yy, b] : [b, yy, a]), a0 = (X ? x0 : z0) - o * 0.8, a1 = (X ? x1 : z1) + o * 0.8;
    // near side of the ridge then far
    if (X) { slab(s, P(a0, mid + half + o, drop), P(a1, mid + half + o, drop), P(a1, mid, peak), P(a0, mid, peak), 0.16); slab(s, P(a1, mid - half - o, drop), P(a0, mid - half - o, drop), P(a0, mid, peak), P(a1, mid, peak), 0.16); } else { const p = inner > 0 ? 0 : o, q = inner < 0 ? 0 : o; slab(s, P(a1, mid + half + p, y - p * pitch), P(a0, mid + half + p, y - p * pitch), P(a0, mid, peak), P(a1, mid, peak), 0.16); slab(s, P(a0, mid - half - q, y - q * pitch), P(a1, mid - half - q, y - q * pitch), P(a1, mid, peak), P(a0, mid, peak), 0.16); }
    for (const [a, sign] of [[X ? x0 : z0, -1], [X ? x1 : z1, 1]]) {
      const l = P(a, mid - half, y - 0.2), rr = P(a, mid + half, y - 0.2), t = P(a, mid, peak - 0.05), ll = P(a, mid - half, y), r2 = P(a, mid + half, y), n = X ? [sign, 0, 0] : [0, 0, sign], flipIt = X ? sign > 0 : sign < 0, uvs = [[0, y - 0.2], [half * 2, y - 0.2], [half * 2, y], [0, y]];
      if (flipIt) { s.quad(rr, l, ll, r2, n, uvs, wallCol, wallLayer); s.tri(r2, ll, t, n, [0, y], [half * 2, y], [half, peak], wallCol, wallLayer); } else { s.quad(l, rr, r2, ll, n, uvs, wallCol, wallLayer); s.tri(ll, r2, t, n, [0, y], [half * 2, y], [half, peak], wallCol, wallLayer); }
      // a vent or small window up in the point
      if (near && half > 2.4 && wallLayer === wallAs) { const f = X ? (sign > 0 ? frame([a, z0], [a, z1]) : frame([a, z1], [a, z0])) : (sign > 0 ? frame([x1, a], [x0, a]) : frame([x0, a], [x1, a])), u = half, yy = y + (peak - y) * 0.36; s.box(f, u - 0.32, u + 0.32, yy, yy + 0.75, 0, 0.05, WHITE, trimAs); for (let q = 0.08; q < 0.66; q += 0.1) s.box(f, u - 0.25, u + 0.25, yy + q, yy + q + 0.045, 0.05, 0.07, [0.4, 0.4, 0.4], trimAs); }
    }
    if (near) s.block(X ? (x0 + x1) / 2 : mid, X ? mid : (z0 + z1) / 2, peak - 0.03, peak + 0.05, X ? a1 - a0 : 0.26, X ? 0.26 : a1 - a0, 0, [0.8, 0.8, 0.8], (m.roof.metal ? M.PAINT : M.TAR) + OWN.roof);
    return peak;
  };
  const x0 = H(-hw), x1 = H(hw), y = top, fd = r.porch === 'columns' ? 2.9 : 0;      // `fd`: the roof runs on over a columned front
  let peak = top, ridgeZ = 0;
  if (flat) {
    const f = 0.28, lid = top - 0.55;
    s.quad([x0, lid, hd], [x1, lid, hd], [x1, lid, -hd], [x0, lid, -hd], [0, 1, 0], [[0, 0], [w, 0], [w, d], [0, d]], [0.3, 0.3, 0.31], M.TAR);
    F.forEach((g) => { s.box(g, -0.04, g.len + 0.04, top - 0.02, top + 0.1, -f, 0.06, r.wall === 'brick' ? [0.5, 0.47, 0.42] : [0.6, 0.6, 0.58], M.STONE, 'ftlr'); if (detail < 2) s.quad(at(g, g.len, lid, -f), at(g, 0, lid, -f), at(g, 0, top, -f), at(g, g.len, top, -f), [-g.nx, 0, -g.nz], [[g.len, lid], [0, lid], [0, top], [g.len, top]], [0.7, 0.7, 0.7], M.PAINT); });
    if (detail < 2) for (let k = 0; k < Math.max(1, Math.round(w * d / 260)); k++) { const bx = H(((k * 0.618 + 0.3) % 1 - 0.5) * w * 0.7), bz = ((k * 0.377 + 0.2) % 1 - 0.5) * d * 0.6; s.block(bx, bz, lid, lid + 1.1, 1.7, 1.2, 0, [0.62, 0.63, 0.62], M.PAINT); if (near) { s.round(bx, bz, lid + 1.1, lid + 1.2, 0.45, 0.45, 12, [0.2, 0.2, 0.2], M.PAINT); s.block(bx + 1.3, bz, lid, lid + 0.5, 0.9, 0.5, 0, [0.5, 0.5, 0.5], M.PAINT); } }
    if ((r.use === 'shop' && r.party) || r.cornice) cornice();
  } else if (m.roof.type === 'hip') {
    const pitch = m.roof.pitch, dd = d + fd, mz = fd / 2, long = w >= dd, half = Math.min(w, dd) / 2, run = Math.max(0.02, Math.max(w, dd) / 2 - half);
    peak = y + half * pitch;
    const o = over, dr = y - o * pitch, cx = home, A = [x0 - o, dr, hd + fd + o], B = [x1 + o, dr, hd + fd + o], Cc = [x1 + o, dr, -hd - o], D = [x0 - o, dr, -hd - o], R0 = long ? [cx - run, peak, mz] : [cx, peak, mz + run], R1 = long ? [cx + run, peak, mz] : [cx, peak, mz - run];
    if (long) { slab(s, A, B, R1, R0, 0.16); slab(s, Cc, D, R0, R1, 0.16); slab(s, B, Cc, R1, R1, 0.16); slab(s, D, A, R0, R0, 0.16); } else { slab(s, A, B, R0, R0, 0.16); slab(s, Cc, D, R1, R1, 0.16); slab(s, B, Cc, R1, R0, 0.16); slab(s, D, A, R0, R1, 0.16); }
  } else if (m.roof.type === 'gambrel') {
    const o = over, k = hw * 0.62, y1 = y + (hw - k) * 1.75, py = y1 + k * 0.5, z0 = -hd - o, z1 = hd + o, cx = home;
    for (const g of [1, -1]) { const lo = [cx + g * (hw + 0.25), y - 0.3], mi = [cx + g * k, y1], hi = [cx, py], q = (p, z) => [p[0], p[1], z], [za, zb] = g > 0 ? [z1, z0] : [z0, z1]; slab(s, q(lo, za), q(lo, zb), q(mi, zb), q(mi, za), 0.12); slab(s, q(mi, za), q(mi, zb), q(hi, zb), q(hi, za), 0.12); }
    for (const [z, g] of [[hd, 1], [-hd, -1]]) { const n = [0, 0, g], p = [[cx - hw, y - 0.1], [cx + hw, y - 0.1], [cx + k, y1], [cx - k, y1]], v = (a) => [a[0], a[1], z], uv = p.map((a) => [a[0], a[1]]); if (g > 0) { s.quad(v(p[0]), v(p[1]), v(p[2]), v(p[3]), n, uv, FULL, wallAs); s.tri(v(p[3]), v(p[2]), [cx, py, z], n, uv[3], uv[2], [cx, py], FULL, wallAs); } else { s.quad(v(p[1]), v(p[0]), v(p[3]), v(p[2]), n, [uv[1], uv[0], uv[3], uv[2]], FULL, wallAs); s.tri(v(p[2]), v(p[3]), [cx, py, z], n, uv[2], uv[3], [cx, py], FULL, wallAs); } }
    // the hay door
    if (near) { const f = F[0]; s.box(f, hw - 0.7, hw + 0.7, y + 0.5, y + 2.1, 0, 0.05, [0.85, 0.85, 0.85], M.BATTEN + OWN.wall); for (const [a, b, c, e] of [[hw - 0.8, hw + 0.8, y + 0.42, y + 0.54], [hw - 0.8, hw + 0.8, y + 2.06, y + 2.18]]) s.box(f, a, b, c, e, 0, 0.09, WHITE, trimAs); }
    peak = py;
  } else if (m.roof.type === 'cross') {
    peak = gable(x0, x1, -hd, hd, y, m.roof.pitch, 'z');
    const wing = d * 0.36, side = m.flip ? -1 : 1; gable(side > 0 ? home : x0 - 0.7, side > 0 ? x1 + 0.7 : home, -hd * 0.1 - wing / 2, -hd * 0.1 + wing / 2, y, m.roof.pitch * 0.95, 'x', over * 0.8);
  } else peak = gable(x0, x1, -hd, hd, y, m.roof.pitch, m.roof.front ? 'z' : 'x');

  // the alpine sort: dark timbers on white plaster, and a balcony under the eaves
  if (r.timber && detail < 2) {
    const f = F[0], C1 = [0.9, 0.9, 0.9], beam = (a, b, c, e, k = 0.05) => s.box(f, a, b, c, e, 0, k, C1, accent), foot1 = base + 3.42;
    const slant = (ua, ya, ub, yb, t = 0.065) => { const l = Math.hypot(ub - ua, yb - ya), p = -(yb - ya) / l * t, q = (ub - ua) / l * t; s.quad(at(f, ua - p, ya - q, 0.04), at(f, ub - p, yb - q, 0.04), at(f, ub + p, yb + q, 0.04), at(f, ua + p, ya + q, 0.04), [f.nx, 0, f.nz], [[0, 0], [l, 0], [l, t * 2], [0, t * 2]], C1, accent); };
    for (let i = 1; i < floors; i++) {
      const lo = i === 1 ? foot1 : level(i), hi = i === floors - 1 ? y : level(i + 1), rowOf = holes[0].filter((h) => h.i === i).sort((a, b) => a.u0 - b.u0); beam(0, w, lo, lo + 0.16); if (i === floors - 1) beam(0, w, hi - 0.18, hi);
      beam(0, 0.17, lo, hi); beam(w - 0.17, w, lo, hi);
      rowOf.forEach((h, k) => { const next = rowOf[k + 1]; if (next) { const u = (h.u1 + next.u0) / 2; beam(u - 0.075, u + 0.075, lo, hi); } if (h.y0 - lo > 0.4) { slant(h.u0, lo + 0.16, h.u1, h.y0 - 0.1); slant(h.u0, h.y0 - 0.1, h.u1, lo + 0.16); } });
      if (rowOf.length) { const a = rowOf[0].u0 - 0.55, b = rowOf.at(-1).u1 + 0.55; if (a > 0.7) slant(0.17, lo + 0.16, a, hi - 0.2); if (w - b > 0.7) slant(b, hi - 0.2, w - 0.17, lo + 0.16); }
    }
    const tall = peak - y, cy = y + tall * 0.42, cw1 = hw * 0.58; beam(hw - 0.08, hw + 0.08, y, peak - 0.3); beam(hw - cw1 + 0.12, hw + cw1 - 0.12, cy, cy + 0.15); slant(hw * 0.42, y, hw - 0.08, cy); slant(hw + 0.08, cy, w - hw * 0.42, y);
    if (floors > 2) { const yb = level(2) - 0.06; s.block(home, hd + 0.5, yb - 0.12, yb, w - 0.5, 1.0, 0, [0.6, 0.6, 0.6], accent); if (near) rail(H(-hw) + 0.3, hd + 0.95, H(hw) - 0.3, hd + 0.95, yb, [0.8, 0.8, 0.8]); for (let u = 0.7; u < w; u += 1.7) s.box(f, u - 0.06, u + 0.06, yb - 0.5, yb - 0.12, 0, 0.55, C1, accent); }
  }

  // dormers look out at the street
  if (m.dormers && m.roof.type === 'gable' && !m.roof.front && detail < 2) for (const k of w > 10.5 ? [-0.3, 0, 0.3] : [-0.24, 0.24]) {
    const cx = H(k * w), half = 0.72, pitch = m.roof.pitch, z1 = hd - 0.9, yb = y + (hd - z1) * pitch, tall = 1.25, f = frame([cx + half, z1], [cx - half, z1]), back = Math.min(hd * 0.9, tall / pitch + 0.2);
    sheet(s, f, yb - 0.1, yb + tall, near ? [{ u0: half - 0.36, u1: half + 0.36, y0: yb + 0.12, y1: yb + tall - 0.1 }] : [], 0, FULL, wallAs);
    for (const g of [1, -1]) { const g0 = g > 0 ? frame([cx + half, z1 - back], [cx + half, z1]) : frame([cx - half, z1], [cx - half, z1 - back]); s.face(g0, 0, g0.len, yb - 0.4, yb + tall, 0, FULL, wallAs); }
    gable(cx - half, cx + half, z1 - back - 0.6, z1, yb + tall, 0.9, 'z', 0.16);
    if (near) { s.box(f, half - 0.44, half + 0.44, yb + tall - 0.12, yb + tall - 0.02, 0, 0.04, WHITE, trimAs); for (const [a, b] of [[half - 0.44, half - 0.34], [half + 0.34, half + 0.44]]) s.box(f, a, b, yb + 0.08, yb + tall - 0.1, 0, 0.035, WHITE, trimAs); s.box(f, half - 0.36, half + 0.36, yb + 0.66, yb + 0.7, -0.05, 0.0, WHITE, trimAs); panes.add(f, half - 0.36, half + 0.36, yb + 0.12, yb + tall - 0.1, -0.05, 0.6, 2.2, seed * 7 + k * 100, 0); } else s.face(f, half - 0.34, half + 0.34, yb + 0.12, yb + tall - 0.12, 0.02, GLASSY, M.PAINT + PANE);
  }
  if (m.chimney && !flat && detail < 2) { const cx = H((m.flip ? 1 : -1) * (hw - (m.stone ? -0.45 : 1.4))), cz = m.roof.front ? 0 : m.stone ? 0 : -0.55, b0 = m.stone ? -0.3 : y; s.block(cx, cz, b0, peak + 0.75, 0.95, 0.75, 0, m.stone ? [0.42, 0.39, 0.35] : [0.36, 0.16, 0.11], m.stone ? M.FIELD : M.BRICK); s.block(cx, cz, peak + 0.75, peak + 0.86, 1.1, 0.9, 0, CONCRETE, M.STONE); if (near) s.round(cx, cz, peak + 0.86, peak + 1.15, 0.14, 0.12, 8, [0.4, 0.18, 0.12], M.PAINT); }
  // gutters, their pipes, and a vent
  if (near && !flat && r.use !== 'barn' && m.roof.type !== 'gambrel') {
    const drop = y - over * m.roof.pitch - 0.1;
    for (const side of fd ? [2] : m.roof.type === 'hip' ? [0, 2, 1, 3] : m.roof.front || m.roof.type === 'cross' ? [1, 3] : [0, 2]) { const f = F[side]; s.box(f, -over * 0.8, f.len + over * 0.8, drop, drop + 0.11, over, over + 0.12, WHITE, trimAs); if (side < 2) s.box(f, f.len - 0.2, f.len - 0.12, 0.15, drop, 0.03, 0.1, WHITE, trimAs, 'flr'); }
    s.round(H(hw * 0.35), -hd * 0.45, y, y + hd * 0.55 * (m.roof.pitch || 0.3) + 0.55, 0.05, 0.05, 8, [0.5, 0.5, 0.5], M.PAINT);
    s.box(F[2], 1.0, 1.42, 1.3, 1.85, 0, 0.14, [0.45, 0.46, 0.46], M.PAINT); s.block(H(-hw * 0.5), -hd - 0.75, 0.02, 0.8, 0.82, 0.82, 0, [0.5, 0.51, 0.5], M.GATE); s.round(H(-hw * 0.5), -hd - 0.75, 0.8, 0.84, 0.36, 0.36, 14, DARK, M.PAINT);
  }

  // -- the garage and the kitchen wing --
  const side = m.flip ? -1 : 1;
  if (m.garage) {
    const gx0 = side > 0 ? x1 : x0 - m.garage, gx1 = gx0 + m.garage, gz1 = hd - 0.6, gz0 = gz1 - Math.min(d - 0.8, 6.6), gy = 2.85, f = frame([gx1, gz1], [gx0, gz1]), dw = 4.9, a = (m.garage - dw) / 2;
    sheet(s, f, 0.05, gy, near ? [{ u0: a, u1: a + dw, y0: 0.08, y1: 2.25 }] : [], 0, FULL, wallAs);
    for (const [p, q] of [[[gx1, gz0], [gx1, gz1]], [[gx0, gz0], [gx1, gz0]], [[gx0, gz1], [gx0, gz0]]]) { const g = frame(p, q); s.face(g, 0, g.len, 0.05, gy, 0, FULL, wallAs); s.face(g, -0.02, g.len + 0.02, foot, 0.05, 0.02, CONCRETE, M.STONE); }
    s.face(f, 0, m.garage, foot, 0.05, 0.02, CONCRETE, M.STONE);
    if (near) {
      for (let k = 0; k < 4; k++) { s.box(f, a, a + dw, 0.08 + k * 0.54, 0.08 + k * 0.54 + 0.525, -0.14, -0.08, WHITE, trimAs, 'ftb'); for (let q = 0; q < 4; q++) { const u = a + 0.12 + q * (dw - 0.1) / 4; if (k === 3) panes.add(f, u, u + 1.0, 1.82, 2.1, -0.076, 1.8, 2.6, seed + q, 0); else s.box(f, u, u + 1.0, 0.16 + k * 0.54, 0.52 + k * 0.54, -0.08, -0.065, [0.7, 0.7, 0.68], trimAs); } }
      for (const [p, q] of [[a - 0.12, a], [a + dw, a + dw + 0.12]]) s.box(f, p, q, 0.05, 2.37, -0.14, 0.035, WHITE, trimAs, 'flr'); s.box(f, a - 0.12, a + dw + 0.12, 2.25, 2.4, -0.14, 0.05, WHITE, trimAs); lampOn(f, a - 0.35, 1.9);
    } else s.face(f, a, a + dw, 0.08, 2.25, 0.02, WHITE, trimAs);
    if (m.roof.type === 'hip') { const o = over, pt = m.roof.pitch, hf = (gz1 - gz0) / 2, mz = (gz0 + gz1) / 2, py = gy + hf * pt, dr = gy - o * pt, out1 = side > 0 ? gx1 : gx0, e = out1 + side * o, inn = side > 0 ? gx0 : gx1, rx = out1 - side * Math.min(hf, m.garage - 0.5); const A = [Math.min(e, inn), dr, gz1 + o], B = [Math.max(e, inn), dr, gz1 + o], Cc = [Math.max(e, inn), dr, gz0 - o], D = [Math.min(e, inn), dr, gz0 - o], R0 = [Math.min(rx, inn), py, mz], R1 = [Math.max(rx, inn), py, mz]; slab(s, A, B, R1, R0, 0.16); slab(s, Cc, D, R0, R1, 0.16); if (side > 0) slab(s, B, Cc, R1, R1, 0.16); else slab(s, D, A, R0, R0, 0.16); } else gable(gx0, gx1, gz0, gz1, gy, Math.min(0.62, m.roof.pitch), 'z', over, FULL, wallAs, -side);
    out.walls.push([gx0, gz1, gx1, gz1, gy], [gx1, gz1, gx1, gz0, gy], [gx1, gz0, gx0, gz0, gy], [gx0, gz0, gx0, gz1, gy]);
    if (detail < 2) s.quad([gx0 + 0.5, 0.05, gz1 + 7.4], [gx1 - 0.5, 0.05, gz1 + 7.4], [gx1 - 0.5, 0.05, gz1], [gx0 + 0.5, 0.05, gz1], [0, 1, 0], [[0, 0], [5.4, 0], [5.4, 7.4], [0, 7.4]], [0.36, 0.355, 0.34], M.STONE);
  }
  if (m.wing) {
    const gx0 = side > 0 ? x1 : x0 - m.wing, gx1 = gx0 + m.wing, gz1 = hd * 0.55, gz0 = -hd + 0.4, gy = base + 2.7, walls4 = [[[gx1, gz1], [gx0, gz1]], [[gx1, gz0], [gx1, gz1]], [[gx0, gz0], [gx1, gz0]], [[gx0, gz1], [gx0, gz0]]];
    walls4.forEach(([p, q], k) => { const g = frame(p, q), hole = k < 3 ? [{ u0: g.len / 2 - winW / 2, u1: g.len / 2 + winW / 2, y0: base + 0.8, y1: base + 0.8 + winH * 0.9, i: 0, kind: 'window' }] : []; sheet(s, g, base - 0.02, gy, near ? hole : [], 0, FULL, wallAs); s.face(g, 0, g.len, foot, base - 0.02, 0.03, CONCRETE, M.STONE); hole.forEach((h) => opening(g, h, 5 + k)); });
    gable(gx0, gx1, gz0, gz1, gy, m.roof.pitch * 0.85, 'x');
    out.walls.push([gx0, gz1, gx1, gz1, gy], [gx1, gz1, gx1, gz0, gy], [gx1, gz0, gx0, gz0, gy], [gx0, gz0, gx0, gz1, gy]);
  }

  // -- porches, steps and signs --
  function lampOn(f, u, yy) { s.box(f, u - 0.06, u + 0.06, yy, yy + 0.24, 0.05, 0.17, [0.95, 0.8, 0.5], M.PAINT); s.box(f, u - 0.075, u + 0.075, yy + 0.24, yy + 0.29, 0, 0.19, DARK, M.PAINT); s.box(f, u - 0.04, u + 0.04, yy + 0.04, yy + 0.14, 0, 0.06, DARK, M.PAINT); const p = at(f, u, yy + 0.1, 0.35); out.lamps.push(p); }
  function post(x, z, a, b, wide, col = WHITE) { if (detail === 2) return; s.block(x, z, a, b, wide, wide, 0, col, trimAs); if (near) { s.block(x, z, a, a + 0.16, wide * 1.4, wide * 1.4, 0, col, trimAs); s.block(x, z, b - 0.14, b, wide * 1.4, wide * 1.4, 0, col, trimAs); } }
  function steps(cx, zz, wide, y1) { const n = Math.max(1, Math.round(y1 / 0.18)); for (let k = 0; k < n; k++) s.block(cx, zz + 0.29 * (n - k) - 0.145, foot * 0.2, y1 * (k + 0.0) / n + y1 / n * 0.999, wide, 0.29, 0, [0.42, 0.41, 0.39], M.STONE); out.floors.push([cx - wide / 2, cx + wide / 2, zz, zz + 0.29 * n, y1, 0]); return zz + 0.29 * n; }
  function rail(ax, az, bx, bz, yy, WHITE = [0.78, 0.78, 0.75]) { const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 0.13), yaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2; for (const q of [0.12, 0.84]) s.block((ax + bx) / 2, (az + bz) / 2, yy + q, yy + q + 0.07, len, 0.07, yaw, WHITE, trimAs); for (let k = 1; k < n; k++) s.block(ax + (bx - ax) * k / n, az + (bz - az) * k / n, yy + 0.18, yy + 0.85, 0.035, 0.035, yaw, WHITE, trimAs); out.walls.push([ax, az, bx, bz, yy + 0.9]); }
  const door = H(plan.door), porch = r.porch, lid = (xa, xb, z1, ya, yb) => { slab(s, [xa, ya, z1], [xb, ya, z1], [xb, yb, hd - 0.02], [xa, yb, hd - 0.02], 0.2); if (detail < 2) for (const [x, n] of [[xa + 0.15, -1], [xb - 0.15, 1]]) { const p = [x, ya, z1 - 0.12], q = [x, ya, hd], t = [x, yb, hd]; if (n > 0) s.tri(p, q, t, [1, 0, 0], [0, 0], [1, 0], [1, 1], FULL, wallAs); else s.tri(q, p, t, [-1, 0, 0], [0, 0], [1, 0], [1, 1], FULL, wallAs); } };
  const deck = (xa, xb, z1, yy = base) => { s.block((xa + xb) / 2, (hd + z1) / 2, foot * 0.3, yy, xb - xa, z1 - hd, 0, r.porch === 'deck' || r.porch === 'full' ? [0.4, 0.38, 0.35] : CONCRETE, r.porch === 'full' || r.porch === 'deck' ? M.BOARDS : M.STONE); out.floors.push([xa, xb, hd - 0.2, z1, yy, yy]); };
  if (porch === 'step' || porch === 'portico') {
    const half = porch === 'step' ? 0.95 : 1.35, z1 = hd + (porch === 'step' ? 1.15 : 1.7); deck(door - half, door + half, z1); steps(door, z1, half * 1.7, base);
    if (porch === 'portico') { for (const g of [-1, 1]) post(door + g * (half - 0.18), z1 - 0.2, base, base + 2.45, 0.2); if (detail < 2) s.block(door, (hd + z1) / 2, base + 2.45, base + 2.7, half * 2 + 0.1, z1 - hd + 0.1, 0, WHITE, trimAs); gable(door - half - 0.05, door + half + 0.05, hd - 0.02, z1 + 0.05, base + 2.7, 0.55, 'z', 0.14, WHITE, trimAs); } else if (near) lid(door - 0.95, door + 0.95, hd + 0.9, base + 2.4, base + 2.75);
  } else if (porch === 'full' || porch === 'deep' || porch === 'piers' || porch === 'arch') {
    const z1 = hd + (porch === 'arch' ? 1.9 : 2.2), [xa, xb] = porch === 'full' ? [x0, x1] : porch === 'deep' ? [Math.max(x0, door - 3.4), Math.min(x1, door + 2)] : porch === 'arch' ? [door - 1.5, door + 1.5] : [x0 + 0.3, x1 - 0.3], n = Math.max(1, Math.round((xb - xa) / 2.6)), wide = porch === 'piers' ? 0.36 : porch === 'arch' ? 0.42 : 0.15, high2 = base + (porch === 'arch' ? 2.6 : 2.45);
    deck(xa, xb, z1); const cx = Math.max(xa + 0.8, Math.min(xb - 0.8, door)); steps(cx, z1, 1.5, base);
    for (let k = 0; k <= n; k++) { const px = xa + wide / 2 + (xb - xa - wide) * k / n; if (porch === 'piers') { if (detail < 2 && (k === 0 || k === n)) { s.block(px, z1 - 0.3, foot * 0.3, base + 1.0, 0.6, 0.6, 0, [0.36, 0.16, 0.11], M.BRICK); s.block(px, z1 - 0.3, base + 1.0, base + 1.08, 0.7, 0.7, 0, CONCRETE, M.STONE); post(px, z1 - 0.3, base + 1.08, high2, 0.34); } } else post(px, z1 - 0.2, base, high2, wide, porch === 'arch' ? [0.6, 0.55, 0.47] : m.stone ? WOOD : WHITE); if (near && k && porch !== 'arch' && porch !== 'deep') { const pa = xa + (xb - xa) * (k - 1) / n + 0.1, pb = xa + (xb - xa) * k / n - 0.1; if (cx < pa - 0.4 || cx > pb + 0.4) rail(pa, z1 - 0.2, pb, z1 - 0.2, base); } }
    if (detail < 2) s.block((xa + xb) / 2, z1 - 0.2, high2, high2 + 0.24, xb - xa, 0.2, 0, WHITE, trimAs);
    if (m.roof.front && porch === 'piers') gable(xa, xb, hd - 0.02, z1, high2 + 0.24, m.roof.pitch, 'z', 0.4); else lid(xa - 0.25, xb + 0.25, z1 + 0.3, high2 + 0.12, Math.min(high2 + 1.0, floors > 1 ? level(1) + 0.75 : top + 0.1));
    if (near && porch === 'full') out.things.push(['mid_century_lounge_chair', door + (door < home ? 2.2 : -2.2), base, hd + 0.8, 0]);
  } else if (porch === 'stacked') {
    const z1 = hd + 1.9; for (let i = 0; i < floors; i++) { const yy = level(i); if (!i) deck(x0, x1, z1); else s.block(home, (hd + z1) / 2, yy - 0.22, yy, w, z1 - hd, 0, WHITE, trimAs); for (const px of [x0 + 0.12, home, x1 - 0.12]) post(px, z1 - 0.15, yy, yy + high - 0.22, 0.17); if (near && i) { rail(x0 + 0.2, z1 - 0.15, x1 - 0.2, z1 - 0.15, yy); rail(x0 + 0.12, hd, x0 + 0.12, z1 - 0.2, yy); rail(x1 - 0.12, hd, x1 - 0.12, z1 - 0.2, yy); } }
    s.block(home, (hd + z1) / 2, level(floors) - 0.22, level(floors) + 0.05, w + 0.3, z1 - hd + 0.3, 0, WHITE, trimAs); steps(door, z1, 1.4, base);
  } else if (porch === 'deck') { const z1 = hd + 2.4; deck(door - 1.5, door + 1.9, z1); steps(door, z1, 1.1, base); if (near) { rail(door + 0.8, z1 - 0.06, door + 1.85, z1 - 0.06, base); rail(door + 1.85, hd, door + 1.85, z1 - 0.06, base); rail(door - 1.45, hd, door - 1.45, z1 - 0.06, base); } } else if (porch === 'arcade') {
    const z1 = hd + 3, yy = base + 3.3; deck(x0, x1, z1); s.block(home, (hd + z1) / 2, yy, yy + 0.7, w + 0.2, z1 - hd + 0.2, 0, FULL, wallAs); for (let k = 0; k <= Math.round(w / 5); k++) post(x0 + 0.3 + (w - 0.6) * k / Math.round(w / 5), z1 - 0.35, base, yy, 0.32, [0.6, 0.55, 0.47]);
  } else if (porch === 'gallery') { const z1 = hd + 1.7; for (let i = 0; i < floors; i++) { const yy = level(i); if (!i) deck(x0, x1, z1); else { s.block(home, (hd + z1) / 2, yy - 0.2, yy, w, z1 - hd, 0, CONCRETE, M.STONE); out.floors.push([x0, x1, hd, z1, yy, yy]); if (near) rail(x0, z1 - 0.06, x1, z1 - 0.06, yy); } for (let k = 0; k <= Math.round(w / 8.6); k++) post(x0 + 0.1 + (w - 0.2) * k / Math.round(w / 8.6), z1 - 0.1, yy, yy + high - 0.2, 0.12, STEEL); } }
  else if (porch === 'stoop') {
    // up a flight of stone steps between iron rails, over a half-buried ground floor
    const IRON = [0.035, 0.036, 0.04], half = 0.95, z1 = hd + 1.15; deck(door - half, door + half, z1); const foot2 = steps(door, z1, half * 1.7, base);
    if (near) {
      for (const g of [-1, 1]) { const px = door + g * half * 0.88, n = Math.round((foot2 - z1) / 0.16), f = frame([px, z1], [px, foot2]); rail(px, hd + 0.05, px, z1, base, IRON); s.slope(f, 0, base + 0.9, f.len, 0.95, 0.05, -0.025, 0.025, IRON, M.PAINT); for (let k = 0; k <= n; k++) { const t = k / n; s.block(px, z1 + (foot2 - z1) * t, base * (1 - t), base * (1 - t) + 0.9 + 0.05 * t, 0.022, 0.022, 0, IRON, M.PAINT); } s.block(px, foot2, 0, 1.12, 0.09, 0.09, 0, IRON, M.PAINT); s.round(px, foot2, 1.12, 1.24, 0.07, 0.02, 8, IRON, M.PAINT); out.walls.push([px, z1, px, foot2, base + 0.6]); }
      const f = F[0]; for (let u = 0.9; u < w - 0.7; u += 1.9) if (Math.abs(u - du) > 1.5) { s.box(f, u - 0.42, u + 0.42, 0.42, 1.16, 0.03, 0.055, [0.6, 0.6, 0.58], trimAs); s.face(f, u - 0.36, u + 0.36, 0.48, 1.1, 0.06, GLASSY, M.PAINT + PANE); for (let q = -0.27; q < 0.3; q += 0.135) s.box(f, u + q - 0.012, u + q + 0.012, 0.42, 1.16, 0.07, 0.094, IRON, M.PAINT); }
      s.box(F[0], du - 0.68, du + 0.68, base + 2.2, base + 2.62, 0, 0.13, WHITE, trimAs); s.box(F[0], du - 0.82, du + 0.82, base + 2.62, base + 2.74, 0, 0.26, WHITE, trimAs);
    }
  } else if (porch === 'columns' || porch === 'temple') {
    // tall round columns: along the whole front under the roof, or a pedimented porch in the middle
    const all = porch === 'columns', wide = all ? w : Math.min(w * 0.62, 11), xa = home - wide / 2, xb = home + wide / 2, z1 = hd + (all ? fd : 3), hi = all ? top - 0.42 : Math.min(top - 0.55, base + (r.use === 'church' ? 4.3 : 7.4)), n = Math.max(3, Math.round(wide / (all ? 2.9 : 2.7))), R = 0.13 + (hi - base) * 0.027;
    deck(xa - 0.1, xb + 0.1, z1 + 0.15); steps(door, z1 + 0.15, all ? 3.2 : wide * 0.8, base);
    if (detail < 2) for (let k = 0; k <= n; k++) { const px = xa + 0.42 + (wide - 0.84) * k / n, pz = z1 - 0.36, N = near ? 18 : 7; s.block(px, pz, base, base + 0.14, R * 2.6, R * 2.6, 0, WHITE, trimAs); s.round(px, pz, base + 0.14, hi - 0.2, R, R * 0.84, N, WHITE, trimAs); if (near) { s.round(px, pz, base + 0.14, base + 0.24, R * 1.2, R * 1.12, N, WHITE, trimAs); s.round(px, pz, hi - 0.32, hi - 0.18, R * 0.9, R * 1.2, N, WHITE, trimAs); } s.block(px, pz, hi - 0.18, hi, R * 2.5, R * 2.5, 0, WHITE, trimAs); out.walls.push([px - R, pz, px + R, pz, hi], [px, pz - R, px, pz + R, hi]); }
    s.block((xa + xb) / 2, z1 - 0.36, hi, hi + 0.5, wide, 0.62, 0, WHITE, trimAs); for (const px of [xa + 0.3, xb - 0.3]) s.block(px, (hd + z1) / 2 - 0.2, hi, hi + 0.5, 0.6, z1 - hd - 0.3, 0, WHITE, trimAs);
    if (detail < 2) s.block((xa + xb) / 2, (hd + z1) / 2, hi + 0.3, hi + 0.36, wide - 0.4, z1 - hd - 0.2, 0, [0.72, 0.75, 0.76], trimAs);
    if (!all) gable(xa - 0.12, xb + 0.12, hd - 0.05, z1 + 0.06, hi + 0.5, 0.46, 'z', 0.3, WHITE, trimAs);
    if (near && all) { out.things.push(['mid_century_lounge_chair', door - 3.4, base, hd + 0.9, 0], ['mid_century_lounge_chair', door + 3.4, base, hd + 0.9, 0]); if (floors > 1) { const yy = level(1), ba = door - 1.7, bb = door + 1.7; s.block(door, hd + 0.55, yy - 0.18, yy, 3.4, 1.1, 0, WHITE, trimAs); rail(ba, hd + 1.05, bb, hd + 1.05, yy); rail(ba, hd, ba, hd + 1.05, yy); rail(bb, hd, bb, hd + 1.05, yy); } }
  }
  if (r.cupola) {
    // the clock tower a county is proud of
    const c0 = peak - 0.9, sz = 4.1, y1 = peak + 2.5, face = [0.88, 0.86, 0.78]; s.block(home, 0, c0, y1, sz, sz, 0, WHITE, trimAs); s.block(home, 0, y1, y1 + 0.28, sz + 0.5, sz + 0.5, 0, WHITE, trimAs);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, nx = Math.round(Math.sin(a)), nz = Math.round(Math.cos(a)), tx = nz, tz = -nx, N = near ? 24 : 10, o = sz / 2 + 0.03, p = (u, v) => [home + nx * o + tx * u, peak + 1.25 + v, nz * o + tz * u], ring = (rr, col, lift) => { const q = (u, v) => { const e = p(u, v); return [e[0] + nx * lift, e[1], e[2] + nz * lift]; }; for (let i = 0; i < N; i++) { const b = i / N * 6.2832, e = (i + 1) / N * 6.2832; s.tri(q(0, 0), q(Math.cos(b) * rr, Math.sin(b) * rr), q(Math.cos(e) * rr, Math.sin(e) * rr), [nx, 0, nz], [0, 0], [1, 0], [0, 1], col, M.PAINT); } };
      if (detail < 2) { ring(1.0, DARK, 0); ring(0.9, face, 0.01); }
      if (near) { const hand = (a2, l, wd) => { const dx = Math.sin(a2), dy = Math.cos(a2), q = (u, v) => { const e = p(u * dy + v * dx, -u * dx + v * dy); return [e[0] + nx * 0.025, e[1], e[2] + nz * 0.025]; }; s.quad(q(-wd, -0.1), q(wd, -0.1), q(wd, l), q(-wd, l), [nx, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]], DARK, M.PAINT); }; hand(5.2, 0.5, 0.045); hand(1.1, 0.74, 0.03); for (let i = 0; i < 12; i++) { const b = i / 12 * 6.2832, e = p(Math.cos(b) * 0.78, Math.sin(b) * 0.78); s.block(e[0], e[2], e[1] - 0.05, e[1] + 0.05, nz ? 0.05 : 0.04, nz ? 0.04 : 0.05, 0, DARK, M.PAINT); } } }
    for (const g of [-1, 1]) for (const q of [-1, 1]) s.block(home + g * 1.35, q * 1.35, y1 + 0.28, y1 + 2.6, 0.42, 0.42, 0, WHITE, trimAs); s.block(home, 0, y1 + 2.6, y1 + 2.9, 3.6, 3.6, 0, WHITE, trimAs); if (detail < 2) s.round(home, 0, y1 + 0.9, y1 + 1.6, 0.5, 0.22, 10, [0.3, 0.22, 0.1], M.PAINT);
    const N = near ? 16 : 8; for (let k = 0; k < 5; k++) { const a = k / 5 * 1.45, b = (k + 1) / 5 * 1.45; s.round(home, 0, y1 + 2.9 + 1.9 * Math.sin(a), y1 + 2.9 + 1.9 * Math.sin(b), 1.6 * Math.cos(a), 1.6 * Math.cos(b), N, [0.24, 0.36, 0.32], M.PAINT); } s.round(home, 0, y1 + 4.75, y1 + 6.4, 0.09, 0.02, 6, [0.5, 0.38, 0.12], M.PAINT);
  }
  if (near && !shopfront && !['barn', 'warehouse', 'motel'].includes(r.use)) lampOn(F[0], du + (du > w / 2 ? -0.78 : 0.78), base + 1.75);

  function cornice() { const f = F[0]; for (const [a, b, dd] of [[top - 0.5, top - 0.3, 0.12], [top - 0.3, top - 0.1, 0.24], [top - 0.1, top + 0.12, 0.38]]) s.box(f, -0.05, f.len + 0.05, a, b, 0, dd, [0.8, 0.8, 0.8], accent); if (near) for (let u = 0.3; u < f.len; u += 0.62) s.box(f, u - 0.07, u + 0.07, top - 0.85, top - 0.3, 0, 0.2, [0.8, 0.8, 0.8], accent); }
  if (shopfront || r.use === 'motel') {
    // the board over the shop, for a name (homes/index.js letters it), and an awning
    const f = F[0], yy = r.plan === 'shops' ? base + 3.42 : r.front === 'bigbox' ? 4.6 : r.use === 'motel' ? 0 : base + 2.85, dd = r.plan === 'shops' ? 3.12 : 0.1;
    if (yy) { const list = r.plan === 'shops' ? plan.floors[0].filter((q) => q[0] === 'shop').map((q) => [q[1] + hw + 0.6, q[2] + hw - 0.6]) : r.front === 'bigbox' ? [[du - 8, du + 8]] : [[0.4, w - 0.4]]; for (const [a, b] of list) { const tall = r.front === 'bigbox' ? 2.2 : 0.55; s.box(f, a, b, yy, yy + tall, 0, dd, [0.75, 0.75, 0.75], accent); (out.boards ||= []).push([...at(f, (a + b) / 2, yy + tall / 2, dd + 0.02), b - a, tall]); } }
    if (r.party && detail < 2) for (let u = 0.35; u < w - 0.4; u += 0.45) { const c = Math.round(u / 0.45) % 2 ? [0.9, 0.9, 0.9] : [0.35, 0.35, 0.35]; s.quad(at(f, u, base + 2.35, 1.15), at(f, Math.min(w - 0.35, u + 0.45), base + 2.35, 1.15), at(f, Math.min(w - 0.35, u + 0.45), base + 2.85, 0.05), at(f, u, base + 2.85, 0.05), [0, 0.9, 0.43], [[0, 0], [0.4, 0], [0.4, 1], [0, 1]], c, accent); }
  }
  if (r.lot) {
    // the forecourt, its lines, and a pump island under a canopy at a filling station
    const zz = hd + 21 - 3, wide = m.wide + 8; if (detail < 2) for (let u = -wide / 2 + 1.2; u < wide / 2; u += 2.7) s.quad([u - 0.05, 0.05, zz], [u + 0.05, 0.05, zz], [u + 0.05, 0.05, zz - 5], [u - 0.05, 0.05, zz - 5], [0, 1, 0], [[0, 0], [0.1, 0], [0.1, 5], [0, 5]], [0.7, 0.7, 0.68], M.PAINT);
    if (r.canopy) { const cz = hd + 9.5, cw = 12, cd = 7.5; s.block(home, cz, 4.7, 5.6, cw, cd, 0, WHITE, trimAs); if (detail < 2) { s.block(home, cz, 4.82, 5.35, cw + 0.06, cd + 0.06, 0, [0.85, 0.85, 0.85], accent); s.quad([home - cw / 2, 4.69, cz - cd / 2], [home + cw / 2, 4.69, cz - cd / 2], [home + cw / 2, 4.69, cz + cd / 2], [home - cw / 2, 4.69, cz + cd / 2], [0, -1, 0], [[0, 0], [cw, 0], [cw, cd], [0, cd]], WHITE, trimAs); } for (const g of [-1, 1]) { const px = home + g * 3.6; s.block(px, cz, 0, 4.7, 0.4, 0.4, 0, WHITE, trimAs); s.block(px, cz, 0, 0.17, 1.2, 4.2, 0, CONCRETE, M.STONE); out.walls.push([px, cz - 2, px, cz + 2, 1.8]); out.lamps.push([px, 4.5, cz]); if (detail < 2) for (const q of [-1.2, 1.2]) { s.block(px, cz + q, 0.17, 1.9, 0.62, 0.95, 0, [0.8, 0.8, 0.8], accent); s.block(px, cz + q, 1.2, 1.62, 0.65, 0.6, 0, GLASSY, M.PAINT); s.block(px, cz + q, 1.9, 2.1, 0.7, 1.05, 0, WHITE, trimAs); } } }
  }
  if (m.steeple) { const cz = hd - 1.6, sz = 2.8, y1 = peak + 1.6; s.block(home, cz, y - 0.5, y1, sz, sz, 0, FULL, wallAs); s.block(home, cz, y1, y1 + 0.25, sz + 0.4, sz + 0.4, 0, WHITE, trimAs); if (detail < 2) for (const g of [-1, 1]) for (const q of [-1, 1]) s.block(home + g * 0.95, cz + q * 0.95, y1 + 0.25, y1 + 2.1, 0.25, 0.25, 0, WHITE, trimAs); s.block(home, cz, y1 + 2.1, y1 + 2.35, 2.5, 2.5, 0, WHITE, trimAs); s.round(home, cz, y1 + 2.35, y1 + 8.5, 1.35, 0.03, near ? 8 : 5, [0.75, 0.75, 0.75], M.SHINGLE + OWN.roof); if (near) { s.block(home, cz, y1 + 8.4, y1 + 9.8, 0.07, 0.07, 0, STEEL, M.PAINT); s.block(home, cz, y1 + 9.2, y1 + 9.28, 0.7, 0.07, 0, STEEL, M.PAINT); } }

  // ---- inside ----
  if (near) indoors({ m, plan, parts, F, holes, sheet, inside, out, H, level, home, top });

  // what stops a body: the outside, open at the doors
  F.forEach((f, k) => { let u = 0; for (const h of holes[k].filter((q) => q.i === 0 && q.kind !== 'window' && q.kind !== 'shop' && q.kind !== 'roller' && q.kind !== 'garage').sort((a, b) => a.u0 - b.u0)) { out.walls.push([...xz(f, u), ...xz(f, h.u0), top]); u = h.u1; } out.walls.push([...xz(f, u), ...xz(f, f.len), top]); });
  function xz(f, u) { return [f.ox + f.tx * u - f.nx * T / 2, f.oz + f.tz * u - f.nz * T / 2]; }
  for (let i = 3; i < inside.col.length; i += 4) inside.col[i] += 128;       // indoors: homes/material.js lights it as such
  return { solid: s, panes, inside, plan, ...out, high: peak, body: [x0, x1, -hd, hd] };
}

// the rooms: floors, ceilings, plaster, stairs, fitted furniture, and a list of
// the loose pieces, which are the forge's scans
function indoors({ m, plan, parts, F, holes, sheet, inside: s, out, H, level, home, top }) {
  const { base, high } = m, r = m.recipe, tones = [[0.72, 0.68, 0.58], [0.62, 0.66, 0.64], [0.7, 0.62, 0.52], [0.56, 0.62, 0.68], [0.75, 0.73, 0.68], [0.66, 0.68, 0.56]], tone = tones[m.seed % 6], put = (id, x, y, z, yaw = 0, k = 1) => out.things.push([id, H(x), y, z, yaw, k]);
  const FLOORS = { kitchen: [[0.62, 0.6, 0.55], M.TILES], bath: [[0.7, 0.72, 0.72], M.TILES], bed: [[0.46, 0.4, 0.33], M.STONE], store: [[0.36, 0.35, 0.34], M.STONE], shop: [[0.55, 0.53, 0.49], M.TILES], diner: [[0.6, 0.58, 0.55], M.TILES], burger: [[0.5, 0.3, 0.22], M.TILES], gas: [[0.62, 0.62, 0.6], M.TILES], barn: [[0.3, 0.24, 0.17], M.STONE], warehouse: [[0.4, 0.4, 0.39], M.STONE], bigbox: [[0.6, 0.6, 0.58], M.TILES], motelroom: [[0.36, 0.2, 0.16], M.STONE] };
  const st = plan.stair, rough = r.use === 'barn' || r.use === 'warehouse' || r.use === 'bigbox';
  const ground = (x0, x1, z0, z1, y, col, layer, up) => { const q = up ? [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] : [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; s.quad(...q.map(([x, z]) => [H(x), y, z]), [0, up ? 1 : -1, 0], q.map(([x, z]) => (layer === M.BOARDS ? [z, x] : [x, z])), col, layer); };
  plan.floors.forEach((rooms, i) => {
    const y = level(i) + 0.012, lid = level(i) + (rough || r.use === 'church' ? top - level(i) - 0.02 : high - 0.22), last = i === plan.floors.length - 1;
    for (const [use, x0, x1, z0, z1] of rooms) {
      const [col, layer] = FLOORS[use] || [[0.42, 0.25, 0.14], M.BOARDS], ceiling = rough ? [0.3, 0.3, 0.3] : [0.8, 0.8, 0.78];
      // the stair comes up through the hall
      const holed = st && use === 'hall' && st.x0 >= x0 - 0.3 && st.x1 <= x1 + 0.3, open = (up) => (up ? i > 0 : !last);
      for (const up of [true, false]) { const yy = up ? y : lid, c = up ? col : ceiling, l = up ? layer : M.PAINT; if (holed && open(up)) { const a = Math.max(x0, st.x0), b = Math.min(x1, st.x1); if (a - x0 > 0.02) ground(x0, a, z0, z1, yy, c, l, up); if (x1 - b > 0.02) ground(b, x1, z0, z1, yy, c, l, up); if (st.z0 - z0 > 0.02) ground(a, b, z0, st.z0, yy, c, l, up); if (z1 - st.z1 > 0.02) ground(a, b, st.z1, z1, yy, c, l, up); } else ground(x0, x1, z0, z1, yy, c, l, up); }
      if (i === 0 || !holed) out.floors.push([H(x0), H(x1), z0 - 0.1, z1 + 0.1, y, y]); else { out.floors.push([H(x0), H(Math.max(x0, st.x0)), z0, z1, y, y], [H(Math.min(x1, st.x1)), H(x1), z0, z1, y, y], [H(x0), H(x1), z0, st.z0, y, y], [H(x0), H(x1), st.z1, z1, y, y]); }
      furnish({ use, x0, x1, z0, z1, y, lid, i, s, put, m, H, out, seed: m.seed + i * 5 + Math.round((x0 + z0) * 3), parts: parts[i], rooms, holes, F });
    }
    // inside faces of the outside walls, then the walls between
    F.forEach((f, k) => sheet(s, f, y, lid + 0.02, holes[k].filter((h) => h.i === i), -0.17, rough ? [0.55, 0.55, 0.54] : tone, rough ? M.SEAM : M.PAINT, true));
    for (const w of parts[i]) {
      const f = frame([H(w.bx), w.bz], [H(w.ax), w.az]), t = 0.06, two = [[f, t], [frame([H(w.ax), w.az], [H(w.bx), w.bz]), t]];
      two.forEach(([g, off], n) => { const a = n ? w.len - (w.g1 ?? 0) : w.g0, b = n ? w.len - (w.g0 ?? 0) : w.g1; sheet(s, g, y, lid + 0.02, w.gap ? [{ u0: a, u1: b, y0: y - 0.01, y1: y + 2.06 }] : [], off, tone, M.PAINT); s.box(g, 0, w.gap ? a : w.len, y, y + 0.1, off, off + 0.015, WHITE, M.PAINT, 'ft'); if (w.gap) s.box(g, b, w.len, y, y + 0.1, off, off + 0.015, WHITE, M.PAINT, 'ft'); });
      if (w.gap) { s.box(f, w.g0 - 0.07, w.g0 + 0.02, y, y + 2.06, -t - 0.02, t + 0.02, WHITE, M.PAINT); s.box(f, w.g1 - 0.02, w.g1 + 0.07, y, y + 2.06, -t - 0.02, t + 0.02, WHITE, M.PAINT); s.box(f, w.g0 - 0.07, w.g1 + 0.07, y + 2.04, y + 2.14, -t - 0.02, t + 0.02, WHITE, M.PAINT); }
      const P = (u) => [H(w.ax + (w.bx - w.ax) * u / w.len), w.az + (w.bz - w.az) * u / w.len], hi = lid, lo = y;
      if (w.gap) { out.walls.push([...P(0), ...P(w.g0), hi, lo, 1], [...P(w.g1), ...P(w.len), hi, lo, 1]); } else out.walls.push([...P(0), ...P(w.len), hi, lo, 1]);
    }
    if (st && !last) {
      // treads from the front door's end up toward the back
      const n = 15, rise = high / n, run = (st.z1 - st.z0) / n, xm = H((st.x0 + st.x1) / 2), wide = st.x1 - st.x0;
      for (let k = 0; k < n; k++) { const z = st.z1 - run * (k + 0.5), yy = level(i) + rise * (k + 1); s.block(xm, z, yy - rise, yy - 0.03, wide - 0.04, run, 0, WHITE, M.PAINT); s.block(xm, z + 0.02, yy - 0.035, yy + 0.012, wide, run + 0.04, 0, [0.36, 0.2, 0.11], M.BOARDS); }
      const g = st.x0 + st.x1 < 0 ? 1 : -1, rx = H(g > 0 ? st.x1 : st.x0) + g * 0.01; for (let k = 0; k <= n; k += 1) { const z = st.z1 - run * k; s.block(rx, z, level(i) + rise * k, level(i) + rise * k + 0.92, 0.035, 0.035, 0, WHITE, M.PAINT); }
      const f = frame([rx, st.z0], [rx, st.z1]), q = f.len; s.slope(f, 0, level(i) + 0.9, q, level(i) + high + 0.9, 0.06, -0.035, 0.035, WOOD, M.WOOD);
      out.floors.push([H(st.x0), H(st.x1), st.z0, st.z1, level(i) + high + 0.012, level(i), 1]); out.walls.push([rx, st.z0 + 0.3, rx, st.z1 - 0.5, level(i) + high - 0.4, level(i), 1]);
    }
  });
}

// what belongs in each kind of room. Fitted things are built here; `put` asks for a scan
function furnish({ use, x0, x1, z0, z1, y, lid, i, s, put, m, H, out, seed, holes, F }) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, chance = (k) => { const v = Math.sin((seed + k * 17.3) * 12.9898) * 43758.5453; return v - Math.floor(v); }, one = (list, k) => list[Math.floor(chance(k) * list.length)];
  const box = (x, z, a, b, sx, sz, col, layer = M.PAINT, yaw = 0) => s.block(H(x), z, y + a, y + b, sx, sz, yaw, col, layer), solid = (x, z, sx, sz, top) => { const a = H(x) - sx / 2, b = H(x) + sx / 2, c = z - sz / 2, e = z + sz / 2; out.walls.push([a, c, b, c, y + top, y, 1], [b, c, b, e, y + top, y, 1], [b, e, a, e, y + top, y, 1], [a, e, a, c, y + top, y, 1]); };
  const outerX = Math.abs(x0) > Math.abs(x1) ? x0 : x1, dir = outerX > cx ? 1 : -1, lamp = (x, z) => { s.round(H(x), z, lid - 0.1, lid - 0.01, 0.17, 0.21, 12, [0.95, 0.9, 0.78], M.PAINT); out.lamps.push([H(x), lid - 0.35, z, 1]); };
  lamp(cx, cz);
  const bed = (x, z, yaw, wide = 1.5) => {
    // the head is at -z before turning
    const c = Math.cos(yaw), q = Math.sin(yaw), B = (px, pz, a, b, sx, sz, col, layer = M.PAINT) => s.block(H(x + c * px + q * pz), z - q * px + c * pz, y + a, y + b, sx, sz, yaw, col, layer), blanket = one([[0.12, 0.18, 0.3], [0.36, 0.34, 0.3], [0.3, 0.1, 0.09], [0.16, 0.26, 0.2], [0.55, 0.5, 0.42]], 9);
    B(0, 0, 0.12, 0.3, wide + 0.06, 2.06, WOOD, M.WOOD); B(0, -1.05, 0, 1.05, wide + 0.12, 0.07, WOOD, M.WOOD); B(0, 1.04, 0, 0.45, wide + 0.12, 0.06, WOOD, M.WOOD); for (const g of [-1, 1]) for (const k of [-0.95, 0.95]) B(g * wide / 2, k, 0, 0.14, 0.08, 0.08, WOOD);
    B(0, 0, 0.3, 0.52, wide, 1.98, [0.78, 0.77, 0.74], M.STONE); B(0, 0.28, 0.5, 0.57, wide + 0.05, 1.46, blanket, M.STONE); B(0, -0.42, 0.52, 0.585, wide + 0.04, 0.2, [0.8, 0.79, 0.76], M.STONE); for (const g of wide > 1.2 ? [-1, 1] : [0]) { B(g * wide / 4, -0.76, 0.52, 0.62, 0.62, 0.36, [0.82, 0.81, 0.78], M.STONE); B(g * wide / 4, -0.78, 0.6, 0.66, 0.52, 0.27, [0.85, 0.84, 0.81], M.STONE); }
    solid(x, z, Math.abs(c) > 0.5 ? wide : 2.05, Math.abs(c) > 0.5 ? 2.05 : wide, 0.6);
  };
  const counter = (a, b, z, face, cab = [0.6, 0.58, 0.53]) => {          // along x, looking `face` along z
    const l = b - a, mx = (a + b) / 2; box(mx, z, 0.09, 0.86, l, 0.6, cab); box(mx, z - face * 0.04, 0, 0.09, l, 0.52, DARK); box(mx, z + face * 0.01, 0.86, 0.9, l + 0.02, 0.64, [0.16, 0.155, 0.15], M.STONE); const n = Math.max(1, Math.round(l / 0.5)); for (let k = 0; k < n; k++) { const u = a + l * (k + 0.5) / n; box(u, z + face * 0.305, 0.13, 0.66, l / n - 0.03, 0.02, cab.map((v) => v * 1.12)); box(u, z + face * 0.305, 0.69, 0.84, l / n - 0.03, 0.02, cab.map((v) => v * 1.12)); box(u, z + face * 0.325, 0.75, 0.765, 0.13, 0.015, STEEL); } solid(mx, z, l, 0.62, 0.95);
  };
  // nothing hangs over a window
  const picture = (x, z, yaw) => holes.some((list, k) => list.some((q) => q.i === i && Math.abs(H(x) - (F[k].ox + F[k].tx * (q.u0 + q.u1) / 2)) < (k % 2 ? 0.4 : 0.95) && Math.abs(z - (F[k].oz + F[k].tz * (q.u0 + q.u1) / 2)) < (k % 2 ? 0.95 : 0.4))) || put(one(['hanging_picture_frame_01', 'hanging_picture_frame_02', 'fancy_picture_frame_01'], 21), x, y + 1.35, z, yaw);
  if (use === 'living') {
    const back = z0 + 0.0, sofa = one(['sofa_02', 'sofa_03', 'sofa_grey', 'sofa_tan', 'sofa_long'], 1), yaw = -dir * Math.PI / 2, wall = outerX - dir * 0.55;
    put(sofa, wall, y, cz, yaw); solid(wall, cz, 0.95, 2, 0.8);
    s.block(H(wall - dir * 1.3), cz, y, y + 0.012, 1.9, 2.7, 0, one([[0.3, 0.09, 0.08], [0.16, 0.2, 0.28], [0.42, 0.37, 0.28], [0.2, 0.24, 0.18]], 2), M.STONE);
    put(one(['coffee_table_round_01', 'modern_coffee_table_01'], 3), wall - dir * 1.3, y, cz, 0); const tv = dir > 0 ? x0 + 0.32 : x1 - 0.32, tz = cz + (d > 5 ? -d * 0.24 : 0);
    if (w > 3.4) { put('modern_wooden_cabinet', wall - dir * 2.9 > x0 + 0.3 && wall - dir * 2.9 < x1 - 0.3 ? tv : tv, y, tz, -yaw); s.block(H(tv + dir * 0.02), tz, y + 0.95, y + 1.6, 0.05, 1.15, 0, [0.02, 0.02, 0.022], M.PAINT); s.block(H(tv + dir * 0.02), tz, y + 0.62, y + 0.96, 0.08, 0.3, 0, DARK, M.PAINT); }
    put(one(['modern_arm_chair_01', 'ArmChair_01', 'mid_century_lounge_chair', 'armchair_green'], 4), cx + dir * w * 0.12, y, z1 - 0.85, Math.PI); put(one(['potted_plant_01', 'potted_plant_02', 'pachira_aquatica_01'], 5), outerX - dir * 0.4, y, z1 - 0.4); if (d > 5) { put('wooden_bookshelf_worn', cx, y, z0 + 0.24, 0); put('side_table_01', outerX - dir * 0.45, y, cz - 1.35); }
    picture(outerX - dir * 0.03, cz, yaw);
  } else if (use === 'dining') {
    put('dining_table', cx, y, cz, d > w ? Math.PI / 2 : 0); solid(cx, cz, 1.1, 1.1, 0.75); const chair = one(['dining_chair_02', 'chair_plain'], 6), L = d > w; for (const g of [-1, 1]) for (const k of [-0.42, 0.42]) put(chair, cx + (L ? g * 0.72 : k), y, cz + (L ? k : g * 0.72), L ? -g * Math.PI / 2 : g > 0 ? Math.PI : 0); put(one(['ceramic_vase_01', 'brass_vase_01', 'ceramic_vase_02'], 7), cx, y + 0.76, cz); put('painted_wooden_nightstand', outerX - dir * 0.32, y, z0 + 0.5, -dir * Math.PI / 2); picture(cx, z0 + 0.03, 0);
  } else if (use === 'kitchen') {
    // along whichever long wall is the outside one, clear of the back door
    const face = Math.abs(z0) > Math.abs(z1) ? 1 : -1, zz = face > 0 ? z0 + 0.32 : z1 - 0.32, door = holes[2].find((h) => h.kind === 'back'), du = door ? m.w / 2 - (door.u0 + door.u1) / 2 : null; let a = x0 + 0.05, b = x1 - 0.05;
    if (du != null && face > 0) { if (du - x0 > x1 - du) b = du - 0.6; else a = du + 0.6; }
    const fridge = dir > 0 ? b - 0.38 : a + 0.38, from = dir > 0 ? a : a + 0.8, to = dir > 0 ? b - 0.8 : b, stove = from + (to - from) * 0.3;
    box(fridge, zz + face * 0.05, 0.02, 1.72, 0.7, 0.68, [0.66, 0.67, 0.67]); box(fridge, zz + face * 0.4, 0.06, 1.12, 0.68, 0.03, [0.72, 0.73, 0.73]); box(fridge, zz + face * 0.4, 1.15, 1.7, 0.68, 0.03, [0.72, 0.73, 0.73]); box(fridge - 0.27, zz + face * 0.43, 0.7, 1.08, 0.025, 0.03, STEEL); box(fridge - 0.27, zz + face * 0.43, 1.2, 1.45, 0.025, 0.03, STEEL); solid(fridge, zz, 0.72, 0.8, 1.75);
    if (to - from > 1.7) { counter(from, stove - 0.31, zz, face); counter(stove + 0.31, to, zz, face); put('electric_stove', stove, y, zz + face * 0.02, face > 0 ? 0 : Math.PI); box(stove, zz - face * 0.12, 1.55, 1.72, 0.6, 0.4, [0.6, 0.6, 0.6]); const sink = (stove + 0.31 + to) / 2; box(sink, zz, 0.9, 0.905, 0.56, 0.42, STEEL); box(sink, zz, 0.903, 0.908, 0.48, 0.34, [0.12, 0.12, 0.125]); box(sink, zz - face * 0.24, 0.9, 1.16, 0.03, 0.03, [0.6, 0.6, 0.6]); box(sink, zz - face * 0.14, 1.13, 1.16, 0.025, 0.2, [0.6, 0.6, 0.6]);
      // cupboards over it, kept off the windows
      const f = F[2], gaps = holes[2].filter((h) => h.i === i && h.kind === 'window').map((h) => m.w / 2 - (h.u0 + h.u1) / 2); for (let u = from + 0.3; u < to - 0.2; u += 0.6) if (Math.abs(u - stove) > 0.55 && !gaps.some((g) => Math.abs(g - u) < m.recipe.window[0] / 2 + 0.36)) { box(u, zz - face * 0.14, 1.42, 2.12, 0.58, 0.32, [0.6, 0.58, 0.53]); box(u, zz + face * 0.03, 1.45, 2.09, 0.54, 0.02, [0.67, 0.65, 0.6]); }
      put('vintage_microwave', from + 0.35, y + 0.9, zz, face > 0 ? 0 : Math.PI); put('wooden_bowl_01', to - 0.35, y + 0.9, zz); }
    if (d > 3 && w > 3) { put('round_wooden_table_01', cx, y, cz + face * 0.75); solid(cx, cz + face * 0.75, 0.8, 0.8, 0.75); for (const g of [-1, 1]) put('chair_plain', cx + g * 0.75, y, cz + face * 0.75, -g * Math.PI / 2); put('food_apple_01', cx, y + 0.76, cz + face * 0.75); }
  } else if (use === 'bed' || use === 'motelroom') {
    const side = outerX, yaw = dir > 0 ? -Math.PI / 2 : Math.PI / 2, motel = use === 'motelroom', bz = motel ? cz - 0.3 : cz, small = Math.min(w, d) < 2.9, wide = small ? 1.05 : 1.5;
    bed(side - dir * 1.12, bz, yaw, wide); for (const g of [-1, 1]) if (bz + g * (wide / 2 + 0.3) > z0 + 0.25 && bz + g * (wide / 2 + 0.3) < z1 - 0.25) { put('painted_wooden_nightstand', side - dir * 0.28, y, bz + g * (wide / 2 + 0.32), yaw); if (g > 0) put('desk_lamp_arm_01', side - dir * 0.28, y + 0.56, bz + g * (wide / 2 + 0.32), yaw); }
    const far = dir > 0 ? x0 + 0.3 : x1 - 0.3; if (w > 3.1) { box(far, bz - 0.2, 0.06, 0.86, 0.5, 1.2, WOOD, M.WOOD); for (let k = 0; k < 3; k++) for (const g of [-0.29, 0.29]) { box(far + dir * 0.255, bz - 0.2 + g, 0.12 + k * 0.245, 0.34 + k * 0.245, 0.02, 0.55, PALE, M.WOOD); box(far + dir * 0.275, bz - 0.2 + g, 0.22 + k * 0.245, 0.24 + k * 0.245, 0.02, 0.14, STEEL); } solid(far, bz - 0.2, 0.55, 1.2, 0.9); if (motel || chance(8) < 0.5) put('television_02', far, y + 0.87, bz - 0.2, dir * Math.PI / 2); else put('ornate_mirror_01', far - dir * 0.24, y + 1.2, bz - 0.2, dir * Math.PI / 2); }
    s.block(H(side - dir * 1.7), bz, y, y + 0.012, 1.5, wide + 1.1, 0, one([[0.42, 0.38, 0.32], [0.24, 0.27, 0.33], [0.34, 0.16, 0.14]], 11), M.STONE); picture(side - dir * 0.03, bz, yaw); if (chance(12) < 0.4 && !motel) put('vintage_suitcase', far + dir * 0.2, y, z1 - 0.5);
  } else if (use === 'office' || use === 'court') {
    if (use === 'court') {
      // the judge's bench at the back, the bar, and rows of benches
      box(cx, z0 + 1.3, 0, 0.35, Math.min(w - 1, 6), 1.9, WOOD, M.WOOD); box(cx, z0 + 1.9, 0.35, 1.45, 3.2, 0.5, WOOD, M.WOOD); box(cx, z0 + 1.9, 1.45, 1.5, 3.4, 0.7, PALE, M.WOOD); solid(cx, z0 + 1.9, 3.2, 0.6, 1.5); put('ArmChair_01', cx, y + 0.35, z0 + 0.95, 0); box(cx, z0 + 0.06, 0.6, 3.0, 3.6, 0.08, WOOD, M.WOOD);
      const bar = cz + d * 0.02; for (const g of [-1, 1]) { box(cx + g * w * 0.29, bar, 0.75, 0.82, w * 0.38, 0.12, WOOD, M.WOOD); for (let u = -0.45; u <= 0.46; u += 0.075) box(cx + g * w * 0.29 + u * w * 0.38, bar, 0, 0.76, 0.05, 0.05, PALE, M.WOOD); }
      for (let q = bar + 1.2; q < z1 - 1; q += 1.0) for (const g of [-1, 1]) { const bw = w * 0.36, bx = cx + g * w * 0.27; box(bx, q, 0.4, 0.46, bw, 0.42, WOOD, M.WOOD); box(bx, q + 0.22, 0.46, 0.95, bw, 0.05, WOOD, M.WOOD); for (const e of [-1, 1]) box(bx + e * bw / 2, q, 0, 0.7, 0.05, 0.46, WOOD, M.WOOD); solid(bx, q + 0.05, bw, 0.5, 0.95); }
    } else {
      const wall = outerX - dir * 1.5; box(wall, cz, 0.72, 0.77, 0.85, 1.7, WOOD, M.WOOD); for (const g of [-1, 1]) box(wall, cz + g * 0.62, 0, 0.72, 0.78, 0.42, WOOD, M.WOOD); solid(wall, cz, 0.85, 1.7, 0.77); put('ArmChair_01', wall + dir * 0.85, y, cz, -dir * Math.PI / 2); put('desk_lamp_arm_01', wall, y + 0.77, cz + 0.6, 0); for (const g of [-1, 1]) put('chair_plain', wall - dir * 1.1, y, cz + g * 0.5, dir * Math.PI / 2);
      put('wooden_bookshelf_worn', cx - dir * w * 0.2, y, Math.abs(z0) > Math.abs(z1) ? z0 + 0.24 : z1 - 0.24, Math.abs(z0) > Math.abs(z1) ? 0 : Math.PI); put('potted_plant_01', outerX - dir * 0.45, y, z1 - 0.5); picture(outerX - dir * 0.03, cz, -dir * Math.PI / 2);
    }
  } else if (use === 'bath') {
    const bz = Math.abs(z0) > Math.abs(z1) ? z0 + 0.4 : z1 - 0.4, f = bz < cz ? 1 : -1, W = [0.8, 0.8, 0.79], tub = Math.min(1.6, w - 0.1), tx = outerX - dir * (tub / 2 + 0.02);
    box(tx, bz, 0, 0.5, tub, 0.74, W); box(tx, bz, 0.5, 0.504, tub - 0.14, 0.6, [0.5, 0.51, 0.52]); box(tx, bz - f * 0.36, 0.5, 2.0, tub, 0.02, W, M.TILES); solid(tx, bz, tub, 0.75, 0.55);
    if (d > 1.9) { const t = bz + f * 1.05, q = outerX - dir * 0.35; box(q + dir * 0.2, t, 0.38, 0.78, 0.2, 0.42, W); box(q - dir * 0.08, t, 0.36, 0.42, 0.44, 0.36, W); box(q - dir * 0.05, t, 0, 0.36, 0.3, 0.24, W); if (d > 2.6) { const v = t + f * 0.85; box(outerX - dir * 0.26, v, 0, 0.8, 0.46, 0.62, [0.5, 0.42, 0.32], M.WOOD); box(outerX - dir * 0.26, v, 0.8, 0.86, 0.5, 0.66, W); box(outerX - dir * 0.06, v, 0.88, 1.06, 0.03, 0.03, STEEL); s.block(H(outerX - dir * 0.02), v, y + 1.2, y + 1.85, 0.02, 0.5, 0, [0.5, 0.55, 0.58], M.PAINT); } }
  } else if (use === 'hall') { if (i === 0) { put('side_table_01', plan0(x0, x1, cx), y, z1 - 1.5); put('wall_clock', x1 - 0.03, y + 1.7, z1 - 1.5, -Math.PI / 2); } } else if (use === 'shop' || use === 'gas' || use === 'bigbox') {
    const rows = use === 'bigbox' ? 9 : Math.max(1, Math.floor((w - 2.6) / 2.1)), len = Math.min(d - 3.4, use === 'bigbox' ? 26 : 6.5), goods = [[0.3, 0.09, 0.07], [0.1, 0.15, 0.24], [0.34, 0.25, 0.09], [0.12, 0.2, 0.13], [0.42, 0.4, 0.36], [0.24, 0.16, 0.1]];
    for (let k = 0; k < rows; k++) { const gx = x0 + (use === 'bigbox' ? w * (k + 1) / (rows + 1) : 1.9 + k * 2.1), gz = z0 + 0.9 + len / 2 + 0.4; box(gx, gz, 0, 0.14, 0.9, len, [0.5, 0.5, 0.49]); box(gx, gz, 0.14, 1.75, 0.05, len, [0.6, 0.6, 0.58]); for (const q of [0.5, 0.92, 1.34]) box(gx, gz, q, q + 0.03, 0.84, len, [0.62, 0.62, 0.6]); for (let q = 0; q < 4; q++) for (const g of [-1, 1]) for (let u = 0.1; u < len - 0.2; u += 0.42) { const v = chance(k * 91 + q * 17 + g * 5 + u * 31); if (v < 0.12) continue; box(gx + g * 0.24, gz - len / 2 + u + 0.18, 0.15 + q * 0.42 - (q ? 0.05 : 0), 0.15 + q * 0.42 + 0.14 + v * 0.17, 0.28, 0.36, goods[Math.floor(v * 97) % 6].map((c) => c * (0.7 + v * 0.6)), M.PAINT); } solid(gx, gz, 0.9, len, 1.8); }
    // the till
    const tx = x1 - 1.3, tz = z1 - 2.4; box(tx, tz, 0, 0.95, 0.6, 2.0, [0.5, 0.36, 0.22], M.WOOD); box(tx, tz, 0.95, 1.0, 0.7, 2.1, [0.2, 0.2, 0.2], M.STONE); solid(tx, tz, 0.7, 2.1, 1); put('CashRegister_01', tx, y + 1.0, tz + 0.4, -Math.PI / 2); for (let k = 1; k < w / 4; k++) for (let q = 1; q < d / 4; q++) box(x0 + k * 4, z0 + q * 4, lid - y - 0.05, lid - y - 0.02, 0.3, 1.3, [0.95, 0.96, 0.98]);
  } else if (use === 'diner' || use === 'burger') {
    // booths along the glass, a counter with stools at the back
    const seat = use === 'diner' ? [0.45, 0.05, 0.05] : [0.5, 0.3, 0.1], n = Math.floor((w - 2) / 2.3); for (let k = 0; k < n; k++) { const bx = x0 + 1.3 + k * 2.3; if (Math.abs(bx - plan0(-0.01, 0.01, 0)) < 1.4) continue; const bz = z1 - 0.8; for (const g of [-1, 1]) { box(bx + g * 0.72, bz, 0, 0.46, 0.5, 1.3, seat); box(bx + g * 0.94, bz, 0.46, 1.1, 0.12, 1.3, seat); } box(bx, bz, 0.7, 0.75, 0.68, 1.2, [0.75, 0.74, 0.7]); box(bx, bz, 0, 0.7, 0.1, 0.1, STEEL); solid(bx, bz, 2.0, 1.3, 1.1); }
    const cz2 = z0 + 1.7; box(cx, cz2, 0, 1.0, w - 3, 0.55, [0.6, 0.6, 0.6], M.SEAM); box(cx, cz2, 1.0, 1.06, w - 2.9, 0.75, [0.7, 0.69, 0.66]); solid(cx, cz2, w - 3, 0.7, 1.06); for (let u = x0 + 2; u < x1 - 1.8; u += 0.85) put('bar_chair_round_01', u, y, cz2 + 0.75); counter(x0 + 0.4, x1 - 0.4, z0 + 0.34, 1, [0.5, 0.51, 0.52]); put('CashRegister_01', cx, y + 1.06, cz2, 0); put('strawberry_chocolate_cake', cx + 1.2, y + 1.06, cz2); for (let k = 1; k < w / 3.5; k++) put('hanging_industrial_lamp', x0 + k * 3.5, lid - 0.9, z1 - 1);
  } else if (use === 'store') { for (let k = 0; k < Math.floor(w / 1.5); k++) { put(k % 2 ? 'steel_frame_shelves_01' : 'steel_frame_shelves_03', x0 + 0.9 + k * 1.5, y, z0 + 0.35); if (k % 3 === 0) put('wooden_crate_01', x0 + 0.9 + k * 1.5, y, z0 + 1.4); } put('hand_truck', x1 - 0.5, y, z1 - 0.5); } else if (use === 'warehouse') {
    for (let k = 0; k < Math.floor((w - 6) / 5.2); k++) { const gx = x0 + 4 + k * 5.2, len = d - 8; for (const g of [0, 2.4, 4.8]) { box(gx, z0 + 1 + len / 2, g + 0.1, g + 0.22, 1.1, len, [0.5, 0.2, 0.05]); for (let u = 0.8; u < len; u += 1.4) if (chance(k * 31 + g * 7 + u) > 0.25) box(gx, z0 + 1 + u, g + 0.22, g + 0.9 + chance(u + k) * 0.9, 0.95, 1.1, [0.34, 0.24, 0.14], M.STONE); } for (let u = 0; u <= len; u += 2.8) for (const g of [-0.5, 0.5]) box(gx + g, z0 + 1 + u, 0, 6.2, 0.09, 0.09, [0.08, 0.14, 0.34]); solid(gx, z0 + 1 + len / 2, 1.1, len, 6); }
  } else if (use === 'barn') { for (let k = 0; k < 14; k++) { const lx = dir * (0.6 + 0) + (k % 2 ? x1 - 1.0 : x0 + 1.0) - dir * 0.6, lz = z0 + 1 + Math.floor(k / 2) % 4 * 1.2, up = Math.floor(k / 8) * 0.52; box(lx, lz, up, up + 0.5, 1.1, 0.55, [0.5, 0.38, 0.16], M.STONE); } for (const g of [x0 + 0.02, x1 - 0.02]) for (let u = z0 + 2; u < z1; u += 3) box(g, u, 0, lid - y, 0.2, 0.2, PALE, M.WOOD); put('wooden_crate_01', x0 + 1, y, z1 - 2); put('wooden_picnic_table', x1 - 2, y, z1 - 3); } else if (use === 'church') { for (let u = z1 - 4; u > z0 + 4; u -= 1.05) for (const g of [-1, 1]) { const px = g * (0.75 + (w / 2 - 1.2) / 2), l = w / 2 - 1.2; box(px, u, 0.4, 0.45, l, 0.4, WOOD, M.WOOD); box(px, u + 0.2, 0.0, 0.95, l, 0.05, WOOD, M.WOOD); solid(px, u, l, 0.4, 0.9); } box(0, z0 + 2, 0, 0.3, w - 1, 3.6, WOOD, M.BOARDS); box(0, z0 + 1.6, 0.3, 1.25, 2.0, 0.8, [0.7, 0.68, 0.62], M.STONE); box(0, z0 + 0.1, 1.6, 3.9, 0.14, 0.08, WOOD, M.WOOD); box(0, z0 + 0.1, 3.0, 3.14, 1.3, 0.08, WOOD, M.WOOD); }
  function plan0(a, b, c) { return use === 'hall' ? (m.flip ? a + 0.3 : b - 0.3) : m.recipe.plan === 'shop' ? 0 : c; }
}

// a door leaf, hung at its left edge and a metre wide and high: the game scales it
export function leaf(kind) {
  const s = new Soup(), f = frame([1, 0], [0, 0]), a = M.PAINT + OWN.accent, W = [0.8, 0.8, 0.8];
  if (kind === 'glassdoor') { for (const [u0, u1, y0, y1] of [[0, 0.09, 0, 1], [0.91, 1, 0, 1], [0.09, 0.91, 0, 0.1], [0.09, 0.91, 0.94, 1], [0.09, 0.91, 0.46, 0.5]]) s.box(f, u0, u1, y0, y1, -0.025, 0.025, STEEL, M.PAINT); s.box(f, 0.14, 0.17, 0.42, 0.62, 0.025, 0.07, [0.6, 0.6, 0.6], M.PAINT); return { solid: s }; }
  s.box(f, 0, 1, 0, 1, -0.022, 0.022, W, a);
  for (const side of [1, -1]) { const g = side > 0 ? f : frame([0, 0], [1, 0]), u = (v) => (side > 0 ? v : 1 - v); for (const [x0, x1, y0, y1] of [[0.13, 0.45, 0.08, 0.4], [0.55, 0.87, 0.08, 0.4], [0.13, 0.45, 0.47, 0.76], [0.55, 0.87, 0.47, 0.76]]) { const [p, q] = [u(x0), u(x1)].sort((m, n) => m - n); s.box(g, p, q, y0, y1, 0.022, 0.03, [0.88, 0.88, 0.88], a); s.box(g, p + 0.03, q - 0.03, y0 + 0.015, y1 - 0.015, 0.03, 0.036, [0.76, 0.76, 0.76], a); } const [p, q] = [u(0.16), u(0.84)].sort((m, n) => m - n); s.box(g, p, q, 0.81, 0.93, 0.022, 0.028, GLASSY, M.PAINT + (side > 0 ? PANE : 0)); const [k0, k1] = [u(0.9), u(0.96)].sort((m, n) => m - n); s.box(g, k0, k1, 0.455, 0.485, 0.022, 0.08, [0.55, 0.45, 0.22], M.PAINT); }
  return { solid: s };
}
