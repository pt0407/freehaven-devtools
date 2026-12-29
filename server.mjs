// Serves the tools on this computer only: node server.mjs, then http://127.0.0.1:5180
import { createServer } from 'node:http';
import { existsSync, watch } from 'node:fs';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url)), PORT = Number(process.env.PORT || 5180);
const PAGES = ['studio', 'showroom', 'sights', 'workbench', 'forge', 'glimpse', 'bench', 'prison'];
const FOLDERS = [['/vendor/three/', join(root, 'node_modules', 'three')], ['/vendor/jolt/', join(root, 'node_modules', 'jolt-physics', 'dist')],
  ...['src', 'assets', 'recipes', 'data', 'giga', 'testkit'].map((d) => [`/${d}/`, join(root, d)])];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

async function find(path) {
  if (path === '/') return join(root, 'index.html');
  if (path === '/forge/recipes.json') return join(root, 'forge', 'recipes.json');
  if (PAGES.includes(path.slice(1))) return join(root, `${path.slice(1)}.html`);
  for (const [prefix, folder] of FOLDERS) {
    if (!path.startsWith(prefix)) continue;
    const file = normalize(join(folder, path.slice(prefix.length)));
    if (!file.startsWith(folder + sep)) return null;
    const real = await realpath(file);
    return real.startsWith((await realpath(folder)) + sep) ? real : null;
  }
  return null;
}

// the workbench saving a building recipe: only from its own page
const listening = new Set();
async function save(q) {
  if (![`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`].includes(q.headers.origin) || q.headers['content-type'] !== 'application/json') throw new Error('only from the workbench');
  let body = '';
  for await (const chunk of q) if ((body += chunk).length > 20000) throw new Error('too long');
  const { kind, recipe } = JSON.parse(body), file = join(root, 'recipes', 'buildings.json'), all = JSON.parse(await readFile(file, 'utf8'));
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(kind) || !Array.isArray(recipe?.w) || !Array.isArray(recipe.d) || !recipe.roof) throw new Error('not a building');
  all.kinds[kind] = recipe;
  await writeFile(file, JSON.stringify(all, null, 1));
}
let soon = 0;
const tell = (what) => { clearTimeout(soon); soon = setTimeout(() => { for (const r of listening) r.write(`data: ${what}\n\n`); }, 150); };
watch(join(root, 'recipes'), () => tell('recipes'));
watch(join(root, 'src', 'homes'), () => tell('build.js'));

createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (path === '/live') {
    r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    r.write(': hello\n\n'); listening.add(r); q.on('close', () => listening.delete(r));
    return;
  }
  if (q.method === 'POST' && path === '/recipes/save') { try { await save(q); r.end('saved'); } catch (e) { r.writeHead(400); r.end(e.message); } return; }
  try {
    const file = await find(path);
    if (!file) throw new Error('not here');
    const body = await readFile(file);
    r.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    r.end(body);
  } catch { if (process.env.LOG) console.log('404', path); r.writeHead(404); r.end('not found'); }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`tools at http://127.0.0.1:${PORT}`);
  if (!existsSync(join(root, 'assets', 'models', 'people'))) console.log('no people yet: run "npm run assets" first (studio, glimpse and sights use them)');
});
