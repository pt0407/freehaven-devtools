// New York State around the hand-made city, streamed as the player moves.
// Near squares (2 km) have every building; far ones (16 km) the tall ones.
// Each square is one BatchedMesh: pieces swap detail by distance, or hide
// where a nearer square has taken over.
import * as THREE from 'three';
import { farMaterial } from './bldgen/materials.js';
import { NIGHT } from './world.js';
import { WIDE, flat } from './scale.js';
import { once, pace, settled, settledBatch } from './pace.js';
import { clip } from './giga/clip.js';
import { carriages, PACE } from './giga/net.js';
import { lie } from './giga/land.js';
import { waterMaterial, groundMaterial, farMaterial as farGround } from './giga/surface.js';

export const CITY = { ground: 700 * WIDE, x: 558 * WIDE, z: 628 * WIDE };   // the detailed square's ground and buildings
const NEAR = 1100;         // load 2 km squares this near
const FAR = 9000;          // and 16 km squares this near
const DETAIL = 520;        // every house within this, tall ones past it
const SOLID = 150;         // walls stop things within this
const RAMP = 30;           // the step down from the city to the ground

// which 64 m squares have their buildings made in full (boroughs.js sets them):
// their boxes are dropped from the picture and from the shadows
export const BUILT = new THREE.DataTexture(new Uint8Array(128 * 128), 128, 128, THREE.RedFormat);
BUILT.needsUpdate = true;

const away = (x, z, x0, z0, size) => Math.hypot(Math.max(x0 - x, 0, x - x0 - size), Math.max(z0 - z, 0, z - z0 - size));

function geometry(soup) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(soup.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(soup.normal, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(soup.color, 4, true));
  g.setAttribute('wall', new THREE.BufferAttribute(soup.wall, 2));
  for (const name of ['home', 'style', 'rise']) g.setAttribute(name, new THREE.BufferAttribute(soup[name], 4));
  g.setIndex(new THREE.BufferAttribute(soup.index, 1));
  return g;
}

// the corners of n by n squares, two triangles to each
const sheets = new Map();
function quads(n) {
  let list = sheets.get(n);
  if (list) return list;
  sheets.set(n, (list = new Uint16Array(n * n * 6)));
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; list.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], k); k += 6; }
  return list;
}

export class StateMap {
  constructor(scene, world, nav) {
    this.scene = scene;
    this.world = world;
    this.nav = nav;
    this.tiles = new Map();       // key -> loaded square
    this.pending = new Set();
    this.failed = new Set();
    this.ready = [];
    this.todo = [];               // streets that have come since their square went up
    this.wait = 0;
    this.have = null;
  }

  async load() {
    this.grain = new THREE.TextureLoader().load('/assets/textures/city/asphalt_02_normal.jpg');
    this.grain.wrapS = this.grain.wrapT = THREE.RepeatWrapping;
    const response = await fetch('/state/index.json');
    if (!response.ok) return false;       // the state map was not built on this machine
    const index = await response.json();
    const roads = await fetch('/state/roads/index.json');    // web/tools/roads.py
    this.roads = new Set(roads.ok ? await roads.json() : []);
    this.sizes = index.sizes.map((size) => size * WIDE);
    this.have = index.tiles.map((list) => new Set(list.map(([x, z]) => `${x},${z}`)));
    this.places = index.places.map(([name, x, z]) => [name, x * WIDE, z * WIDE]);
    // past the survey the country is the giga map's, made as it is needed
    const [real, giga, links] = await Promise.all(['/giga/real.json', '/giga/names.json', '/giga/links.json'].map((u) => fetch(u).then((r) => (r.ok ? r.json() : null))));
    if (links) this.links = links.map(([name, kind, f]) => [[name, kind], Array.from({ length: f.length / 2 }, (_, k) => [f[k * 2], f[k * 2 + 1]])]);
    if (real && giga) { this.real = new Set(real.map((k) => k.join())); this.giga = giga; }
    ({ material: this.material, depth: this.depth } = farMaterial(NIGHT, BUILT, true));
    this.workers = [0, 1].map(() => {
      const w = new Worker('/src/state-worker.js', { type: 'module' });
      w.onmessage = ({ data }) => {
        if (data.way) { this.asks.get(data.way)?.(data.route); this.asks.delete(data.way); return; }
        if (data.era !== this.era) return;             // asked for before he moved
        if (data.error) { console.warn(data.error); this.pending.delete(data.key); this.failed.add(data.key); }
        else this.ready.push(data);
      };
      return w;
    });
    this.turn = 0;
    this.asks = new Map();        // ways being worked out: number -> who wants it (gps.js)
    this.fx = this.fz = 0;        // where this map's own zero is, in the whole country's metres (frames.js)
    return true;
  }

