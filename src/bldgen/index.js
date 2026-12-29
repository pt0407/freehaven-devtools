// The city's buildings. Every one is planned once from its record. All of them
// stand as flat stand-ins; those round the player are swapped for the full
// model, a building at a time so a frame is never held up.
import { settings } from '../settings.js';
import * as THREE from 'three';
import { at, frame } from './soup.js';
import { make, Works } from './make.js';
import { once, pace, settled } from '../pace.js';
import { spec, storeys, bays, front, roofOf } from './layout.js';
import { STOOP_REACH } from './facade.js';
import { solidMaterial, glassMaterial, farMaterial, MASK, ORIGIN } from './materials.js';
import { M } from './textures.js';
import { GROW } from '../scale.js';

const CELL = 64, FAR_CHUNK = 640;       // the stand-ins are few triangles: better few draws than tight culling
const NEAR = 62 * GROW, KEEP = 30;          // metres: built inside NEAR, dropped past NEAR + KEEP
// what takes a shopfront, of the places on the map
const TRADES = new Set(['grocery', 'deli', 'barber', 'nails', 'laundry', 'cleaners', 'pharmacy', 'bakery', 'clothing', 'vintage', 'books',
  'records', 'wine', 'smoke', 'tattoo', 'flowers', 'optician', 'hardware', 'icecream', 'rental', 'shop', 'garage', 'restaurant',
  'fastfood', 'cafe', 'bar', 'bank', 'theatre', 'clinic', 'gym', 'post']);

const within = (poly, x, z) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit;
  }
  return hit;
};

export class Buildings {
  // the world must already know every polygon (`world.blocks`). With
  // `planOnly` it just works out what stands there, for someone else to draw,
  // a building at a time: run `work` to its end, which gives the plans.
  constructor(world, records, places, night, planOnly = false) {
    this.world = world;
    if (planOnly) {
      this.shops = [];
      this.work = this.#plan(records, places);
      return;
    }
    this.night = night;
    this.group = new THREE.Group();
    this.mask = new THREE.DataTexture(new Uint8Array(MASK * MASK), MASK, MASK, THREE.RedFormat);
    this.mask.needsUpdate = true;
    this.material = solidMaterial(night);
    this.glass = glassMaterial(night);
    this.far = farMaterial(night, this.mask);
    this.shops = [];             // every real business with a front, where it is
    const work = this.#plan(records, places);
    for (let step; !this.plans;) if ((step = work.next()).done) this.plans = step.value;
    this.cells = new Map();
    for (const plan of this.plans) {
      if (!this.cells.has(plan.cell)) {
        const i = Math.floor(plan.cell / MASK), j = plan.cell % MASK;
        this.cells.set(plan.cell, { key: plan.cell, i, j, x: i * CELL - ORIGIN, z: j * CELL - ORIGIN, plans: [], meshes: null });
      }
      this.cells.get(plan.cell).plans.push(plan);
    }
    this.works = new Works();
    this.jobs = [];
    this.#stand();
  }

  // ---- what stands where ----

