// Stands up the buildings of the giga map. Far off each is a few dozen
// triangles; near, all of it; and the ones he is beside have real rooms in them,
// furnished, with doors that open. Everything is remade from recipes/buildings.json
// the moment that file is saved.
import { kept } from '../keep.js';
import * as THREE from 'three';
import { Library } from './library.js';
import { homeMaterial, paneMaterial, clearMaterial, dye, MOST } from './material.js';
import { Furniture } from './furniture.js';
import { Boards } from './boards.js';
import { settledBatch } from '../pace.js';

const CLOSE = 75, MIDDLE = 270, FAR = 1000, SOLID = 90, OPEN = 24;
const smooth = (t) => t * t * (3 - 2 * t);

function geometry(p, extra) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.normal, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2, true));
  if (extra) { g.setAttribute('pane', new THREE.BufferAttribute(p.pane, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(p.kind, 2)); } else { g.setAttribute('color', new THREE.BufferAttribute(p.color, 4, true)); g.setAttribute('bake', new THREE.BufferAttribute(p.bake || new Uint8Array(p.position.length / 3 * 4).fill(255).map((v, i) => (i % 4 ? 0 : v)), 4, true)); };
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(p.index), 1));
  return g;
}

export class Homes {
  constructor(scene, night, world) {
    this.scene = scene;
    this.world = world;
    this.many = 0; this.squares = new Map();         // map square -> its lots
    this.near = [];                   // lots close enough to stop him
    this.open = [];                   // and those whose rooms are real
    this.solid = homeMaterial(night);
    this.glass = paneMaterial(night);
    this.clear = clearMaterial();
    this.version = 0;
    this.at = new THREE.Vector3(1e9, 0, 0);
    this.furniture = new Furniture(scene);
    this.boards = new Boards(scene, night);
  }