  // a way by road, in the whole country's metres. Always the one worker: it keeps the road list
  ask(q) {
    if (!this.giga) return Promise.resolve(null);
    const way = this.lastAsk = (this.lastAsk || 0) + 1;
    return new Promise((ok) => { this.asks.set(way, ok); this.workers[1].postMessage({ way, ...q }); });
  }

  // a speck of everything a square is made of, to have it compiled ahead of time
  samples() {
    const n = (Type, size) => new Type(3 * size);
    const soup = { position: n(Float32Array, 3), normal: n(Int8Array, 4), color: n(Uint8Array, 4), wall: n(Uint16Array, 2), home: n(Uint8Array, 4), style: n(Uint16Array, 4), rise: n(Uint16Array, 4), index: new Uint32Array([0, 1, 2]) };
    const walls = new THREE.BatchedMesh(1, 3, 3, this.material);
    walls.addInstance(walls.addGeometry(geometry(soup)));
    walls.customDepthMaterial = this.depth;
    walls.castShadow = walls.receiveShadow = true;
    const map = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    const flat = new THREE.PlaneGeometry(0.01, 0.01);
    const ground = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ map, normalMap: this.grain, roughness: 0.95 }));
    const own = this.giga ? [new THREE.Mesh(flat, groundMaterial(map, new Uint8Array(1), 1))] : [];
    for (const m of own) m.receiveShadow = true;
    const far = new THREE.BatchedMesh(1, 4, 6, this.giga ? farGround(map, 1) : new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
    far.addInstance(far.addGeometry(ground.geometry));
    ground.receiveShadow = far.receiveShadow = true;
    const pond = this.#pond({ position: new Float32Array(12), index: new Uint16Array(3) });
    return [walls, ground, ...own, far, pond];
  }

  #wanted(at) {
    const out = [];
    for (const [level, reach] of [[1, FAR], [0, NEAR]]) {
      const size = this.sizes[level];
      for (let x = Math.floor((at.x - reach) / size); x <= Math.floor((at.x + reach) / size); x++) {
        for (let z = Math.floor((at.z - reach) / size); z <= Math.floor((at.z + reach) / size); z++) {
          const d = away(at.x, at.z, x * size, z * size, size);
          if (d < reach && (this.giga || this.have[level].has(`${x},${z}`))) out.push({ key: `${level}:${x},${z}`, level, ix: x, iz: z, size, d });
        }
      }
    }
    // the ground underfoot first, then the skyline
    return out.sort((a, b) => (a.d + a.level * 50) - (b.d + b.level * 50));
  }

  // every near square round here is up (or is never going to be)
  settled(at) {
    if (this.job || this.todo.length) return false;
    return this.#wanted(at).every((w) => w.level || this.tiles.has(w.key) || this.failed.has(w.key));
  }

  update(dt, at, budget = pace.left(3)) {
    if (!this.have) return;
    // a square goes up a step at a time, over as many frames as it needs
    const until = performance.now() + budget;
    while (this.job ||= this.todo.shift() || (this.ready.length ? this.#build(this.ready.shift()) : null)) {
      this.rest = false;
      if (pace.step('tile', this.job)) this.job = null;
      if (performance.now() >= until || (this.rest && budget < 20)) break;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.25;
    for (const want of this.#wanted(at)) {
      if (this.pending.size >= 3) break;
      if (this.tiles.has(want.key) || this.pending.has(want.key) || this.failed.has(want.key)) continue;
      this.pending.add(want.key);
      this.workers[this.turn++ % this.workers.length].postMessage({ ...want, ...this.#from(want), city: CITY, era: this.era });
    }
    for (const [key, tile] of this.tiles) {
      const d = away(at.x, at.z, tile.x0, tile.z0, tile.size);
      if (d > (tile.level ? FAR : NEAR) * 1.4) { this.#drop(key, tile); continue; }
      if (tile.level === 0) this.#near(tile, at);
      else this.#far(tile);
    }
  }

  // is this near square one the survey made
  surveyed(ix, iz) { return !this.fx && !this.fz && (!this.giga || this.real.has(`${ix},${iz}`)); }

  // where a square is to come from
  #from({ level, ix, iz }) {
    const near = (x, z) => this.surveyed(x, z), home = !this.fx && !this.fz;
    if (level) {
      const realCells = [];
      if (this.giga && home && this.have[1].has(`${ix},${iz}`)) for (let k = 0; k < 64; k++) if (near(ix * 8 + (k % 8), iz * 8 + (k >> 3))) realCells.push(k);
      return { giga: !!this.giga, real: !this.giga, fx: this.fx, fz: this.fz, realCells };
    }
    const real = near(ix, iz), beside = [near(ix - 1, iz), near(ix + 1, iz), near(ix, iz - 1), near(ix, iz + 1)];
    return { giga: !!this.giga, real, fx: this.fx, fz: this.fz, surveyed: real && this.roads.has(`${ix},${iz}`),
      joined: real && home && !!this.links?.some(([, pts]) => clip(pts, ix * this.sizes[0] - 80, iz * this.sizes[0] - 80, this.sizes[0] + 160).length),
      edge: this.giga && real && beside.some((b) => !b) ? beside.map((b) => !b) : null, beside: !real && beside.some((b) => b) ? beside : null };
  }

  // detail and walls follow the player, piece by piece
  #near(tile, at) {
    const side = tile.size / 6;
    for (const p of tile.pieces) {
      const d = away(at.x, at.z, tile.x0 + p.i * side, tile.z0 + p.j * side, side);
      const detail = d < DETAIL || p.far == null;
      if (p.instance != null) {
        const id = detail ? p.full : p.far;
        if (id != null) tile.batch.setGeometryIdAt(p.instance, id);
        tile.batch.setVisibleAt(p.instance, id != null);
      }
      if (d < SOLID && !p.solid) { this.world.addWalls(p.tag, p.walls); p.solid = true; }
      else if (d > SOLID + 70 && p.solid) { this.world.dropWalls(p.tag); p.solid = false; }
    }
  }

  // a far square gives way wherever a near one is in
  #far(tile) {
    for (const c of tile.cells) {
      const covered = this.tiles.has(`0:${c.x},${c.z}`);
      tile.ground.setVisibleAt(c.ground, !covered);
      if (c.solid != null) tile.batch.setVisibleAt(c.solid, !covered);
    }
  }

  // the one going up, all at once
  #finish() { while (this.job && !this.job.next().done); this.job = null; }

  *#build({ key, out }) {
    if (this.tiles.has(key)) { this.pending.delete(key); return; }
    const { level, ix, iz, size, grid, pixels } = out;
    const tile = { level, x0: ix * size, z0: iz * size, size, grid, heights: out.heights, water: out.water, wetPixels: out.wetPixels || pixels, pixels, bitmap: out.bitmap, buildings: out.buildings, climate: out.climate, marsh: out.marsh, meshes: [] };
    const centre = new THREE.Vector3(tile.x0 + size / 2, level ? -2.5 : 0, tile.z0 + size / 2);
    const map = new THREE.DataTexture(out.image, pixels, pixels);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    tile.map = once(map);
    const paint = !level && out.roads ? groundMaterial(map, out.woods, size) : level && this.giga ? farGround(map, size) : new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
    if (!level && !out.roads) {
      // the map is coarse underfoot: a tiled grain gives it a surface
      paint.normalMap = this.grain.clone();
      paint.normalMap.repeat.set(size / 4, size / 4);
    }
    tile.paint = paint;

    const terrain = (i0, j0, n) => {          // a patch of n by n quads of the height grid
      const cut = (from, wide) => {
        if (n === grid - 1) return new THREE.BufferAttribute(from, wide);
        const to = new Float32Array((n + 1) * (n + 1) * wide);
        for (let j = 0; j <= n; j++) to.set(from.subarray(((j0 + j) * grid + i0) * wide, ((j0 + j) * grid + i0 + n + 1) * wide), j * (n + 1) * wide);
        return new THREE.BufferAttribute(to, wide);
      };
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', cut(out.position, 3));
      g.setAttribute('uv', cut(out.uv, 2));
      g.setAttribute('normal', cut(out.normal, 3));
      g.setIndex(new THREE.BufferAttribute(quads(n), 1));
      return g;
    };
    const place = (mesh, shadows) => {
      mesh.position.copy(centre);
      mesh.receiveShadow = true;
      mesh.castShadow = shadows;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.visible = false;
      this.scene.add(mesh);
      tile.meshes.push(mesh);
      return mesh;
    };
    // seen from here on, and sent to the chip now rather than when he first turns to it
    const reveal = (mesh) => {
      mesh.visible = true;
      mesh.frustumCulled = false;
      mesh.onAfterRender = () => { mesh.frustumCulled = true; mesh.onAfterRender = () => {}; };
    };
    const batchOf = (soups) => {
      const vertices = soups.reduce((sum, s) => sum + (s ? s.position.length / 3 : 0), 0);
      const corners = soups.reduce((sum, s) => sum + (s ? s.index.length : 0), 0);
      return vertices ? new THREE.BatchedMesh(soups.length, vertices, corners, this.material) : null;
    };
    const add = (batch, soup) => (soup ? batch.addGeometry(geometry(soup)) : null);
    const identity = new THREE.Matrix4();
    this.renderer?.initTexture(map);
    yield 'picture';
    const show = (batch, id) => { const i = batch.addInstance(id); batch.setMatrixAt(i, identity); return i; };

    if (level === 0) {
      place(new THREE.Mesh(settled(terrain(0, 0, grid - 1)), paint), false);
      yield 'ground';
      const batch = batchOf([...out.full, ...out.far]), sizes = [];
      tile.batch = batch;
      tile.pieces = [];
      yield 'room';
      for (const [k, soup] of out.full.entries()) {
        const p = { i: k % 6, j: Math.floor(k / 6), tag: `${key}/${k}`, walls: out.walls[k], solid: false,
          full: batch && add(batch, soup), far: batch && add(batch, out.far[k]), instance: null };
        if (p.full != null) { p.instance = show(batch, p.full); sizes.push(soup.bounds); }
        if (p.far != null) sizes.push(out.far[k].bounds);
        tile.pieces.push(p);
        if (k % 4 === 3) yield 'pieces';
      }
      if (batch) {
        batch.customDepthMaterial = this.depth;
        place(settledBatch(batch, sizes.length, sizes), true);
      }
      if (out.pond) place(this.#pond(out.pond), false);
      yield 'batch';
      // what stands under a raised interstate has to know that it is there
      if (out.roads) this.viaducts?.addSquare(key, out.viaducts);
      if (this.listener) yield* this.listener.addSquare(key, out.records, ix, iz, size, !!out.roads);
      yield 'plots';
      if (out.roads) {
        tile.made = true;
        yield* this.nav.adding(key, out.roads);
        yield 'streets';
        if (this.listener) yield* this.listener.laying(key, out.roads);
        yield 'roads';
        this.homes?.addSquare(key, tile, out.lots);
        yield 'homes';
        this.woods?.addSquare(key, tile, out.woods, out.trees);
        yield 'woods';
        this.dressing?.addSquare(key, tile, out.dress, out.woods, this.homes.squares.get(key), out.over, out.viaducts || [], out.greens || []);
        yield 'dressing';
        this.bridges?.addSquare(key, out.over);
        yield 'bridges';
      } else if (out.woods) { this.woods?.addSquare(key, tile, out.woods, []); yield 'woods'; }
    } else {
      const n = (grid - 1) / 8;
      const ground = new THREE.BatchedMesh(64, 64 * (n + 1) * (n + 1), 64 * n * n * 6, paint);
      const batch = batchOf(out.full), sizes = [], patches = [];
      const per = size / this.sizes[0] / 8;      // one cell is one near square
      tile.ground = ground;
      tile.batch = batch;
      tile.cells = [];
      yield 'room';
      for (let k = 0; k < 64; k++) {
        const g = terrain((k % 8) * n, Math.floor(k / 8) * n, n), soup = batch && out.full[k];
        tile.cells.push({
          x: ix * 8 * per + (k % 8), z: iz * 8 * per + Math.floor(k / 8),
          ground: show(ground, ground.addGeometry(g)),
          solid: soup ? show(batch, add(batch, soup)) : null,
        });
        if (soup) sizes.push(soup.bounds);
        g.computeBoundingBox();
        g.computeBoundingSphere();
        patches.push([...g.boundingBox.min, ...g.boundingBox.max, g.boundingSphere.radius]);
        if (k % 8 === 7) yield 'cells';
      }
      place(settledBatch(ground, 64, patches), false);
      yield 'ground';
      if (batch) place(settledBatch(batch, sizes.length, sizes), false);
    }
    // the ground first; what stands on it in the frames after, one thing to send in each
    this.pending.delete(key);
    this.tiles.set(key, tile);
    this.wait = 0;
    const [first, ...others] = tile.meshes;
    reveal(first);
    if (!level && !out.roads && this.roads.has(`${ix},${iz}`)) this.#streets(key, tile, `${ix}_${iz}`);
    for (const mesh of others) { this.rest = true; yield 'shown'; reveal(mesh); }
  }

  async #streets(key, tile, name) {
    const response = await fetch(`/state/roads/${name}.json`);
    if (!response.ok) return;
    const roads = await response.json();
    if (this.tiles.get(key) !== tile) return;    // no longer wanted
    this.todo.push(this.#lay(key, tile, roads));
  }

  *#lay(key, tile, roads) {
    if (this.tiles.get(key) !== tile) return;
    tile.laying = true;
    for (const road of roads) { road[1] *= WIDE; flat(road[4]); }
    yield 'streets';
    // and the ones that lead on out of the city
    for (const [[label, kind], pts] of this.links || []) for (const run of clip(pts, tile.x0, tile.z0, tile.size)) {
      const title = label.replace('I-', 'INTERSTATE ').toUpperCase();
      if (kind) roads.push([1, 12, 0, title, run.flat(), 0, 1, { pace: PACE.country }]); else roads.push(...carriages(run, title, run[0][0] === pts[0][0] && run[0][1] === pts[0][1] ? pts[0] : null));
    }
    yield* this.nav.adding(key, roads);
    if (this.listener) yield* this.listener.laying(key, roads);
    tile.laying = false;
  }

  #drop(key, tile) {
    if (tile.laying) this.#finish();       // half its streets are in
    this.nav.dropChunk(key);
    this.listener?.removeSquare(key);
    if (tile.made) this.homes?.removeSquare(key);
    this.woods?.removeSquare(key);
    this.dressing?.removeSquare(key);
    this.bridges?.removeSquare(key);
    this.viaducts?.removeSquare(key);
    for (const p of tile.pieces || []) if (p.solid) this.world.dropWalls(p.tag);
    for (const mesh of tile.meshes) {
      this.scene.remove(mesh);
      if (mesh.isBatchedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    tile.paint.normalMap?.dispose();
    for (const t of tile.paint.userData.extra || []) t.dispose();
    tile.map.dispose();
    tile.paint.dispose();
    tile.bitmap?.close();
    this.tiles.delete(key);
  }

  #tileAt(x, z) {
    const s = this.sizes[0];
    return this.tiles.get(`0:${Math.floor(x / s)},${Math.floor(z / s)}`);
  }

  // the ground outside the city, or null where the city's own ground applies
  height(x, z) {
    const past = Math.max(Math.abs(x), Math.abs(z)) - CITY.ground;
    if (past <= 0 || !this.have) return null;
    const tile = this.#tileAt(x, z);
    if (!tile) return null;
    const n = tile.grid - 1;
    const c = Math.min(n - 0.001, Math.max(0, (x - tile.x0) / tile.size * n));
    const r = Math.min(n - 0.001, Math.max(0, (z - tile.z0) / tile.size * n));
    return lie(tile.heights, tile.grid, c, r) * Math.min(1, past / RAMP);
  }

  water(x, z) {
    if (!this.have || Math.max(Math.abs(x), Math.abs(z)) <= CITY.ground + RAMP) return false;
    const tile = this.#tileAt(x, z);
    if (!tile) return false;
    if (!tile.made && this.links && this.#banked(x, z)) return false;
    const n = tile.wetPixels, i = Math.min(n - 1, Math.floor((x - tile.x0) / tile.size * n)), j = Math.min(n - 1, Math.floor((z - tile.z0) / tile.size * n));
    return tile.water[j * n + i] === 1;
  }

  // on the bank that carries a road out of the city through the water
  #banked(x, z) {
    for (const [, pts] of this.links) for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      if (x < Math.min(ax, bx) - 40 || x > Math.max(ax, bx) + 40 || z < Math.min(az, bz) - 40 || z > Math.max(az, bz) + 40) continue;
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 40) return true;
    }
    return false;
  }

  // the name of the town or neighbourhood nearest a spot
  place(x, z) {
    let best = null, far = 1500 ** 2;
    const s = this.sizes?.[0];
    if (this.giga && !this.surveyed(Math.floor(x / s), Math.floor(z / s))) return this.town(x, z)?.name || null;
    for (const [name, px, pz] of this.places || []) {
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < far) { far = d; best = name; }
    }
    return best;
  }

  // the recipes changed how much ground buildings take: lay the streets out again
  remake(recipes) {
    for (const w of this.workers) w.postMessage({ recipes });
    this.#finish();
    for (const [key, tile] of [...this.tiles]) if (tile.made) this.#drop(key, tile);
    this.wait = 0;
  }

  // forget everything: he is somewhere else, and so is this map's zero
  shift(fx, fz) {
    this.#finish();
    for (const [key, tile] of [...this.tiles]) this.#drop(key, tile);
    this.fx = fx; this.fz = fz;
    this.era = (this.era || 0) + 1;
    this.ready.length = this.todo.length = 0; this.pending.clear(); this.failed.clear();
    // the hand-made city stands only where New York is
    const away = !!(fx || fz);
    this.city ||= { ...CITY };
    Object.assign(CITY, away ? { ground: -1e9, x: -1, z: -1 } : this.city);
    this.wait = 0;
  }

  // what flies from a pole there, by a number from 0 to 1: the country's flag, the state's or the town's
  flag(x, z, r) { const home = this.#tileAt(x, z)?.climate?.home; return r < 0.6 ? 'us' : r < 0.87 ? (home === 'GA' || home === 'FL' ? home.toLowerCase() : 'us') : 'city'; }

  // the giga map's town or city that reaches a spot: { name, state, x, z, r } or null
  town(x, z) {
    const kx = (x + this.fx) / 1000, kz = (z + this.fz) / 1000;
    let best = null, far = 1;
    for (const [name, px, pz, r, state, city] of this.giga?.places || []) {
      if (Math.abs(px - kx) > r || Math.abs(pz - kz) > r) continue;
      const d = Math.hypot(px - kx, pz - kz) / r;
      if (d < far) { far = d; best = { name, state: this.giga.states[state], x: px * 1000 - this.fx, z: pz * 1000 - this.fz, r: r * 1000, city: !!city, share: d }; }
    }
    return best;
  }

  // the surface of a lake, a river or the sea; how deep it is comes with each corner
  #pond({ position, index }) {
    const n = position.length / 4, at = new Float32Array(n * 3), deep = new Float32Array(n), up = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) { at.set([position[i * 4], position[i * 4 + 1], position[i * 4 + 2]], i * 3); deep[i] = position[i * 4 + 1] - position[i * 4 + 3]; up[i * 4 + 1] = 127; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 4, true));
    g.setAttribute('deep', new THREE.BufferAttribute(deep, 1));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return new THREE.Mesh(g, this.surface ||= waterMaterial());
  }
}
