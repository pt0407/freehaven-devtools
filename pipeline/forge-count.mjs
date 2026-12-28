// How many really different models the forge makes: builds the finest shape of
// every family for a run of numbers and compares them all.
//   node tools/forge-count.mjs <numbers per family> <share, like 0of4>
import { createHash } from 'node:crypto';
import { KINDS } from '../src/forge/kinds/index.js';
import { shape } from '../src/forge/make.js';

const each = +process.argv[2] || 1000, [part, of] = (process.argv[3] || '0of1').split('of').map(Number), names = Object.keys(KINDS), t = Date.now();
let made = 0, bad = 0, same = 0; const few = [];
names.forEach((name, i) => {
  if (i % of !== part) return;
  const seen = new Set();
  for (let s = 0; s < each; s++) {
    const f = shape(KINDS[name], name, s), a = new Float32Array(f.solid.pos.concat(f.leaf.pos)), h = createHash('md5').update(a).update(new Uint8Array(f.solid.col.concat(f.leaf.col))).digest('base64');
    if (!a.length || a.some((v) => !Number.isFinite(v))) bad++;
    seen.add(h); made++;
  }
  same += each - seen.size; if (seen.size < each) few.push(`${name} ${seen.size}`);
});
console.log(JSON.stringify({ part, families: names.filter((_, i) => i % of === part).length, made, different: made - same, bad, few, seconds: (Date.now() - t) / 1000 }));
