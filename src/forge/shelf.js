// Where made models live while they are wanted. Ask for one by family and
// number: a worker makes it, and it takes a slot in one of two big buffers, one
// draw for everything solid and one for all the leaves. Each level of detail has
// its own slot, taken when something stands near enough to need it and given up
// to the next when nothing has used it for longest.
import * as THREE from 'three';
import { skins, hardMaterial, leafMaterial, leafShadow } from './skins.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Sphere();

function geometry(pack) {
  const g = new THREE.BufferGeometry();
  for (const [name, a, size, norm] of [['position', pack.position, 3], ['normal', pack.normal, 4, true], ['uv', pack.uv, 2, true], ['color', pack.color, 4, true], ['bake', pack.bake, 4, true]]) g.setAttribute(name, new THREE.BufferAttribute(a, size, !!norm));
  g.setIndex(new THREE.BufferAttribute(pack.index, 1));
  return g;
}

const speck = () => geometry({ position: new Float32Array(9).fill(-900), normal: new Int8Array(12), uv: new Int16Array(6), color: new Uint8Array(12), bake: new Uint8Array(12), index: new Uint32Array([0, 1, 2]) });

// which stretches of a long buffer are free: the smallest that will do is taken,
// and what is given back joins up with the free ground on either side
class Ground {
  constructor(from, to) { this.free = [[from, to - from]]; this.left = to - from; }
  take(n) {
    let best = -1; for (let i = 0; i < this.free.length; i++) if (this.free[i][1] >= n && (best < 0 || this.free[i][1] < this.free[best][1])) best = i;
    if (best < 0) return -1;
    const f = this.free[best], at = f[0]; f[0] += n; f[1] -= n; if (!f[1]) this.free.splice(best, 1);
    this.left -= n; return at;
  }
  give(at, n) {
    const { free } = this; let i = 0; while (i < free.length && free[i][0] < at) i++;
    free.splice(i, 0, [at, n]); this.left += n;
    if (free[i + 1] && at + n === free[i + 1][0]) { free[i][1] += free[i + 1][1]; free.splice(i + 1, 1); }
    if (i && free[i - 1][0] + free[i - 1][1] === at) { free[i - 1][1] += free[i][1]; free.splice(i, 1); }
  }
}

const SLOTS = 1500;      // at most this many different shapes at once

