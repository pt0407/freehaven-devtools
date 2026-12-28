// The places a city is known by, standing on the giga map. Each has a plain
// version for the skyline, there from kilometres off, and the real one, made piece
// by piece as he comes near and thrown away behind him. Where they stand is in
// data/giga/sights.json (tools/landmarks.mjs); each model is a file of its own here,
// fetched when it is first wanted.
import { Launch } from './launch.js';
import { glassMaterial } from '../bldgen/materials.js';
import * as THREE from 'three';
import { pace } from '../pace.js';
import { outside } from '../giga/sights.js';
import { Kit, K } from './kit.js';
import { plan, PAINT } from './plan.js';
import { sightMaterial, CLOCK, FLOOD } from './material.js';
import { strolls } from './strolls.js';
import { hang } from './signs.js';

const FAR = 11000, NEAR = 720, DOOR = 170, SOLID = 130, SLACK = 1.2;       // metres outside its ground
const m4 = new THREE.Matrix4();

export function shopGlass(panes) {
  const p = panes.pack(0, 0), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.normal, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2, true)); g.setAttribute('pane', new THREE.BufferAttribute(p.pane, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(p.kind, 2)); g.setIndex(new THREE.BufferAttribute(p.index, 1));
  return g;
}

export class Sights {
  constructor(game, night) {
    this.game = game; this.night = night;
    this.group = new THREE.Group(); this.group.name = 'sights';
    this.material = sightMaterial(night);
    this.sites = []; this.seen = new Set(); this.job = null; this.wait = 0; this.time = 0;
    this.moves = { roof: 0 }; this.launch = new Launch(game, this.moves);
    this.models = new Map();
  }

  // the landmarks, and the great bridges (tools/giga-decks.mjs)
  async load() { try { const [sights, spans] = await Promise.all(['sights', 'spans'].map((n) => fetch(`/giga/${n}.json`).then((r) => r.json()))); this.sites = [...sights, ...spans].map((site) => ({ site, far: null, near: null, d: 1e9, solid: false })); } catch { this.sites = []; } }

  #model(name) { if (!this.models.has(name)) { const m = { make: null }; this.models.set(name, m); import(`./${name}.js`).then((f) => { m.make = f.default; }, () => { m.make = null; }); } return this.models.get(name).make; }

  // ---- made and put away ----

