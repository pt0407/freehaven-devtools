// Joins New York City's own streets to the invented country round it: from where
// a big road runs off the edge of the survey, a road on to the nearest highway of
// ours, and to each interstate's end. Writes data/giga/links.json.
//   node tools/giga-links.mjs
// With GIGA_KEEP set (see giga.mjs) New York is as it was: links.json stays, and only the
// country roads that end at the city are moved again in the new giga.json.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { Land } from '../src/giga/land.js';

const quick = !!process.env.GIGA_KEEP, root = join(dirname(fileURLToPath(import.meta.url)), '../..'), S = 4915.2, WIDE = 2.4;
const read = (p) => JSON.parse(readFileSync(join(root, p))), b = readFileSync(join(root, 'data/giga/land.bin')), giga = read('data/giga/giga.json');
const land = new Land(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), giga), real = new Set(read('data/giga/real.json').map((q) => q.join()));
const surveyed = (x, z) => real.has(`${Math.floor(x / S)},${Math.floor(z / S)}`);
// how high the survey says the ground is; its water lies at nothing
const sheets = new Map(), high = (x, z) => {
  const i = Math.floor(x / S), j = Math.floor(z / S), k = `${i}_${j}`;
  if (!sheets.has(k)) { try { const d = gunzipSync(readFileSync(join(root, `data/state/L0/${k}.bin`))), n = d.readUInt16LE(4); sheets.set(k, { n, h: new Int16Array(d.buffer.slice(d.byteOffset + 8, d.byteOffset + 8 + n * n * 2)) }); } catch { sheets.set(k, null); } }
  const s = sheets.get(k); return s ? s.h[Math.round((z / S - j) * (s.n - 1)) * s.n + Math.round((x / S - i) * (s.n - 1))] / 10 : 0;
}, wet = (x, z) => (surveyed(x, z) ? high(x, z) < 0.5 : land.at(x, z, {}).water != null);
// where the city's streets run, by 40 m squares
const laid = new Map(), mark = (x, z, id) => { const k = `${Math.floor(x / 40)},${Math.floor(z / 40)}`; if (!laid.has(k)) laid.set(k, new Set()); laid.get(k).add(id); };

// the ends of the survey's bigger roads, and how many roads meet at each
const ends = new Map();
for (const f of quick ? [] : readdirSync(join(root, 'data/state/roads'))) {
  if (!/^-?\d+_-?\d+\.json$/.test(f) || !real.has(f.slice(0, -5).replace('_', ','))) continue;
  for (const [drive, width, , name, flat] of read(`data/state/roads/${f}`)) {
    if (!drive) continue;
    const p = flat.map((v) => v * WIDE), n = p.length;
    for (let i = 2; i < n; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); for (let d = 0; d <= l; d += 20) mark(p[i - 2] + (p[i] - p[i - 2]) * d / (l || 1), p[i - 1] + (p[i + 1] - p[i - 1]) * d / (l || 1), `${name}|${p[0]}`); }
    for (const [x, z, px, pz] of [[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]]) {
      const k = `${Math.round(x / 3)},${Math.round(z / 3)}`, e = ends.get(k) || { x, z, many: 0, width: 0 };
      e.many++;
      if (width * WIDE > e.width) Object.assign(e, { width: width * WIDE, name, dx: x - px, dz: z - pz });
      ends.set(k, e);
    }
  }
}
// those within reach of the edge that go on toward it
const edge = [];
for (const e of ends.values()) {
  if (e.many !== 1 || e.width < 12) continue;
  const l = Math.hypot(e.dx, e.dz) || 1; let out = null;
  for (let d = 20; d <= 6500; d += 40) if (!surveyed(e.x + e.dx / l * d, e.z + e.dz / l * d)) { out = d; break; }
  if (out == null) continue;
  edge.push({ ...e, dx: e.dx / l, dz: e.dz / l, out, big: /EXPWY|EXPRESSWAY|PKWY|PARKWAY|THRUWAY|TPKE|HWY|THRWY|INTERSTATE|BLVD|AVE/.test(e.name || '') });
}
console.log('open ends at the edge', edge.length);

