// Bakes the giga map (src/giga/atlas.js) into data/giga/: a coarse sheet of the
// land, the interstates and highways laid over it, and every town.
//   node tools/giga.mjs          (about 40 seconds; tools/giga-picture.mjs draws it)
// While a state drawn by hand is being worked on, GIGA_KEEP=some/file keeps the rest of the
// country there and starts from it the next time (3 seconds). Delete it if the atlas changes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as A from '../src/giga/atlas.js';
import { Land, SHEET, LAYERS, step, mix, clamp, noise, chance, drift, meander, Lines } from '../src/giga/land.js';
import { Towns } from '../src/giga/towns.js';
import * as GA from '../src/giga/states/georgia.js';
import * as FL from '../src/giga/states/florida.js';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'giga');
mkdirSync(out, { recursive: true });
const COUNTRY = ['Salem', 'Mt Zion', 'Bethel', 'New Hope', 'Pleasant Hill', 'Shiloh', 'Macedonia', 'Antioch', 'Friendship', 'Rehoboth', 'Harmony', 'Providence', 'Old Stage', 'Coopers', 'Tillman', 'Dawkins', 'Mercer', 'Sweetwater', 'Turkey', 'Big Sandy', 'Buffalo', 'Cedar', 'Beaverdam', 'Hog', 'Alligator', 'Panther', 'Rocky', 'Double Branches', 'Lee Pope', 'Hattie Bell', 'Horseshoe', 'Piney Grove', 'Sardis', 'Ebenezer', 'Union', 'Smyrna', 'Liberty', 'Corinth', 'Mt Olive', 'Pine Level', 'Old Peachtree', 'Barnes', 'Culpepper', 'Whitfield', 'Suggs', 'Hardy', 'Sumner', 'Pruitt', 'Rountree', 'Fussell'];
const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a);
const { cell, x0, z0, w, h } = SHEET;

const within = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit; } return hit; };
const toLine = (pts, x, z, closed) => { let far = 1e9, at = 0; for (let i = closed ? 0 : 1; i < pts.length; i++) { const [ax, az] = pts[(i || pts.length) - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * k, z - az - dz * k); if (d < far) { far = d; at = i - 1 + k; } } return [far, at]; };

// ---- the sheet ----
const keep = process.env.GIGA_KEEP, had = keep && existsSync(keep) ? deserialize(readFileSync(keep)) : null;
const sheet = had ? new Int16Array(had.sheet) : new Int16Array(w * h * LAYERS);
const seeds = A.STATES.flatMap((s, i) => s.at.map(([x, z]) => [x, z, i]));
if (!had) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const x = x0 + i * cell, z = z0 + j * cell, o = (j * w + i) * LAYERS;
  sheet[o] = clamp(toLine(A.COAST, x, z, true)[0] * (within(A.COAST, x, z) ? 1 : -1), -320, 320) * 100;
  let lake = -320, which = 0;
  A.LAKES.forEach((l, n) => { const d = toLine(l.ring, x, z, true)[0] * (within(l.ring, x, z) ? 1 : -1); if (d > lake) { lake = d; which = n + 1; } });
  sheet[o + 1] = lake * 100;
  // the plains climb westward to the foot of the Rockies
  let base = 40 + 190 * step(60, -500, x) + 60 * step(-900, -1250, x) + 1250 * clamp((-1250 - x) / 640, 0, 1) ** 1.4 * step(1150, 800, z) * step(-2990, -2900, x), amp = 0;
  if (z > 700 && x > -1300) base *= mix(1, 0.3, step(700, 950, z));
  if (x < -2450) base = Math.min(base, mix(60, 1300, step(-2900, -2700, x)));
  for (const [px, pz, rx, rz, y] of A.PLATEAUS) base = Math.max(base, y * step(1.25, 0.55, Math.hypot((x - px) / rx, (z - pz) / rz)));
  // California's long valley, between its two ranges
  const valley = toLine([[-2935, 250], [-2915, 420], [-2850, 590], [-2790, 740]], x, z)[0];
  for (const r of A.RANGES) {
    const [d] = toLine(r.pts, x, z), k = step(r.w * 1.35, r.w * 0.3, d);
    if (k) { base = Math.max(base, mix(base, r.base, k)); amp = Math.max(amp, r.amp * k); }
  }
  if (x > -2720 && x < -2120 && z > -200 && z < 1000) amp = Math.max(amp, 520 * step(0.15, 0.6, Math.abs(noise(x / 60, z / 130, 90)) * 1.6) * step(-2720, -2640, x) * step(-2120, -2200, x));
  if (valley < 34) { const k = step(34, 20, valley); base = mix(base, 45, k); amp *= 1 - k; }
  for (const c of A.CITIES) { const d = Math.hypot(x - c.x, z - c.z), k = step(c.r * 1.7, c.r * 0.8, d); if (k) { amp *= 1 - k * (c.kind === 'hills' ? 0.82 : 0.97); sheet[o + 6] = Math.max(sheet[o + 6], 1000 * step(c.r * 1.25, c.r * 0.6, d) * (c.kind === 'hills' ? 0.45 : 1)); } }
  const nyc = Math.max(Math.abs(x), Math.abs(z - 4)); if (nyc < 100) { const k = step(100, 66, nyc); amp *= 1 - k; base = mix(base, 22, k); }
  sheet[o + 2] = base; sheet[o + 3] = amp;
  const coastWest = step(-2870, -2930, x) * step(330, 60, z), east = step(-1850, -1250, x);
  sheet[o + 4] = 1000 * clamp(mix(0.26 + 0.1 * step(200, -400, z), 0.72, east) + coastWest * 0.55 - 0.13 * step(500, 900, z) * step(-2000, -2400, x) + 0.16 * step(-2880, -2960, x) + amp / 4200 + noise(x / 160, z / 160, 91) * 0.07, 0.03, 0.98);
  let best = 1e12, state = 0;
  for (const [sx, sz, n] of seeds) { const d = (x - sx) ** 2 + (z - sz) ** 2; if (d < best) { best = d; state = n; } }
  sheet[o + 5] = state; sheet[o + 7] = lake > -20 ? which : 0;
}
say('land sheet', w, 'by', h);

