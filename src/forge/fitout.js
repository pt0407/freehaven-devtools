// Made models as the furniture of a room. The room is laid out at once, from a
// rough outline of each thing, so that its walls, its seats and its light can be
// worked out; the things themselves come from the workers a moment later, and are
// joined into one mesh for what is solid and one for leaves: two draws a room.
import * as THREE from 'three';
import { Form, dice, hash, word, SKIN } from './form.js';
import { KINDS } from './kinds/index.js';
import { hardMaterial, leafMaterial, leafShadow } from './skins.js';
import { Shelf } from './shelf.js';

const SHAPES = ['box', 'board', 'lathe', 'rod', 'tube', 'bar', 'sweep', 'prism', 'sheet', 'ball', 'loft', 'card', 'net', 'text'];
const MOST = 520000;         // triangles in one room; past this the largest things are drawn plainer
const known = new Map();

// where the pieces of a thing are and what colour, and the lamps in it
function outline(kind, seed, words) {
  const key = Shelf.key(kind, seed, words), had = known.get(key);
  if (had) return had;
  const K = KINDS[kind], f = new Form(2, 0), parts = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; f.least = 0.13;
  let deep = 0;
  for (const name of SHAPES) {
    const draw = f[name]; if (!draw) continue;
    f[name] = function (...a) {
      const from = [f.solid.pos.length, f.leaf.pos.length]; deep++;
      const out = draw.apply(f, a);
      if (--deep) return out;
      const p = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      [f.solid, f.leaf].forEach((m, k) => { for (let i = from[k]; i < m.pos.length; i++) { const v = m.pos[i], c = i % 3; if (v < p[c]) p[c] = v; if (v > p[c + 3]) p[c + 3] = v; } });
      if (p[0] > p[3]) return out;
      for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[c]); hi[c] = Math.max(hi[c], p[c + 3]); }
      const wide = [p[3] - p[0], p[4] - p[1], p[5] - p[2]].sort((q, w) => w - q);
      if (wide[1] > 0.1) parts.push([...p, f.colour[0] / 255, f.colour[1] / 255, f.colour[2] / 255, f.skin === SKIN.GLOW ? 1 : 0]);
      return out;
    };
  }
  K.make(f, dice(hash(word(kind) + Math.imul(seed + 1, 2654435761))), words);
  const made = { parts, lo, hi, lights: f.lights, stop: !!K.stop };
  known.set(key, made); if (known.size > 500) known.delete(known.keys().next().value);
  return made;
}

// everything joined, each turned and set where it stands
function gather(list) {
  let v = 0, n = 0; for (const { pack } of list) { v += pack.position.length / 3; n += pack.index.length; }
  const all = { position: new Float32Array(v * 3), normal: new Int8Array(v * 4), uv: new list[0].pack.uv.constructor(v * 2), color: new Uint8Array(v * 4), bake: new Uint8Array(v * 4), index: new Uint32Array(n) };
  let a = 0, b = 0;
  for (const { pack, t } of list) {
    const c = Math.cos(t.yaw) , s = Math.sin(t.yaw), { k, wide } = t, P = pack.position, N = pack.normal, count = P.length / 3;
    for (let i = 0; i < count; i++) {
      const x = P[i * 3] * k * wide, z = P[i * 3 + 2] * k, q = (a + i) * 3, m = (a + i) * 4, nx = N[i * 4], nz = N[i * 4 + 2];
      all.position[q] = x * c + z * s + t.x; all.position[q + 1] = P[i * 3 + 1] * k + t.y; all.position[q + 2] = z * c - x * s + t.z;
      all.normal[m] = nx * c + nz * s; all.normal[m + 1] = N[i * 4 + 1]; all.normal[m + 2] = nz * c - nx * s; all.normal[m + 3] = N[i * 4 + 3];
    }
    all.uv.set(pack.uv, a * 2); all.color.set(pack.color, a * 4); all.bake.set(pack.bake, a * 4);
    for (let i = 0; i < pack.index.length; i++) all.index[b + i] = a + pack.index[i];
    a += count; b += pack.index.length;
  }
  return Shelf.geometry(all);
}

const size = (o) => ((o.solid?.index.length || 0) + (o.leaf?.index.length || 0)) / 3;