  // a speck of what is in an open house and not on the street, for rehearse.js
  samples() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(12), 4, true));
    return [new THREE.Mesh(g, this.clear), ...this.furniture.samples()];
  }

  async load() {
    await this.make(await (await fetch('/recipes/buildings.json')).json());
    this.#listen();
  }

  // every model of every recipe, in one buffer. Built on a few threads at once
  async make(recipes) {
    const t = performance.now(), turn = (this.turn = (this.turn || 0) + 1), library = new Library(recipes), step = 4;
    const parts = await kept('homes', ['/src/homes/makers.js', '/src/homes/build.js'], recipes, () => Promise.all(Array.from({ length: step }, (_, first) => new Promise((done, fail) => {
      const w = new Worker('/src/homes/makers.js', { type: 'module' });
      w.onmessage = ({ data }) => { w.terminate(); if (data.error) fail(new Error(data.error)); else done(data); };
      w.onerror = (e) => { w.terminate(); fail(new Error(e.message || 'a builder did not start')); };
      w.postMessage({ recipes, first, step, version: this.version });
    }))));
    if (turn !== this.turn) return;          // saved again meanwhile
    this.#clear();
    this.library = library;
    this.models = [];
    for (const { out } of parts) for (const [i, x] of out) this.models[i] = { m: library.list[i], ...x };
    this.leaves = parts.find((q) => q.leaves).leaves;
    const all = [...this.models.flatMap((x) => [...x.solids, x.inside]), ...Object.values(this.leaves).map((l) => l.pack)].filter(Boolean), glass = this.models.map((x) => x.panes).filter(Boolean);
    const sum = (list, f) => list.reduce((n, p) => n + f(p), 0), batch = (list, material) => { const b = new THREE.BatchedMesh(MOST, sum(list, (p) => p.position.length / 3), sum(list, (p) => p.index.length), material); b.sortObjects = false; b.frustumCulled = false; b.receiveShadow = true; b.matrixAutoUpdate = false; return b; };
    this.batch = batch(all, this.solid); this.batch.castShadow = true; this.batch.name = 'homes';
    this.panes = batch(glass, this.glass); this.panes.name = 'home windows';
    for (const x of this.models) { x.ids = x.solids.map((p) => this.batch.addGeometry(geometry(p))); x.room = x.inside && this.batch.addGeometry(geometry(x.inside)); x.pane = x.panes && this.panes.addGeometry(geometry(x.panes, true)); x.solids = x.inside = null; }
    for (const l of Object.values(this.leaves)) l.id = this.batch.addGeometry(geometry(l.pack));
    settledBatch(this.batch, all.length); settledBatch(this.panes, glass.length);
    this.scene.add(this.batch, this.panes);
    this.at.set(1e9, 0, 0);
    this.took = performance.now() - t;
  }

  #clear() {
    for (const h of [...this.open]) this.#close(h);
    for (const h of [...this.near]) this.#pass(h);
    for (const lots of this.squares.values()) for (const h of lots) { h.i = h.p = h.doors = null; h.level = 3; }
    for (const b of [this.batch, this.panes]) if (b) { this.scene.remove(b); b.dispose(); }
  }

  // ---- what the map hands over ----

  addSquare(key, tile, pieces) {
    const lots = [], ox = tile.x0 + tile.size / 2, oz = tile.z0 + tile.size / 2;
    for (const p of pieces) for (let i = 0; i < p.length; i += 10) lots.push({ x: p[i] + ox, z: p[i + 1] + oz, y: p[i + 2], yaw: p[i + 3], id: Math.round(p[i + 4]), r: p[i + 5], back: p[i + 6], gap: p[i + 7], rear: p[i + 8], zone: p[i + 9], level: 3, i: null, p: null, doors: null });
    this.squares.set(key, lots);
    this.at.set(1e9, 0, 0);
  }

  removeSquare(key) {
    for (const h of this.squares.get(key) || []) this.#show(h, 3);
    this.squares.delete(key);
  }

  // is a spot under one of the roofs near here, or on its drive
  covers(x, z) {
    for (const lots of this.squares.values()) {
      const grid = (lots.grid ||= lots.reduce((g, h) => { const k = `${Math.floor(h.x / 80)},${Math.floor(h.z / 80)}`; if (!g.has(k)) g.set(k, []); g.get(k).push(h); return g; }, new Map()));
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const h of grid.get(`${Math.floor(x / 80) + a},${Math.floor(z / 80) + b}`) || []) { const m = this.library.list[h.id], dx = x - h.x, dz = z - h.z, c = Math.cos(h.yaw), s = Math.sin(h.yaw), u = Math.abs(dx * c - dz * s), v = dx * s + dz * c; if (u < m.wide / 2 + 2 && v > -m.d / 2 - 2 && v < m.d / 2 + (m.lot ? 21 : 3)) return true; }
    }
    return false;
  }

  // ---- how much of each is drawn ----

  #matrix(h) { return (h.matrix ||= new THREE.Matrix4().makeRotationY(h.yaw).setPosition(h.x, h.y, h.z)); }

  #stand(batch, id, matrix, h) {
    const i = batch.addInstance(id);
    batch.setMatrixAt(i, matrix);
    if (batch === this.batch) dye(i, h.colours ||= this.library.colours(this.library.list[h.id], h.r), h.r);
    return i;
  }

  #show(h, level) {
    if (h.level === level) return;
    const x = this.models[h.id];
    if (!x) return;
    if (h.level === 0) { this.#close(h); this.#pass(h); if (h.p != null) this.panes.deleteInstance(h.p); for (const d of h.doors || []) this.batch.deleteInstance(d.i); h.p = h.doors = null; }
    if (level === 3) { if (h.i != null) this.batch.deleteInstance(h.i); h.i = null; } else if (h.i == null) { if (this.batch.instanceCount > MOST - 200) return; h.i = this.#stand(this.batch, x.ids[level], this.#matrix(h), h); } else this.batch.setGeometryIdAt(h.i, x.ids[level]);
    h.level = level;
    if (level === 0) {
      if (x.pane != null) { h.p = this.panes.addInstance(x.pane); this.panes.setMatrixAt(h.p, this.#matrix(h)); }
      h.doors = x.plan.doors.flatMap((d) => (d.pair ? [{ d: { ...d, w: d.w / 2 }, turn: 1 }, { d: { ...d, w: d.w / 2, x: d.x + d.tx * d.w, z: d.z + d.tz * d.w }, turn: -1 }] : [{ d, turn: 1 }])).map((o) => ({ ...o, i: this.#stand(this.batch, this.leaves[o.d.kind === 'glassdoor' ? 'glassdoor' : 'door'].id, this.#matrix(h), h), open: 0, want: 0 }));
      for (const d of h.doors) this.#hang(h, d);
    }
  }

  // where a door leaf is, `open` of the way round into the room
  #hang(h, o) {
    const { d, turn } = o, a = smooth(o.open) * 1.75 * turn, m = new THREE.Matrix4(), c = Math.cos(a), s = Math.sin(a), tx = (d.tx * c - d.nx * s) * turn, tz = (d.tz * c - d.nz * s) * turn, nx = d.nx * c + d.tx * s, nz = d.nz * c + d.tz * s;
    m.set(tx * d.w, 0, nx, d.x, 0, d.h, 0, d.y, tz * d.w, 0, nz, d.z, 0, 0, 0, 1);
    this.batch.setMatrixAt(o.i, m.premultiply(this.#matrix(h)));
  }

  // ---- walls to walk into ----

  #wall(h, list, into) {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    for (const [ax, az, bx, bz, top, base] of list) { const w = this.world.addWall(h.x + ax * c + az * s, h.z - ax * s + az * c, h.x + bx * c + bz * s, h.z - bx * s + bz * c, h.y + top); if (base != null) w.base = h.y + base; into.push(w); }
  }

  #block(h) {
    if (h.walls) return;
    h.walls = [];
    if (this.world) this.#wall(h, this.models[h.id].plan.walls.filter((w) => w[6] == null), h.walls);
    this.near.push(h);
    this.#light(h, false);
  }

  #pass(h) {
    if (!h.walls) return;
    this.world?.dropSegments(h.walls);
    this.world?.lights?.drop(`home${h.tag}`);
    h.walls = null;
    this.near.splice(this.near.indexOf(h), 1);
  }

  // the lamp by the door or under the canopy; or, once its rooms are in, on their ceilings
  #light(h, rooms) {
    const lights = this.world?.lights, m = this.library.list[h.id];
    if (!lights) return;
    h.tag ??= ++this.many;
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), big = m.kind === 'gas';
    for (const [x, y, z, indoor] of this.models[h.id].plan.lamps) {
      if (!!indoor !== rooms) continue;
      const at = [h.x + x * c + z * s, h.y + y, h.z - x * s + z * c];
      if (rooms) lights.add(`rooms${h.tag}`, ...at, 6.2, [1.25, 0.92, 0.56], 0, null, 2.4); else lights.add(`home${h.tag}`, ...at, big && y > 4 ? 17 : 6.5, big && y > 4 ? [4.2, 4.1, 3.7] : [1.5, 1.05, 0.58], big && y > 4 ? 0.5 : 0.24, null, y);
    }
  }

  // how far back the camera can stand from him without leaving the room's four walls
  room(target, back, free) {
    const h = this.inside(target);
    if (!h) return free;
    const { body } = this.models[h.id].plan, m = this.library.list[h.id], c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = target.x - h.x, dz = target.z - h.z;
    const at = [dx * c - dz * s, dx * s + dz * c], way = [back.x * c - back.z * s, back.x * s + back.z * c];
    for (const k of [0, 1]) if (Math.abs(way[k]) > 1e-3) free = Math.min(free, ((way[k] > 0 ? body[k * 2 + 1] - 0.3 : body[k * 2] + 0.3) - at[k]) / way[k]);
    const up = target.y - h.y - m.base, lid = Math.ceil(up / m.high) * m.high - 0.3;
    if (back.y > 1e-3) free = Math.min(free, Math.max(0.3, (lid - up) / back.y));
    return Math.max(0.35, free);
  }

  // ---- rooms ----

  #enter(h) {
    const x = this.models[h.id];
    h.rooms = { walls: [], i: x.room == null ? null : this.#stand(this.batch, x.room, this.#matrix(h), h) };
    if (this.world) this.#wall(h, x.plan.walls.filter((w) => w[6] != null), h.rooms.walls);
    if (h.p != null) this.panes.setVisibleAt(h.p, false);
    if (x.panes) { x.sheet ||= geometry(x.panes, true); h.rooms.sheet = new THREE.Mesh(x.sheet, this.clear); h.rooms.sheet.matrixAutoUpdate = false; h.rooms.sheet.matrix.copy(this.#matrix(h)); h.rooms.sheet.renderOrder = 3; this.scene.add(h.rooms.sheet); }
    this.open.push(h);
    this.#light(h, true);
    this.stirred = true;
  }

  #close(h) {
    if (!h.rooms) return;
    if (h.rooms.i != null) this.batch.deleteInstance(h.rooms.i);
    if (this.world) this.world.dropSegments(h.rooms.walls);
    if (h.rooms.sheet) this.scene.remove(h.rooms.sheet);
    if (h.p != null) this.panes.setVisibleAt(h.p, true);
    this.world?.lights?.drop(`rooms${h.tag}`);
    h.rooms = null;
    this.open.splice(this.open.indexOf(h), 1);
    this.stirred = true;
  }

  // the floor, step or stair under somebody standing at y
  floor(x, z, y) {
    let best = null;
    for (const h of this.near) {
      const dx = x - h.x, dz = z - h.z;
      if (Math.abs(dx) > 45 || Math.abs(dz) > 45) continue;
      const c = Math.cos(h.yaw), s = Math.sin(h.yaw), u = dx * c - dz * s, v = dx * s + dz * c;
      for (const [x0, x1, z0, z1, y1, y0] of this.models[h.id].plan.floors) {
        if (u < x0 || u > x1 || v < z0 || v > z1) continue;
        const f = h.y + (y0 === y1 ? y1 : y1 + (y0 - y1) * (v - z0) / (z1 - z0));
        if (y > f - 0.72 && (best == null || f > best)) best = f;
      }
    }
    return best;
  }

  // the building he is inside, if any
  inside(p) {
    return this.open.find((h) => { const dx = p.x - h.x, dz = p.z - h.z, c = Math.cos(h.yaw), s = Math.sin(h.yaw), u = dx * c - dz * s, v = dx * s + dz * c, [a, b, e, f] = this.models[h.id].plan.body; return u > a && u < b && v > e && v < f && p.y > h.y - 0.5; }) || null;
  }

  // ---- as he moves ----

  update(dt, at, quick = false) {
    if (!this.batch) return;
    if (Math.hypot(at.x - this.at.x, at.z - this.at.z) > (quick ? 30 : 7)) {
      this.at.copy(at);
      const signs = [];
      for (const lots of this.squares.values()) for (const h of lots) {
        const d = Math.hypot(h.x - at.x, h.z - at.z) - this.library.list[h.id].wide / 2, was = h.level, k = was === 0 ? 1.12 : 1;
        this.#show(h, d < CLOSE * k ? 0 : d < MIDDLE * (was < 2 ? 1.06 : 1) ? 1 : d < FAR * (was < 3 ? 1.03 : 1) ? 2 : 3);
        if (d < SOLID && h.level < 3) this.#block(h); else if (h.walls && d > SOLID + 30) this.#pass(h);
        if (d < 190 && this.models[h.id].plan.boards) signs.push(h);
      }
      this.boards.set(signs, this.models, this.library);
    }
    // which have their rooms in: the few nearest, one more each frame
    const reach = (h) => { const m = this.library.list[h.id], dx = at.x - h.x, dz = at.z - h.z, c = Math.cos(h.yaw), s = Math.sin(h.yaw); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - m.wide / 2), Math.max(0, Math.abs(dx * s + dz * c) - m.d / 2)); };
    if (!quick) { let next = null, far = OPEN; for (const h of this.near) if (!h.rooms && h.level === 0) { const d = reach(h); if (d < far) { far = d; next = h; } } if (next && this.open.length < 5) this.#enter(next); }
    for (const h of [...this.open]) if (quick || reach(h) > OPEN + 8) this.#close(h);
    // doors swing for him
    for (const h of this.open) {
      const c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = at.x - h.x, dz = at.z - h.z, u = dx * c - dz * s, v = dx * s + dz * c;
      for (const o of h.doors || []) { const { d } = o, mx = d.x + d.tx * d.w / 2 * o.turn, mz = d.z + d.tz * d.w / 2 * o.turn; o.want = Math.hypot(u - mx, v - mz) < 1.75 && Math.abs(at.y - h.y - d.y) < 1.2 ? 1 : 0; if (o.open !== o.want) { o.open = Math.max(0, Math.min(1, o.open + Math.sign(o.want - o.open) * dt * 2.6)); this.#hang(h, o); } }
    }
    if (this.stirred) { this.stirred = false; this.furniture.set(this.open.map((h) => ({ matrix: this.#matrix(h), things: this.models[h.id].plan.things }))); }
  }

  // ---- pushed changes ----

  // the server says when a recipe or the generator itself is saved
  #listen() {
    if (typeof EventSource === 'undefined') return;
    this.live = new EventSource('/live');
    this.live.onmessage = async ({ data }) => {
      const now = JSON.stringify(this.library.list.map((m) => [m.kind, m.wide, m.d]));
      try {
        if (data === 'build.js') this.version = Date.now();
        const recipes = await (await fetch('/recipes/buildings.json')).json();
        await this.make(recipes);
        // sizes changed: the streets are laid out afresh
        if (JSON.stringify(this.library.list.map((m) => [m.kind, m.wide, m.d])) !== now) this.onResize?.(recipes); else for (const lots of this.squares.values()) for (const h of lots) h.colours = null;
        this.onMade?.();
        console.info(`homes: remade ${this.models.length} models in ${this.took.toFixed(0)} ms`);
      } catch (e) { console.warn('homes: that change does not work yet:', e.message); }
    };
  }
}