// ---- rivers: finer lines, each running down all the way ----
const rough = new Land(sheet, { peaks: A.PEAKS, lakes: A.LAKES });
const rivers = A.RIVERS.map((r) => {
  const pts = curve(r.pts, 6), y = [];
  let low = 1e9;
  for (const [x, z] of pts) { const i = clamp(Math.round((x - x0) / cell), 0, w - 1), j = clamp(Math.round((z - z0) / cell), 0, h - 1), o = (j * w + i) * LAYERS; low = Math.min(low, Math.max(0, sheet[o] <= 0 ? 0 : sheet[o + 2] * step(0, 60, sheet[o] / 100) * 0.92 - 4)); y.push(+low.toFixed(1)); }
  return { name: r.name, w: r.w, pts: pts.map((p) => p.map((v) => +v.toFixed(2))), y };
});
let land = new Land(sheet, { rivers, peaks: A.PEAKS, lakes: A.LAKES });

// a smooth line through points, a point every `gap` kilometres
function curve(pts, gap) {
  const res = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 2] || pts[i - 1], a = pts[i - 1], b = pts[i], q = pts[i + 1] || b, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
    for (let k = 1; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; res.push([0, 1].map((m) => 0.5 * (2 * a[m] + (b[m] - p[m]) * t + (2 * p[m] - 5 * a[m] + 4 * b[m] - q[m]) * t2 + (3 * a[m] - p[m] - 3 * b[m] + q[m]) * t3))); }
  }
  return res;
}

