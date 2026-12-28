// Lifts the interstates of the giga map over the streets of every town they go
// through, and works out which avenues get ramps: data/giga/decks.bin, and the
// `downs` of data/giga/exits.json (src/giga/decks.js reads both).
//   node tools/giga-decks.mjs        run it again after tools/giga-exits.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Land, step, mix } from '../src/giga/land.js';
import { Towns } from '../src/giga/towns.js';
import { stations, headed, RISE, OUT, START } from '../src/giga/decks.js';
import { SPANS } from '../src/giga/states/spans.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'giga'), J = (n) => JSON.parse(readFileSync(join(root, n)));
const giga = J('giga.json'), real = new Set(J('real.json').map((k) => k.join())), b = readFileSync(join(root, 'land.bin')), SIZE = 2048 * 2.4;
const land = new Land(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), giga), inReal = (x, z) => real.has(`${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`);
giga.roads.push(...J('links.json'));
const baked = J('exits.json'), meets = J('meets.json');
delete baked.downs; const towns = new Towns(giga, land, null, inReal, baked);
for (let i = 6; i < meets.length; i += 7) if (meets[i] >= baked.exits.length || meets[i] < 0) meets[i] = -1;

const PAD = 70, SLOPE = 200, FORK = 130, JOIN = 900, GRADE = 0.05;        // level either side of a street, the way up, level either side of a fork, and how short a gap stays up
const hit = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], q = rx * sz - rz * sx; if (!q) return null; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / q, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / q; return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, Math.abs(q) / Math.hypot(rx, rz) / Math.hypot(sx, sz)] : null; };
const inTown = (x, z) => towns.near(x, z, 300).find((p) => Math.hypot(p.x - x, p.z - z) < (p.city ? p.r * 1.12 + 250 : 480));

