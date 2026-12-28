// Finds where the interstates of the giga map meet other roads, and which of those
// can have a bridge and ramps: data/giga/exits.json (src/giga/junctions.js reads it).
//   node tools/giga-exits.mjs        run it again after tools/giga.mjs and tools/giga-links.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Land } from '../src/giga/land.js';
import { Towns } from '../src/giga/towns.js';
import { FAR, EASE, RUN } from '../src/giga/junctions.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'giga'), J = (n) => JSON.parse(readFileSync(join(root, n)));
const giga = J('giga.json'), real = new Set(J('real.json').map((k) => k.join())), b = readFileSync(join(root, 'land.bin')), SIZE = 2048 * 2.4, S = 8000;
const land = new Land(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), giga), inReal = (x, z) => real.has(`${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`);
giga.roads.push(...J('links.json'));          // as src/giga/tile.js has them
const towns = new Towns(giga, land, null, inReal);
const cross = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], q = rx * sz - rz * sx; if (!q) return null; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / q, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / q; return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, Math.abs(q) / Math.hypot(rx, rz) / Math.hypot(sx, sz)] : null; };

// a spot `d` metres along a road from spot (x, z), which is on its length `i`
function along(r, i, x, z, d) {
  // enough of it either way, however finely it is drawn
  const n = r.flat.length / 2, reach = (step) => { let k = i + (step > 0 ? 1 : 0), run = 0; while (k + step >= 0 && k + step < n && run < Math.abs(d) + 60) { run += Math.hypot(r.flat[(k + step) * 2] - r.flat[k * 2], r.flat[(k + step) * 2 + 1] - r.flat[k * 2 + 1]); k += step; } return k; };
  const pts = towns.line(r, Math.min(i - 1, reach(-1)), Math.max(i + 2, reach(1))), len = [0];
  for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  let best = 1e9, s = 0;
  for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], dx = pts[k][0] - ax, dz = pts[k][1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), far = Math.hypot(x - ax - dx * t, z - az - dz * t); if (far < best) { best = far; s = len[k - 1] + Math.sqrt(l2) * t; } }
  s += d; if (s < 0 || s > len.at(-1)) return null;
  let k = 1; while (k < pts.length - 1 && len[k] < s) k++;
  const t = (s - len[k - 1]) / (len[k] - len[k - 1] || 1), [ax, az] = pts[k - 1], [bx, bz] = pts[k], l = Math.hypot(bx - ax, bz - az) || 1;
  return [ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l];
}
const level = (x, z) => { const a = land.at(x, z, {}); return a.water != null ? null : a.y; };
// the height of the road there, as src/giga/tile.js lays it
function bed(r, i, x, z) {
  const pts = towns.line(r, i, i + 1), raw = pts.map(([px, pz]) => { const a = land.at(px, pz, {}); return a.water != null ? Math.max(a.y, a.water + 2.4) : a.y; });
  const y = raw.map((v, n) => { let sum = 0, all = 0; for (let k = -3; k <= 3; k++) { const at = Math.max(0, Math.min(raw.length - 1, n + k)), w = 4 - Math.abs(k); sum += raw[at] * w; all += w; } return Math.max(sum / all, r.kind ? 1.6 : 2); });
  let best = 1e9, out = 0;
  for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], dx = pts[k][0] - ax, dz = pts[k][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), far = Math.hypot(x - ax - dx * t, z - az - dz * t); if (far < best) { best = far; out = y[k - 1] + (y[k] - y[k - 1]) * t; } }
  return [out, best];
}
const bedNear = (r, i, x, z) => [i - 1, i, i + 1].filter((n) => n >= 0 && n < r.flat.length / 2 - 1).map((n) => bed(r, n, x, z)).sort((a, b) => a[1] - b[1])[0][0];

const meets = [], found = [], places = (x, z) => towns.near(x, z, 60).find((p) => Math.hypot(p.x - x, p.z - z) < 60)?.name || '';
for (const [k, list] of towns.ways) {
  let bz = ((k % 8192) + 8192) % 8192; if (bz > 4096) bz -= 8192;
  const bx = (k - bz) / 8192, all = towns.highways(bx * S, bz * S, bx * S + S, bz * S + S);
  const box = new Map(all.map((h) => [h, h.pts.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e12, 1e12, -1e12, -1e12])]));
  for (const h of all) for (const o of all) {
    if (o.road.id === h.road.id || o.road.kind < h.road.kind || (o.road.kind === h.road.kind && o.road.id < h.road.id)) continue;
    const p = box.get(h), w = box.get(o); if (p[0] > w[2] || p[2] < w[0] || p[1] > w[3] || p[3] < w[1]) continue;
    for (let i = 1; i < h.pts.length; i++) for (let j = 1; j < o.pts.length; j++) {
      const q = cross(h.pts[i - 1], h.pts[i], o.pts[j - 1], o.pts[j]); if (!q) continue;
      const x = h.pts[i - 1][0] + (h.pts[i][0] - h.pts[i - 1][0]) * q[0], z = h.pts[i - 1][1] + (h.pts[i][1] - h.pts[i - 1][1]) * q[0];
      if (Math.floor(x / S) !== bx || Math.floor(z / S) !== bz || inReal(x, z)) continue;
      const lf = Math.hypot(h.pts[i][0] - h.pts[i - 1][0], h.pts[i][1] - h.pts[i - 1][1]), lg = Math.hypot(o.pts[j][0] - o.pts[j - 1][0], o.pts[j][1] - o.pts[j - 1][1]);
      let f = [(h.pts[i][0] - h.pts[i - 1][0]) / lf, (h.pts[i][1] - h.pts[i - 1][1]) / lf], g = [(o.pts[j][0] - o.pts[j - 1][0]) / lg, (o.pts[j][1] - o.pts[j - 1][1]) / lg], flip = g[0] * -f[1] + g[1] * f[0] < 0;
      if (flip) g = [-g[0], -g[1]];
      const spot = [h.road.id, +(h.i + (i - 1 + q[0]) / (h.pts.length - 1)).toFixed(3), o.road.id, +(o.i + (j - 1 + 0.5) / (o.pts.length - 1)).toFixed(3), Math.round(x), Math.round(z)];
      if (h.road.kind) { if (q[1] > 0.25) meets.push([...spot, -1]); continue; }
      found.push({ spot, x, z, sin: q[1], big: h, small: o, f, g, flip });
    }
  }
}
// where interstates part: more than two ways to go, or the end of one
const forks = new Map();
{ const seen = new Set(), ways = new Map(); for (const r of towns.roads) if (!r.kind) for (let i = 2; i < r.flat.length; i += 2) { const a = `${r.flat[i - 2]},${r.flat[i - 1]}`, b = `${r.flat[i]},${r.flat[i + 1]}`, one = a < b ? a + b : b + a; if (seen.has(one)) continue; seen.add(one); for (const p of [a, b]) ways.set(p, (ways.get(p) || 0) + 1); }
  for (const [p, n] of ways) if (n !== 2) forks.set(p, n); }