class Store {
  constructor(material, vertices, most, name) {
    const b = (this.mesh = new THREE.BatchedMesh(most, vertices, vertices * 2.2 | 0, material));
    b.name = name; b.sortObjects = false; b.frustumCulled = false; b.receiveShadow = b.castShadow = true; b.matrixAutoUpdate = false;
    // a speck, so that its shaders can be made ready before the first model is
    this.mesh.addInstance(this.mesh.addGeometry(speck(), 3, 3));
    this.corners = new Ground(SLOTS * 3, vertices); this.sides = new Ground(SLOTS * 3, vertices * 2.2 | 0); this.ids = []; this.made = 1; this.clock = 0; this.held = new Set(); this.most = most;
  }
  // room for this many corners, or nothing if everything there is stands in the street
  #room(v, n) {
    for (;;) {
      const a = this.ids.length || this.made < SLOTS ? this.corners.take(v) : -1, b = a < 0 ? -1 : this.sides.take(n);
      if (b >= 0) {
        let id = this.ids.pop(); if (id === undefined) { id = this.mesh.addGeometry(speck(), 3, 3); this.made++; }
        const info = this.mesh._geometryInfo[id]; info.vertexStart = a; info.indexStart = b; info.reservedVertexCount = v; info.reservedIndexCount = n;
        const s = { id, v, n, users: 0, seen: ++this.clock }; this.held.add(s); return s;
      }
      if (a >= 0) this.corners.give(a, v);
      let old = null; for (const s of this.held) if (!s.users && (!old || s.seen < old.seen)) old = s;
      if (!old) return null;
      this.drop(old);
    }
  }
  put(pack) { return this.join([{ pack }]); }
  // several things in one slot, each turned and set where it stands, seen from `o`.
  // It writes into the big buffers itself: three's own way also clears all the
  // room that is left over, which takes longer than the rest together
  join(list, o = null) {
    let v = 0, n = 0; for (const { pack } of list) { v += pack.position.length / 3; n += pack.index.length; }
    const slot = this.#room(v, n); if (!slot) return null;
    const { geometry: g } = this.mesh, { position, normal, uv, color, bake } = g.attributes, info = this.mesh._geometryInfo[slot.id], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    let a = info.vertexStart, b = info.indexStart;
    for (const { pack, t } of list) {
      const P0 = pack.position, N0 = pack.normal, count = P0.length / 3, out = position.array, nor = normal.array, index = pack.index, to = g.index.array;
      const c = t ? Math.cos(t.yaw) : 1, s = t ? Math.sin(t.yaw) : 0, k = t ? t.k : 1, w = t ? k * t.wide : 1, x0 = t ? t.x - o.x : 0, y0 = t ? t.y - o.y : 0, z0 = t ? t.z - o.z : 0;
      for (let i = 0, q = a * 3, m = a * 4; i < count; i++, q += 3, m += 4) {
        const px = P0[i * 3] * w, pz = P0[i * 3 + 2] * k, x = px * c + pz * s + x0, y = P0[i * 3 + 1] * k + y0, z = pz * c - px * s + z0;
        out[q] = x; out[q + 1] = y; out[q + 2] = z;
        if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y; if (z < lo[2]) lo[2] = z; if (z > hi[2]) hi[2] = z;
        const nx = N0[i * 4], nz = N0[i * 4 + 2]; nor[m] = nx * c + nz * s; nor[m + 1] = N0[i * 4 + 1]; nor[m + 2] = nz * c - nx * s; nor[m + 3] = N0[i * 4 + 3];
      }
      uv.array.set(pack.uv, a * 2); color.array.set(pack.color, a * 4); bake.array.set(pack.bake, a * 4);
      for (let i = 0; i < index.length; i++) to[b + i] = a + index[i];
      a += count; b += index.length;
    }
    for (const q of [position, normal, uv, color, bake]) { q.addUpdateRange(info.vertexStart * q.itemSize, v * q.itemSize); q.needsUpdate = true; }
    g.index.addUpdateRange(info.indexStart, n); g.index.needsUpdate = true;
    info.vertexCount = v; info.indexCount = info.count = n; info.start = info.indexStart;
    info.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); info.boundingSphere = info.boundingBox.getBoundingSphere(new THREE.Sphere());
    this.mesh._visibilityChanged = true;
    return slot;
  }
  // one standing of a slot: a new one, or the same one with something else in it
  stand(was, slot, matrix) {
    if (was) { was.slot.users--; was.slot.seen = ++this.clock; }
    if (!slot) { if (was) this.mesh.deleteInstance(was.i); return null; }
    if (was) this.mesh.setGeometryIdAt(was.i, slot.id); else { if (this.mesh.instanceCount >= this.most - 4) return null; was = { i: this.mesh.addInstance(slot.id) }; }
    this.mesh.setMatrixAt(was.i, matrix); was.slot = slot; slot.users++;
    return was;
  }
  drop(s) { const { vertexStart, indexStart } = this.mesh._geometryInfo[s.id]; this.held.delete(s); this.corners.give(vertexStart, s.v); this.sides.give(indexStart, s.n); this.ids.push(s.id); s.gone = true; }
}

// What stands further off than this is drawn a whole patch of ground at a time:
// on this hardware every separate piece costs as much as a thousand triangles.
// Crops (by smaller patches) and undergrowth are never drawn one by one.
const NEAR = 44, MIDDLE = 115, PATCH = 40, ROWS = 24, BIG = 6.6;
const CROPS = new Set(['corn', 'wheat', 'cotton', 'peanuts', 'cordgrass']), GROWN = new Set([...CROPS, 'fern', 'tallgrass', 'reeds']);