// ---- the interstates, each as unbroken runs of its own lengths ----
const own = new Map(); for (const list of towns.ways.values()) for (const [r, i] of list) if (!r.kind) { if (!own.has(r)) own.set(r, new Set()); own.get(r).add(i); }
const runs = [], nodes = new Map(), key = (x, z) => `${x},${z}`, node = (k, arm) => { if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push(arm); };
for (const [r, set] of own) {
  const list = [...set].sort((p, q) => p - q);
  for (let n = 0; n < list.length;) {
    const run = { r, segs: [], long: 0, cross: [], block: [] }; let i = list[n]; const first = i;
    do { const pts = towns.line(r, i, i + 1), len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); run.segs.push({ i, pts, len, s: run.long }); run.long += len.at(-1); n++; i++; } while (list[n] === i);
    runs.push(run);
    for (let k = first; k <= i; k++) { const at = key(r.flat[k * 2], r.flat[k * 2 + 1]), end = k === first ? -1 : k === i ? 1 : 0; if (end || towns.forks.has(at)) node(at, { run, s: k === i ? run.long : run.segs[k - first].s, end }); }
  }
}
// ---- what crosses them ----
let wanted = 0;
const bridges = towns.junctions.all.filter((j) => j.over), pairs = new Map();
for (const run of runs) for (const seg of run.segs) {
  const { pts, len } = seg, xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (let k = 0; k < pts.length; k++) if (inReal(...pts[k])) run.block.push([seg.s + len[k] - 90, seg.s + len[k] + 90]);
  for (const j of bridges) if (j.big === run.r.id && j.x > x0 - 60 && j.x < x1 + 60 && j.z > z0 - 60 && j.z < z1 + 60) for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], dx = pts[k][0] - ax, dz = pts[k][1] - az, t = ((j.x - ax) * dx + (j.z - az) * dz) / (dx * dx + dz * dz || 1); if (t >= 0 && t < 1 && Math.hypot(ax + dx * t - j.x, az + dz * t - j.z) < 5) { const s = seg.s + mix(len[k - 1], len[k], t); (run.over ||= []).push({ j, s }); } }
  const near = towns.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 700).length; if (!near) continue;
  const ways = [...towns.streets(x0 - 260, z0 - 260, x1 + 260, z1 + 260).filter((s) => s.main).map((s) => ({ s, pts: [[s.a.x, s.a.z], [s.b.x, s.b.z]] })), ...towns.highways(x0 - 50, z0 - 50, x1 + 50, z1 + 50).filter((h) => h.road.id !== run.r.id).map((h) => ({ h, pts: h.pts }))];
  for (const w of ways) for (let k = 1; k < pts.length; k++) for (let m = 1; m < w.pts.length; m++) {
    const q = hit(pts[k - 1], pts[k], w.pts[m - 1], w.pts[m]); if (!q || q[1] < 0.2) continue;
    const x = mix(pts[k - 1][0], pts[k][0], q[0]), z = mix(pts[k - 1][1], pts[k][1], q[0]); if (inReal(x, z) || (w.h && !inTown(x, z))) continue;
    const s = seg.s + mix(len[k - 1], len[k], q[0]), l = Math.hypot(w.pts[m][0] - w.pts[m - 1][0], w.pts[m][1] - w.pts[m - 1][1]), lf = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const c = { s, x, z, sin: q[1], w, seg, mark: seg.i + (k - 1 + q[0]) / (pts.length - 1), f: [(pts[k][0] - pts[k - 1][0]) / lf, (pts[k][1] - pts[k - 1][1]) / lf], g: [(w.pts[m][0] - w.pts[m - 1][0]) / l, (w.pts[m][1] - w.pts[m - 1][1]) / l] };
    if (w.h && !w.h.road.kind) { const at = `${Math.round(x)},${Math.round(z)}`; if (!pairs.has(at)) pairs.set(at, []); pairs.get(at).push({ run, s, c }); continue; }
    run.cross.push(c); wanted++;
  }
}
// ---- wide water, and the great bridges of spans.js ----
const WIDE = 170, APPROACH = 760, waters = [];
for (const run of runs) {
  let w = null;
  for (const seg of run.segs) for (const p of stations(seg.pts, headed(run.r, seg.i), headed(run.r, seg.i + 1))) {
    if (land.at(p.x, p.z, {}).water == null || inReal(p.x, p.z)) continue; const s = seg.s + p.s;
    if (w && s - w.s1 < 130) { w.s1 = s; w.b = p; } else { w = { run, s0: s, s1: s, a: p, b: p }; waters.push(w); }
  }
}
const great = [];
for (const span of SPANS) {
  const c = giga.cities.find((q) => q.name === span.city), far = (w) => Math.hypot((w.a.x + w.b.x) / 2 - c.x * 1000, (w.a.z + w.b.z) / 2 - c.z * 1000), w = waters.filter((q) => q.run.r.name === span.road && far(q) < span.within * 1000).sort((p, q) => q.s1 - q.s0 - p.s1 + p.s0)[0];
  if (!w) { console.log('NO WATER for', span.name); continue; }
  w.span = span; great.push(w);
}
// where two interstates cross one goes over the other: the one with less in the way of it
const CLEAR = 7.3, CLIMB = 300, passes = [];
const joined = baked.forks.map((f) => [f[0], f[1]]);          // where they really do meet, they stay level
for (const [k, arms] of pairs) {
  if (arms.length < 2) continue;
  if (joined.some(([x, z]) => Math.hypot(x - arms[0].c.x, z - arms[0].c.z) < 600)) { for (const a of arms) node(`x${k}`, { run: a.run, s: a.s, end: 0 }); continue; }
  const trouble = ({ run, s }) => {
    if (great.some((w) => w.run === run && Math.abs((w.s0 + w.s1) / 2 - s) < 1500)) return -1;
    let n = s < CLIMB + 200 || s > run.long - CLIMB - 200 ? 400 : 0; const near = (v, d) => Math.abs(v - s) < d;
    if (run.block.some(([p, q]) => p < s + CLIMB + 100 && q > s - CLIMB - 100)) n += 1000; for (const o of run.over || []) if (near(o.s, 800)) n += 300;
    for (const list of nodes.values()) if (list.length > 1) for (const a of list) if (a.run === run && near(a.s, CLIMB + 200)) n += 100;
    for (const p of passes) for (const a of [p.over, p.under]) if (a.run === run && near(a.s, CLIMB * 2)) n += 100;
    return n + run.cross.filter((c) => near(c.s, 480)).length;
  };
  const [over, under] = arms.slice(0, 2).sort((p, q) => trouble(p) - trouble(q));
  over.c.deck = true; over.run.cross.push(over.c); passes.push({ over, under, sin: over.c.sin });
}
// ---- and those are crossed on columns, at the places in spans.js on a great bridge ----
let trestles = 0;
for (const w of waters) if (w.span || w.s1 - w.s0 > WIDE) {
  const mid = (w.s0 + w.s1) / 2, half = (w.s1 - w.s0) / 2; trestles++;
  if (w.span) {
    // how far it has to climb before a fork, another interstate or the end of the road
    let room = Math.min(mid, w.run.long - mid) - 60; for (const list of nodes.values()) if (list.length > 1) for (const a of list) if (a.run === w.run) room = Math.min(room, Math.abs(a.s - mid) - FORK - 60);
    for (const p of passes) if (p.under.run === w.run) for (const a of [p.under]) room = Math.min(room, Math.abs(a.s - mid) - 420);
    const flat = Math.max(half * 0.5, w.span.long * 0.42); w.climb = Math.min(APPROACH, room - flat - SLOPE); w.flat = flat; w.lift = Math.max(0, Math.min(w.span.high, w.climb * 0.036));
    w.run.cross.push({ s: mid, x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2, sin: 1, w: {}, deck: true, water: w, pad: Math.max(half + 30, flat + w.climb) });
  } else w.run.cross.push({ s: mid, x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2, sin: 1, w: {}, deck: true, water: w, pad: half + 30 });
}
// a bridge too close to a town's streets gives way: there the interstate goes over
let undone = 0;
for (const run of runs) for (const o of run.over || []) {
  if (run.cross.some((c) => Math.abs(c.s - o.s) < 350 + (c.pad ?? PAD) + SLOPE)) { o.j.over = false; undone++; const w = towns.highways(o.j.x - 40, o.j.z - 40, o.j.x + 40, o.j.z + 40).find((h) => h.road.id === o.j.small), seg = run.segs.findLast((q) => q.s <= o.s); run.cross.push({ s: o.s, x: o.j.x, z: o.j.z, sin: Math.abs(o.j.gz * o.j.fx - o.j.gx * o.j.fz), w: { h: w, pts: w.pts }, seg, mark: null, f: [o.j.fx, o.j.fz], g: [o.j.gx, o.j.gz], was: o.j }); } else run.block.push([o.s - 350, o.s + 350]);
}
for (const run of runs) run.cross.sort((p, q) => p.s - q.s);