export class Fitout {
  static shelf = null;                 // the game's: main.js
  static glow = { value: 0.22 };       // how brightly a lit thing shines indoors
  constructor(plan) { this.plan = plan; this.list = []; this.sets = new Map(); }

  // stands one at (x, z) looking the way `yaw` does (0 is away from the door), and
  // answers with its outline. `same`: every one asked for under that name is alike
  stand(kind, x, z, yaw = 0, { y = 0, k = 1, wide = 1, words = '', seed = null, same = null, solid = null } = {}) {
    const { plan } = this;
    if (seed === null) {
      if (same !== null) { const name = `${kind} ${same}`; if (!this.sets.has(name)) this.sets.set(name, Math.floor(plan.random() * 1e6)); seed = this.sets.get(name); } else seed = Math.floor(plan.random() * 1e6);
    }
    words = String(words);
    const o = outline(kind, seed, words), c = Math.cos(yaw), s = Math.sin(yaw), t = { kind, seed, words, x, y, z, yaw, k, wide };
    this.list.push(t);
    const box = (p) => {
      const out = [1e9, p[1] * k + y, 1e9, -1e9, p[4] * k + y, -1e9];
      for (const px of [p[0], p[3]]) for (const pz of [p[2], p[5]]) { const q = px * k * wide, w = pz * k, wx = q * c + w * s + x, wz = w * c - q * s + z; out[0] = Math.min(out[0], wx); out[3] = Math.max(out[3], wx); out[2] = Math.min(out[2], wz); out[5] = Math.max(out[5], wz); }
      return out;
    };
    for (const p of o.parts) { const [x0, y0, z0, x1, y1, z1] = box(p); plan.parts.push([x0 + plan.cx, y0, z0 + plan.cz, x1 + plan.cx, y1, z1 + plan.cz, p[6], p[7], p[8], p[9]]); }
    // a lamp counts for more than the size of its bulb
    for (const [lx, ly, lz, colour] of o.lights) {
      const [x0, y0, z0, x1, y1, z1] = box([lx - 0.13, ly - 0.13, lz - 0.13, lx + 0.13, ly + 0.13, lz + 0.13]), [r, g, b] = colour || [1, 0.8, 0.55], top = Math.max(r, g, b, 0.01) / 7;
      plan.parts.push([x0 + plan.cx, y0, z0 + plan.cz, x1 + plan.cx, y1, z1 + plan.cz, r / top, g / top, b / top, 1]);
    }
    const b = box([...o.lo, ...o.hi]);
    if (solid ?? (o.stop && b[4] > 0.25 && b[1] < 1.6)) plan.solid((b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[3] - b[0], b[5] - b[2], b[4]);
    return { x0: b[0], y0: b[1], z0: b[2], x1: b[3], y1: b[4], z1: b[5], top: b[4] };
  }

  // the things themselves, into `group` as soon as they are made
  async make(group) {
    const { shelf } = Fitout, { list, plan } = this;
    if (!shelf || !list.length) return;
    await shelf.ready;
    const models = await Promise.all(list.map((t) => shelf.fetch(t.kind, t.seed, t.words)));
    if (this.gone) return;
    const got = list.map((t, i) => ({ t, m: models[i], level: 0 })).filter((g) => g.m);
    let all = got.reduce((sum, g) => sum + size(g.m.out[0]), 0);
    for (const g of [...got].sort((a, b) => size(b.m.out[0]) - size(a.m.out[0]))) { if (all < MOST) break; all -= size(g.m.out[0]) - size(g.m.out[1]); g.level = 1; }
    this.count = all; this.own = [];
    for (const part of ['solid', 'leaf']) {
      const packs = got.map(({ t, m, level }) => ({ t, pack: m.out[level][part] })).filter((g) => g.pack);
      if (!packs.length) continue;
      const material = part === 'solid' ? hardMaterial(shelf.set, Fitout.glow) : leafMaterial(shelf.set), mesh = new THREE.Mesh(gather(packs), material);
      if (part === 'leaf') mesh.customDepthMaterial = (Fitout.shade ||= leafShadow(shelf.set));
      mesh.position.set(plan.cx, 0, plan.cz); mesh.castShadow = mesh.receiveShadow = true;
      this.own.push(material); group.add(mesh);
    }
  }
  dispose() { this.gone = true; for (const m of this.own || []) m.dispose(); }
}
