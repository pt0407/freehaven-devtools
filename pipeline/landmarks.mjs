// Goes through every state's list of landmarks (src/giga/states/*-sights.js). It
// fails while a city has no list, a line of the checklist has no answer, a sight
// has no model, or two of them (or one and an interstate) want the same ground.
// Then it writes where each stands and how high to data/giga/sights.json.
//   node tools/landmarks.mjs          check, and bake
//   node tools/landmarks.mjs --open   also name what is still to be made
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { CHECKLIST, NONE, resolve, outside } from '../src/giga/sights.js';
import { SPANS } from '../src/giga/states/spans.js';
import { Land } from '../src/giga/land.js';
import { GRID, Towns } from '../src/giga/towns.js';
import { Finder } from './landmark-place.mjs';

const HERE = new URL('..', import.meta.url), DATA = new URL('../data/giga/', HERE);
const giga = JSON.parse(await readFile(new URL('giga.json', DATA))), sheet = await readFile(new URL('land.bin', DATA));
const land = new Land(new Int16Array(sheet.buffer.slice(sheet.byteOffset, sheet.byteOffset + sheet.length)), giga);
const models = new Set((await readdir(new URL('src/sights/', HERE))).map((f) => f.replace('.js', '')));
const wrong = [], open = [], all = [], exits = JSON.parse(await readFile(new URL('exits.json', DATA))), finder = new Finder(giga, land, exits, new Towns(giga, land, null, () => false, exits));
let answered = 0, none = 0;
for (const file of (await readdir(new URL('src/giga/states/', HERE))).filter((f) => f.endsWith('-sights.js'))) {
  const { ID, SIGHTS, WILD = [] } = await import(new URL(`src/giga/states/${file}`, HERE));
  if (WILD.length) {
    const { at } = await import(new URL(`src/giga/states/${file.replace('-sights', '')}`, HERE));
    for (const s of WILD) { if (!models.has(s.model)) wrong.push(`${s.id}: no model called ${s.model}`); const [x, z] = at(...s.at), where = finder.wild(s, x * 1000, z * 1000, wrong); if (!where) continue; let near = null, far = 1e9; for (const p of finder.towns.places) { const d = Math.hypot(p.x - where.x, p.z - where.z); if (d < far) { far = d; near = p; } } all.push({ ...s, ...where, wild: 1, line: 'more', state: ID, city: near.name }); }
  }
  for (const found of giga.cities.filter((c) => c.state === ID)) {
    // an old city's streets run askew: ask the towns which way
    const city = { ...found, turn: finder.towns.places.find((p) => p.city && p.name === found.name && Math.abs(p.x - found.x * 1000) < 10)?.turn || 0 };
    const list = SIGHTS[city.name];
    if (!list) { wrong.push(`${city.name}, ${ID}: no list`); continue; }
    for (const [line, what] of Object.entries(CHECKLIST)) {
      const said = list[line];
      if (said == null || (Array.isArray(said) && !said.length)) { wrong.push(`${city.name}: nothing said about its ${line} (${what})`); continue; }
      answered++;
      if (said === NONE) { none++; continue; }
      for (const s of [].concat(said)) if (s.bridge) { if (!SPANS.some((q) => q.name === s.bridge && q.city === city.name)) wrong.push(`${city.name}: ${s.bridge} is not in spans.js`); } else if (s.later) open.push(`${city.name.padEnd(14)} ${line.padEnd(11)} ${s.later}`); else if (!s.made && !models.has(s.model)) wrong.push(`${city.name}: ${s.id} wants a model called ${s.model}, and there is none`);
    }
    for (const line of Object.keys(list)) if (!CHECKLIST[line] && line !== 'centre') wrong.push(`${city.name}: ${line} is not on the checklist`);
    finder.settle(city, list, wrong);
    all.push(...resolve(city, GRID[city.kind], list, ID));
  }
}
const seen = new Set();
for (const s of all) {
  if (seen.has(s.id)) wrong.push(`${s.id} is there twice`);
  seen.add(s.id);
  if (s.sea) { s.ease = 0; s.rim = [0, 0, 0, 0]; continue; }
  // the ground it is given: the middle height of what is there now
  const c = Math.cos(s.turn), n = Math.sin(s.turn), heights = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const u = i / 8 * s.w, v = j / 8 * s.d, a = land.at(s.x + u * c - v * n, s.z + u * n + v * c, {}); if (a.water != null) { wrong.push(`${s.id} stands in water`); i = j = 9; } heights.push(a.y); }
  heights.sort((a, b) => a - b);
  s.y = +heights[heights.length >> 1].toFixed(2);
  s.rise = +(heights.at(-1) - heights[0]).toFixed(1);
  for (const o of all) if (o !== s && !o.sea && !(s.wild || o.wild) && Math.abs(o.x - s.x) < (o.w + s.w) / 2 && Math.abs(o.z - s.z) < (o.d + s.d) / 2 && s.id < o.id) wrong.push(`${s.id} and ${o.id} stand on each other`);
  let near = 1e9, whose = '';
  for (const [x0, z0, x1, z1, name] of finder.roads(s.x, s.z, 12000)) for (let k = 0; k <= 8; k++) { const d = outside(s, x0 + (x1 - x0) * k / 8, z0 + (z1 - z0) * k / 8); if (d < near) { near = d; whose = name; } }
  if (near < (s.wild ? 40 : 60)) wrong.push(`${s.id} is ${Math.round(near)} m from the ${whose}`);
  s.road = Math.round(near);
  s.ease = Math.round(Math.max(60, s.rise * 12));
}
// the streets round each: from its own edge to the back of their pavements, west, north, east, south
const towns = new Towns(giga, land, null, () => false, {}, all);
for (const s of all) {
  if (s.wild) { s.rim ||= [3, 3, 3, 3]; continue; }
  const p = towns.places.find((q) => q.sights?.includes(s)), [i0, j0, i1, j1] = s.blocks, im = (i0 + i1) >> 1, jm = (j0 + j1) >> 1, reach = (cells) => 14.5 - Math.max(...cells.map(([i, j, way]) => { const t = towns.street(p, i, j, way); return t ? t.width / 2 + t.walk : 0; }));
  const run = (n0, n1, f) => Array.from({ length: n1 - n0 }, (_, k) => f(n0 + k));
  s.rim = [reach(run(j0, j1, (j) => [i0, j, 1])), reach(run(i0, i1, (i) => [i, j0, 0])), reach(run(j0, j1, (j) => [i1, j, 1])), reach(run(i0, i1, (i) => [i, j1, 0]))].map((v) => +v.toFixed(1)); void im; void jm;
}
if (process.argv.includes('--open')) console.log(`Still to be made:\n  ${open.join('\n  ')}\n`);
console.log(`${answered} lines answered: ${all.length} sights standing, ${open.length} still to be made, ${none} that do not exist`);
if (process.argv.includes('--open')) for (const s of all) console.log(`  ${s.id.padEnd(14)} ${s.w} x ${s.d} m at ${s.y} m, the ground varied ${s.rise} m, ${s.road} m from a highway${s.moved == null ? '' : `, ${s.moved} m from where it is in life`}`);
if (wrong.length) { console.error(`\nWRONG:\n  ${wrong.join('\n  ')}`); process.exitCode = 1; }
await writeFile(new URL('sights.json', DATA), JSON.stringify(all.map(({ real, rise, road, at, size, shore, moved, ...s }) => s)));