// ---- how much of each run is up ----
const state = new Map(), meetsBlock = (run, a, b, extra) => [...run.block, ...extra].some(([p, q]) => p < b && q > a);
function level(run, extra, forks) {
  const bad = [...extra]; for (const e of [-1, 1]) if (!run.ends?.[e]) bad.push(e < 0 ? [-1e9, 1] : [run.long - 1, 1e9]);
  let list = []; run.stay = 0;
  for (const c of run.cross) { const pad = c.pad ?? (c.deck ? 200 : PAD), ok = !meetsBlock(run, c.s - pad - SLOPE, c.s + pad + SLOPE, bad); c.up = ok; if (ok) list.push([c.s - pad, c.s + pad]); else run.stay++; }
  list.push(...forks); list.sort((p, q) => p[0] - q[0]);
  const out = []; for (const [a, b2] of list) { const last = out.at(-1); if (last && (a <= last[1] || (a - last[1] < JOIN && !meetsBlock(run, last[1], a, bad)))) last[1] = Math.max(last[1], b2); else out.push([a, b2]); }
  return out;
}
for (const [, arms] of nodes) if (arms.length > 1) for (const a of arms) if (a.end) (a.run.ends ||= {})[a.end] = true;
for (let turn = 0, changed = true; changed && turn < 30; turn++) {
  changed = false; const extra = new Map(), forks = new Map(), add = (m, run, v) => { if (!m.has(run)) m.set(run, []); m.get(run).push(v); };
  for (const [k, arms] of nodes) { const st = state.get(k); if (st === 'up') for (const a of arms) add(forks, a.run, [a.end < 0 ? a.s - 1 : a.s - FORK, a.end > 0 ? a.s + 1 : a.s + FORK]); if (st === 'down') for (const a of arms) add(extra, a.run, [a.s - 4, a.s + 4]); }
  for (const run of runs) run.up = level(run, extra.get(run) || [], forks.get(run) || []);
  for (const [k, arms] of nodes) {
    if (arms.length < 2 || state.get(k) === 'down') continue;
    const near = arms.some((a) => a.run.up.some(([p, q]) => p - SLOPE - 60 < a.s && q + SLOPE + 60 > a.s)); if (!near) continue;
    const ok = arms.every((a) => !meetsBlock(a.run, a.s - (a.end < 0 ? 0 : FORK + SLOPE), a.s + (a.end > 0 ? 0 : FORK + SLOPE), [...(extra.get(a.run) || []), ...(a.run.ends?.[-1] ? [] : [[-1e9, 1]]), ...(a.run.ends?.[1] ? [] : [[a.run.long - 1, 1e9]])]));
    const want = ok ? 'up' : 'down'; if (state.get(k) !== want) { state.set(k, want); changed = true; }
  }
}
const rise = (run, s) => { let r = 0; for (const [a, b2] of run.up) r = Math.max(r, s >= a && s <= b2 ? 1 : 1 - step(0, SLOPE, s < a ? a - s : s - b2)); return r; };

