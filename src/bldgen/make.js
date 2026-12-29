// Makes the full models of a square's buildings, as packed buffers: no three.js
// in here, so a worker can do it (worker.js) while the game runs on.
import { Soup, Panes, at, sphere } from './soup.js';
import { steps } from './facade.js';
import { paintSign, SIGN_W, SIGN_H } from './signs.js';

const within = (poly, x, z) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit;
  }
  return hit;
};

// one sheet for the square's signs, two to a row
function lettering(signs, x0, z0) {
  const wide = SIGN_W * 2, tall = SIGN_H * Math.ceil(signs.length / 2), sheet = new OffscreenCanvas(wide, tall), g = sheet.getContext('2d');
  const position = [], normal = [], uv = [], index = [];
  signs.forEach((s, i) => {
    const x = (i % 2) * SIGN_W, y = Math.floor(i / 2) * SIGN_H, k = i * 4;
    paintSign(g, x, y, s.shop);
    const a = x / wide, b = (x + SIGN_W) / wide, top = y / tall, low = (y + SIGN_H) / tall;
    for (const [u, v, s_, t] of [[s.u0, s.y0, a, low], [s.u1, s.y0, b, low], [s.u1, s.y1, b, top], [s.u0, s.y1, a, top]]) {
      const p = at(s.f, u, v, s.d);
      position.push(p[0] - x0, p[1], p[2] - z0);
      normal.push(Math.round(s.f.nx * 127), 0, Math.round(s.f.nz * 127), 0);
      uv.push(s_, t);
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const p = new Float32Array(position);
  return { position: p, normal: new Int8Array(normal), uv: new Float32Array(uv), index: new Uint16Array(index), sphere: sphere(p), sheet: sheet.transferToImageBitmap() };
}

// `plans` from index.js, `floors` the ground each stands on; measured from (x, z)
export function make({ plans, floors, x, z }) {
  const solid = new Soup(), glass = new Panes(), signs = [], stops = [], climb = [];
  plans.forEach((plan, i) => {
    const floor = floors?.[i] || 0, from = [solid.pos.length, glass.pos.length];
    const out = { solid, glass, climb: [], sign: (shop, f, u0, u1, y0, y1, d) => signs.push({ shop, f, u0, u1, y0: y0 + floor, y1: y1 + floor, d }) };
    const work = steps({ ...plan, inside: (px, pz) => within(plan.b.polygon, px, pz) }, out);
    for (;;) { const { done, value } = work.next(); if (done) { stops.push(...value); break; } }
    climb.push(...out.climb.map(([px, pz, nx, nz, low, high, step]) => [px, pz, nx, nz, low + floor, high + floor, step]));
    if (floor) [solid.pos, glass.pos].forEach((pos, k) => { for (let n = from[k] + 1; n < pos.length; n += 3) pos[n] += floor; });
  });
  return { solid: solid.pack(x, z), glass: glass.pack(x, z), signs: signs.length ? lettering(signs, x, z) : null, stops, climb };
}

export const buffersOf = (made) => {
  const out = [];
  for (const part of [made.solid, made.glass, made.signs]) for (const v of Object.values(part || {})) if (v?.buffer) out.push(v.buffer);
  if (made.signs) out.push(made.signs.sheet);
  return out;
};

// the worker, and what it has finished; everybody shares the one
let worker = null;
const finished = new Map(), wanted = new Set();
export class Works {
  ask(key, { plans, floors, x, z }) {
    worker ||= Object.assign(new Worker('/src/bldgen/worker.js', { type: 'module' }), {
      onmessage: ({ data }) => {
        if (data.error) console.warn(data.error);
        if (wanted.delete(data.key)) finished.set(data.key, data.made);
      },
    });
    wanted.add(key);
    // functions do not travel; make() works that one out again
    worker.postMessage({ key, order: { plans: plans.map(({ inside, ...plan }) => plan), floors, x, z } });
  }

  take(key) {
    const made = finished.get(key);
    finished.delete(key);
    return made;
  }

  // gone past it already
  forget(key) { wanted.delete(key); finished.delete(key); }
}
