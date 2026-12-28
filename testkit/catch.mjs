// Keeps the pictures that testkit/game.js sends, on this computer only, in
// testkit/shots, and hands out game.js.   node testkit/catch.mjs
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), shots = join(here, 'shots');
mkdirSync(shots, { recursive: true });
createServer(async (q, r) => {
  // only pages on this computer may send or read
  const from = q.headers.origin || '';
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from)) { r.setHeader('Access-Control-Allow-Origin', from); r.setHeader('Access-Control-Allow-Headers', '*'); }
  else if (from) { r.writeHead(403); r.end(); return; }
  const name = q.url.slice(1);
  if (q.method === 'OPTIONS') { r.end(); return; }
  if (!/^\w[\w.-]*$/.test(name)) { r.writeHead(404); r.end(); return; }
  try {
    if (q.method === 'POST') { const all = []; for await (const c of q) all.push(c); await writeFile(join(shots, name), Buffer.concat(all)); r.end('kept'); }
    else r.end(await readFile(name === 'game.js' ? join(here, name) : join(shots, name)));
  } catch { r.writeHead(404); r.end('not found'); }
}).listen(5198, '127.0.0.1', () => console.log('pictures go to testkit/shots'));
