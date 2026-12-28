// The part of the giga map the game itself keeps: names, states and highways.
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../../data/giga/', import.meta.url), g = JSON.parse(readFileSync(new URL('giga.json', dir)));
const state = (id) => g.states.findIndex((s) => s.id === id);
const places = [...g.cities.map((c) => [c.name, c.x, c.z, c.r, state(c.state), 1, c.pop]), ...g.towns.map(([name, x, z, pop, s]) => [name, x, z, +(Math.min(2.7, 0.3 + 0.46 * Math.sqrt(pop))).toFixed(2), s, 0, pop])];
writeFileSync(new URL('names.json', dir), JSON.stringify({ states: g.states, places, interstates: g.roads.filter((r) => !r[1]).map(([name, , flat]) => [name, flat.map((v) => Math.round(v / 10) / 100)]) }));
console.log(places.length, 'places');
