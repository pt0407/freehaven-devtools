// The model forge. Masters are the full scans, never written to. From them it
// makes the copies the game loads, and new models by recipe.
//
//   node web/tools/forge.mjs                 everything that has changed
//   node web/tools/forge.mjs shrub_02 ...    only these
//   node web/tools/forge.mjs --list          what there is
//
// A copy must stay within a pixel of its master from where it is seen: half a
// millimetre at arm's length, more further off. It is measured, and a copy
// that strays is made again finer.
import { readFile, writeFile, mkdir, readdir, stat, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..'), root = dirname(web);
registerHooks({ resolve: (s, c, next) => next(s.startsWith('three/addons/') ? pathToFileURL(join(web, 'node_modules/three/examples/jsm', s.slice(13))).href : s, c) });
const M = await import('../src/forge/mesh.js'), G = await import('../src/forge/gltf.js'), S = await import('../src/forge/shapes.js');
await M.ready;

const MASTERS = [join(root, 'data/raw/library/polyhaven/models'), join(root, 'assets/models/street')];
const CLOTHS = join(root, 'data/raw/library/polyhaven/materials');
const OUT = join(root, 'assets/models/forge');
const setup = JSON.parse(await readFile(join(web, 'forge/recipes.json'), 'utf8'));
const manifest = JSON.parse(await readFile(join(OUT, 'manifest.json'), 'utf8').catch(() => '{}'));
const stamp = createHash('md5').update(await readFile(join(web, 'src/forge/shapes.js'))).update(await readFile(join(web, 'tools/forge_images.py'))).update(await readFile(join(web, 'src/forge/mesh.js'))).update(await readFile(join(web, 'src/forge/gltf.js'))).update(await readFile(fileURLToPath(import.meta.url))).digest('hex').slice(0, 8);

const where = {};
for (const dir of MASTERS) for (const id of await readdir(dir).catch(() => [])) if (!id.includes('.')) where[id] = join(dir, id);

async function master(id) {
  const dir = where[id];
  if (!dir) throw new Error(`no master called ${id}`);
  const json = JSON.parse(await readFile(join(dir, `${id}.gltf`), 'utf8'));
  const inside = (uri) => { const f = resolve(dir, decodeURIComponent(uri)); if (!f.startsWith(dir + '/')) throw new Error(`outside: ${uri}`); return f; };
  const model = await G.read(json, (uri) => readFile(inside(uri)));
  for (const m of model.materials) for (const k of ['color', 'normal', 'arm', 'emissive']) if (m[k]) m[k] = inside(m[k]);
  // a few come at the wrong size; the true one is set down in the recipes file
  if (setup.scale[id]) for (const p of model.parts) M.place(p, { scale: setup.scale[id] });
  return model;
}
// a set laid out side by side becomes its pieces
function pieces(id, parts) {
  if (setup.split[id]) return setup.split[id].map((r) => parts.filter((p) => new RegExp(r).test(p.name)));
  if (!setup.sets.includes(id)) return [parts];
  const by = new Map();
  for (const p of parts) (by.get(p.node) || by.set(p.node, []).get(p.node)).push(p);
  return [...by.values()];
}

const cloth = (name) => {
  const c = setup.materials[name];
  if (!c) throw new Error(`no material called ${name}`);
  const f = (k) => join(CLOTHS, name, `${k}.jpg`);
  return { name, color: c.noColor ? undefined : f('color'), normal: f('normal'), arm: f('arm'), tint: [1, 1, 1, 1], rough: 1, metal: 1, bump: 1, cut: 0, clear: false, both: false, glow: [0, 0, 0], tile: c.tile };
};

// a part made to measure: { shape, args, cloth | plain, dye, tile, turn, at }
function shaped(step, parts, materials) {
  let made = S[step.shape](...(step.args || []));
  if (step.pick) made = made[step.pick];
  const list = [made].flat(), base = { cut: 0, clear: false, both: false, glow: [0, 0, 0], bump: 1, metal: 0, rough: 1, tint: [1, 1, 1, 1] };
  const m = step.cloth ? { ...base, ...cloth(step.cloth), ...(step.dye ? { dye: step.dye, keep: step.keep } : {}), ...(step.dye && setup.materials[step.cloth].noColor ? { tint: [...hex(step.dye), 1], dye: undefined } : {}) } : { ...base, name: 'plain', tint: [...hex(step.plain), 1], rough: step.rough ?? 0.5, metal: step.metal ?? 0, glow: step.glow ? hex(step.glow).map((v) => v * (step.bright || 1)) : [0, 0, 0] };
  if (step.rough != null) m.rough = step.rough;
  if (step.res) m.res = step.res;
  if (step.both) m.both = true;
  const key = JSON.stringify([step.cloth, step.plain, step.dye, step.rough, step.metal, step.glow, step.both]);
  let at = materials.findIndex((q) => q.key === key);
  if (at < 0) at = materials.push(Object.assign(m, { key })) - 1;
  const tile = step.tile || m.tile || 1;
  const ready = list.map((p) => {
    if (step.turn) { const [axis, by] = step.turn, c = Math.cos(by), s = Math.sin(by); M.transform(p, axis === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    if (!step.cloth) return { ...p, material: at };
    if (['lathe', 'garment', 'folded', 'shoe', 'dummy'].includes(step.shape)) { for (let i = 0; i < p.uv.length; i++) p.uv[i] /= tile; return { ...p, material: at }; }
    return M.wrap(p, at, tile);
  });
  for (const [x, y, z, yaw = 0, k = 1] of step.at || [[0, 0, 0]]) parts.push(...ready.map((p) => M.place(M.copy(p), { at: [x, y, z], yaw, scale: k })));
}
const hex = (s) => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);

// a recipe, cooked: parts and materials as if they had come from a master
async function cook(recipe) {
  const materials = [], parts = [];
  for (const step of recipe.from) {
    if (step.shape) { shaped(step, parts, materials); continue; }
    const src = await master(step.use);
    let list = pieces(step.use, src.parts)[step.piece || 0].map(M.copy);
    if (step.split) list = list.flatMap((p) => M.loose(p));
    if (step.keep) list = list.filter((p) => new RegExp(step.keep).test(`${p.name} ${src.materials[p.material].name}`));
    if (step.drop) list = list.filter((p) => !new RegExp(step.drop).test(`${p.name} ${src.materials[p.material].name}`));
    if (!list.length) throw new Error(`${recipe.id}: nothing left of ${step.use}`);
    M.settle(list);
    for (const s of step.stretch || []) { M.stretch(list, s.axis, s.by, s.cut, s.band); M.settle(list); }
    if (step.size) { const { size } = M.bounds(list), k = step.size.map((v, i) => (v ? v / size[i] : 0)), one = Math.max(...k); for (const p of list) M.place(p, { scale: k.map((v) => v || one) }); }
    // its own materials, dyed or swapped for another
    const map = new Map();
    list = list.map((p) => {
      const own = src.materials[p.material], rule = Object.entries(step.paint || {}).find(([k]) => new RegExp(k).test(`${p.name} ${own.name}`))?.[1] || {};
      const key = `${p.material}|${JSON.stringify(rule)}`;
      if (!map.has(key)) { const m = { ...(rule.cloth ? cloth(rule.cloth) : own) }; if (rule.dye) Object.assign(m, { dye: rule.dye, keep: rule.keep, plainOnly: rule.plainOnly }); if (rule.rough != null) m.rough = rule.rough; map.set(key, materials.push(m) - 1); }
      const at = map.get(key);
      return rule.cloth ? M.wrap(p, at, materials[at].tile) : { ...p, material: at };
    });
    for (const spot of step.at || [[0, 0, 0]]) { const [x, y, z, yaw = 0, k = 1] = spot; parts.push(...list.map((p) => M.place(M.copy(p), { at: [x, y, z], yaw, scale: k }))); }
  }
  return { parts, materials };
}

// ---- the copies the game loads ----

const python = (jobs) => new Promise((ok, no) => {
  const p = spawn('python3', ['-E', join(web, 'tools/forge_images.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
  let said = '';
  p.stdout.on('data', (d) => { said += d; });
  p.on('close', (c) => (c ? no(new Error('pictures failed')) : ok(said ? JSON.parse(said) : [])));
  p.stdin.end(JSON.stringify(jobs));
});
const POT = [128, 256, 512, 1024, 2048];

async function make(id, model, sets, more = {}) {
  const notes = [], levels = [], variants = [], plant = more.plant ?? model.materials.some((m) => m.leafy);
  sets.forEach((set, v) => {
    const parts = M.join(more.hung ? set.map(M.copy) : M.settle(set.map(M.copy))), { size } = M.bounds(parts), big = Math.max(...size), row = { size: size.map((s) => +s.toFixed(3)), tris: [], drift: [] };
    // near, across a room, across a street
    const steps = [Math.min(0.0005, big * 0.0015), Math.min(0.0025, big * 0.01), Math.min(0.009, big * 0.05)];
    steps.forEach((error, level) => {
      let out = null, d = null;
      for (let e = error, tries = 0; tries < 4; tries++, e /= 2) {
        out = parts.map((p) => {
          const leafy = plant && model.materials[p.material].leafy;
          const light = M.lighten(p, e);
          return leafy && level === 2 && light.index.length > 9000 ? M.thin(light, 0.6) : light;
        });
        d = M.drift(parts, out);
        if (d.most <= error * 1.5 || (plant && level === 2)) break;
      }
      // no use in a copy that saves next to nothing
      const tris = M.triangles(out);
      if (level && tris > row.tris.at(-1) * 0.8) { row.tris.push(row.tris.at(-1)); row.drift.push(row.drift.at(-1)); return; }
      levels.push({ name: `v${v}_${level}`, parts: out });
      row.tris.push(tris); row.drift.push(+(d.most * 1000).toFixed(2));
    });
    row.was = M.triangles(parts);
    variants.push(row);
    notes.push(`${row.size.join('×')} m  ${row.was} → ${row.tris.join(' / ')} tris  off by ${row.drift.join(' / ')} mm`);
  });
  // pictures no larger than the eye can use: a pixel a millimetre, two for what is held
  const tmp = join(tmpdir(), `forge-${process.pid}`);
  await mkdir(tmp, { recursive: true });
  const jobs = [], all = sets.flat(), reach = Math.max(...M.bounds(M.settle(sets[0].map(M.copy))).size);
  model.materials.forEach((m, i) => {
    const mine = all.filter((p) => p.material === i);
    m.images = {};
    if (!mine.length) return;
    const need = reach < 0.4 ? 2200 : 1200, per = M.density(mine, 1);
    let res = POT.find((r) => per * r >= need) || 1024;
    if (m.tile || !m.arm) res = Math.max(res, 512);
    res = Math.min(res, 1024);
    for (const [k, size, quality] of [['color', res, 90], ['normal', res, 92], ['arm', res / 2, 88], ['emissive', res / 2, 85]]) {
      if (!m[k]) continue;
      const out = join(tmp, `${i}-${k}.webp`);
      m.images[k] = out;
      // one file a picture, shared by every model that wears it
      const px = Math.max(128, m.res ? Math.min(size, m.res) : size), mark = [m[k].split('/').slice(-3).join('/'), px, k === 'color' ? [m.dye, m.keep, m.cut, ...(m.dye ? [2, m.plainOnly] : [])] : 0];
      const hash = createHash('md5').update(JSON.stringify(mark)).digest('hex').slice(0, 12), own = join(OUT, 'tex', `${hash}.tex`);
      m.tex = { ...m.tex, [k]: hash };
      jobs.push({ src: m[k], out, own: existsSync(own) ? null : own, cut: k === 'color' ? m.cut : 0, size: px, quality, alpha: k === 'color' && !!m.cut, ...(k === 'color' && m.dye ? { dye: m.dye, keep: m.keep, plainOnly: m.plainOnly } : {}) });
    }
  });
  await mkdir(join(OUT, 'tex'), { recursive: true });
  await python({ jobs });
  for (const m of model.materials) for (const k of Object.keys(m.images)) m.images[k] = new Uint8Array(await readFile(m.images[k]));
  const used = model.materials.map((_, i) => all.some((p) => p.material === i)), remap = [];
  const mats = model.materials.filter((m, i) => (remap[i] = used.slice(0, i).filter(Boolean).length, used[i]));
  for (const l of levels) for (const p of l.parts) p.material = remap[p.material];
  const glb = G.write(levels, mats);
  await writeFile(join(OUT, `${id}.glb`), glb);
  await rm(tmp, { recursive: true });
  manifest[id] = { stamp: more.stamp, kb: Math.round(glb.length / 1024), tex: mats.map((m) => m.tex || {}), variants, ...(more.hung ? { hung: true } : {}), ...(plant ? { plant: true } : {}), ...(more.of ? { of: more.of } : {}) };
  console.log(`${id}  ${manifest[id].kb} KB\n  ${notes.join('\n  ')}`);
}

const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), part = args.find((a) => a.startsWith('--part='))?.slice(7).split('/').map(Number);
if (args.includes('--list')) { for (const [id, m] of Object.entries(manifest)) console.log(id, m.kb, 'KB', m.variants.map((v) => v.size.join('×')).join('  ')); process.exit(); }
if (args.includes('--materials')) {
  // the scanned materials by themselves, for walls, floors and joinery
  await mkdir(join(OUT, 'cloths'), { recursive: true });
  const jobs = [], index = {};
  for (const name of Object.keys(setup.materials)) { const c = cloth(name); index[name] = { tile: c.tile, at: {} }; for (const k of ['color', 'normal', 'arm']) if (c[k]) { index[name].at[k] = jobs.length; jobs.push({ src: c[k], out: join(OUT, 'cloths', `${name}-${k}.webp`), size: k === 'arm' ? 512 : 1024, quality: 90, own: join(OUT, 'cloths', `${name}-${k}.tex`) }); } }
  const means = await python({ jobs });
  for (const c of Object.values(index)) { c.mean = means[c.at.color] || [1, 1, 1]; c.maps = Object.keys(c.at); delete c.at; }
  await writeFile(join(OUT, 'cloths', 'index.json'), JSON.stringify(index, null, 1));
  console.log(`${Object.keys(index).length} materials`);
  process.exit();
}
let jobs = [...Object.keys(where).filter((id) => !setup.skip.includes(id)).map((id) => ({ id })), ...setup.recipes];
if (only.length) jobs = jobs.filter((j) => only.includes(j.id));
if (part) jobs = jobs.filter((_, i) => i % part[1] === part[0]);
let bad = 0;
for (const job of jobs) {
  const mark = `${stamp}-${createHash('md5').update(JSON.stringify([job, setup.sets.includes(job.id), setup.split[job.id], setup.scale[job.id], setup.materials])).digest('hex').slice(0, 8)}`;
  if (!only.length && manifest[job.id]?.stamp === mark && await stat(join(OUT, `${job.id}.glb`)).catch(() => null)) continue;
  try {
    if (job.from) { const model = await cook(job); await make(job.id, model, [model.parts], { stamp: mark, hung: job.hung, of: [...new Set(job.from.map((f) => f.use || f.cloth || 'our own shapes'))] }); }
    else { const model = await master(job.id); await make(job.id, model, pieces(job.id, model.parts), { stamp: mark }); }
  } catch (e) { bad++; console.log(`FAILED ${job.id}: ${e.message}`); }
}
// several may run at once: put mine in with what the others have written
const fresh = JSON.parse(await readFile(join(OUT, 'manifest.json'), 'utf8').catch(() => '{}'));
for (const j of jobs) if (manifest[j.id]) fresh[j.id] = manifest[j.id];
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'manifest.json'), JSON.stringify(Object.fromEntries(Object.entries(fresh).sort()), null, 1));
if (bad) process.exitCode = 1;
