// New York's river bridges. The street survey leaves them out, so the boroughs do
// not join up: this finds the loose road ends on either bank, and writes what
// src/spans.js builds between them to data/giga/spans.json.
//   node tools/spans.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { Nav } from '../src/nav.js';
import { lie } from '../src/giga/land.js';
import { WIDE } from '../src/scale.js';

const data = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');
export function city() {
  // the hand-made East Village first, as src/main.js has it
  const { roads, nodes } = JSON.parse(readFileSync(join(data, '..', 'assets', 'manhattan_streets.json'))), pair = ([x, z]) => [x * WIDE, z * WIDE], inside = (p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < 700 * WIDE;
  const nav = new Nav({ nodes: nodes.map(pair), roads: roads.map((r) => ({ ...r, points: r.points.map(pair), width: r.width * WIDE })).filter((r) => r.points.every(inside)) }), dir = join(data, 'state', 'roads');
  for (const f of readdirSync(dir)) if (/^-?\d+_-?\d+\.json$/.test(f)) nav.addChunk(f, JSON.parse(readFileSync(join(dir, f))).map(([drive, width, oneway, name, flat, walk]) => [drive, width * WIDE, oneway, name, flat.map((v) => v * WIDE), walk]));
  return nav;
}

// how high the ground is, as src/state-worker.js reads it
const squares = new Map(), SIZE = 2048 * WIDE;
function ground(x, z) {
  const ix = Math.floor(x / SIZE), iz = Math.floor(z / SIZE), k = `${ix}_${iz}`;
  if (!squares.has(k)) { const b = gunzipSync(readFileSync(join(data, 'state', 'L0', `${k}.bin`))), grid = b.readUInt16LE(4); squares.set(k, { grid, h: Float32Array.from({ length: grid * grid }, (_, i) => b.readInt16LE(8 + i * 2) * 0.1) }); }
  const { grid, h } = squares.get(k), n = grid - 1, at = (v) => Math.min(n - 0.001, Math.max(0, v * n));
  return lie(h, grid, at(x / SIZE - ix), at(z / SIZE - iz));
}

// name, the deck's two ends, kind, how high over the water, the towers' height and colour; `way` 1 or -1 when all traffic goes one way
const TABLE = [
  ['BROOKLYN BRG', [-3623, 4593], [-765, 7503], 'brooklyn', 0, 0, ''],
  ['MANHATTAN BRG', [-1862, 3512], [0, 7850], 'suspension', 66, 165, '#56728a'],
  ['WILLIAMSBURG BRG', [193, 2968], [5150, 4965], 'suspension', 66, 170, '#8f8b86'],
  ['ED KOCH QUEENSBORO BRG', [5085, -8230], [9154, -5934], 'truss', 62, 150, '#8b8375'],
  ['MADISON AVE BRG', [10259, -22527], [11020, -23260], 'swing', 13, 30, '#6f7d73'],
  ['3 AVE BRG', [10465, -20850], [11072, -21232], 'swing', 12, 28, '#7c8791', -1],
  ['WILLIS AVE BRG', [11160, -19600], [12075, -20330], 'swing', 13, 34, '#8c979d', 1],
  ['WHITESTONE BRG', [31228, -20405], [32177, -18468], 'suspension', 50, 150, '#8fa2a8'],
  ['THROGS NECK BRG', [38151, -23295], [39111, -16587], 'suspension', 62, 175, '#93a5aa'],
  ['VERRAZZANO BRG', [-13690, 33395], [-10141, 31888], 'suspension', 74, 330, '#8b9aa1'],
  ['MARINE PKWY BRG', [19961, 40238], [21145, 42802], 'lift', 34, 110, '#6d7f8b'],
  ['CROSS BAY BRG', [33545, 35636], [33784, 36803], 'girder', 26, 0, '#9a9a95'],
  ['ADDABBO BRG', [31056, 23981], [30353, 22250], 'girder', 12, 0, '#a19f98'],
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const nav = city(), N = nav.nodes.length, out = [], back = [];
  const go = (n) => out[n] ||= (nav.at[n] || []).filter(({ edge, dir }) => edge.drive && !(edge.oneway && dir < 0)).map(({ edge, dir }) => (dir > 0 ? edge.b : edge.a));
  for (let n = 0; n < N; n++) for (const m of go(n)) (back[m] ||= []).push(n);
  const from = (seed, next) => { const seen = new Set(seed), todo = [...seed]; while (todo.length) for (const m of next(todo.pop()) || []) if (!seen.has(m)) { seen.add(m); todo.push(m); } return seen; };
  // the streets one can both get to and get away from, borough by borough
  const cores = [], known = new Uint8Array(N);
  for (let n = 0; n < N; n += 7) { if (known[n] || !go(n).length) continue; const f = from([n], go), b = from([n], (m) => back[m]), both = [...f].filter((m) => b.has(m)); for (const m of both) known[m] = 1; if (both.length > 90) cores.push(both); }
  console.log('cores', cores.map((c) => c.length).join(' '));
  const reach = new Set(), leave = new Set(); for (const c of cores) { for (const m of from([c[0]], go)) reach.add(m); for (const m of from([c[0]], (k) => back[k])) leave.add(m); }

  const spans = [];
  for (const [name, a, b, kind, high, tower, colour, way = 0] of TABLE) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q = way ? 0 : kind === 'brooklyn' ? 14 : 8.4, lanes = [];
    const at = (s, o) => [a[0] + t[0] * s - t[1] * o, a[1] + t[1] * s + t[0] * o];
    // the street end nearest a lane's end, that traffic can come from (`on`) or go off by
    const end = (p, dir, on) => {
      let best = null, least = 1e9;
      for (let n = 0; n < N; n++) {
        const [x, z] = nav.nodes[n], dx = x - p[0], dz = z - p[1], d = Math.hypot(dx, dz);
        if (d > 330 || !(on ? reach : leave).has(n) || !(on ? back[n]?.length || go(n).length : go(n).length)) continue;
        // it should lie behind the end of the deck, not beside or under it
        const along = -(dx * dir[0] + dz * dir[1]), cost = d + (along < -8 ? 260 + -along * 2 : 0) + Math.abs(dx * dir[1] - dz * dir[0]) * 0.5;
        if (cost < least) { least = cost; best = { n, d, p: [x, z], names: [...new Set(nav.at[n].filter((c) => c.edge.drive).map((c) => c.edge.name))] }; }
      }
      return best;
    };
    for (const w of way ? [way] : [1, -1]) {
      const first = w > 0 ? at(0, q) : at(L, -q), last = w > 0 ? at(L, q) : at(0, -q), dir = [t[0] * w, t[1] * w];
      const on = end(first, dir, true), off = end(last, [-dir[0], -dir[1]], false);
      if (!on || !off) { console.log(name, w, 'no street end', !!on, !!off); continue; }
      lanes.push({ way: w, on: on.p, off: off.p });
      console.log(name.padEnd(24), w, Math.round(L), 'on', on.d.toFixed(0), on.names.slice(0, 2).join('/'), '| off', off.d.toFixed(0), off.names.slice(0, 2).join('/'));
    }
    const [ya, yb] = [ground(...a), ground(...b)].map((v) => +v.toFixed(2)); console.log('   ground', ya, yb);
    spans.push({ name, a, b, ya, yb, kind, high, tower, colour, q, lanes });
  }
  writeFileSync(join(data, 'giga', 'spans.json'), JSON.stringify(spans));
}