// ---- how high: the ground along it, smoothed, and level at a fork ----
const bedOf = (pts) => { const raw = pts.map(([x, z]) => { const a = land.at(x, z, {}); return a.water != null ? Math.max(a.y, a.water + 2.4) : a.y; }); return raw.map((v, n) => { let sum = 0, all = 0; for (let k = -3; k <= 3; k++) { const at = Math.max(0, Math.min(raw.length - 1, n + k)), w = 4 - Math.abs(k); sum += raw[at] * w; all += w; } return Math.max(sum / all, 2); }); };
for (const run of runs) {
  run.line = []; if (!run.up.length) continue;
  const near = (s) => run.up.some(([a, b2]) => s > a - SLOPE - 260 && s < b2 + SLOPE + 260);
  for (const seg of run.segs) {
    if (!near(seg.s) && !near(seg.s + seg.len.at(-1)) && !run.up.some(([a, b2]) => a > seg.s && b2 < seg.s + seg.len.at(-1))) continue;
    const bed = bedOf(seg.pts), list = stations(seg.pts, headed(run.r, seg.i), headed(run.r, seg.i + 1));
    seg.list = list; for (const p of list) { const k = Math.min(seg.pts.length - 2, Math.floor(p.part)); p.bed = mix(bed[k], bed[k + 1], p.part - k); p.at = seg.s + p.s; p.up = rise(run, p.at); run.line.push(p); }
  }
  // the ground under it, without the kinks
  const L = run.line; L.forEach((p, i) => { let sum = 0, all = 0; for (let k = -6; k <= 6; k++) { const q = L[i + k]; if (!q || Math.abs(q.at - p.at) > 170) continue; const w = 7 - Math.abs(k); sum += q.bed * w; all += w; } p.soft = sum / all; });
  // and no steeper than a lorry can climb: over a dip it stands taller
  const top = L.map((p) => p.soft); for (const way of [1, -1]) for (let i = way > 0 ? 1 : L.length - 2; i >= 0 && i < L.length; i += way) { const p = L[i], q = L[i - way], d = Math.abs(p.at - q.at); if (d < 60 && q.up > 0) top[i] = Math.max(top[i], top[i - way] - GRADE * d); }
  const more = L.map((p, i) => p.up * Math.min(9, top[i] - p.soft)); L.forEach((p, i) => { let sum = 0, all = 0; for (let k = -4; k <= 4; k++) { const w = 5 - Math.abs(k); sum += (more[i + k] ?? more[i]) * w; all += w; } p.soft += Math.min(sum / all, p.up * 9); });
}
for (const [k, arms] of nodes) if (state.get(k) === 'up') {
  const beds = arms.map((a) => a.run.line.reduce((best, p) => (Math.abs(p.at - a.s) < Math.abs(best.at - a.s) ? p : best), a.run.line[0])), y = Math.max(...beds.map((p) => p.soft));
  for (const a of arms) for (const p of a.run.line) { const d = Math.abs(p.at - a.s); if (d < 190) p.soft = mix(y, p.soft, step(80, 190, d)); }
}
for (const run of runs) for (const p of run.line) p.y = p.soft + RISE * p.up;
// and the climb over another interstate
const flat = (p) => 17 / p.sin + 12, reachOf = (run, s, d) => run.line.filter((p) => Math.abs(p.at - s) < d); let stuck = 0;
for (const p of passes) {
  const { over, under } = p, top = reachOf(over.run, over.s, flat(p)), low = reachOf(under.run, under.s, flat(p));
  if (!over.c.up || !top.length) { stuck++; console.log('still on the level:', over.run.r.name, under.run.r.name, over.c.x.toFixed(0), over.c.z.toFixed(0)); continue; }
  const lie = low.length ? Math.max(...low.map((q) => q.y)) : Math.max(...top.map((q) => q.bed)), need = lie + CLEAR - Math.min(...top.map((q) => q.y));
  if (need > 0) for (const q of over.run.line) q.y += need * (1 - step(0, CLIMB, Math.abs(q.at - over.s) - flat(p))) * (q.up > 0 ? 1 : 0);
  if (process.argv.includes('-v')) console.log(over.run.r.name, 'over', under.run.r.name, over.c.x.toFixed(0), over.c.z.toFixed(0), 'lifted', need.toFixed(1));
}
console.log(`${passes.length} places where interstates cross, ${passes.length - stuck} with one over the other`);
// the great bridges stand higher still
const spans = [];
for (const w of great) {
  const { span, run } = w, mid = (w.s0 + w.s1) / 2, c = run.cross.find((q) => q.water === w); if (!c?.up) { console.log('NOT RAISED:', span.name); continue; }
  for (const q of run.line) q.y += w.lift * (1 - step(0, w.climb, Math.abs(q.at - mid) - w.flat)) * (q.up > 0 ? 1 : 0);
  const near = run.line.filter((q, i) => q.up > 0 && Math.abs(q.at - mid) < span.long * 1.05 && (!i || q.at > run.line[i - 1].at)), m = near.reduce((p, q) => (Math.abs(q.at - mid) < Math.abs(p.at - mid) ? q : p)), l = Math.hypot(near.at(-1).x - near[0].x, near.at(-1).z - near[0].z), cs = (near.at(-1).x - near[0].x) / l, sn = (near.at(-1).z - near[0].z) / l, water = land.at(m.x, m.z, {}).water ?? 0, n2 = (v) => +v.toFixed(2);
  const { city, road, within, high: up, ...rest } = span;
  spans.push({ ...rest, model: 'span', city, road, x: n2(m.x), z: n2(m.z), y: n2(water), turn: +Math.atan2(sn, cs).toFixed(5), w: n2(l), d: 46, over: true,
    line: near.map((q) => [n2((q.x - m.x) * cs + (q.z - m.z) * sn), n2(q.y - water), n2((q.z - m.z) * cs - (q.x - m.x) * sn)]), bed: near.map((q) => n2(land.at(q.x, q.z, {}).y - water)) });
  console.log(span.name, `lifted ${w.lift.toFixed(1)} m over ${(w.s1 - w.s0).toFixed(0)} m of water, climbing ${w.climb.toFixed(0)} m; road ${(m.y - water).toFixed(1)} m above it`);
}
writeFileSync(join(root, 'spans.json'), JSON.stringify(spans)); console.log(trestles, 'waters crossed on columns,', spans.length, 'great bridges');
const out = []; let km = 0, steep = 0, high = 0;
for (const run of runs) {
  let last = null;
  for (const p of run.line) { if (p.up > 0) { if (last && p.at > last.at) { const g = Math.abs(p.y - last.y) / (p.at - last.at); if (g > steep) steep = g; km += (p.at - last.at) / 1000; } high = Math.max(high, p.y - p.bed); last = p; } else last = null; }
  for (const seg of run.segs) if (seg.list?.some((p) => p.up > 0)) out.push(run.r.id, seg.i, seg.list.length, ...seg.list.map((p) => (p.up > 0 ? Math.round(p.y * 100) * 256 + Math.max(1, Math.round(p.up * 255)) : -1)));
}

