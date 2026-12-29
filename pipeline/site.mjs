// Makes the copy of the game that goes on a public web host: only what the game
// itself loads, found by following its imports, with every path moved under BASE.
//   node web/tools/site.mjs [folder] [/base]
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = dirname(dirname(fileURLToPath(import.meta.url))), root = dirname(web);
const to = process.argv[2] || join(root, 'build', 'site'), BASE = process.argv[3] ?? '/freehaven';
const text = (f) => readFileSync(f, 'utf8'), json = (f) => JSON.parse(text(join(root, f)));
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const three = join(web, 'node_modules', 'three'), out = new Map();      // address -> file on disk

const add = (url, file) => {
  if (!existsSync(file)) throw new Error(`missing: ${file}`);
  if (/assets\/private|data\/raw/.test(realpathSync(file))) throw new Error(`never to be published: ${file}`);
  out.set(url, file);
};
const folder = (dir, only) => { for (const f of walk(join(root, dir))) if (only.test(f)) add(`/${dir}${f.slice(join(root, dir).length)}`, f); };

// ---- code: everything reached from the page ----
const code = new Set();
const follow = (file) => {
  if (code.has(file)) return;
  code.add(file);
  add(file.startsWith(three) ? `/vendor/three${file.slice(three.length)}` : file.slice(web.length), file);
  if (!file.endsWith('.js')) return;
  // a module picked by name while playing: everything that lies there
  for (const [, d] of text(file).matchAll(/\bimport\(`(\.\/(?:[\w-]+\/)*)\$\{/g)) for (const n of readdirSync(join(dirname(file), d))) if (n.endsWith('.js')) follow(join(dirname(file), d, n));
  for (const [, m] of text(file).matchAll(/(?:\bfrom|\bimport|\bnew Worker)\s*\(?\s*['"`]([^'"`$]+)/g)) {
    if (m === 'three') follow(join(three, 'build', 'three.module.js'));
    else if (m.startsWith('three/addons/')) follow(join(three, 'examples', 'jsm', m.slice(13)));
    else if (m.startsWith('/vendor/three/')) follow(join(three, m.slice(14)));
    else if (m.startsWith('/src/')) follow(join(web, m));
    else if (m.startsWith('.') && existsSync(join(dirname(file), m)) && statSync(join(dirname(file), m)).isFile()) follow(join(dirname(file), m));
  }
};
follow(join(web, 'src', 'main.js'));
follow(join(web, 'src', 'bldgen', 'places.json'));
for (const n of readdirSync(join(three, 'examples', 'jsm', 'libs', 'basis'))) if (/\.(js|wasm)$/.test(n)) add(`/vendor/three/examples/jsm/libs/basis/${n}`, join(three, 'examples', 'jsm', 'libs', 'basis', n));
add('/vendor/jolt/jolt-physics.wasm-compat.js', join(web, 'node_modules', 'jolt-physics', 'dist', 'jolt-physics.wasm-compat.js'));
add('/recipes/buildings.json', join(web, 'recipes', 'buildings.json'));
for (const d of ['light', 'drive']) add(`/src/${d}/LICENSE.txt`, join(web, 'src', d, 'LICENSE.txt'));

// ---- the map: New York City's own squares, and the country round it ----
const real = json('data/giga/real.json'), have = json('data/state/index.json').tiles.map((l) => new Set(l.map((t) => t.join('_'))));
const near = real.map((t) => t.join('_')), far = new Set(real.map(([x, z]) => `${Math.floor(x / 8)}_${Math.floor(z / 8)}`));
for (const k of near) if (have[0].has(k)) add(`/state/L0/${k}.bin`, join(root, 'data', 'state', 'L0', `${k}.bin`));
for (const k of far) if (have[1].has(k)) add(`/state/L1/${k}.bin`, join(root, 'data', 'state', 'L1', `${k}.bin`));
for (const d of ['roads', 'objects']) for (const f of walk(join(root, 'data', 'state', d))) if (/\.(json|bin)$/.test(f)) add(`/state/${d}/${relative(join(root, 'data', 'state', d), f)}`, f);
for (const n of ['index.json', 'el.json']) add(`/state/${n}`, join(root, 'data', 'state', n));
for (const f of walk(join(root, 'data', 'giga'))) if (/\.(json|bin|png|jpg)$/.test(f)) add(`/giga/${relative(join(root, 'data', 'giga'), f)}`, f);
for (const [n, f] of [['buildings', 'assets/manhattan_buildings.json'], ['streets', 'assets/manhattan_streets.json'], ['chapter', 'story/chapter_one.json'], ['vehicle_customization', 'data/vehicle_customization.json']]) add(`/data/${n}.json`, join(root, f));

// ---- people, things and surfaces ----
folder('assets/models/people', /\.glb$|motion\.json$|rafa\/(body|head)_color\.jpg$/);
folder('assets/models/weapons', /\.glb$/);
folder('assets/models/trees', /(ginkgo_tree|palm_date)\.glb$/);
folder('assets/textures/city', /_(color|normal)\.jpg$/);
folder('assets/models/forge/cloths', /\.(tex|webp|json)$/);
folder('assets/textures/facades/rooms', /\.webp$/);
folder('assets/sky', /clouds\.webp$/);
// the scans that some room or street asks for by name
const words = new Set([...code, join(web, 'recipes', 'buildings.json')].filter((f) => !f.startsWith(three)).flatMap((f) => text(f).match(/\w+/g)));
for (const n of readdirSync(join(root, 'assets', 'models', 'forge'))) if (n.endsWith('.glb') && n !== 'football.glb' && words.has(n.slice(0, -4))) add(`/assets/models/forge/${n}`, join(root, 'assets', 'models', 'forge', n));

// ---- sounds, made here: where the ones in assets/audio came from is not recorded ----
const RATE = 22050, TAU = Math.PI * 2;
const sound = (sec, f) => {
  const n = Math.round(sec * RATE), b = Buffer.alloc(44 + n * 2), v = Array.from({ length: n }, (_, i) => f(i / RATE, i / n)), top = Math.max(...v.map(Math.abs));
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  v.forEach((s, i) => b.writeInt16LE(Math.round(s / top * 0.8 * 32767), 44 + i * 2));
  return b;
};
const hiss = (keep) => { let y = 0; return () => (y += (Math.random() * 2 - 1 - y) * keep); };
const thump = (sec, hz, fade, dull, grit) => { const h = hiss(dull); return sound(sec, (t) => (Math.sin(TAU * hz * t * (1 - t * 0.6)) + h() * grit) * Math.exp(-t * fade) * Math.min(1, t * 900)); };
// both loops are whole numbers of turns long, so they join up
const hum = hiss(0.03), rumble = hiss(0.25), LOOP = 5, end = 0.4, tail = Array.from({ length: Math.round(end * RATE) }, hum);
const sounds = {
  footstep: thump(0.09, 95, 48, 0.3, 1.5), body_hit: thump(0.4, 70, 15, 0.15, 2.2), crash_thud: thump(0.65, 48, 8, 0.45, 2.6),
  engine_loop: sound(0.6, (t) => [1, 2, 3, 4, 6, 8].reduce((s, k, i) => s + Math.sin(TAU * 30 * k * t + i) / (1 + i * 0.7), 0) * (1 + 0.25 * Math.sin(TAU * 15 * t)) + rumble() * 0.25),
  city_ambience: sound(LOOP, (t) => { const k = Math.min(1, t / end), i = Math.floor(t * RATE); return (hum() * k + (tail[i] || 0) * (1 - k)) * (1 + 0.25 * Math.sin(TAU * t * 2 / LOOP)); }),
};

// ---- writing it all down ----
if (existsSync(to)) for (const n of readdirSync(to)) if (n !== '.git') rmSync(join(to, n), { recursive: true });
const moved = (s) => s.replace(/(['"`(])\/(src|vendor|assets|giga|state|data|recipes)\//g, `$1${BASE}/$2/`);
const put = (url, body) => { mkdirSync(dirname(join(to, url)), { recursive: true }); writeFileSync(join(to, url), body); };
let bytes = 0, most = 0;
for (const [url, file] of out) {
  const size = statSync(file).size;
  bytes += size; most = Math.max(most, size);
  if (url.startsWith('/src/') && url.endsWith('.js')) put(url, url === '/src/homes/index.js' ? moved(text(file)).replace("if (typeof EventSource === 'undefined') return;", 'return;      // there is no workshop server here') : moved(text(file)));
  else { mkdirSync(dirname(join(to, url)), { recursive: true }); copyFileSync(file, join(to, url), constants.COPYFILE_FICLONE); }
}
for (const [n, b] of Object.entries(sounds)) put(`/assets/audio/${n}.wav`, b);
const credits = text(join(web, 'tools', 'site-credits.md'));
put('/CREDITS.md', credits);
put('/README.md', `# Freehaven\n\nAn open world game in the browser, made with three.js. [Play it](https://pt0407.github.io${BASE}/).\n\nThis is the built copy that the site serves. Who made what: [CREDITS.md](CREDITS.md).\n`);
put('/credits.html', `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Freehaven: credits</title><style>body{background:#14161a;color:#d8dbe0;font:15px/1.55 system-ui;max-width:760px;margin:40px auto;padding:0 20px}pre{white-space:pre-wrap;font:inherit}a{color:#ffce3d}</style><a href="${BASE}/">Back to the game</a><pre>${credits.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/https?:\/\/[^\s)]+/g, '<a href="$&">$&</a>')}</pre>`);
const page = moved(text(join(web, 'index.html')));
if (!page.includes('Rami Maalouf (MIT).</div>')) throw new Error('the page has changed: credits');
put('/index.html', page.replace('Rami Maalouf (MIT).</div>', `Rami Maalouf (MIT). <a href="${BASE}/credits.html" style="color:inherit">All credits</a></div>`));
put('/.nojekyll', '');
console.log(`${out.size + 5} files, ${(bytes / 1048576).toFixed(0)} MB, largest ${(most / 1048576).toFixed(1)} MB, code files ${code.size}, in ${to}`);