  *#plan(records, places) {
    const { world } = this, plans = [];
    for (const [id, b] of records.entries()) {
      yield;
      let area = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      const poly = b.polygon;
      for (let i = 0; i < poly.length; i++) {
        const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
        area += ax * bz - bx * az;
        x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); z0 = Math.min(z0, az); z1 = Math.max(z1, az);
      }
      const walls = [];
      for (let i = 0; i < poly.length; i++) {
        let a = poly[i], e = poly[(i + 1) % poly.length];
        if (area < 0) [a, e] = [e, a];
        if (Math.hypot(e[0] - a[0], e[1] - a[1]) < 0.05) continue;
        const f = frame(a, e);
        const [mx, , mz] = at(f, f.len / 2, 0, 0);
        // a tower over its neighbours keeps its windows on every side
        const shared = !b.tower && world.inBuilding(mx + f.nx * 0.4, mz + f.nz * 0.4);
        const pavement = !shared && world.surfaceAt(mx + f.nx * 1.8, mz + f.nz * 1.8) === 2;
        const street = !shared && (pavement || !!b.walls?.[i]?.street);
        walls.push({
          f, pavement, type: shared ? 'party' : street && f.len > 1.4 ? 'front' : 'back',
          trades: b.walls?.[i]?.trades || [], list: [],
          open0: world.inBuilding(...at(f, -0.35, 0, 0.3).filter((_, k) => k !== 1)) ? 0 : 1,
          open1: world.inBuilding(...at(f, f.len + 0.35, 0, 0.3).filter((_, k) => k !== 1)) ? 0 : 1,
        });
      }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      plans.push({
        id, b, walls, x: cx, z: cz, box: { x0, x1, z0, z1 },
        cell: Math.floor((cx + ORIGIN) / CELL) * MASK + Math.floor((cz + ORIGIN) / CELL),
        inside: (x, z) => within(poly, x, z),
      });
    }
    yield;
    this.#tenants(plans, places);
    for (const plan of plans) { yield; this.#finish(plan); }
    return plans;
  }

  // each business goes to the street wall it is nearest
  #tenants(plans, places) {
    const grid = new Map();
    for (const plan of plans) {
      if (['church', 'school'].includes(plan.b.style)) continue;
      for (const w of plan.walls) {
        if (w.type !== 'front' || w.f.len < 2.6) continue;
        const [x, , z] = at(w.f, w.f.len / 2, 0, 0);
        const key = `${Math.floor(x / 48)}|${Math.floor(z / 48)}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(w);
      }
    }
    for (const place of places) {
      if (!TRADES.has(place.kind)) continue;
      let best = null, far = 16;
      const i = Math.floor(place.x / 48), j = Math.floor(place.z / 48);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          for (const w of grid.get(`${i + di}|${j + dj}`) || []) {
            const { f } = w, u = clamp((place.x - f.ox) * f.tx + (place.z - f.oz) * f.tz, 0, f.len);
            const [x, , z] = at(f, u, 0, 0);
            // behind the wall counts for more than in front of another
            const gap = Math.hypot(place.x - x, place.z - z) + (w.pavement ? 0 : 6);
            if (gap < far) { far = gap; best = { w, u }; }
          }
        }
      }
      if (best && best.w.list.length < Math.max(1, Math.floor(best.w.f.len / 2.5))) best.w.list.push({ ...place, u: best.u });
    }
  }

  #finish(plan) {
    const { b } = plan;
    const open = (w) => w.type === 'front' && (w.list.length > 0 || (b.retail && w.trades.length > 0));
    const s = storeys(spec(b), plan.walls.some(open), b.floors);
    plan.spec = s;
    // the longest wall on a pavement has the way in
    let entry = null;
    for (const w of plan.walls) if (w.type === 'front' && w.pavement && w.f.len >= 3 && (!entry || w.f.len > entry.f.len)) entry = w;
    for (const w of plan.walls) {
      w.grid = bays(s, w.f.len);
      if (w.type !== 'front') continue;
      w.list.sort((p, q) => p.u - q.u);
      const trading = open(w) && s.ground > 3.4;
      w.front = front({ ...s, shops: trading }, w.f.len, w.list, w === entry);
      w.front.units.forEach((unit, i) => {
        // open for business with no name on record, or now and then shuttered
        if (!unit.shop && (s.seed * 7 + i * 13) % 10 < 7) unit.shop = { name: null };
        if (!unit.shop?.name) return;
        const [x, , z] = at(w.f, unit.door, 0, 0);
        this.shops.push({ name: unit.shop.name, kind: unit.shop.kind, x, z, nx: w.f.nx, nz: w.f.nz, len: w.f.len, id: plan.id });
      });
    }
    if (entry) {
      const { door, units } = entry.front;
      const u = door ?? units[Math.floor(units.length / 2)]?.door ?? entry.f.len / 2;
      const out = s.stoop && door != null ? STOOP_REACH + 0.6 : 0.7;
      const [x, , z] = at(entry.f, u, 0, out);
      plan.door = { x, z, nx: entry.f.nx, nz: entry.f.nz, len: entry.f.len, out };
    }
    // the roof, cut into triangles that face up
    const pts = b.polygon.map((p) => new THREE.Vector2(p[0], p[1]));
    plan.roof = THREE.ShapeUtils.triangulateShape(pts, []).map(([i, j, k]) => {
      const t = [pts[i], pts[j], pts[k]];
      return (t[1].y - t[0].y) * (t[2].x - t[0].x) - (t[1].x - t[0].x) * (t[2].y - t[0].y) < 0 ? [t[0], t[2], t[1]] : t;
    });
    let long = plan.walls[0];
    for (const w of plan.walls) if (w.f.len > long.f.len) long = w;
    plan.yaw = Math.atan2(-long.f.tz, long.f.tx);
  }

  // ---- the stand-ins ----

  #stand() {
    const chunks = new Map();
    for (const plan of this.plans) {
      const key = `${Math.floor(plan.x / FAR_CHUNK)}|${Math.floor(plan.z / FAR_CHUNK)}`;
      if (!chunks.has(key)) chunks.set(key, { pos: [], nor: [], uv: [], col: [], layer: [], home: [], style: [], rise: [] });
      const out = chunks.get(key), s = plan.spec;
      const home = [Math.floor(plan.cell / MASK), plan.cell % MASK];
      const push = (p, n, uv, col, layer, style, rise) => {
        out.pos.push(...p); out.nor.push(...n); out.uv.push(...uv); out.col.push(...col); out.layer.push(layer);
        out.home.push(...home); out.style.push(...style); out.rise.push(...rise);
      };
      for (const w of plan.walls) {
        const { f, grid } = w, top = s.h + 0.55, L = f.len;
        const party = w.type === 'party';
        const layer = party && (s.layer === M.ASHLAR || s.curtain) ? M.BRICK : s.layer;
        const col = party ? s.wall.map((v) => v * 0.82) : w.type === 'back' ? s.wall.map((v) => v * 0.9) : s.wall;
        const style = party ? [0, 3, 0, 0] : s.curtain ? [L / Math.max(1, Math.round(L / s.bay)), s.floorH, s.bay - 0.12, s.floorH - 0.5] : [grid.bw, s.floorH, grid.winW, s.winH];
        const shop = w.type === 'front' && w.front.units.length > 0;
        const rise = [shop ? -Math.max(0.1, s.sill) : s.sill, s.floors ? s.ground : top, s.floors, s.h];
        const corners = [[0, 0], [L, 0], [L, top], [0, 0], [L, top], [0, top]];
        for (const [u, y] of corners) push(at(f, u, y, 0), [f.nx, 0, f.nz], [u, y], col, layer, style, rise);
      }
      for (const t of plan.roof) for (const p of t) push([p.x, s.h - 0.02, p.y], [0, 1, 0], [p.x, p.y], roofOf(s), M.TAR, [0, 0, 0, 0], [0, 0, 0, 0]);
    }
    for (const data of chunks.values()) {
      const g = new THREE.BufferGeometry();
      const set = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      set('position', data.pos, 3); set('normal', data.nor, 3); set('uv', data.uv, 2); set('color', data.col, 3);
      set('layer', data.layer, 1); set('home', data.home, 2); set('style', data.style, 4); set('rise', data.rise, 4);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.far.material);
      mesh.customDepthMaterial = this.far.depth;
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  // ---- the full models ----

  #gap(cell, p) {
    return Math.hypot(Math.max(cell.x - p.x, 0, p.x - cell.x - CELL), Math.max(cell.z - p.z, 0, p.z - cell.z - CELL));
  }

  // a worker makes them; here they are only put up, for up to `budget`
  // milliseconds a frame. `at_` is where the player is; `now` waits for all
  update(at_, budget = 4, now = false) {
    const near = NEAR * settings.values.detail;
    for (const cell of this.cells.values()) if (cell.meshes && this.#gap(cell, at_) > near + KEEP) this.#drop(cell);
    const until = performance.now() + budget;
    do {
      while (this.jobs.length < 2) {
        let next = null, far = near;
        for (const cell of this.cells.values()) {
          if (cell.meshes || this.jobs.some((j) => j.cell === cell)) continue;
          const d = this.#gap(cell, at_);
          if (d <= far) { far = d; next = cell; }
        }
        if (!next) break;
        const job = { cell: next, order: { plans: next.plans, x: next.x + CELL / 2, z: next.z + CELL / 2 }, made: null };
        if (!now) this.works.ask(`v${next.key}`, job.order);
        this.jobs.push(job);
      }
      const job = this.jobs.find((j) => (j.made ||= now ? make(j.order) : this.works.take(`v${j.cell.key}`)));
      if (!job) break;
      this.jobs.splice(this.jobs.indexOf(job), 1);
      pace.timed('village', () => this.#raise(job));
    } while (performance.now() < until);
    const glow = 0.04 + 1.0 * this.night.value;
    for (const cell of this.cells.values()) if (cell.signs) cell.signs.material.emissiveIntensity = glow;
  }

  // everything round a spot, now: for loading
  prime(at_) { this.update(at_, 1e9, true); }

  #raise({ cell, made, order }) {
    cell.meshes = this.meshes(made, order);
    for (const mesh of cell.meshes) this.group.add(mesh);
    cell.signs = cell.meshes.find((m) => m.userData.signs) || null;
    this.mask.image.data[cell.j * MASK + cell.i] = 255;
    this.mask.needsUpdate = true;
    if (made.stops.length) this.world.addWalls(`bld${cell.key}`, made.stops);
    if (made.climb?.length) (this.world.ladders ||= new Map()).set(`bld${cell.key}`, made.climb);
  }

  // what the worker sent back, as meshes: the walls, the glass and the signs
  meshes(made, { x, z }) {
    const out = [];
    const add = (geometry, material, cast) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      mesh.layers.enable(1);            // seen in Ultra's puddles
      mesh.position.set(x, 0, z);
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      out.push(mesh);
      return mesh;
    };
    if (made.solid.index.length) add(geometryOf(made.solid), this.material, true);
    if (made.glass.index.length) add(geometryOf(made.glass), this.glass, false);
    if (made.signs) {
      const map = once(new THREE.Texture(made.signs.sheet));
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      map.flipY = false;
      map.needsUpdate = true;
      const material = new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.04 + this.night.value });
      add(geometryOf(made.signs), material, false).userData.signs = true;
    }
    return out;
  }

  #drop(cell) {
    for (const mesh of cell.meshes) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
      if (mesh === cell.signs) { mesh.material.map.image.close?.(); mesh.material.map.dispose(); mesh.material.dispose(); }
    }
    cell.meshes = cell.signs = null;
    this.mask.image.data[cell.j * MASK + cell.i] = 0;
    this.mask.needsUpdate = true;
    this.world.dropWalls(`bld${cell.key}`);
    this.world.ladders?.delete(`bld${cell.key}`);
  }
}

const SIZES = { position: 3, normal: 4, uv: 2, color: 4, pane: 4, kind: 2 };
function geometryOf(pack) {
  const g = new THREE.BufferGeometry();
  // metres and kinds as they are; the rest are shares of full scale
  for (const [name, size] of Object.entries(SIZES)) if (pack[name]) g.setAttribute(name, new THREE.BufferAttribute(pack[name], size, name !== 'position' && name !== 'kind' && !(pack[name] instanceof Float32Array)));
  g.setIndex(new THREE.BufferAttribute(pack.index, 1));
  const [x, y, z, r] = pack.sphere;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r);
  return settled(g);
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