export class Shelf {
  constructor(scene, night, { solid = 620000, leaf = 170000, most = 5000, workers = 2, reach = 1, patches = false } = {}) {
    Object.assign(this, { scene, night, reach, patches: patches ? new Map() : null, budget: { solid, leaf, most } });
    this.models = new Map();         // "family:number" -> what the worker sent
    this.things = new Set();         // everything standing somewhere
    this.asked = new Map(); this.queue = []; this.next = 1; this.at = new THREE.Vector3(1e9, 0, 0);
    this.workers = Array.from({ length: workers }, () => Object.assign(new Worker('/src/forge/worker.js', { type: 'module' }), { busy: 0 }));
    this.made = this.failed = 0;
    this.ready = new Promise((done) => {
      const [first] = this.workers; first.onmessage = ({ data }) => { if (data.skins) { this.#dress(skins(data.skins)); this.#listen(); done(this); } };
      first.postMessage({ draw: true });
    });
  }
  #dress(set) {
    const { solid, leaf, most } = this.budget;
    this.set = set;
    this.solid = new Store(hardMaterial(set, this.night), solid, most, 'forge'); this.leaf = new Store(leafMaterial(set), leaf, most, 'forge leaves');
    this.leaf.mesh.customDepthMaterial = leafShadow(set);
    this.scene.add(this.solid.mesh, this.leaf.mesh);
  }
  #listen() {
    for (const w of this.workers) w.onmessage = ({ data }) => {
      w.busy--; const key = this.asked.get(data.id); this.asked.delete(data.id);
      if (data.error) { this.failed++; console.error('forge:', key, data.error); } else { this.made++; const m = data.model; m.slots = [null, null, null]; m.seen = performance.now(); if (this.waiting?.has(key)) { this.models.set(key, m); this.stale = true; } }
      const orders = this.orders?.get(key); if (orders) { this.orders.delete(key); for (const done of orders) done(data.model || null); }
      this.#feed();
    };
    this.#feed();
  }
  #feed() {
    for (const w of this.workers) while (w.busy < 2 && this.queue.length) { const [kind, seed, words, key, now] = this.queue.shift(), id = this.next++; if (!now && this.wanted && !this.wanted(key)) { this.waiting.delete(key); continue; } this.asked.set(id, key); w.busy++; w.postMessage({ id, kind, seed, words }); }
  }

  // one to be used elsewhere, made ahead of all that the street is waiting for
  fetch(kind, seed, words = '') {
    const key = Shelf.key(kind, seed, words), had = this.models.get(key);
    if (had) return Promise.resolve(had);
    return new Promise((done) => {
      const list = (this.orders ||= new Map()).get(key); if (list) { list.push(done); return; }
      this.orders.set(key, [done]); this.queue.unshift([kind, seed, words, key, true]); this.#feed();
    });
  }

  // stands one somewhere. It shows once it is made. `wide` stretches it sideways,
  // so that a run of fence comes out even
  add(kind, seed, x, y, z, yaw = 0, { k = 1, wide = 1, words = '' } = {}) {
    const key = Shelf.key(kind, seed, words), t = { kind, seed, key, x, y, z, yaw, k, wide, level: 3, a: null, b: null };
    this.things.add(t);
    if (this.patches) this.#join(t);
    if (!this.models.has(key) && !this.waiting?.has(key)) { (this.waiting ||= new Set()).add(key); this.queue.push([kind, seed, words, key]); if (this.solid) this.#feed(); }
    this.stale = true;
    return t;
  }
  remove(t) {
    this.#show(t, 3); this.things.delete(t);
    const p = t.patch; if (!p) return;
    p.all.delete(t); p.out.delete(t); if (t.in) p.torn = true;
    if (!p.all.size) { this.#part(p); this.patches.delete(p.key); }
  }

  // set down somewhere else: only for what stands on its own, as in the gallery
  move(t, x, y, z, yaw = t.yaw) { this.#show(t, 3); Object.assign(t, { x, y, z, yaw, matrix: null }); this.stale = true; }

  // ---- patches ----

  #join(t) {
    const rows = GROWN.has(t.kind), crop = CROPS.has(t.kind), side = crop ? ROWS : PATCH, key = (crop ? 'c' : rows ? 'r' : '') + Math.floor(t.x / side) + ',' + Math.floor(t.z / side);
    let p = this.patches.get(key); if (!p) this.patches.set(key, p = { key, rows, all: new Set(), out: new Set(), x0: t.x, x1: t.x, z0: t.z, z1: t.z, tier: -1, made: 0, o: { x: t.x, y: t.y, z: t.z }, a: null, b: null });
    p.all.add(t); p.out.add(t); t.patch = p; t.in = false;
    if (t.x < p.x0) p.x0 = t.x; if (t.x > p.x1) p.x1 = t.x; if (t.z < p.z0) p.z0 = t.z; if (t.z > p.z1) p.z1 = t.z;
  }
  // how a patch this far off is drawn: -1 one by one, else how coarse
  #tier(p, d) {
    const r = this.reach, edge = (v, i) => d < v * r * (p.tier >= 0 && p.tier <= i ? 1.08 : 1);
    if (p.rows) return edge(20, 0) ? 0 : edge(62, 1) ? 1 : 2;
    return d < NEAR * r * (p.tier < 0 ? 1.08 : 1) ? -1 : edge(MIDDLE, 1) ? 1 : 2;
  }
  // the patch is one thing from here on
  #build(p, tier, d) {
    const solid = [], leaf = [], all = [];
    for (const t of p.all) {
      const m = t.model; if (!m || (!p.rows && m.size > BIG && !(m.unit < BIG))) continue;
      all.push(t); if (tier === 2 && m.far[2] < d) continue;
      const fine = m.out[1], out = m.out[p.rows ? tier : tier === 1 && ((fine.solid?.position.length || 0) + (fine.leaf?.position.length || 0)) < 800 ? 1 : 2];
      if (out.solid) solid.push({ pack: out.solid, t }); if (out.leaf) leaf.push({ pack: out.leaf, t });
    }
    const a = solid.length ? this.solid.join(solid, p.o) : null, b = leaf.length ? this.leaf.join(leaf, p.o) : null;
    p.made = performance.now(); p.torn = false;
    if ((solid.length && !a) || (leaf.length && !b)) { p.late = p.made + 2000 + Math.random() * 1500; this.full = (this.full || 0) + 1; if (p.tier >= 0) this.#part(p); return; }
    M.makeTranslation(p.o.x, p.o.y, p.o.z);
    const was = [p.a?.slot, p.b?.slot];
    p.a = this.solid.stand(p.a, a, M); p.b = this.leaf.stand(p.b, b, M); p.tier = tier; this.#lose(was);
    for (const t of all) { t.in = true; p.out.delete(t); this.#show(t, 3); }
  }
  // what a patch was drawn from is no use to anything else
  #lose([a, b]) { if (a && !a.users) this.solid.drop(a); if (b && !b.users) this.leaf.drop(b); }
  // everything in it fetched to be seen close to, a few a frame, before it is taken apart
  #fetch(p, at) {
    for (const t of p.all) { if (!t.in) continue; const level = this.#fit(t, t.model, at); if (level > 2 || this.#has(t.model, level)) continue; if (performance.now() > this.until) return false; this.#slot(t.model, level); }
    return true;
  }
  // and many again
  #part(p) {
    const was = [p.a?.slot, p.b?.slot];
    p.a = this.solid.stand(p.a, null); p.b = this.leaf.stand(p.b, null); p.tier = -1; this.#lose(was);
    for (const t of p.all) if (t.in) { t.in = false; p.out.add(t); }
  }
  #patchwork(at, force) {
    const now = performance.now(), todo = []; this.again = Infinity;
    this.until = now + (force ? 1e9 : 1.2);
    for (const p of this.patches.values()) {
      const d = Math.hypot(Math.max(p.x0 - at.x, 0, at.x - p.x1), Math.max(p.z0 - at.z, 0, at.z - p.z1)), tier = this.#tier(p, d);
      if (tier < 0 && p.tier >= 0) { if (this.#fetch(p, at)) this.#part(p); else this.stale = true; }
      let ready = 0, waits = 0;
      for (const t of p.out) { const m = (t.model ||= this.models.get(t.key)); if (!m) { waits++; continue; } m.far ||= Shelf.far(m.unit || m.size); if (p.rows || m.size <= BIG || m.unit < BIG) ready++; if (!p.rows || p.late) this.#level(t, m, at); }
      if (tier < 0 || now < (p.late || 0)) continue;
      if (tier !== p.tier ? ready || p.tier >= 0 : ready || p.torn) { if (force || now - p.made > (waits ? 1500 : tier === p.tier ? 700 : 0)) todo.push([d, p, tier]); else this.again = Math.min(this.again, now + 300); }
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [d, p, tier] of todo) { if (performance.now() > this.until) { this.stale = true; break; } this.#build(p, tier, d); }
  }
  #matrix(t) { return (t.matrix ||= new THREE.Matrix4().compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.yaw), K.set(t.k * t.wide, t.k, t.k))); }

  #slot(m, level) {
    const had = m.slots[level]; if (had && !had.a?.gone && !had.b?.gone) return had;
    const { solid, leaf } = m.out[level], a = had && !had.a?.gone ? had.a : solid && this.solid.put(solid), b = had && !had.b?.gone ? had.b : leaf && this.leaf.put(leaf);
    if ((solid && !a) || (leaf && !b)) return null;
    return (m.slots[level] = { a, b });
  }
  #show(t, level) {
    if (t.level === level) return;
    const m = t.model || this.models.get(t.key); let s = null;
    if (level < 3) { for (let l = level; l < 3 && !s; l++) { s = this.#slot(m, l); if (s) level = l; } if (!s) level = 3; if (t.level === level) return; }
    const at = level < 3 ? this.#matrix(t) : null;
    t.a = this.solid.stand(t.a, s?.a, at); t.b = this.leaf.stand(t.b, s?.b, at);
    t.level = level;
  }

  static key(kind, seed, words) { return words ? `${kind}:${seed}:${words}` : `${kind}:${seed}`; }
  // one of each material on a thing of its own, as they are worn by what is knocked loose
  loose() { return (this.plain ||= [hardMaterial(this.set, this.night), leafMaterial(this.set)]); }
  samples() { return this.loose().map((m) => { const o = new THREE.Mesh(speck(), m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }).map((o, i) => { if (i) o.customDepthMaterial = this.leaf.mesh.customDepthMaterial; return o; }); }
  static geometry(pack) { return geometry(pack); }

  // how far each level is good for: by the size of the thing
  static far(size) { return [Math.min(46, 7 + size * 6), Math.min(170, 18 + size * 26), Math.min(1100, 45 + size * 75)]; }

  update(at, force = false) {
    if (!this.solid || (!force && !this.stale && this.at.distanceToSquared(at) < 6 && !(performance.now() > this.again))) return;
    this.at.copy(at); this.stale = false;
    if (this.patches) { this.#patchwork(at, force); return; }
    let work = 0;
    for (const t of this.things) {
      const m = (t.model ||= this.models.get(t.key)); if (!m) continue;
      m.far ||= Shelf.far(m.unit || m.size);
      if (this.#level(t, m, at) && !force && ++work > 160) { this.stale = true; break; }
    }
  }
  #fit(t, m, at) {
    const d = Math.hypot(t.x - at.x, t.z - at.z) - m.size * 0.3, r = this.reach * (t.level < 3 ? 1.06 : 1), [a, b, c] = m.far;
    return d < a * r ? 0 : d < b * r ? 1 : d < c * r ? 2 : 3;
  }
  #has(m, level) { const s = m.slots[level]; return !!s && !s.a?.gone && !s.b?.gone; }
  #level(t, m, at) {
    const level = this.#fit(t, m, at); if (level === t.level) return false;
    if (level < 3 && this.until && performance.now() > this.until && !this.#has(m, level)) { this.stale = true; return false; }      // next frame
    this.#show(t, level); return true;
  }
  // forgets models nobody has stood anywhere for a while
  tidy(most = 700) {
    if (this.models.size < most) return;
    const used = new Set(); for (const t of this.things) used.add(t.key);
    for (const [key, m] of this.models) { if (used.has(key)) continue; for (const s of m.slots) if (s) { if (s.a && !s.a.gone && !s.a.users) this.solid.drop(s.a); if (s.b && !s.b.gone && !s.b.users) this.leaf.drop(s.b); } this.models.delete(key); this.waiting.delete(key); if (this.models.size < most * 0.7) break; }
  }
  get busy() { return this.queue.length + this.asked.size; }
}
