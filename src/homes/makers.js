// One of a few threads that build the houses: shapes them, shades them, packs them.
import { Library } from './library.js';
import { Shade, bake } from '../forge/bake.js';

const pack = (s) => (s.pos.length ? s.pack(0, 0) : null);

// the soft shading: outside by what is outside, the rooms by walls and rooms together
export function shaded(a, b, c) {
  const near = new Shade([a.solid]);
  bake(a.solid, near, { tol: 0.07, least: 0.2 });
  if (a.inside.pos.length) bake(a.inside, new Shade([a.inside], { ground: false, fine: 72 }), { tol: 0.08, least: 0.25, grime: 0 });
  bake(b.solid, near, { tol: 0.14, least: 0.7, most: 12 });
  bake(c.solid, near, { tol: 0.25, least: 2, most: 40 });
}

self.onmessage = async ({ data: { recipes, first, step, version } }) => {
  try {
    const { build, leaf } = await import(`./build.js${version ? `?v=${version}` : ''}`), { list } = new Library(recipes), out = [], give = [];
    const keep = (p) => { if (p) for (const v of Object.values(p)) if (v?.buffer) give.push(v.buffer); return p; };
    for (let i = first; i < list.length; i += step) {
      const [a, b, c] = [0, 1, 2].map((d) => build(list[i], d));
      shaded(a, b, c);
      const { solid, inside, panes, ...plan } = a;
      out.push([i, { plan, solids: [a, b, c].map((x) => keep(pack(x.solid))), inside: keep(pack(inside)), panes: panes.pos.length ? keep(panes.pack(0, 0)) : null }]);
    }
    const leaves = first ? null : Object.fromEntries(['door', 'glassdoor'].map((k) => { const s = leaf(k).solid; bake(s, new Shade([s], { ground: false, fine: 32 }), { least: 9 }); return [k, { pack: keep(pack(s)) }]; }));
    self.postMessage({ out, leaves }, give);
  } catch (e) { self.postMessage({ error: e.stack || String(e) }); }
};