// a road from an end to a spot: on the way it was going, then across to it; null if it would get wet
const lay = (e, x, z, allow = 0) => {
  const far = Math.hypot(x - e.x, z - e.z), c = [e.x + e.dx * Math.min(far * 0.4, 700), e.z + e.dz * Math.min(far * 0.4, 700)], pts = [], n = Math.max(3, Math.round(far / 35));
  let water = 0, back = 0; const seen = new Set();
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, p = [u * u * e.x + 2 * u * t * c[0] + t * t * x, u * u * e.z + 2 * u * t * c[1] + t * t * z]; pts.push(p); if (wet(...p)) water++; if (Math.hypot(p[0] - e.x, p[1] - e.z) > 90) for (const id of laid.get(`${Math.floor(p[0] / 40)},${Math.floor(p[1] / 40)}`) || []) if (!seen.has(id)) { seen.add(id); back++; } }
  return water > allow || back > 2 ? null : { pts, far, water };
};
// short and dry is best, and off a wide road
const links = [], used = [], cost = ({ e, way }) => way.far + way.water * 35 * 9 - e.width * 90;
const add = (name, kind, pts) => links.push([name, kind, pts.flatMap((p) => p.map(Math.round))]);
for (const [gate, [gx, gz]] of quick ? [] : Object.entries(giga.gates)) {
  const x = gx * 1000, z = gz * 1000, way = giga.roads.find(([, kind, f]) => !kind && (Math.hypot(f[0] - x, f[1] - z) < 60 || Math.hypot(f.at(-2) - x, f.at(-1) - z) < 60));
  const best = edge.map((e) => ({ e, way: [0, 14, 40, 90, 160].reduce((had, wet) => had || lay(e, x, z, wet), null) })).filter((q) => q.way).sort((p, q) => cost(p) - cost(q))[0];
  console.log(gate, way?.[0], best ? `${best.e.name} ${best.e.width.toFixed(0)} m wide, ${(best.way.far / 1000).toFixed(1)} km, ${best.way.water * 35} m of it over water` : 'no dry way');
  if (best) { add(way?.[0] || 'US 1', way ? 0 : 1, best.way.pts); used.push(best.e); }
}
// Round the outside runs a road of its own, crossing each interstate square so that
// it can have a bridge and ramps (giga-exits.mjs). The rest of the city's ends come
// out on to it, and so do the country roads that used to run into an interstate's end.
const curve = (list) => {                    // through every spot given, a point each forty metres
  const p = list.map(([x, z]) => [x * 1000, z * 1000]), out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 40));
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))); }
  }
  return out;
};
const RINGS = [
  ['SR 120', [[20.6, -52.1], [23.5, -52.7], [26.6, -52.9], [30.2, -52.7], [32.6, -51.6], [34.7, -49.9], [36.9, -47.2]], [[30.2, -52.7]]],
  ['SR 110', [[74.6, -7.9], [70, -8.3], [66, -7.7], [62.7, -6.2], [61, -3.4], [60.7, 0.6], [60.2, 4], [58.9, 6.3], [58.3, 8.2], [57.9, 10.8], [57.7, 13.6], [57.6, 16.6], [58, 19], [60.5, 20.6], [63.5, 21.1], [66.59, 21.21]], [[57.9, 10.8]]],
];
// country roads that ran to an interstate's end: [name, the end it lost, where it is cut, where it goes instead]
const TAILS = [
  ['County Road 264', [26, -58], [29.1, -64.9], [[29.5, -62.6], [30.1, -60], [30.4, -57.1], [30.4, -54.9], [30.2, -52.7]]],
  ['County Road 384', [61, 8], [68.8, 9.2], [[66.4, 10.3], [63.5, 11.3], [60.5, 11.3], [57.9, 10.8]]],
  ['US 88', [-22, -20], [-31.2, -7.6], [[-29.9, -10.2]]],
  ['County Road 361', [-22, -20], [-21.4, -25], [[-20.7, -21.8], [-20.3, -18], [-20.9, -13.7], [-22.4, -11.2], [-24.1, -10.8], [-28.3, -10.7], [-29.9, -10.2]]],
  ['County Road 361', [-66, 58], [-70.1, 64.2], [[-68, 62.7], [-66, 62], [-64, 61.9]]],
  ['County Road 295', [-66, 58], [-69.3, 57.4], [[-67, 56.4], [-65.2, 56.2], [-64.4, 57], [-64.3, 58.2], [-64.3, 59.6], [-64, 61.9]]],
  ['County Road 279', [-66, 58], [-61.6, 65], [[-63, 63.4], [-64, 61.9]]],
];
let moved = 0;
for (const [name, [gx, gz], [cx, cz], tail] of TAILS) {
  const r = giga.roads.find(([n, kind, f]) => n === name && kind && (Math.hypot(f[0] - gx * 1000, f[1] - gz * 1000) < 60 || Math.hypot(f.at(-2) - gx * 1000, f.at(-1) - gz * 1000) < 60));
  if (!r) continue;                          // done already
  const f = r[2], pts = Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2] / 1000, f[i * 2 + 1] / 1000]); if (Math.hypot(pts[0][0] - gx, pts[0][1] - gz) < 0.06) pts.reverse();
  const cut = pts.reduce((best, p, i) => (Math.hypot(p[0] - cx, p[1] - cz) < Math.hypot(pts[best][0] - cx, pts[best][1] - cz) ? i : best), 0), keep = pts.slice(0, cut + 1);
  r[2] = [...keep.slice(0, -1).flatMap((p) => p.map((v) => Math.round(v * 1000))), ...curve([keep.at(-1), ...tail]).flatMap((p) => p.map(Math.round))]; moved++;
}
if (moved) writeFileSync(join(root, 'data/giga/giga.json'), JSON.stringify(giga));
if (quick) { console.log('links kept; country roads moved', moved); process.exit(); }
const near = (p, list, d) => list.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < d), hit = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], q = rx * sz - rz * sx; if (!q) return false; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / q, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / q; return t >= 0 && t <= 1 && u >= 0 && u <= 1; }, meet = (p, q) => { for (let i = 4; i < p.length; i += 4) for (let j = 4; j < q.length; j += 4) if (hit(p[i - 4], p[i], q[j - 4], q[j])) return p[i]; return null; };
let n = 0;
for (const [name, spots, joins] of RINGS) {
  const line = curve(spots), wide = links.filter(([, kind]) => !kind).map(([, , f]) => Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2], f[i * 2 + 1]])), over = wide.map((w) => meet(line, w)).filter(Boolean), cuts = joins.map(([x, z]) => [x * 1000, z * 1000]), laidHere = [];
  for (const e of edge.sort((p, q) => q.width - p.width)) {
    if (used.some((u) => Math.hypot(u.x - e.x, u.z - e.z) < 1700)) continue;
    const spot = line.filter((p, i) => i > 3 && i < line.length - 4 && !near(p, over, 950) && !near(p, cuts, 750) && Math.hypot(p[0] - e.x, p[1] - e.z) < 9500 && (p[0] - e.x) * e.dx + (p[1] - e.z) * e.dz > 0).map((p) => [Math.hypot(p[0] - e.x, p[1] - e.z), p]).sort((p, q) => p[0] - q[0]).slice(0, 40);
    for (const [, p] of spot) { const way = lay(e, ...p); if (!way || [...laidHere, ...wide].some((o) => meet(way.pts, o))) continue; laidHere.push(way.pts); cuts.push(p); used.push(e); add(`County Road ${31 + n++ * 7}`, 2, [...way.pts.slice(0, -1), p]); break; }
  }
  // cut where the others come on to it, so that they share a corner
  const at = [0, ...cuts.map((c) => line.reduce((b, p, i) => (Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.hypot(line[b][0] - c[0], line[b][1] - c[1]) ? i : b), 0)), line.length - 1].sort((p, q) => p - q);
  for (let i = 1; i < at.length; i++) if (at[i] > at[i - 1]) add(name, 1, line.slice(at[i - 1], at[i] + 1));
  console.log(name, (line.length * 0.04).toFixed(1), 'km', cuts.length, 'roads on to it, wet', line.filter((p) => wet(...p)).length, 'crosses an interstate at', over.map((p) => p.map((v) => (v / 1000).toFixed(1)).join()).join(' '));
}
writeFileSync(join(root, 'data/giga/links.json'), JSON.stringify(links));
console.log('links', links.length, 'of them out of the city', n, '; country roads moved', moved);