// ---- interstates: the cheapest way over the ground, city to city ----
const G = 4, gw = w, gh = h, cost = new Float32Array(gw * gh), high = new Float32Array(gw * gh), spot = {};
for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
  land.at((x0 + i * G) * 1000, (z0 + j * G) * 1000, spot);
  const o = j * gw + i; high[o] = spot.y;
  cost[o] = spot.sea < -6 ? 60 : spot.water != null ? (spot.lake ? 40 : 7) : 1 + spot.amp / 900;
  const x = x0 + i * G, z = z0 + j * G; if (x > -60 && x < 59 && z > -54 && z < 64) cost[o] = 200;       // New York City has its own
}
say('ground read');
const DIRS = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.max(Math.abs(a), Math.abs(b)) === 1 || Math.abs(a * b) === 2) DIRS.push([a, b, Math.hypot(a, b)]);
const used = new Uint8Array(gw * gh);
function route(from, to) {
  const s = [Math.round((from[0] - x0) / G), Math.round((from[1] - z0) / G)], e = [Math.round((to[0] - x0) / G), Math.round((to[1] - z0) / G)];
  const best = new Map(), came = new Map(), heap = [], push = (f, k) => { let i = heap.length; heap.push([f, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (heap[c + 1] && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
  const goal = e[1] * gw + e[0], start = s[1] * gw + s[0]; best.set(start, 0); push(0, start);
  while (heap.length) {
    const [, k] = pop(); if (k === goal) break;
    const i = k % gw, j = (k - i) / gw, g = best.get(k);
    for (const [a, b, l] of DIRS) {
      const n = i + a, m = j + b; if (n < 1 || m < 1 || n >= gw - 1 || m >= gh - 1) continue;
      const q = m * gw + n, c = g + l * (cost[q] + cost[k]) / 2 * (used[q] ? 0.72 : 1) + Math.abs(high[q] - high[k]) / 55;
      if (c < (best.get(q) ?? 1e9)) { best.set(q, c); came.set(q, k); push(c + Math.hypot(n - e[0], m - e[1]) * 0.72, q); }
    }
  }
  const path = []; for (let k = goal; k != null; k = came.get(k)) path.push([x0 + (k % gw) * G, z0 + Math.floor(k / gw) * G]);
  path.reverse(); path[0] = from; path[path.length - 1] = to;
  for (const [x, z] of path) used[Math.round((z - z0) / G) * gw + Math.round((x - x0) / G)] = 1;
  return path;
}
const cityOf = (n) => { const [name, st] = n.split('|'), c = A.CITIES.find((k) => k.name === name && (!st || k.state === st)); if (!c) throw new Error('no city ' + n); return c; };
const find = (n) => { if (Array.isArray(n)) return n; if (n[0] === '*') return A.GATES[n]; const c = cityOf(n); return [c.x + c.r * 0.14, c.z - c.r * 0.1]; };
// a stair of grid steps, eased into sweeping bends
const ease = (pts, times) => { for (let n = 0; n < times; n++) { const q = pts.map((p) => [...p]); for (let i = 1; i < pts.length - 1; i++) for (const m of [0, 1]) q[i][m] = (pts[i - 1][m] + 2 * pts[i][m] + pts[i + 1][m]) / 4; pts = q; } return pts; };
const roads = [];
if (!had) for (const [name, ...stops] of A.INTERSTATES) for (let i = 1; i < stops.length; i++) roads.push({ name, kind: 0, ends: [stops[i - 1], stops[i]], pts: curve(ease(route(find(stops[i - 1]), find(stops[i])), 3), 1.6) });
say('interstates', roads.length, Math.round(roads.reduce((s, r) => s + r.pts.length * 1.6, 0)), 'km');

// ---- towns: along the interstates first, then wherever there is room ----
const FIRST = ['Ash', 'Mill', 'Cedar', 'Oak', 'Fair', 'Spring', 'Clear', 'Green', 'Stone', 'Rock', 'Harris', 'Clay', 'Maple', 'Black', 'White', 'Red', 'Elm', 'Pine', 'Lake', 'River', 'Marsh', 'Hart', 'Wood', 'Glen', 'Brook', 'Win', 'Lynn', 'Ham', 'North', 'West', 'East', 'South', 'Kings', 'Queens', 'Bell', 'Carl', 'Dun', 'Hudson', 'Wolf', 'Bear', 'Eagle', 'Fox', 'Deer', 'Silver', 'Iron', 'Copper', 'Salt', 'Union', 'Liberty', 'Mason', 'Taylor', 'Parker', 'Walker', 'Porter', 'Lang', 'Holl', 'Brad', 'Craw', 'Wake', 'Shel'];
const LAST = ['ford', 'ton', 'ville', 'field', 'burg', 'wood', 'dale', 'view', 'port', 'land', ' Creek', ' Falls', ' Springs', ' Hill', ' Grove', ' City', ' Junction', ' Ridge', ' Valley', 'bury', 'mont', ' Station', ' Mills', ' Corners', ' Lake', ' Bluff'];
const WEST = ['San Alto', 'Las Palmas', 'El Mirador', 'Rio Seco', 'Santa Lucia', 'Agua Fria', 'Mesa Roja', 'Los Robles', 'Casa Blanca', 'Sierra Vista', 'Piedra', 'Encino', 'Laguna Seca', 'Oro Valley', 'Buena Vista', 'Palo Verde', 'Santa Ines', 'San Marcial', 'Campo Verde', 'Dos Rios', 'Alameda', 'Arroyo Grande', 'Mariposa', 'Paloma', 'Tierra Alta'];
const towns = [], room = new Map(), said = new Map();
const crowded = (x, z, r) => { for (let i = Math.floor((x - r) / 20); i <= Math.floor((x + r) / 20); i++) for (let j = Math.floor((z - r) / 20); j <= Math.floor((z + r) / 20); j++) for (const t of room.get(i * 1000 + j) || []) if (Math.hypot(t.x - x, t.z - z) < r) return true; return false; };
function settle(x, z, gap, big) {
  if (x > -68 && x < 66 && z > -62 && z < 72) return;
  land.at(x * 1000, z * 1000, spot);
  if (spot.water != null || spot.sea < 0.8 || spot.y < 2.5 || spot.y > 3100 || crowded(x, z, gap)) return;
  for (const c of A.CITIES) if (Math.hypot(c.x - x, c.z - z) < c.r * 1.05 + 2) return;
  const n = towns.length, state = land.state(x * 1000, z * 1000), spanish = z > 380 && x < -1500 && chance(n, 3, 5) < 0.5;
  let name = spanish ? WEST[Math.floor(chance(n, 1, 6) * WEST.length)] : FIRST[Math.floor(chance(n, 1, 7) * FIRST.length)] + LAST[Math.floor(chance(n, 2, 8) * LAST.length)];
  if (name === 'Lake Lake') name = 'Long Lake';
  const times = (said.get(name + state) || 0) + 1; said.set(name + state, times);
  if (times > 1) name = ['', '', 'North ', 'South ', 'New ', 'Old ', 'Upper '][times] + name || `${name} ${times}`;
  name = name.replace(/^(North|South) \1 /, '$1 ');
  // thousands of people, most places small
  const pop = +(big * (0.25 + 9 * chance(n, 4, 9) ** 5 * 5)).toFixed(2), t = { name, x: +x.toFixed(2), z: +z.toFixed(2), pop, state };
  towns.push(t); const k = Math.floor(x / 20) * 1000 + Math.floor(z / 20); if (!room.has(k)) room.set(k, []); room.get(k).push(t);
}
for (const r of roads) for (let i = 6; i < r.pts.length - 4; i += 9) { const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], l = Math.hypot(bx - ax, bz - az) || 1, side = (i / 9) % 2 ? 1 : -1, off = 1.3 + chance(i, 1, 10) * 1.4; settle(bx - (bz - az) / l * off * side, bz + (bx - ax) / l * off * side, 9, 1.4); }
const along = towns.length;
if (!had) for (let j = 0; j < h * cell / 15; j++) for (let i = 0; i < w * cell / 15; i++) {
  const x = x0 + (i + 0.15 + 0.7 * chance(i, j, 14)) * 15, z = z0 + (j + 0.15 + 0.7 * chance(i, j, 15)) * 15;
  land.at(x * 1000, z * 1000, spot);
  if (spot.sea < 1) continue;
  const like = (0.06 + 0.72 * step(0.25, 0.6, spot.wet)) * step(1500, 200, spot.amp) * (z < -480 ? 0.25 : 1) + (spot.sea < 6 ? 0.3 : 0);
  if (chance(i, j, 16) < like) settle(x, z, 9.5, 0.8);
}
say('towns', towns.length, along, 'of them by an interstate');

// ---- highways between neighbours ----
const nodes = [...A.CITIES.map((c) => ({ ...c, city: true })), ...towns, ...Object.values(A.GATES).map(([x, z]) => ({ x, z, gate: true }))], grid = new Map();
for (const n of nodes) { const k = Math.floor(n.x / 40) * 1000 + Math.floor(n.z / 40); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); }
const about = (x, z, r) => { const l = []; for (let i = Math.floor((x - r) / 40); i <= Math.floor((x + r) / 40); i++) for (let j = Math.floor((z - r) / 40); j <= Math.floor((z + r) / 40); j++) l.push(...(grid.get(i * 1000 + j) || [])); return l; };
nodes.forEach((n, i) => { n.i = i; });
let laid = 0, wetOnes = 0;
if (!had) for (const a of nodes) for (const b of about(a.x, a.z, 70)) {
  if (b.i <= a.i) continue;
  const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 70) continue;
  // neighbours: nobody lies nearer to both
  if (about((a.x + b.x) / 2, (a.z + b.z) / 2, d).some((c) => c !== a && c !== b && Math.max(Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) < d * 0.94)) continue;
  const [pts, sunk] = wind([a.x, a.z], [b.x, b.z]);
  if (sunk > 5) { wetOnes++; continue; }
  roads.push({ name: `${['US', 'SR', 'County Road'][a.city || b.city ? 0 : a.pop + b.pop > 6 ? 1 : 2]} ${2 + Math.floor(chance(a.i, b.i, 18) * 398)}`, kind: a.city || b.city || a.pop + b.pop > 9 ? 1 : 2, nodes: [a, b], pts: curve(ease(pts, 1), 1.1) });
  laid++;
}
// a road over the land, bent at the middle, over and over, to whichever way is easiest;
// and how many kilometres of it lie in water
function wind(from, to) {
  let pts = [from, to], sunk = 0;
  for (let n = 0; n < 4; n++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, ya = land.height(p[0] * 1000, p[1] * 1000), yb = land.height(q[0] * 1000, q[1] * 1000);
      let best = [mx, mz], least = 1e9;
      if (l > 1.2) for (const k of [0, -0.07, 0.07, -0.15, 0.15]) { const x = mx - (q[1] - p[1]) * k, z = mz + (q[0] - p[0]) * k; land.at(x * 1000, z * 1000, spot); const c = Math.abs(k) * 2 + Math.abs(spot.y - ya) / 60 + Math.abs(spot.y - yb) / 60 + (spot.water != null ? 8 : 0) + chance(Math.round(x * 9), Math.round(z * 9), 17) * 0.25; if (c < least) { least = c; best = [x, z]; } }
      if (land.at(best[0] * 1000, best[1] * 1000, spot).water != null) sunk += l / 2;
      next.push(best, q);
    }
    pts = next;
    if (sunk > 9) break; if (n < 3) sunk = 0;
  }
  return [pts, sunk];
}
say('highways', laid, 'left out for water', wetOnes);
if (had) { towns.push(...had.towns); const city = new Map(A.CITIES.map((c) => [c.name + c.state, c])); roads.push(...had.roads.map((r) => (r.nodes ? { ...r, nodes: r.nodes.map((n) => (n.city ? city.get(n.name + n.state) && { ...n } : n)) } : r))); } else if (keep) writeFileSync(keep, serialize({ sheet: sheet.buffer.slice(0), towns, roads }));

