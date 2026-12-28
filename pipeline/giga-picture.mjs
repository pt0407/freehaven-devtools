// Draws the baked giga map as raw pixels, in strips, one to each thread.
//   node tools/giga-picture.mjs out.rgb
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Land, SHEET, mix, clamp, ground } from '../src/giga/land.js';

const K = +process.argv[3] || (isMainThread ? 2 : workerData[2]), W = SHEET.w * SHEET.cell / K, H = SHEET.h * SHEET.cell / K, STRIPS = 4;
if (isMainThread) {
  const px = Buffer.alloc(W * H * 3);
  await Promise.all(Array.from({ length: STRIPS }, (_, n) => new Promise((ok, no) => {
    const from = Math.floor(H * n / STRIPS), w = new Worker(fileURLToPath(import.meta.url), { workerData: [from, Math.floor(H * (n + 1) / STRIPS), K] });
    w.on('message', (part) => { px.set(part, from * W * 3); ok(); }); w.on('error', no);
  })));
  writeFileSync(process.argv[2], px);
  console.log(W, H);
} else {
  const from = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'giga'), file = readFileSync(join(from, 'land.bin'));
  const land = new Land(new Int16Array(file.buffer, file.byteOffset, file.length / 2), JSON.parse(readFileSync(join(from, 'giga.json'))));
  const [j0, j1] = workerData, part = new Uint8Array(W * (j1 - j0) * 3), a = {}, col = [];
  for (let j = j0; j < j1; j++) for (let i = 0; i < W; i++) {
    const x = (SHEET.x0 + i * K) * 1000, z = (SHEET.z0 + j * K) * 1000, o = ((j - j0) * W + i) * 3;
    land.at(x, z, a);
    if (a.water != null) { const d = clamp(-a.sea / 60, 0, 1); part[o] = mix(62, 20, d); part[o + 1] = mix(112, 48, d); part[o + 2] = mix(142, 82, d); continue; }
    const shade = clamp(1 + (a.y - land.height(x - 2000, z - 2000)) / 900, 0.55, 1.5);
    ground(x, z, a, 0, col);
    for (let c = 0; c < 3; c++) part[o + c] = clamp(col[c] * shade, 0, 255);
  }
  parentPort.postMessage(part);
}