  *#build(e, far) {
    const { site } = e, make = this.#model(site.model), kit = new Kit(site, far), work = make(kit), group = new THREE.Group();
    if (work?.next) for (;;) { const { done } = work.next(); if (!far && kit.index.n > 36000) kit.cut(); if (done) break; yield 'model'; }
    kit.cut(); yield 'mesh';
    const v = { site, kit, group, far, pieces: [], parts: [] }, mesh = (g, inside) => { const m = new THREE.Mesh(g, this.material); m.castShadow = !far; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.inside = inside; group.add(m); v.pieces.push(m); return m; };
    for (const p of kit.pieces) mesh(p.geometry, p.inside);
    for (const p of kit.moving) { const m = new THREE.InstancedMesh(p.kit.geometry(), this.material, p.copies); m.castShadow = !far; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); v.parts.push({ ...p, mesh: m, at: null }); }
    kit.pieces.length = 0;
    yield 'signs';
    if (kit.texts.length) { const signs = hang(kit.texts, this.night); if (signs) { signs.userData.own = true; group.add(signs); } }
    if (kit.panes.kind.length) { this.glass ||= glassMaterial(this.night); const m = new THREE.Mesh(shopGlass(kit.panes), this.glass); m.receiveShadow = true; group.add(m); }
    group.rotation.y = -site.turn; group.visible = false;
    this.group.add(group);
    this.#stand(v);
    e[far ? 'far' : 'near'] = v;
    this.#pose(v, true);
    if (far) return;
    this.#dress(e, v);
    // and the ways people take through it
    const { nav, state } = this.game, c = Math.cos(site.turn), s = Math.sin(site.turn), lines = yield* strolls(site, kit.strolls, kit.walls);
    if (e.near === v && nav) yield* nav.adding(`sight:${site.id}`, lines.map(({ line, up }) => [0, 3, 0, '', line.flatMap(([u, w]) => [site.x - state.fx + u * c - w * s, site.z - state.fz + u * s + w * c]), undefined, undefined, up ? { up: site.y + up } : undefined]));
  }

  #stand(v) { const { fx, fz } = this.game.state; v.group.position.set(v.site.x - fx, v.site.y, v.site.z - fz); v.group.updateMatrixWorld(true); }

  // benches, lamps, flags, and cars in its bays
  #dress(e, v) {
    const { site, kit } = v, { fx, fz } = this.game.state, c = Math.cos(site.turn), s = Math.sin(site.turn), spot = (u, w) => [site.x - fx + u * c - w * s, site.z - fz + u * s + w * c];
    if (kit.items.length) this.game.dressing?.addItems(`sight:${site.id}`, kit.items.map(({ u, v: w, y, yaw, ...more }) => { const [x, z] = spot(u, w); return { few: 1, ...more, x, z, y: site.y + (y || 0) + 0.05, yaw: yaw - site.turn }; }));
    if (kit.cars.length) this.game.density?.park(`sight:${site.id}`, kit.cars.map(([u, w, yaw]) => { const [x, z] = spot(u, w); return { x, z, y: site.y + 0.07, yaw: yaw - site.turn }; }));
    v.rails = []; for (let i = 0; i < kit.rails.length; i += 6) v.rails.push([...spot(kit.rails[i], kit.rails[i + 1]), ...spot(kit.rails[i + 2], kit.rails[i + 3]), site.y + kit.rails[i + 4], site.y + kit.rails[i + 5]]);
    v.walls = []; for (let i = 0; i < kit.walls.length; i += 5) v.walls.push(...spot(kit.walls[i], kit.walls[i + 1]), ...spot(kit.walls[i + 2], kit.walls[i + 3]), site.y + kit.walls[i + 4]);
  }

  #drop(e, which) {
    const v = e[which]; if (!v) return;
    e[which] = null;
    if (which === 'near') { this.game.nav?.dropChunk(`sight:${v.site.id}`); this.game.dressing?.removeSquare(`sight:${v.site.id}`); this.game.density?.unpark(`sight:${v.site.id}`); this.#soften(e); }
    this.group.remove(v.group);
    v.group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } });
  }
  #soften(e) { if (e.solid) { e.solid = false; this.game.world.dropWalls(`sight:${e.site.id}`); } }

  #pose(v, all = false) {
    for (const p of v.parts) {
      const at = p.key === 'turn' ? this.time : this.moves[p.key] ?? 0;
      if (!all && p.at !== null && Math.abs(p.at - at) < 1e-4) continue;
      p.at = at;
      for (let i = 0; i < p.copies; i++) { p.pose(i, m4, at); p.mesh.setMatrixAt(i, m4); }
      p.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- every frame ----

  update(dt, at, most = 2) {
    const { state, hud, world, weather } = this.game, { fx, fz } = state;
    this.time += dt; CLOCK.value = this.time;
    // the map's zero has moved, and all that stood by it
    if (this.era !== `${fx},${fz}`) {
      this.era = `${fx},${fz}`; this.job = null;
      for (const e of this.sites) { this.#drop(e, 'near'); if (e.far) this.#stand(e.far); }
      this.wait = 0;
    }
    // a clear day: the roof is slid open
    const shut = (weather?.wet ?? 0) > 0.05, aim = shut ? 0 : 1; if (this.moves.roof !== aim) this.moves.roof = Math.max(0, Math.min(1, this.moves.roof + Math.sign(aim - this.moves.roof) * dt / 40));
    this.launch.update(dt, this.sites.find((e) => e.site.model === 'spaceport' && e.d < 9000 && e.d !== undefined));
    if ((this.wait -= dt) <= 0) { this.wait = 0.25; this.#look(at, hud, world); }
    if (this.job) { const t = performance.now(); do { if (this.job.work.next().done) { this.job = null; this.wait = 0; break; } } while (performance.now() - t < most); pace.used += performance.now() - t; }
    for (const e of this.sites) if (e.d < (e.site.model === 'airport' || e.site.model === 'spaceport' ? 9000 : 2500)) for (const v of [e.near, e.far]) if (v?.group.visible && v.parts.length) this.#pose(v);
  }

  #look(at, hud, world) {
    const { fx, fz } = this.game.state; let want = null, first = 1e9;
    for (const e of this.sites) {
      const { site } = e, d = e.d = outside(site, at.x + fx, at.z + fz);
      if (d > FAR * SLACK) { if (e.far) this.#drop(e, 'far'); if (e.near) this.#drop(e, 'near'); continue; }
      if (d > NEAR * SLACK && e.near) this.#drop(e, 'near');
      const need = d < NEAR && !e.near ? 'near' : d < FAR && !e.far ? 'far' : null;
      // the skyline first, then whatever is nearest
      if (need && this.#model(site.model)) { const rank = d < 60 && need === 'near' ? d - 1e6 : need === 'far' ? d - 1e5 : d; if (rank < first) { first = rank; want = [e, need === 'near' && !e.far && d > 60 ? 'far' : need]; } }
      if (e.far) e.far.group.visible = !e.near;
      if (e.near) {
        e.near.group.visible = true;
        for (const m of e.near.pieces) m.visible = !m.userData.inside || d < DOOR;
        if (d < SOLID && !e.solid) { e.solid = true; const tag = `sight:${site.id}`, { walls, rails } = e.near; world.addWalls(tag, [...walls, ...rails.flatMap((r) => r.slice(0, 5))]); const all = world.tagged.get(tag); rails.forEach((r, i) => { all[walls.length / 5 + i].base = r[5]; }); } else if (d > SOLID + 40) this.#soften(e);
      }
      if (d < 45 && !this.seen.has(site.id) && !this.game.player.frozen) { this.seen.add(site.id); hud?.toast(site.name); }
    }
    if (want && !this.job) this.job = { work: this.#build(want[0], want[1] === 'far') };
  }

  // how many people are about at the landmark he is at, whatever the town round it is like
  busy(clock) {
    let most = 0; const { hour } = clock;
    for (const { site, d, near } of this.sites) { if (!near || d > 40 || site.over) continue; const [from, to, day, night] = BUSY[site.kind] || BUSY[site.model] || BUSY.park, at = Math.max(0, Math.min(1, hour - from + 0.5, to + 0.5 - hour)); most = Math.max(most, (night + (day - night) * at) * (1 - Math.max(0, d) / 60)); }
    return most;
  }

  // the footpaths of the landmark he is at
  ways() { const e = this.sites.find((q) => q.near && q.d < 12); return e ? this.game.nav.chunks.get(`sight:${e.site.id}`) : null; }

  // where he stands on something of theirs: a terrace, a stair, a stand
  floor(x, z, y) {
    const { fx, fz } = this.game.state; let best = null;
    for (const e of this.sites) {
      if (!e.near || e.d > 60 || !e.near.kit.floors.length) continue;
      const { site } = e, dx = x + fx - site.x, dz = z + fz - site.z, c = Math.cos(site.turn), s = Math.sin(site.turn), u = dx * c + dz * s, v = dz * c - dx * s;
      if (Math.abs(u) > site.w / 2 + 4 || Math.abs(v) > site.d / 2 + 4) continue;
      for (const f of e.near.kit.floors) if (u >= f.u0 && u <= f.u1 && v >= f.v0 && v <= f.v1) { const h = f.at(u, v, y - site.y); if (h != null && h + site.y <= y + 0.75 && (best == null || h + site.y > best)) best = h + site.y; }
    }
    return best;
  }

  // everything he could be near is up, for tests and for travelling
  async whole(at) { for (let i = 0; i < 4000; i++) { this.wait = 0; this.update(0, at, 40); if (!this.job) { await new Promise((r) => setTimeout(r, 5)); this.#look(at, null, this.game.world); if (!this.job && i > 3 && ![...this.models.values()].some((m) => m.make === null && !m.failed)) break; } if (i % 20 === 19) await new Promise((r) => setTimeout(r, 0)); } }

  // a little of each kind, for rehearse.js
  samples() {
    const kit = new Kit({ w: 10, d: 10, name: 'A' }); kit.box(0, 0, 1, 1, 0, 1, '#888', K.PANEL); kit.sign('A', 0, 1, 1, 0, 1, 1, {});
    const g = new THREE.Group(), geometry = kit.geometry(), mesh = new THREE.Mesh(geometry, this.material), many = new THREE.InstancedMesh(geometry, this.material, 1), signs = hang(kit.texts, this.night); many.setMatrixAt(0, m4.identity());
    for (const m of [mesh, many]) m.castShadow = m.receiveShadow = true;
    g.add(mesh, many); if (signs) g.add(signs); return g;
  }

  // ---- on the maps ----

  // its ground, with the map in metres
  draw(g, centre, reach) {
    const { fx, fz } = this.game.state;
    for (const { site } of this.sites) {
      if (site.over || site.sea) continue; const x = site.x - fx, z = site.z - fz; if (Math.abs(x - centre.x) > reach + 2000 || Math.abs(z - centre.z) > reach + 2000) continue;
      const p = plan(site); g.save(); g.translate(x, z); g.rotate(site.turn);
      const green = GREENS.has(site.model), shape = (ring) => { g.beginPath(); ring.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath(); };
      g.fillStyle = green ? '#3c5638' : site.model === 'airport' || site.model === 'airstrip' ? '#3a4a44' : '#4a4a52'; g.fillRect(-site.w / 2, -site.d / 2, site.w, site.d);
      for (const a of p.areas) { if (a.kind !== 'water' && a.kind !== 'runway' && a.kind !== 'apron') continue; shape(a.ring); g.fillStyle = a.kind === 'water' ? '#2f6284' : '#6d7078'; g.fill(); }
      g.strokeStyle = 'rgba(230,226,214,.45)'; g.lineJoin = 'round'; if (green) for (const a of p.paths) { g.lineWidth = Math.max(2.5, a.wide); g.beginPath(); a.line.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.stroke(); }
      const e = this.sites.find((q) => q.site === site), mark = OUTLINE[site.model]?.(site); if (mark) { shape(mark); g.fillStyle = '#8f8a80'; g.fill(); } void e;
      g.restore();
    }
  }
  // and its name, with the map in pixels
  names(g, where, scale, [x0, y0, x1, y1], size) {
    if (scale < 0.035) return;
    const { fx, fz } = this.game.state, put = [];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px Arial`; g.lineWidth = size / 4; g.strokeStyle = 'rgba(10,12,16,.9)';
    for (const { site } of this.sites) {
      const [px, py] = where(site.x - fx, site.z - fz), half = g.measureText(site.name).width / 2; if (px < x0 + 10 || px > x1 - 10 || py < y0 + 10 || py > y1 - 10) continue;
      const tx = Math.max(x0 + half + 6, Math.min(x1 - half - 6, px)); if (put.some(([a, b, h]) => Math.abs(b - py) < size * 1.15 && Math.abs(a - tx) < h + half + 6)) continue;
      put.push([tx, py, half]); g.strokeText(site.name, tx, py); g.fillStyle = NATURE.has(site.model) ? '#b4e3b8' : '#ffd98a'; g.fillText(site.name, tx, py);
    }
  }
}
// open from, open till, how full by day, and when shut
const BUSY = { airport: [5, 23.5, 0.5, 0.14], mall: [10, 21, 0.6, 0.01], stadium: [10, 23, 0.5, 0.05], arena: [10, 23, 0.45, 0.05], ballpark: [10, 22.5, 0.4, 0.04], aquarium: [9, 18, 0.5, 0.03], gallery: [10, 17.5, 0.35, 0.02], hall: [8, 19, 0.5, 0.02], station: [5, 24, 0.5, 0.06], capitol: [8, 18, 0.28, 0.02], campus: [7, 22, 0.5, 0.05], wheel: [10, 23, 0.4, 0.04], theatre: [17.5, 23.5, 0.45, 0.08], tower: [7, 20, 0.35, 0.05], bowl: [10, 22, 0.35, 0.03], diamond: [10, 22.5, 0.2, 0.03], coliseum: [10, 23, 0.4, 0.04], airstrip: [5, 23, 0.15, 0.04], college: [7, 22, 0.45, 0.05], cityhall: [8, 18, 0.16, 0.02], oldtower: [7, 20, 0.3, 0.04], mansion: [10, 17, 0.08, 0.01], museum: [9.5, 17.5, 0.14, 0.02], depot: [6, 22, 0.12, 0.03], meeting: [8, 20, 0.45, 0.02], court: [10, 21, 0.45, 0.01], green: [6, 21.5, 0.4, 0.04], port: [0, 24, 0.12, 0.1], golf: [7, 19, 0.15, 0.01], fort: [6, 21, 0.3, 0.05], funpark: [10, 21, 0.6, 0.02], monument: [7, 21, 0.25, 0.04], park: [7, 21, 0.45, 0.04], graves: [8, 18, 0.06, 0] };
const box = (a, b) => [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]], ring = (a, b, n = 30) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * a, Math.sin(i / n * 6.2832) * b]);
const NATURE = new Set(['lighthouse', 'park', 'campus', 'college', 'green', 'golf', 'monument']), GREENS = new Set([...NATURE, 'capitol', 'gallery', 'cityhall', 'mansion', 'fort', 'funpark']);
const OUTLINE = { bowl: (s) => ring(Math.min(s.w / 2 - 14, 118), Math.min(s.d / 2 - 14, 100)), diamond: () => ring(84, 84), coliseum: () => ring(58, 54), court: (s) => box(Math.min(s.w - 60, 250), 90), meeting: () => box(150, 60), museum: () => box(80, 50), cityhall: (s) => box(Math.min(s.w - 20, 46), 28), oldtower: () => box(26, 24), mansion: () => box(26, 20), stadium: () => ring(138, 116), ballpark: () => ring(110, 105).map(([u, v]) => [u - 62, v]), arena: () => ring(80, 72), wheel: () => ring(12, 32), aquarium: (s) => ring(s.w * 0.4, s.d * 0.32) };
void PAINT; void FLOOD;