// ---- the avenues with ramps ----
const found = []; const why = {}, no = (w) => { why[w] = (why[w] || 0) + 1; return false; };
for (const run of runs) for (const c of run.cross) {
  c.run = run; if (c.deck) continue; if (great.some((w) => w.run === run && Math.abs((w.s0 + w.s1) / 2 - c.s) < w.flat + w.climb + START * 0.4)) { no('climbing to a great bridge'); continue; } if (!c.up) { no('not raised'); continue; }
  if (passes.some(({ over }) => over.run === run && Math.abs(over.s - c.s) < 480)) { no('climbing over an interstate'); continue; }
  if (c.sin < (c.w.h ? 0.5 : 0.7)) { no('askew'); continue; }
  if (c.s < START + 60 || c.s > run.long - START - 60) { no('road ends'); continue; }
  const lean = OUT * Math.sqrt(1 - c.sin * c.sin) / c.sin;
  // a ramp is still high enough to go over a street this far off
  if (run.cross.some((o) => o !== c && Math.abs(o.s - c.s) < 155 + lean)) { no('another street too near'); continue; }
  if ([...nodes].some(([, arms]) => arms.length > 1 && arms.some((a) => a.run === run && Math.abs(a.s - c.s) < START + 110))) { no('fork'); continue; }
  if (run.block.some(([a, b2]) => a < c.s + START && b2 > c.s - START)) { no('bridge or survey'); continue; }
  let g = c.g; if (g[0] * -c.f[1] + g[1] * c.f[0] < 0) g = [-g[0], -g[1]]; const at = {};
  // the ends of the ramps, on the avenue itself
  const lines = c.w.h ? towns.highways(c.x - 90, c.z - 90, c.x + 90, c.z + 90).filter((h) => h.road.id === c.w.h.road.id).map((h) => h.pts) : towns.streets(c.x - 330, c.z - 330, c.x + 330, c.z + 330).filter((s) => s.main && s.name === c.w.s.name).map((s) => [[s.a.x, s.a.z], [s.b.x, s.b.z]]);
  let ok = true;
  for (const way of [1, -1]) {
    const want = [c.x + g[0] * way * OUT / c.sin, c.z + g[1] * way * OUT / c.sin]; let best = 1e9, spot = null, ends = 0;
    for (const l of lines) for (let k = 1; k < l.length; k++) { const [ax, az] = l[k - 1], dx = l[k][0] - ax, dz = l[k][1] - az, t = Math.max(0, Math.min(1, ((want[0] - ax) * dx + (want[1] - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(want[0] - ax - dx * t, want[1] - az - dz * t); if (d < best) { best = d; spot = [ax + dx * t, az + dz * t]; ends = Math.min(Math.hypot(spot[0] - l[0][0], spot[1] - l[0][1]), Math.hypot(spot[0] - l.at(-1)[0], spot[1] - l.at(-1)[1])); } }
    if (best > 3) { ok = false; break; }
    // close to a corner it is the corner
    if (!c.w.h && ends < 13) { const near = lines.flat().sort((p, q) => Math.hypot(p[0] - spot[0], p[1] - spot[1]) - Math.hypot(q[0] - spot[0], q[1] - spot[1]))[0]; if (towns.streets(near[0] - 330, near[1] - 330, near[0] + 330, near[1] + 330).filter((s) => s.main && [s.a, s.b].some((e) => Math.hypot(e.x - near[0], e.z - near[1]) < 1)).length > 2) { ok = false; break; } spot = near; }
    const a = land.at(...spot, {}); if (a.water != null) { ok = false; break; }
    at[way] = spot;
  }
  if (!ok) { no('avenue turns there'); continue; }
  const p = [400, 2500, 9000].map((far) => towns.near(c.x, c.z, far)).find((l) => l.length)?.sort((a, b2) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b2.x - c.x, b2.z - c.z))[0];
  if (!p) { no('no town'); continue; }
  found.push({ c, run, g, at, p, worth: (c.w.h ? 10 - c.w.h.road.kind : 0) + 1 - Math.min(1, Math.hypot(p.x - c.x, p.z - c.z) / p.r) });
}
found.sort((p, q) => q.worth - p.worth);
const taken = []; for (const e of found) { const gap = e.c.w.h ? START * 2 + 60 : 1500; if (taken.some((o) => o.run === e.run && Math.abs(o.c.s - e.c.s) < gap)) { no('one near already'); continue; } taken.push(e); }
const n1 = (v) => +v.toFixed(2), n4 = (v) => +v.toFixed(5), many = new Map();
taken.sort((p, q) => p.run.r.id - q.run.r.id || p.c.s - q.c.s);
const down = taken.map((e) => {
  const { c, g, at, p, run } = e, mile = Math.abs(Math.round((c.x * Math.abs(c.f[0]) + c.z * Math.abs(c.f[1])) / 1609.34)) % 900 || 1, k = `${run.r.id},${mile}`, n = many.get(k) || 0; many.set(k, n + 1);
  const line = run.line.reduce((best, q) => (Math.abs(q.at - c.s) < Math.abs(best.at - c.s) ? q : best), run.line[0]), mark = c.mark ?? c.seg.i + (() => { let k2 = 1; while (k2 < c.seg.len.length - 1 && c.seg.len[k2] < c.s - c.seg.s) k2++; return (k2 - 1 + (c.s - c.seg.s - c.seg.len[k2 - 1]) / (c.seg.len[k2] - c.seg.len[k2 - 1])) / (c.seg.pts.length - 1); })();
  return [n1(c.x), n1(c.z), run.r.id, c.w.h ? c.w.h.road.id : -1, n4(c.f[0]), n4(c.f[1]), n4(g[0]), n4(g[1]), n1(line.bed), at[1].map(n1), at[-1].map(n1), n ? `${mile}${'ABCDEFG'[n]}` : mile, c.w.h ? c.w.h.road.name : c.w.s.name, p.name, +mark.toFixed(4)];
});
// where a highway goes under one: by the ramps, or not at all
let lost = 0, kept = 0; const bigs = new Map(); for (const run of runs) for (const c of run.cross) if (c.w.h && c.up) bigs.set(`${run.r.id},${c.w.h.road.id},${Math.round(c.x / 40)},${Math.round(c.z / 40)}`, c);
for (const { over: { run, c }, under } of passes) for (const [a, b2] of [[run, under.run], [under.run, run]]) bigs.set(`${a.r.id},${b2.r.id},${Math.round(c.x / 40)},${Math.round(c.z / 40)}`, c);
for (let i = 0; i < meets.length; i += 7) {
  const [a, , o, , x, z] = meets.slice(i, i + 7); let c = null; for (const dx of [0, -1, 1]) for (const dz of [0, -1, 1]) c ||= bigs.get(`${a},${o},${Math.round(x / 40) + dx},${Math.round(z / 40) + dz}`); if (!c) continue;
  const n = taken.findIndex((e) => e.c === c); meets[i + 6] = n >= 0 ? baked.exits.length + n : -2; if (n >= 0) kept++; else lost++;
}
for (const j of towns.junctions.all) if (!j.over) baked.exits[j.id][4] = 0;
baked.downs = down;
writeFileSync(join(root, 'decks.bin'), Buffer.from(Int32Array.from(out).buffer));
writeFileSync(join(root, 'exits.json'), JSON.stringify(baked)); writeFileSync(join(root, 'meets.json'), JSON.stringify(meets));
const stay = runs.reduce((n, r) => n + r.stay, 0), st = [...state.values()];
console.log(`${wanted} streets and roads across them, ${wanted + undone - stay} now underneath, ${stay} still on the level; ${undone} bridges taken down;`, km.toFixed(0), 'km raised, steepest', (steep * 100).toFixed(1), '%, highest', high.toFixed(1), 'm;', st.filter((s) => s === 'up').length, 'forks up,', st.filter((s) => s === 'down').length, 'kept down;', down.length, 'exits (', kept, 'for highways,', lost, 'highways without);', (out.length * 4 / 1e6).toFixed(2), 'MB');
console.log('no ramps:', why);
if (process.argv.includes('-v')) { const list = []; for (const run of runs) for (let i = 1; i < run.line.length; i++) { const p = run.line[i - 1], q = run.line[i]; if (p.up > 0 && q.up > 0 && q.at > p.at) list.push([Math.abs(q.y - p.y) / (q.at - p.at), q.at - p.at, p.bed, q.bed, p.soft, q.soft, p.up, q.up, q.x, q.z, run.r.name]); } list.sort((a, b) => b[0] - a[0]); console.log('steps over 6%:', list.filter((l) => l[0] > 0.06).length, 'of', list.length); for (const l of list.slice(0, 12)) console.log(l.map((v) => (v.toFixed ? +v.toFixed(3) : v)).join(' ')); }
