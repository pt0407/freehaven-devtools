// What fills a great building: stalls with their tables, a shop's shelves, a
// waiting corner, a guarded way in. All of it is the forge's furniture, brought in
// when he comes near (Kit.item).
import { rnd } from './kit.js';

const H = Math.PI / 2;
// a spot `x` to the right of a thing at (u, v) that faces `yaw`, and `z` before it
export const by = (u, v, yaw, x, z) => [u + Math.cos(yaw) * x + Math.sin(yaw) * z, v - Math.sin(yaw) * x + Math.cos(yaw) * z];
const put = (k, kind, at, yaw, more) => k.item(kind, at[0], at[1], yaw, more);

// a stall that sells food, its counter at (u, v), with tables to stand at before it
export function stall(k, u, v, yaw, name, { L = 6, y = 0, tables = 2, seed = 0, far = true } = {}) {
  put(k, 'concession', [u, v], yaw, { words: `${L} ${name.replaceAll(' ', '_')}`, y, far, seed });
  for (let i = 0; i < tables; i++) put(k, 'standtable', by(u, v, yaw, (i - (tables - 1) / 2) * 2.4 + rnd(u, v, i) * 0.6, 3.4 + rnd(v, i, u) * 0.9), rnd(i, u) * 6, { y });
}
// what a wall is good for between two doors: water, bins, machines
export function wallbits(k, u, v, yaw, { y = 0, seed = 0, set = ['waterfountain', 'bintrio', 'vending'] } = {}) { set.forEach((kind, i) => put(k, kind, by(u, v, yaw, (i - (set.length - 1) / 2) * 1.9, 0.45), yaw, { y, seed: seed + i })); }
// sofas about a low table on a rug, something green beside them
export function lounge(k, u, v, yaw, { y = 0, seed = 0, green = 'greentub', far = false } = {}) {
  const at = (x, z) => by(u, v, yaw, x, z); put(k, 'rug', at(0, 0), yaw, { y, seed, k: 1.5 }); put(k, 'sofa', at(0, -1.35), yaw, { y, seed, far }); put(k, 'sofa', at(0, 1.35), yaw + Math.PI, { y, seed, far }); put(k, 'coffeetable', at(0, 0), yaw, { y, seed });
  put(k, 'armchair', at(-2, 0), yaw + H, { y, seed }); put(k, 'armchair', at(2, 0), yaw - H, { y, seed }); if (green) put(k, green, at(2.6, -1.7), yaw, { y, seed, far });
}
// tables for four, `a` across and `b` deep about (u, v)
export function tables(k, u, v, a, b, { y = 0, gap = 3.5, deep = 3.6, green = 0.1 } = {}) { for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) put(k, rnd(i, j, u) < green ? 'greentub' : 'foodtable', [u + (i - (a - 1) / 2) * gap, v + (j - (b - 1) / 2) * deep], rnd(i, j) < 0.5 ? 0 : 0.4, { y, few: 4, seed: i % 4 }); }

// ---- the inside of a shop he can walk into, `w` wide and `d` deep, its door in the middle at (u, v) ----
const SOLD = {
  clothes(p) { for (const s of [-1, 1]) { p('mannequin', s * 3.2, -0.9, 0); p('mannequin', s * 4.5, -1.1, 0.2 * s); p('clothesrail', s * 2.6, -3.6, H); p('clothesrail', s * 5.1, -3.4, H); p('clothesrail', s * 5.1, -5.4, H); } p('foldtable', 0, -3.4, 0); p('foldtable', 0, -5.2, 0); p('wallshelf', -3.4, -8.6, 0); p('wallshelf', 3.4, -8.6, 0); p('mirror', 5.5, -7.2, -H); },
  shoes(p) { for (const s of [-1, 1]) { p('shoewall', s * 5.45, -2.8, -s * H); p('shoewall', s * 5.45, -4.8, -s * H); p('shoewall', s * 5.45, -6.8, -s * H); p('foldtable', s * 3.6, -1.1, 0); p('ottoman', s * 1.7, -4, 0); p('ottoman', s * 2.6, -4.2, 0.5); p('shoewall', s * 3.2, -8.7, 0); } },
  gadgets(p) { for (const s of [-1, 1]) { p('gadgets', s * 3.4, -1.7, 0); p('gadgets', s * 3.4, -4.4, 0); p('tvwall', s * 5.6, -3, -s * H, { y: 1.3 }); p('tvwall', s * 5.6, -4.6, -s * H, { y: 1.3 }); p('tvwall', s * 3.3, -8.85, 0, { y: 1.4 }); } },
  books(p) { for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) p('bookcase', s * 5.5, -1.6 - i * 1.3, -s * H, { k: 1.15 }); p('booktable', s * 3, -1.6, 0); p('booktable', s * 3, -4, H); p('bookcase', s * 3.2, -8.75, 0, { k: 1.15 }); p('bookcase', s * 4.5, -8.75, 0, { k: 1.15 }); } p('armchair', 0, -5.2, 0.3); p('cardrack', 1.6, -6, 0); },
  gems(p) { for (const s of [-1, 1]) { p('gemcase', s * 3.2, -1.2, 0); p('gemcase', s * 4.8, -2.8, -s * H); p('gemcase', s * 4.8, -4.6, -s * H); p('gemcase', s * 2.2, -5, 0); p('ottoman', s * 1.4, -3.4, 0); p('greentub', s * 5.1, -8.2, 0); } p('rug', 0, -3, 0, { k: 1.3 }); },
  toys(p) { for (const s of [-1, 1]) { p('teddy', s * 3, -0.9, 0); p('teddy', s * 4.2, -1.1, 0.4, { k: 0.7 }); p('gondola', s * 3.4, -3.4, H); p('gondola', s * 3.4, -5.9, H); p('wallshelf', s * 5.5, -3, -s * H); p('wallshelf', s * 5.5, -5, -s * H); } p('gumballs', 1.9, -0.8, 0); },
  gifts(p) { for (const s of [-1, 1]) { p('cardrack', s * 1.9, -1, 0); p('booktable', s * 3.8, -1.3, 0); p('wallshelf', s * 5.5, -2.8, -s * H); p('wallshelf', s * 5.5, -4.4, -s * H); p('wallshelf', s * 5.5, -6, -s * H); p('endcap', s * 2.8, -4, 0); p('endcap', s * 2.8, -4.6, Math.PI); p('sweetjars', s * 3.3, -8.7, 0); } },
  home(p) { p('sofa', -3.6, -1.7, 0.2); p('rug', -3.4, -2.9, 0); p('coffeetable', -3.4, -3, 0); p('floorlamp', -5.3, -1.4, 0); p('diningtable', 3.6, -2, 0); p('chair', 3.6, -1.1, Math.PI); p('chair', 3.6, -2.9, 0); p('houseplant', 5.3, -1.2, 0); p('dresser', -5.3, -5.4, H); p('bed', 3.7, -6.2, 0); p('nightstand', 5.2, -7, 0); p('armchair', -2.6, -5.2, 0.6); p('bookcase', -3.6, -8.75, 0); },
};
const KINDS = Object.keys(SOLD);
export function shop(k, u, v, yaw, seed, { y = 0, sort = KINDS[seed % KINDS.length], few = 3, wide = 12 } = {}) {
  const p = (kind, x, z, turn, more = {}) => { const { y: up = 0, ...rest } = more; put(k, kind, by(u, v, yaw, x * wide / 12, z), yaw + turn, { y: y + up, few, seed: seed % few, ...rest }); };
  SOLD[sort](p); p('counter', 0, -7.2, 0, { words: '2.4 till' });
}