// ---- the states drawn by hand, laid over what the atlas had there ----
let cities = A.CITIES, lakes = A.LAKES, more = {};
drawn([GA, FL]);
function drawn(list) {
  const help = { step, mix, clamp, noise, toLine }, idOf = (id) => A.STATES.findIndex((s) => s.id === id);
  const states = list.map((S) => { const inside = (x, z) => toLine(S.OUTLINE, x, z, true)[0] * (within(S.OUTLINE, x, z) ? 1 : -1); return { S, me: idOf(S.ID), box: S.BOX, inside, all: [...S.CITIES, ...S.TOWNS, ...S.HAMLETS], taken: [] }; }), ids = new Set(list.map((S) => S.ID));
  const inAny = (x, z) => Math.max(...states.map((q) => q.inside(x, z))), boxed = (x, z, more = 0) => states.some(({ box }) => x > box[0] - more && z > box[1] - more && x < box[2] + more && z < box[3] + more);
  // where the ground that is read from (x, z) really is
  const undo = (f, x, z) => { const q = [0, 0]; let u = x, v = z; for (let n = 0; n < 24; n++) { f(u, v, q); u += (x - q[0] - u) * 0.5; v += (z - q[1] - v) * 0.5; } return [u, v]; };
  const slow = (u, v, q) => { q[0] = noise(u / 46, v / 46, 1) * 10 + noise(u / 11, v / 11, 2) * 3.2; q[1] = noise(u / 46, v / 46, 5) * 10 + noise(u / 11, v / 11, 6) * 3.2; };
  const stray = (u, v, q) => { q[0] = noise(u / 30, v / 30, 51) * 6; q[1] = noise(u / 30, v / 30, 52) * 6; }, elsewhere = (x, z, me) => { let best = 1e12, state = 0; for (const [px, pz, n] of seeds) { const d = (x - px) ** 2 + (z - pz) ** 2; if (n !== me && d < best) { best = d; state = n; } } return state; };
  for (const { S } of states) for (const l of S.LAKES || []) { const i = lakes.findIndex((q) => q.name === l.name); lakes = i < 0 ? [...lakes, l] : lakes.map((q, k) => (k === i ? l : q)); }

  for (const { S, me, box, inside, all } of states) {
    let cells = 0;
    // its own shore in place of the atlas's
    const ends = S.SHORE && [S.SHORE[0], S.SHORE.at(-1)].map((p) => A.COAST.reduce((best, q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < best[0] && (p === S.SHORE[0] ? q[1] < p[1] - 8 : q[0] < p[0] - 8) ? [d, i] : best; }, [1e9, 0])[1]);
    const coast = S.SHORE && [...A.COAST.slice(0, ends[0] + 1), ...S.SHORE, ...A.COAST.slice(ends[1])], rings = S.SHORE && [coast, ...(S.SHORES || [])];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const sx = x0 + i * cell, sz = z0 + j * cell; if (sx < box[0] || sx > box[2] || sz < box[1] || sz > box[3]) continue;
      const o = (j * w + i) * LAYERS, [bx, bz] = undo(stray, sx, sz), mine = inside(bx, bz) > 0;
      if (mine) sheet[o + 5] = me; else if (sheet[o + 5] === me) sheet[o + 5] = elsewhere(sx, sz, me);
      const [x, z] = undo(slow, sx, sz);
      if (S.sea) sheet[o] = S.sea(help, x, z, sheet[o]);
      if (rings) { const d = Math.min(...rings.map((r) => toLine(r, x, z, true)[0])), land = rings.reduce((v, r) => v !== within(r, x, z), false); sheet[o] = mix(sheet[o], clamp(d * (land ? 1 : -1), -320, 320) * 100, x > -540 ? step(900, 916, z) : 1); }
      if (S.LAKES) { let best = -320, which = 0; lakes.forEach((l, n) => { const d = toLine(l.ring, x, z, true)[0] * (within(l.ring, x, z) ? 1 : -1); if (d > best) { best = d; which = n + 1; } }); sheet[o + 1] = best * 100; sheet[o + 7] = best > -20 ? which : 0; }
      const k = step(-12, 6, inside(x, z)) * (S.fade ? S.fade(help, x, z) : 1); if (!k) continue; cells++;
      const ground = S.relief(help, x, z, Math.max(0, sheet[o] / 100)); let { base, amp } = ground, flat = 0, near = 0;
      for (const c of all) { const d = Math.hypot(x - c.x, z - c.z); if (c.r) { const g = step(c.r * 1.7, c.r * 0.8, d); if (amp > 0) amp *= 1 - g * 0.97; flat = Math.max(flat, (c.r > 15 ? 720 : 900) * step(c.r * 1.25, c.r * 0.6, d)); } else if (amp > 90 && d < 9) near = Math.max(near, step(8.5, 3, d)); }
      amp *= 1 - near * 0.93; flat = Math.max(flat, near * 500);
      const wet = 1000 * clamp(ground.wet, 0, 0.98);
      sheet[o + 2] = mix(sheet[o + 2], base, k); sheet[o + 3] = mix(sheet[o + 3], amp, k); sheet[o + 4] = mix(sheet[o + 4], wet, k); sheet[o + 6] = mix(sheet[o + 6], flat, k);
    }
    // rivers go exactly where they are drawn, so that a town on a bluff is on it
    const own = S.RIVERS.map((r) => {
      const fine = []; for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i - 2] || r.pts[i - 1], a = r.pts[i - 1], b = r.pts[i], q = r.pts[i + 1] || b, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; fine.push([...[0, 1].map((m) => 0.5 * (2 * a[m] + (b[m] - p[m]) * t + (2 * p[m] - 5 * a[m] + 4 * b[m] - q[m]) * t2 + (3 * a[m] - p[m] - 3 * b[m] + q[m]) * t3)), a[2] && b[2] ? mix(a[2], b[2], t) : k === 0 ? a[2] : k === n ? b[2] : 0, a[3] && b[3] ? mix(a[3], b[3], t) : 0]); } }
      const bed = ([x, z]) => { const i = clamp(Math.round((x - x0) / cell), 0, w - 1), j = clamp(Math.round((z - z0) / cell), 0, h - 1), o = (j * w + i) * LAYERS; return sheet[o] <= 0 ? 0 : Math.max(0, sheet[o + 2] * step(0, 60, sheet[o] / 100) * 0.94 - 3); };
      let low = 1e9; const y = fine.map((p) => (low = Math.min(low, bed(p))));
      // a reservoir stands level behind its dam
      for (let i = 0; i < fine.length;) { if (!fine[i][2]) { i++; continue; } let e = i; while (e + 1 < fine.length && fine[e + 1][2]) e++; const top = y[e] + (y[i] - y[e]) * 0.4 + (S.DAMS ?? 3); for (let k = i; k <= e; k++) y[k] = Math.min(top, i ? y[i - 1] : top); i = e + 1; }
      const q = [0, 0]; return { name: r.name.replace(/ South$/, ''), w: r.w[1], from: r.w[0], lake: fine.some((p) => p[2]) ? fine.map((p) => +(p[2] / 1000).toFixed(3)) : undefined, wide: fine.some((p) => p[3]) ? fine.map((p) => +(p[3] / 1000).toFixed(3)) : undefined, bank: S.BANK, pts: fine.map(([x, z]) => { meander(x, z, q); return [+(x + q[0]).toFixed(3), +(z + q[1]).toFixed(3)]; }), y: y.map((v) => +v.toFixed(1)), key: r.name };
    });
    for (const n of own.map((r) => r.key)) { const i = rivers.findIndex((r) => (r.key || r.name) === n); if (i >= 0) rivers.splice(i, 1); }
    rivers.push(...own);
    say(S.ID, 'ground', cells, 'cells');
  }
  land = new Land(sheet, { rivers, peaks: A.PEAKS, lakes });
  const swamps = states.flatMap(({ S }) => S.SWAMPS.map(([x, z, r, level]) => [x, z, r, level ?? +(land.at(x * 1000, z * 1000, {}).y + 0.2).toFixed(1)]));
  const glades = states.map(({ S }) => S.GLADES).find(Boolean) || null, fine = (pts) => pts.map((p) => p.map((v) => +v.toFixed(3)));
  more = { isles: states.flatMap(({ S }) => S.ISLES), swamps, domes: states.flatMap(({ S }) => S.DOMES.map((d) => d.slice(0, 4))), shores: states.flatMap(({ S }) => (S.SHORE ? [{ pts: fine(S.SHORE) }, ...(S.SHORES || []).map((r) => ({ pts: fine(r), closed: true }))] : [])), glades: glades && { ...glades, ring: fine(glades.ring) } };
  land = new Land(sheet, { rivers, peaks: A.PEAKS, lakes, ...more });

  // ---- who stays, and who lives there now ----
  const gone = new Set(), dry = (x, z) => { land.at(x * 1000, z * 1000, spot); return spot.water == null && spot.y > 1.5 && !spot.marsh && !spot.grove; }, places = states.flatMap((q) => q.all);
  for (const t of towns) { const q = states.find((v) => v.me === t.state); if (inAny(t.x, t.z) > -1.5 || (boxed(t.x, t.z, -5) && (!dry(t.x, t.z) || places.some((c) => Math.hypot(c.x - t.x, c.z - t.z) < (c.r || 3) + 4)))) gone.add(t); else if (q) { const n = land.state(t.x * 1000, t.z * 1000); t.state = n === q.me ? elsewhere(t.x, t.z, q.me) : n; } }
  cities = [...A.CITIES.filter((c) => !ids.has(c.state)), ...list.flatMap((S) => S.CITIES)];
  const kept = roads.filter((r) => (r.kind ? !r.nodes.some((n) => gone.has(n) || (n.city && ids.has(n.state))) && !r.pts.some(([x, z]) => inAny(x, z) > 0) : !r.ends.some((n) => typeof n === 'string' && n[0] !== '*' && ids.has(cityOf(n).state))));
  const left = towns.filter((t) => !gone.has(t)); towns.length = 0; towns.push(...left);
  for (const q of states) {
    const { S, me, taken } = q, place = (t, small) => {
      // the river came through the middle: up onto the nearest bank
      const firm = (x, z) => [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => dry(x + a, z + b)); if (!small && t.sort !== 'b' && !firm(t.x, t.z)) { let to = null; for (let r = 0.4; r < 6 && !to; r += 0.4) for (let a = 0; a < 16 && !to; a++) if (firm(t.x + Math.cos(a / 8 * Math.PI) * r, t.z + Math.sin(a / 8 * Math.PI) * r)) to = [t.x + Math.cos(a / 8 * Math.PI) * (r + 0.4), t.z + Math.sin(a / 8 * Math.PI) * (r + 0.4)]; if (to) { say('  moved off the water:', t.name, Math.hypot(to[0] - t.x, to[1] - t.z).toFixed(1), 'km'); [t.x, t.z] = to; } else say('  under water:', t.name); } else if (t.sort === 'b' && !dry(t.x, t.z)) say('  under water:', t.name);
      const r = (p) => p.r || Math.min(2.7, 0.3 + 0.46 * Math.sqrt(p.pop)); if (small && ([...taken, ...S.CITIES].some((c) => Math.hypot(c.x - t.x, c.z - t.z) < r(c) + r(t) + 1.6) || !dry(t.x, t.z))) return; taken.push({ ...t, state: me }); };
    for (const c of S.CITIES) if (!dry(c.x, c.z)) say('  under water:', c.name);
    S.TOWNS.forEach((t) => place(t)); S.HAMLETS.forEach((t) => place(t, true)); q.byName = new Map([...S.CITIES, ...taken].map((t) => [t.name, t]));
  }

  // ---- which way each town faces: along the first numbered road through it ----
  const legs = [], pairs = new Set(), key = (a, b) => [a, b].map((t) => `${t.name}/${t.state}`).sort().join('|'), ours = states.flatMap((q) => [...q.S.CITIES, ...q.taken]), own = new Set(ours);
  const node = (q, n) => { if (!n.includes('|')) return q.byName.get(n); const [name, st] = n.split('|'), other = states.find((v) => v.S.ID === st); return other ? other.byName.get(name) : A.CITIES.find((c) => c.name === name && c.state === st); };
  for (const q of states) for (const [name, ...stops] of q.S.HIGHWAYS) for (let i = 1; i < stops.length; i++) { const a = node(q, stops[i - 1]), b = node(q, stops[i]); if (!a || !b) throw new Error(`${name}: ${stops[i - 1]} ${stops[i]}`); if (pairs.has(key(a, b))) continue; pairs.add(key(a, b)); legs.push({ name, a, b, kind: name.startsWith('US') || a.pop + b.pop > 24 ? 1 : 2 }); }
  // the country roads between them, and over the border: neighbours that nobody lies between
  const others = left.filter((t) => boxed(t.x, t.z, 35)).concat(A.CITIES.filter((c) => !ids.has(c.state) && boxed(c.x, c.z, 60))), nodes2 = [...ours, ...others], has = new Set(kept.filter((r) => r.kind).map((r) => key(...r.nodes)));
  nodes2.forEach((a, i) => nodes2.forEach((b, j) => {
    const d = Math.hypot(a.x - b.x, a.z - b.z); if (j <= i || d > 60 || pairs.has(key(a, b)) || has.has(key(a, b))) return; const ia = inAny(a.x, a.z), ib = inAny(b.x, b.z); if (ia < 0 && ib < 0 && !legs.some((l) => l.a === a || l.b === b) && Math.min(-ia, -ib) > 40) return;
    if (nodes2.some((c) => c !== a && c !== b && Math.max(Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) < d * 0.94)) return;
    const many = Math.floor(chance(i, j, 19) * 1e6); pairs.add(key(a, b)); legs.push({ name: COUNTRY[many % COUNTRY.length] + [' Rd', ' Church Rd', ' Mill Rd', ' Ferry Rd', ' Bridge Rd', ' Creek Rd', ' Springs Rd', ' Rd', ' Chapel Rd', ' Crossing Rd'][Math.floor(many / 97) % 10], a, b, kind: 2 });
  }));
  const taken = states.flatMap((q) => q.taken);
  for (const t of taken) { const l = legs.filter((q) => q.a === t || q.b === t), one = l[0] && (l[0].a === t ? l[0].b : l[0].a), two = l.slice(1).map((q) => (q.a === t ? q.b : q.a)).sort((p, q) => { const f = (n) => one ? ((n.x - t.x) * (one.x - t.x) + (n.z - t.z) * (one.z - t.z)) / Math.hypot(n.x - t.x, n.z - t.z) / Math.hypot(one.x - t.x, one.z - t.z) : 0; return f(p) - f(q); })[0]; const dx = (one?.x ?? t.x + 1) - (two?.x ?? t.x), dz = (one?.z ?? t.z) - (two?.z ?? t.z); t.turn = +(((Math.atan2(dz, dx) + Math.PI * 1.5) % Math.PI) - Math.PI / 2).toFixed(4); }
  // roads come in along a main street, not across the blocks: each ends at the last corner of one
  const doors = new Map();
  for (const q of states) {
    const plan = new Towns({ states: A.STATES, cities: q.S.CITIES, towns: q.taken.map((t) => [t.name, t.x, t.z, t.pop, t.state, t.sort, t.turn]), roads: [] }, land, null);
    for (const p of plan.places) {
      const found = [], walk = (di, dj, i0, j0) => { let i = i0, j = j0, last = null; for (let n = 0; n < 260; n++) { const c = plan.corner(p, i, j); if (!c.inside) break; last = c; if (p.city && c.d > p.core * 1.5 && c.t > 0.62) break; i += di; j += dj; } return last && Math.hypot(last.x - p.x, last.z - p.z) > (p.city ? 600 : 60) ? found.push({ x: last.x / 1000, z: last.z / 1000, dx: (di * p.cos * p.bu - dj * p.sin * p.bv), dz: (di * p.sin * p.bu + dj * p.cos * p.bv), used: 0 }) : 0; };
      const rows = p.kind === 'ward' ? [0, 8, 16] : p.city ? [0, 6, -6, 12, -12] : [0], cols = p.kind === 'ward' ? [2, -5, 9] : p.city ? [0, 4, -4, 8, -8] : [0];
      for (const j of rows) { walk(1, 0, 0, j); walk(-1, 0, 0, j); } for (const i of cols) { walk(0, 1, i, 0); walk(0, -1, i, 0); }
      doors.set(q.byName.get(p.name), found);
    }
  }
  const door = (t, to) => { const l = own.has(t) && doors.get(t); if (!l || !l.length) return [t.x, t.z]; let best = null, most = -9; const dx = to.x - t.x, dz = to.z - t.z, d = Math.hypot(dx, dz); for (const q of l) { const f = (dx * q.dx + dz * q.dz) / d / Math.hypot(q.dx, q.dz) - q.used * 0.55 - Math.hypot(q.x - to.x, q.z - to.z) / d * 0.35; if (f > most) { most = f; best = q; } } best.used++; return [+best.x.toFixed(4), +best.z.toFixed(4), best]; };
  let sunk1 = 0;
  const mine = []; for (const { name, a, b, kind } of legs) {
    const from = door(a, b), to = door(b, a), [pts, sunk] = wind(from.slice(0, 2), to.slice(0, 2)); if (sunk > 5 && kind === 2 && !/^(US|SR)/.test(name)) { sunk1++; continue; }
    // straight out of town for the first stretch
    // and what the route did there before is dropped, or the road would run out, turn round and come back
    const body = ease(pts, 1), rest = body.slice(1, -1), lead = (d, far) => {
      if (!d) return []; const l = Math.hypot(d.dx, d.dz), ux = d.dx / l, uz = d.dz / l, L = [d.x + ux * 0.45, d.z + uz * 0.45], on = (q) => ((q[0] - L[0]) * ux + (q[1] - L[1]) * uz) / (Math.hypot(q[0] - L[0], q[1] - L[1]) || 1);
      while (rest.length && Math.hypot(rest[0][0] - d.x, rest[0][1] - d.z) < 3 && (Math.hypot(rest[0][0] - d.x, rest[0][1] - d.z) < 0.8 || on(rest[0]) < 0.35)) rest.shift();
      const q = rest[0] || far; if (on(q) > 0.2) return [L];
      const s = (q[0] - L[0]) * -uz + (q[1] - L[1]) * ux > 0 ? 1 : -1; return [L, [L[0] + ux * 0.22 - uz * s * 0.42, L[1] + uz * 0.22 + ux * s * 0.42]]; };
    const one = lead(from[2], body.at(-1)); rest.reverse(); const two = lead(to[2], one.at(-1) || body[0]).reverse(); rest.reverse();
    mine.push({ name, kind, pts: curve([body[0], ...one, ...rest, ...two, body.at(-1)], 0.9) });
  }
  say(ours.length - taken.length, 'cities,', taken.length, 'towns,', mine.length, 'roads,', sunk1, 'left out for water;', gone.size, 'invented towns gone');

  // ---- their interstates ----
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = x0 + i * G, z = z0 + j * G; if (!boxed(x, z, 90)) continue; land.at(x * 1000, z * 1000, spot); const o = j * gw + i; high[o] = spot.y; cost[o] = spot.sea < -6 ? 60 : spot.water != null ? (spot.lake ? 40 : 5) : spot.marsh ? 5 : 1 + spot.amp / 700; for (const t of taken) if (Math.hypot(t.x - x, t.z - z) < 3.2) cost[o] += 5; }
  used.fill(0); const big = [];
  for (const q of states) {
    const { S } = q, O = S.CITIES[0], named = (s) => typeof s === 'string' && s[0] !== '=';
    const plot = (stops) => {
      const line = []; let last = null;
      stops.forEach((s, i) => {
        let p, hard = false;
        // kilometres from the middle of a city, or a spot of its own
        if (Array.isArray(s)) { hard = true; if (s.length === 3) { const c = s[0] === 'A' ? O : q.byName.get(s[0]); p = [c.x + s[1], c.z + s[2]]; } else p = s; }
        else if (s.includes('|')) { const c = node(q, s); p = own.has(c) ? [c.x + (c.r || 1) * 0.14, c.z - (c.r || 1) * 0.1] : find(s); }
        else { const c = node(q, s), prev = named(stops[i - 1]) ? node(q, stops[i - 1]) : null, next = named(stops[i + 1]) ? node(q, stops[i + 1]) : null, ahead = Array.isArray(stops[i + 1]) && stops[i + 1].length === 2 ? stops[i + 1] : null; const ax = prev?.x ?? last?.[0] ?? c.x, az = prev?.z ?? last?.[1] ?? c.z, bx = next?.x ?? ahead?.[0] ?? c.x, bz = next?.z ?? ahead?.[1] ?? c.z, l = Math.hypot(bx - ax, bz - az) || 1, off = c.r ? c.r * 0.3 : Math.min(2.7, 0.3 + 0.46 * Math.sqrt(c.pop)) + 0.9, side = ((c.x - ax) * (bz - az) - (c.z - az) * (bx - ax)) > 0 ? -1 : 1; p = [c.x + (bz - az) / l * off * side, c.z - (bx - ax) / l * off * side]; }
        if (!last) line.push(p); else if (hard && last.hard) line.push(p); else line.push(...route(last, p).slice(1));
        last = [...p]; last.hard = hard;
      });
      return line;
    };
    const join = (p, name) => { let best = null, far = 1e9; for (const r of [...big, ...kept.filter((q) => !q.kind)]) if (!name || r.name === name) for (const q of r.pts.slice(3, -3)) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) + (q.taken ? 5 : 0); if (d < far) { far = d; best = q; } } best.taken = true; return best; };
    const shared = (S.CONNECTOR || []).map(([x, z]) => [O.x + x, O.z + z]), core = shared.length ? curve(shared, 0.8).map((p) => p.map((v) => +v.toFixed(3))) : [];
    for (const [name, ...stops] of S.INTERSTATES) {
      const cut = stops.indexOf('=');
      if (cut < 0) {
        // where it begins or ends at another, on a mark of that one
        const from = typeof stops[0] === 'string' && stops[0][0] === '=' ? stops.shift().slice(1) : null, to = typeof stops.at(-1) === 'string' && stops.at(-1)[0] === '=' ? stops.pop().slice(1) : null, line = plot(stops);
        if (from) line.unshift(join(line[0], from).slice(0, 2)); if (to) line.push(join(line.at(-1), to).slice(0, 2));
        const long = []; line.forEach((p, i) => { if (i) { const a = line[i - 1], n = Math.floor(Math.hypot(p[0] - a[0], p[1] - a[1]) / 5); if (S.SHORE) for (let k = 1; k < n; k++) long.push([mix(a[0], p[0], k / n), mix(a[1], p[1], k / n)]); } long.push(p); });
        const pts = ease(long, S.SHORE ? 2 : 3); if (S.JOINED?.[name]) pts[0] = join(pts[0], S.JOINED[name]).slice(0, 2);
        big.push({ name, kind: 0, pts: curve(pts, 1.6) }); continue;
      }
      const head = plot(stops.slice(0, cut)), tail = plot(stops.slice(cut + 1)); if (name === 'I-85') head[0] = join([-838, 815], 'I-65').slice(0, 2);
      const one = curve(ease([...head, core[0]], 2), 1.6), two = curve(ease([core.at(-1), ...tail], 2), 1.6);
      if (name === 'I-75') big.push({ name, kind: 0, pts: [...one, ...core.slice(1, -1), ...two] }); else big.push({ name, kind: 0, pts: one }, { name, kind: 0, pts: two });
    }
    if (S.RING) { const ring = S.RING.map(([x, z]) => [O.x + x, O.z + z]), round = curve([...ring.slice(-3), ...ring, ...ring.slice(0, 3)], 1.6), lo = round.findIndex((p) => Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) < 1e-6), hi = round.findLastIndex((p) => Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) < 1e-6); big.push({ name: 'I-285', kind: 0, pts: round.slice(lo, hi + 1) }); }
  }
  // one road over the state line, not two that meet there
  for (const r of [...big]) for (const t of [...big]) if (r !== t && r.name === t.name && big.includes(r) && big.includes(t) && Math.hypot(r.pts.at(-1)[0] - t.pts[0][0], r.pts.at(-1)[1] - t.pts[0][1]) < 0.01) {
    const n = r.pts.length, pts = [...r.pts, ...t.pts.slice(1)], lo = Math.max(1, n - 7), hi = Math.min(pts.length - 1, n + 6);
    for (let k = 0; k < 5; k++) { const was = pts.map((p) => [...p]); for (let i = lo; i < hi; i++) for (const m of [0, 1]) pts[i][m] = (was[i - 1][m] + 2 * was[i][m] + was[i + 1][m]) / 4; }
    t.pts = pts; big.splice(big.indexOf(r), 1); say('  one road over the line:', r.name);
  }
  roads.length = 0; roads.push(...kept, ...big, ...mine);
  towns.push(...taken);
  say('interstates', Math.round(big.reduce((s, r) => s + r.pts.length * 1.6, 0)), 'km');

  // ---- small lakes, where nobody built and no road goes ----
  const ponds = [], ways = new Lines(6); for (const r of roads) for (let i = 1; i < r.pts.length; i++) if (boxed(r.pts[i][0], r.pts[i][1])) ways.add(...r.pts[i - 1], ...r.pts[i], 1.6, 0);
  for (const { S, box, inside, me } of states) if (S.POOLS) for (let i = 0; i < (box[2] - box[0]) / 2.4; i++) for (let j = 0; j < (box[3] - box[1]) / 2.4; j++) {
    const x = box[0] + (i + 0.15 + 0.7 * chance(i, j, 21)) * 2.4, z = box[1] + (j + 0.15 + 0.7 * chance(i, j, 22)) * 2.4; if (inside(x, z) < 2 || chance(i, j, 23) > S.POOLS(x, z, help)) continue;
    const r = 0.11 + 0.62 * chance(i, j, 24) ** 2.2, at = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const s = land.at((x + a * r * 1.3) * 1000, (z + b * r * 1.3) * 1000, {}); return s.water == null && !s.marsh && !s.grove && !s.lake && s.sea > 2 ? s.y : null; }); if (at.some((y) => y == null)) continue;
    const low = Math.min(...at); if (Math.max(...at) - low > 7 || low < 3.6) continue;
    if (cities.some((c) => Math.hypot(c.x - x, c.z - z) < 0.9 + c.pop ** 0.5 * 0.024 + r || (c.centres || []).some((q) => Math.hypot(c.x + q[1] - x, c.z + q[2] - z) < q[3] / 400 + r)) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < Math.min(2.7, 0.3 + 0.46 * Math.sqrt(t.pop)) * 0.8 + r)) continue;
    if ((ways.near(x, z) || []).some((s) => { const k = clamp(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2, 0, 1); return Math.hypot(x - s.ax - s.dx * k, z - s.az - s.dz * k) < r * 1.25 + 0.16; }) || ponds.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + r + 0.5)) continue;
    ponds.push([+x.toFixed(3), +z.toFixed(3), +r.toFixed(3), +(low - 1.1).toFixed(2)]); void me;
  }
  more.ponds = ponds; say(ponds.length, 'small lakes');
}

writeFileSync(join(out, 'land.bin'), Buffer.from(sheet.buffer));
writeFileSync(join(out, 'giga.json'), JSON.stringify({ rivers: rivers.map(({ key, ...r }) => r), peaks: A.PEAKS, lakes, states: A.STATES.map(({ id, name, kind, region }) => ({ id, name, kind, region })), cities, gates: A.GATES, ...more, towns: towns.map((t) => [t.name, t.x, t.z, t.pop, t.state, ...(t.turn != null ? [t.sort || '', t.turn] : [])]),
  roads: roads.map((r) => [r.name, r.kind, r.pts.flatMap(([x, z]) => [Math.round(x * 1000), Math.round(z * 1000)])]) }));
say('written');
