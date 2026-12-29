// The junctions: which have lights, what they show, the poles and walk signs
// round the player, and how someone on foot gets over the road at one. Read off
// the street graph, so every corner of the map has them, not only the old city.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './state.js';
import { NIGHT } from './world.js';
import { clamp } from './util.js';

// a long green, because the streets are wide; then a moment with everyone stopped
const GREEN = 20, AMBER = 3, CLEAR = 3;
export const HALF = GREEN + AMBER + CLEAR;
const WALK = 8;                  // seconds of the white man, then the flashing hand
const RANGE = 190;               // how far off the poles are put up
const MOST = 700;                // of any one part

// where the painted crosswalk lies, past the kerb of the street it runs beside
const inTown = (x, z) => Math.abs(x) < CITY.x && Math.abs(z) < CITY.z;
const stripes = (x, z) => (inTown(x, z) ? 6.5 : 2.4);
export const behind = (x, z) => (inTown(x, z) ? 11 : 4.8);        // and where a car stops short of it

const UP = new THREE.Vector3(0, 1, 0);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tinted = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat()), 3));
  return g;
};

// the orange hand and the white walking figure
function sign(walk) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = g.strokeStyle = walk ? '#f4f6ff' : '#ff7a1a';
  g.lineCap = g.lineJoin = 'round';
  if (walk) {
    g.beginPath(); g.arc(36, 11, 6, 0, 7); g.fill();
    g.lineWidth = 8;
    for (const way of [[[34, 21], [29, 38]], [[29, 38], [39, 47], [41, 58]], [[29, 38], [24, 49], [16, 57]], [[33, 24], [43, 32], [50, 33]], [[33, 24], [23, 28], [20, 37]]]) {
      g.beginPath();
      way.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  } else {
    g.lineWidth = 7;
    for (const [x, top] of [[23, 14], [31, 9], [39, 11], [47, 17]]) { g.beginPath(); g.moveTo(x, 36); g.lineTo(x, top); g.stroke(); }
    g.lineWidth = 8;
    g.beginPath(); g.moveTo(22, 44); g.lineTo(13, 32); g.stroke();
    g.fillRect(19, 32, 32, 24);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class Signals {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.cache = new Map();
    this.stamp = 0;
    this.centre = null;
    this.heads = [];               // where each set of lamps hangs, and which way it looks
    this.lit = [];                 // the junctions standing round him
    this.#models();
  }

  #models() {
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 });
    const part = (geometry, material, shadow = false) => {
      const mesh = new THREE.InstancedMesh(geometry, material, MOST);
      mesh.count = 0;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.game.scene.add(mesh);
      return mesh;
    };
    const DARK = 0x34383d, YELLOW = 0xc79a12;
    this.poles = part(mergeGeometries([tinted(new THREE.CylinderGeometry(0.09, 0.14, 5.9, 8).translate(0, 2.95, 0), DARK),
      tinted(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 8).translate(0, 0.25, 0), DARK)]), metal, true);
    // the arm reaches to -x from the pole; the lamps face +z, at the drivers
    this.arms = part(mergeGeometries([tinted(box(6, 0.12, 0.12, -3, 5.8, 0), DARK), tinted(box(0.5, 1.4, 0.42, -6, 5.65, 0), YELLOW),
      ...[0.42, 0, -0.42].map((dy) => tinted(box(0.4, 0.06, 0.22, -6, 5.65 + dy + 0.17, 0.3), DARK))]), metal);
    this.cases = part(tinted(box(0.56, 0.56, 0.2, 0, 0, 0.2), DARK), metal);
    this.lamps = [0, 1].map(() => [[0.42, 0xff2a1a], [0, 0xffb020], [-0.42, 0x23e06a]].map(([dy, color]) =>
      part(box(0.3, 0.3, 0.06, -6, 5.65 + dy, 0.23), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 0.05 }))));
    const faces = [sign(false), sign(true)];
    this.walkers = [0, 1].map(() => faces.map((map) =>
      part(new THREE.PlaneGeometry(0.46, 0.46).translate(0, 0, 0.31), new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.05 }))));
  }

  // ---- the lights ----

  // seconds into its own cycle, for traffic on one of a junction's two axes
  #phase(axis) { return (this.time + axis * HALF) % (HALF * 2); }

  state(axis) {
    const t = this.#phase(axis);
    return t < GREEN ? 'green' : t < GREEN + AMBER ? 'amber' : 'red';
  }

  // for someone walking the same way as that traffic
  walk(axis) {
    const t = this.#phase(axis);
    return t < WALK ? 'walk' : t < GREEN ? 'flash' : 'stop';
  }

  axisOf(j, fx, fz) { return Math.abs(fx * j.rx + fz * j.rz) > 0.707 ? 0 : 1; }

  junction(node) {
    const { nav } = this.game;
    if (this.stamp !== nav.edges.size) { this.stamp = nav.edges.size; this.cache.clear(); }
    let j = this.cache.get(node);
    if (j) return j;
    const [x, z] = nav.nodes[node];
    const arms = (nav.at[node] || []).map(({ edge, dir }) => {
      const p = nav.point(edge, dir, Math.min(14, edge.len));
      const d = Math.hypot(p.x - x, p.z - z) || 1;
      return { edge, dir, gx: (p.x - x) / d, gz: (p.z - z) / d, half: edge.width / 2, drive: edge.drive };
    });
    const roads = arms.filter((a) => a.drive && a.half >= 4.5 && a.edge.name !== 'Shipyard Road');
    // two streets actually crossing, not one street bending
    let lit = roads.length >= 3 && roads.some((a) => roads.some((b) => Math.abs(a.gx * b.gx + a.gz * b.gz) < 0.6));
    // where an interstate parts there are none
    if (roads.every((a) => a.edge.quick)) lit = false;
    // past the city two side streets only have stop signs (forge/place.js)
    if (lit && this.game.state?.giga && !roads.some((a) => a.half >= 6.4)) { const s = this.game.state, size = s.sizes[0]; if (!s.surveyed(Math.floor(x / size), Math.floor(z / size))) lit = false; }
    const wide = roads.reduce((a, b) => (b.half > a.half ? b : a), roads[0]);
    j = { node, x, z, arms, roads, lit, rx: wide?.gx ?? 1, rz: wide?.gz ?? 0 };
    this.cache.set(node, j);
    return j;
  }

  // how far back from the middle of a junction a car heading (fx, fz) stops
  stopLine(j, fx, fz) {
    let cross = 4;
    for (const a of j.roads) if (Math.abs(a.gx * fx + a.gz * fz) < 0.7) cross = Math.max(cross, a.half);
    return cross + behind(j.x, j.z);
  }

  // ---- on foot ----

  // what someone on the pavement does at the end of this block: round the
  // corner, over the street ahead, or over their own. `toward` is the street they
  // are making for, if they are going anywhere
  plan(edge, dir, side, over = false, toward = null) {
    const { nav, kerbs } = this.game;
    const j = this.junction(dir > 0 ? edge.b : edge.a);
    const end = nav.point(edge, dir, edge.len);
    const fx = end.fx, fz = end.fz, rx = -fz * side, rz = fx * side;      // ahead, and out toward their pavement
    let ahead = null, near = null, far = null, best = 0.7;
    for (const a of j.arms) {
      if (a.edge === edge || a.edge.quick || a.edge.fast) continue;
      const on = a.gx * fx + a.gz * fz, out = a.gx * rx + a.gz * rz;
      if (on > best) { best = on; ahead = a; } else if (Math.abs(on) <= 0.7) { if (out > 0.6) near = a; else if (out < -0.6) far = a; }
    }
    const stop = kerbs.ends(edge, dir, side)[1], mine = kerbs.lateral(edge, dir, stop, side, 0.6);      // where their pavement runs out, and how far out they are by then
    const set = stripes(j.x, j.z), jitter = (Math.random() - 0.5) * 2.2;
    // over a road at (x, z), going (dx, dz): from pavement to pavement
    const over_ = (x, z, dx, dz, most, axis) => {
      const a = kerbs.ashore(x, z, -dx, -dz, most), b = a && kerbs.ashore(x, z, dx, dz, most);
      return b ? { x0: a.x, z0: a.z, x1: b.x, z1: b.z, axis, lit: j.lit, go: false } : null;
    };
    const ways = [];
    if (near && kerbs.has(near.edge, near.dir, side)) {
      // where their line on this pavement meets the one round the corner
      const from = kerbs.ends(near.edge, near.dir, side)[0], N = kerbs.lateral(near.edge, near.dir, from + 1, side, 0.6), det = fx * near.gz - near.gx * fz;
      const bx = -near.gz * side * N - rx * mine, bz = near.gx * side * N - rz * mine;
      const u = Math.abs(det) > 0.4 ? (near.gx * bz - near.gz * bx) / det : N, v = Math.abs(det) > 0.4 ? (fz * bx - fx * bz) / det : mine;
      ways.push([3, { at: Math.min(edge.len - u, stop), next: { edge: near.edge, dir: near.dir, s: Math.max(v, from), side, over: false } }]);
    }
    if (ahead && kerbs.has(ahead.edge, ahead.dir, side)) {
      const from = kerbs.ends(ahead.edge, ahead.dir, side)[0], next = { edge: ahead.edge, dir: ahead.dir, s: from, side, over: false };
      if (near?.drive) {
        // straight over the side street, on its stripes if they are where they should be
        const lean = Math.max(0.5, near.gx * rx + near.gz * rz), along = fx * near.gx + fz * near.gz;
        let px = fx - near.gx * along, pz = fz - near.gz * along;
        const l = Math.hypot(px, pz) || 1; px /= l; pz /= l;
        let cross = null;
        for (const out of [mine - 0.9 + set + jitter, mine]) if ((cross = over_(j.x + near.gx * out / lean, j.z + near.gz * out / lean, px, pz, near.half + 14, this.axisOf(j, fx, fz)))) break;
        if (cross) {
          ways.push([6, {
            at: Math.min(stop, edge.len - ((j.x - cross.x0) * fx + (j.z - cross.z0) * fz)), cross,
            next: { ...next, s: Math.max(from, (cross.x1 - j.x) * ahead.gx + (cross.z1 - j.z) * ahead.gz) },
          }]);
        }
      } else ways.push([6, { at: Math.min(edge.len, stop), next }]);
    }
    const back = Math.max(far?.drive ? far.half : 0, near?.drive ? near.half : 0) + set;
    if (j.lit && far?.drive && !over && edge.len > back + 4 && kerbs.has(edge, dir, -side)) {
      const cross = over_(j.x - fx * (back + jitter), j.z - fz * (back + jitter), -rx, -rz, edge.width / 2 + 14, this.axisOf(j, rx, rz));
      if (cross) ways.push([1.5, { at: Math.min(stop, edge.len - back - 1), cross, next: { edge, dir, s: edge.len - back, side: -side, over: true } }]);
    }
    // nowhere else to go: back the way they came, on the same pavement
    const least = Math.min(edge.len, stop);
    let pick = { at: least, next: { edge, dir: -dir, s: edge.len - least, side: -side, over: false } };
    const wish = toward && ways.find(([, w]) => (toward === far?.edge ? w.next.over : w.next.edge === toward && !w.next.over));
    if (wish) pick = wish[1];
    else {
      let roll = Math.random() * ways.reduce((sum, w) => sum + w[0], 0);
      for (const [weight, way] of ways) if ((roll -= weight) <= 0) { pick = way; break; }
    }
    pick.from = edge;
    pick.dir = dir;
    this.#clear(j, pick, edge, dir, side);
    return pick;
  }

  // where streets meet at a slant the way between two pavements can still lie
  // over a road. Then it is a crossing, and they wait for it like any other
  #clear(j, pick, edge, dir, side) {
    const { kerbs } = this.game, n = pick.next, c = pick.cross;
    pick.at = clamp(pick.at, 0, edge.len);
    n.s = clamp(n.s, 0, n.edge.len);
    const from = kerbs.walk(edge, dir, pick.at, side, 0.6), to = kerbs.walk(n.edge, n.dir, n.s, n.side, 0.6);
    if (c) {
      if (kerbs.crosses(from.x, from.z, c.x0, c.z0)) { c.x0 = from.x; c.z0 = from.z; }
      if (kerbs.crosses(c.x1, c.z1, to.x, to.z)) { c.x1 = to.x; c.z1 = to.z; }
      return;
    }
    if (!kerbs.crosses(from.x, from.z, to.x, to.z)) return;
    const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    pick.cross = { x0: from.x, z0: from.z, x1: to.x, z1: to.z, axis: this.axisOf(j, (to.x - from.x) / long, (to.z - from.z) / long), lit: j.lit, go: false };
  }

  // over the street right where they are, away from any corner: they look first
  straight(w) {
    const { kerbs } = this.game, a = kerbs.walk(w.edge, w.dir, w.s, w.side, -1.2), b = kerbs.walk(w.edge, w.dir, w.s, -w.side, -1.2);
    return { x0: a.x, z0: a.z, x1: b.x, z1: b.z, axis: 0, lit: false, go: false, next: { side: -w.side } };
  }

  // carry someone `step` metres along their pavement
  advance(w, step) {
    if (w.plan && (w.plan.from !== w.edge || w.plan.dir !== w.dir)) w.plan = null;
    w.s += step;
    if (!w.plan && w.s >= w.edge.len - 45) w.plan = this.plan(w.edge, w.dir, w.side, w.over, w.route?.steps[w.route.leg + 1]?.edge);
    const plan = w.plan;
    if (!plan || w.s < plan.at) return;
    w.plan = null;
    if (plan.cross) w.cross = { ...plan.cross, next: plan.next };
    else Object.assign(w, plan.next);
  }

  // the light is with them, and they have looked: nobody steps out in front of
  // a car that is not going to stop
  mayGo(cross, dt) {
    if (cross.lit && this.walk(cross.axis) !== 'walk') return false;
    if ((cross.look = (cross.look || 0) - dt) > 0) return false;
    cross.look = 0.2 + Math.random() * 0.2;
    cross.wait = (cross.wait || 0) + 0.3;
    // after a while at a corner with no lights they trust the drivers to see them
    return !this.coming(cross, cross.lit ? 1.6 : cross.wait > 7 ? 1.3 : 3.2);
  }

  // will any car go over this line within so many seconds
  coming({ x0, z0, x1, z1 }, seconds) {
    const wx = x1 - x0, wz = z1 - z0;
    for (const car of this.game.fleet.cars) {
      if (car.speed < 1.5 || car.type === 'parked') continue;
      const cx = car.pos.x, cz = car.pos.z;
      if (Math.abs(cx - x0) > 90 || Math.abs(cz - z0) > 90) continue;
      // one already slowing for the line will stop at it
      const t = (car.type === 'traffic' && car.braking ? 0.45 : 1) * seconds + car.halfL / car.speed, dx = car.vel.x * t, dz = car.vel.y * t;
      const det = dx * wz - dz * wx;
      if (Math.abs(det) < 1e-4) continue;
      const u = ((x0 - cx) * wz - (z0 - cz) * wx) / det, v = ((x0 - cx) * dz - (z0 - cz) * dx) / det, wide = 1.6 / Math.hypot(wx, wz);
      if (u > 0 && u < 1 && v > -wide && v < 1 + wide) return true;
    }
    return false;
  }

  // brisk enough to be over before the cars are let go
  hurry(cross, x, z, speed) {
    if (!cross.lit) return speed;
    const left = HALF - this.#phase(cross.axis) - 1.5;
    return left > 0 ? clamp(Math.hypot(cross.x1 - x, cross.z1 - z) / left, speed, 3.2) : 3.2;
  }

  // one of the far-off crowd at a kerb; false while they stand and wait
  walkOver(w, speed, dt) {
    const c = w.cross;
    const toward = (x, z, v) => {
      const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz);
      if (d < 0.4) return true;
      const k = Math.min(1, v * dt / d);
      w.x += dx * k;
      w.z += dz * k;
      w.yaw = Math.atan2(dx, dz);
      return false;
    };
    if (!c.go) {
      if (!toward(c.x0, c.z0, speed)) return true;
      w.yaw = Math.atan2(c.x1 - c.x0, c.z1 - c.z0);
      if (!this.mayGo(c, dt)) return false;
      c.go = true;
    }
    if (toward(c.x1, c.z1, this.hurry(c, w.x, w.z, speed))) {
      Object.assign(w, c.next);
      w.cross = null;
    }
    return true;
  }

  // ---- every frame ----

  update(dt, at) {
    this.time += dt;
    for (let axis = 0; axis < 2; axis++) {
      const lit = ['red', 'amber', 'green'].indexOf(this.state(axis));
      this.lamps[axis].forEach((mesh, i) => { mesh.material.emissiveIntensity = i === lit ? 2.6 - 1.2 * NIGHT.value : 0.05; });
      const walk = this.walk(axis), blink = this.time % 1 < 0.55;
      this.walkers[axis][0].material.emissiveIntensity = walk === 'stop' || walk === 'flash' && blink ? 3 - 1.5 * NIGHT.value : 0.04;
      this.walkers[axis][1].material.emissiveIntensity = walk === 'walk' ? 2.8 - 1.4 * NIGHT.value : 0.04;
    }
    if (!this.centre || Math.hypot(at.x - this.centre.x, at.z - this.centre.z) > 30 || this.built !== this.game.nav.edges.size) this.#raise(at);
  }

  // put up the poles round a spot
  #raise(at) {
    const { nav, world } = this.game;
    this.centre = { x: at.x, z: at.z };
    this.built = nav.edges.size;
    const nodes = new Set();
    for (const e of nav.around(at.x, at.z, RANGE, true)) nodes.add(e.a).add(e.b);
    this.lit.length = this.heads.length = 0;
    const all = [this.poles, this.arms, this.cases, ...this.lamps.flat(), ...this.walkers.flat()];
    for (const mesh of all) mesh.count = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const put = (mesh, x, y, z, yaw) => { if (mesh.count < MOST) mesh.setMatrixAt(mesh.count++, m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, yaw), one)); };
    const stops = [], taken = [];
    for (const node of nodes) {
      const j = this.junction(node);
      if (!j.lit || Math.hypot(j.x - at.x, j.z - at.z) > RANGE) continue;
      this.lit.push(j);
      const round = [...j.roads].sort((a, b) => Math.atan2(a.gz, a.gx) - Math.atan2(b.gz, b.gx));
      for (let i = 0; i < round.length; i++) {
        const a = round[i], b = round[(i + 1) % round.length];
        const sin = a.gx * b.gz - a.gz * b.gx;          // b lies this far round from a
        if (sin < 0.5) continue;
        const ka = (b.half + 0.9) / sin, kb = (a.half + 0.9) / sin;
        let x = j.x + a.gx * ka + b.gx * kb, z = j.z + a.gz * ka + b.gz * kb;
        // the kerbs are drawn a little wider than the survey has the street: step back onto the pavement
        const d = Math.hypot(x - j.x, z - j.z), ox = (x - j.x) / d, oz = (z - j.z) / d;
        for (let back = 0; back < 6 && world.surfaceAt(x, z) === 1; back += 0.5) { x += ox * 0.5; z += oz * 0.5; }
        if (world.surfaceAt(x, z) === 1 || taken.some(([tx, tz]) => Math.abs(tx - x) < 3 && Math.abs(tz - z) < 3)) continue;
        taken.push([x, z]);
        const y = world.floorAt(x, z);
        put(this.poles, x, y, z, 0);
        // the near-right corner for whoever is coming in along b
        if (!b.edge.oneway || b.dir < 0) {
          const yaw = Math.atan2(b.gx, b.gz), axis = this.axisOf(j, b.gx, b.gz);
          for (const mesh of [this.arms, ...this.lamps[axis]]) put(mesh, x, y, z, yaw);
          const fx = Math.sin(yaw), fz = Math.cos(yaw);
          this.heads.push({ x: x - 6 * fz + fx * 0.4, y: y + 5.65, z: z + 6 * fx + fz * 0.4, fx, fz, axis });
        }
        // and a walk sign for each street to be crossed from here, facing whoever is coming over
        for (const [away, height] of [[a, 2.95], [b, 2.35]]) {
          const yaw = Math.atan2(-away.gx, -away.gz), axis = this.axisOf(j, away.gx, away.gz);
          for (const mesh of [this.cases, ...this.walkers[axis]]) put(mesh, x, y + height, z, yaw);
        }
        const r = 0.14;
        stops.push(x - r, z - r, x + r, z - r, 6, x + r, z - r, x + r, z + r, 6, x + r, z + r, x - r, z + r, 6, x - r, z + r, x - r, z - r, 6);
      }
    }
    for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
    world.dropWalls('signals');
    world.addWalls('signals', stops);
  }
}
