// The list of rooms the window shader and the building maker go by, written from
// glimpse/rooms.js: which layer each is, how deep, and the trades it stands for.
//   node tools/rooms.mjs
import { writeFileSync } from 'node:fs';
import { ROOMS, NAMES } from '../src/glimpse/rooms.js';
const is = (n, ...k) => k.some((q) => ROOMS[n].for.includes(q)), group = [[], [], [], []];      // shops, lobbies, offices, homes
for (const n of NAMES) group[is(n, 'lobby') ? 1 : is(n, 'office') ? 2 : is(n, 'flat') ? 3 : 0].push(n);
const order = group.flat(); if (order.join() !== NAMES.join()) throw new Error('keep shops, lobbies, offices and homes together and in that order');
const trades = {}; NAMES.forEach((n, i) => { for (const t of ROOMS[n].for) (trades[t] ||= []).push(i); });
const from = group.map((g) => NAMES.indexOf(g[0])), many = group.map((g) => g.length), deep = group.map((g) => ROOMS[g[0]].size[2]);
writeFileSync(new URL('../src/glimpse/list.js', import.meta.url), `// Written by tools/rooms.mjs. In order: shops, lobbies, offices, homes.\nexport const NAMES = ${JSON.stringify(NAMES)};\nexport const FROM = ${JSON.stringify(from)}, MANY = ${JSON.stringify(many)}, DEEP = ${JSON.stringify(deep)};\nexport const TRADES = ${JSON.stringify(trades)};\n`);
console.log(NAMES.length, 'rooms', from, many, deep);