const forkAt = [...forks.keys()].map((p) => p.split(',').map(Number));

const why = {}, no = (w) => { why[w] = (why[w] || 0) + 1; return false; };
function bridged(c) {
  const { x, z, big, small, f, g } = c;
  if (!small.road.kind) return no('interstate');
  if (c.sin < 0.6) return no('too askew');
  if (towns.near(x, z, 300).some((p) => (p.city ? Math.hypot(p.x - x, p.z - z) < p.r * 1.12 + 250 : Math.hypot(p.x - x, p.z - z) < 480))) return no('in a town');
  if (found.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 800)) return no('another too near');
  if (forkAt.some(([a, b]) => Math.hypot(a - x, b - z) < 560)) return no('a fork too near');
  for (const [a, b] of [[0, 0], [EASE, 0], [-EASE, 0], [0, FAR + 60], [0, -FAR - 60]]) if (inReal(x + g[0] * a + f[0] * b, z + g[1] * a + f[1] * b)) return no('surveyed');
  c.lo = along(big.road, big.i, x, z, -FAR); c.hi = along(big.road, big.i, x, z, FAR);
  if (!c.lo || !c.hi) return no('interstate ends');
  if (c.lo[2] * f[0] + c.lo[3] * f[1] < 0.94 || c.hi[2] * f[0] + c.hi[3] * f[1] < 0.94) return no('interstate bends');
  for (const d of [-EASE, -RUN, RUN, EASE]) { const p = along(small.road, small.i, x, z, d); if (!p) return no('road ends'); const s = c.flip ? -d : d, dx = p[0] - x - g[0] * s, dz = p[1] - z - g[1] * s; if (Math.hypot(dx, dz) > (Math.abs(d) === RUN ? 45 : 170)) return no('road bends'); }
  c.y = bedNear(big.road, big.i, x, z);
  for (const [a, b] of [[0, 0], [RUN, 0], [-RUN, 0], [90, 0], [-90, 0], [0, FAR], [0, -FAR], [60, 170], [60, -170], [-60, 170], [-60, -170]]) { const y = level(x + g[0] * a + f[0] * b, z + g[1] * a + f[1] * b); if (y == null) return no('water'); if (Math.abs(y - c.y) > (b ? 26 : 20)) return no('too steep'); }
  c.lo.push(bedNear(big.road, big.i, c.lo[0], c.lo[1])); c.hi.push(bedNear(big.road, big.i, c.hi[0], c.hi[1]));
  return true;
}
const n1 = (v) => +v.toFixed(2), n4 = (v) => +v.toFixed(5), out = found.map((c, n) => {
  const over = bridged(c), r = c.small.road, mile = Math.abs(Math.round((c.x * Math.abs(c.f[0]) + c.z * Math.abs(c.f[1])) / 1609.34)) % 900 || 1, names = [places(r.flat[0], r.flat[1]), places(r.flat.at(-2), r.flat.at(-1))], end = (p) => [n1(p[0]), n1(p[1]), n4(p[2]), n4(p[3]), n1(p[4])];
  if (c.flip) names.reverse();
  if (over || c.sin > 0.25) meets.push([...c.spot, over ? n : -1]);
  return [n1(c.x), n1(c.z), c.big.road.id, r.id, over ? 1 : 0, n4(c.f[0]), n4(c.f[1]), n4(c.g[0]), n4(c.g[1]), over ? n1(c.y) : 0, over ? end(c.lo) : 0, over ? end(c.hi) : 0, mile, ...names];
});
writeFileSync(join(root, 'exits.json'), JSON.stringify({ exits: out, forks: forkAt }));
// every place one road can be left for another: road, how far along it, the other, how far along that, x, z, which exit
writeFileSync(join(root, 'meets.json'), JSON.stringify(meets.flat()));
console.log(meets.length, 'places to turn;', out.length, 'meetings,', out.filter((o) => o[4]).length, 'with a bridge,', forkAt.length, 'forks; not bridged:', why);
