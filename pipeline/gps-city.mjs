// New York City's streets as a graph small enough to keep in the map worker, for the
// route finder (src/giga/gps.js): data/giga/gps-city.bin. Run after tools/spans.mjs.
//   node tools/gps-city.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { city } from './spans.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'giga'), nav = city();
for (const [i, b] of JSON.parse(readFileSync(join(root, 'spans.json'))).entries()) {
  const L = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), t = [(b.b[0] - b.a[0]) / L, (b.b[1] - b.a[1]) / L], at = (s, o) => [b.a[0] + t[0] * s - t[1] * o, b.a[1] + t[1] * s + t[0] * o];
  nav.addChunk(`span:${i}`, b.lanes.map(({ way, on, off }) => [1, 13, 1, b.name, [on, way > 0 ? at(0, b.q) : at(L, -b.q), way > 0 ? at(L, b.q) : at(0, -b.q), off].flat(), 0]));
}
// how fast one gets along, metres a second: the city is stretched, so these are too
const pace = (e) => (e.fast ? (/RAMP|EXIT|ENTRANCE| EN| ET/i.test(e.name) ? 12 : 20) : e.width > 28 ? 12.5 : e.width > 17 ? 11 : 9);
// the shape of a street, without the points that change nothing
const thin = (pts, off) => {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const cut = (a, b) => { let far = off, at = -1; const [ax, az] = pts[a], dx = pts[b][0] - ax, dz = pts[b][1] - az, l2 = dx * dx + dz * dz || 1; for (let i = a + 1; i < b; i++) { const k = Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - az) * dz) / l2)), d = Math.hypot(pts[i][0] - ax - dx * k, pts[i][1] - az - dz * k); if (d > far) { far = d; at = i; } } if (at > 0) { keep[at] = 1; cut(a, at); cut(at, b); } };
  cut(0, pts.length - 1); return pts.filter((_, i) => keep[i]);
};
const ids = new Map(), nodes = [], names = new Map(), edges = [], bends = [], id = (n) => { if (!ids.has(n)) { ids.set(n, nodes.length / 2); nodes.push(Math.round(nav.nodes[n][0] * 10), Math.round(nav.nodes[n][1] * 10)); } return ids.get(n); };
for (const e of nav.edges) {
  if (!e.drive || e.a === e.b) continue;
  const name = e.name || ''; if (!names.has(name)) names.set(name, names.size);
  const mid = thin(e.pts, 2).slice(1, -1), a = id(e.a), b = id(e.b); let [x, z] = [nodes[a * 2], nodes[a * 2 + 1]];
  edges.push(a, b, Math.round(e.len * 10), bends.length / 2, names.get(name), mid.length | (e.oneway ? 0x8000 : 0), Math.round(pace(e) * 10));
  for (const [px, pz] of mid) { const dx = Math.round((px * 10 - x) / 5), dz = Math.round((pz * 10 - z) / 5); if (Math.abs(dx) > 32767 || Math.abs(dz) > 32767) throw new Error('too long'); bends.push(dx, dz); x += dx * 5; z += dz * 5; }
}
const E = edges.length / 7, text = Buffer.from(JSON.stringify([...names.keys()])), pad = (4 - text.length % 4) % 4;
const head = Int32Array.of(nodes.length / 2, E, bends.length / 2, text.length + pad), wide = new Int32Array(E * 4), slim = new Uint16Array(E * 3);
for (let i = 0; i < E; i++) { for (let k = 0; k < 4; k++) wide[i * 4 + k] = edges[i * 7 + k]; for (let k = 0; k < 3; k++) slim[i * 3 + k] = edges[i * 7 + 4 + k]; }
const out = Buffer.concat([head, Int32Array.from(nodes), wide, Buffer.concat([text, Buffer.alloc(pad, 32)]), Int16Array.from(bends), slim].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
writeFileSync(join(root, 'gps-city.bin'), out);
console.log(nodes.length / 2, 'corners,', E, 'streets,', bends.length / 2, 'bends,', names.size, 'names,', (out.length / 1e6).toFixed(2), 'MB');
