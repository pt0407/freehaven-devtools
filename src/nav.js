// The streets as a graph: lanes for cars, sidewalks for people, routes for the
// police and the map.
import { pick } from './util.js';
import { WIDE } from './scale.js';
import { fast } from './paving.js';
import { through } from './pace.js';

const CELL = 100;              // metres a side, to find streets without looking at all of them
const cellKey = (i, j) => i * 100000 + j;

// distance squared from a spot to one stretch of a street, and how far along it that is
function toStretch(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { d: (a[0] + dx * t - x) ** 2 + (a[1] + dz * t - z) ** 2, t, dx, dz };
}

// an alley: for deliveries and dustbins, not for getting anywhere
export const back = (edge) => edge.name === 'ALLEY' || edge.name === 'Alley';

export class Nav {
  constructor(streets) {
    this.nodes = [];
    this.at = [];
    this.edges = new Set();
    this.cells = new Map();       // cell -> edges crossing it
    this.corners = new Map();     // 2 m square -> node numbers, to join streets up
    this.chunks = new Map();      // tag -> edges added for a streamed square
    for (const [x, z] of streets.nodes) this.#corner(x, z);
    for (const road of streets.roads) {
      this.#add({ pts: road.points, a: road.a, b: road.b, width: road.width, name: road.name || '', oneway: road.oneway,
        drive: road.class !== 'pedestrian', parking: road.parking || 0, travel: road.travel || 1, fixed: true });
    }
  }

  #corner(x, z) {
    const n = this.nodes.push([x, z]) - 1;
    this.at.push([]);
    const k = cellKey(Math.floor(x / 2), Math.floor(z / 2));
    if (!this.corners.has(k)) this.corners.set(k, []);
    this.corners.get(k).push(n);
    return n;
  }

  // the node at this spot, or a new one
  #join(x, z) {
    for (let i = Math.floor((x - 1.2) / 2); i <= Math.floor((x + 1.2) / 2); i++) {
      for (let j = Math.floor((z - 1.2) / 2); j <= Math.floor((z + 1.2) / 2); j++) {
        for (const n of this.corners.get(cellKey(i, j)) || []) {
          if (Math.hypot(this.nodes[n][0] - x, this.nodes[n][1] - z) < 1.2) return n;
        }
      }
    }
    return this.#corner(x, z);
  }

  #add(e) {
    const { pts } = e;
    e.cum = [0];
    for (let i = 1; i < pts.length; i++) e.cum.push(e.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    e.len = e.cum[e.cum.length - 1];
    if (e.len < 1) return null;
    e.walk ??= e.width / 2 + 1.7;       // how far from the middle people keep
    this.edges.add(e);
    this.at[e.a]?.push({ edge: e, dir: 1 });
    this.at[e.b]?.push({ edge: e, dir: -1 });
    e.cells = new Set();
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k];
      for (let i = Math.floor(Math.min(ax, bx) / CELL); i <= Math.floor(Math.max(ax, bx) / CELL); i++) {
        for (let j = Math.floor(Math.min(az, bz) / CELL); j <= Math.floor(Math.max(az, bz) / CELL); j++) e.cells.add(cellKey(i, j));
      }
    }
    for (const k of e.cells) {
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(e);
    }
    return e;
  }

  // the streets of one streamed square: [drivable, width, oneway, name, [x, z, x, z, ...]]
  addChunk(tag, roads) { through(this.adding(tag, roads)); }

  // the same, giving way now and then: a square of the city has a thousand streets
  *adding(tag, roads) {
    if (this.chunks.has(tag)) return;
    const added = [];
    let n = 0;
    for (const [drive, width, oneway, name, flat, walk, , more] of roads) {
      if (++n % 24 === 0) yield 'streets';
      const pts = [];
      for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
      if (tag !== 'shipyard' && this.#fencedIn(drive, pts)) continue;
      // the hand-made city has its own streets: leave out any that double one
      if (pts.every(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < 600 * WIDE)) continue;
      const mid = pts.length > 2 ? pts[pts.length >> 1] : [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
      if (Math.max(Math.abs(mid[0]), Math.abs(mid[1])) < 730 * WIDE && this.around(mid[0], mid[1], 4 * WIDE).some((e) => e.fixed)) continue;
      // an end may belong to a corner that it does not quite reach (giga/net.js)
      const e = this.#add({ pts, a: this.#join(...(more?.a || pts[0])), b: this.#join(...(more?.b || pts[pts.length - 1])), width, name, pace: more?.pace, quick: more?.quick, air: more?.air, ramp: more?.ramp, up: more?.up, loose: !!(more?.a || more?.b),
        oneway: !!oneway, drive: !!drive, parking: width >= 9 && walk !== 0 && !fast(name) ? 1 : 0, fast: fast(name), travel: 1, walk: drive ? width / 2 + (walk ? Math.min(1.7, walk * 0.55) : 1.7) : 0.5 });
      if (e && walk != null) e.open = !walk;      // no pavement, no kerb
      if (e) added.push(e);
    }
    this.chunks.set(tag, added);
  }

  dropChunk(tag) {
    const gone = new Set(this.chunks.get(tag));
    this.chunks.delete(tag);
    const keys = new Set(), ends = new Set();
    for (const e of gone) {
      this.edges.delete(e);
      for (const k of e.cells) keys.add(k);
      ends.add(e.a).add(e.b);
    }
    for (const k of keys) this.cells.set(k, this.cells.get(k).filter((e) => !gone.has(e)));
    for (const n of ends) this.at[n] = this.at[n].filter((c) => !gone.has(c.edge));
  }

  // the streets that pass within r metres; `drive` keeps those fit for traffic
  around(x, z, r, drive = false) {
    const found = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        for (const e of this.cells.get(cellKey(i, j)) || []) {
          if (found.has(e) || drive && !(e.drive && e.len > 12)) continue;
          for (let k = 1; k < e.pts.length; k++) {
            if (toStretch(x, z, e.pts[k - 1], e.pts[k]).d < r * r) { found.add(e); break; }
          }
        }
      }
    }
    return [...found];
  }

  // the point `s` metres along an edge going `dir`, moved `offset` to the right
  point(edge, dir, s, offset = 0, out = {}) {
    const d = dir > 0 ? s : edge.len - s;
    const { pts, cum } = edge;
    let i = 1;
    while (i < pts.length - 1 && cum[i] < d) i++;
    const span = cum[i] - cum[i - 1] || 1;
    const t = (d - cum[i - 1]) / span;
    const fx = (pts[i][0] - pts[i - 1][0]) / span * dir;
    const fz = (pts[i][1] - pts[i - 1][1]) / span * dir;
    out.x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t - fz * offset;
    out.z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t + fx * offset;
    out.fx = fx; out.fz = fz;
    return out;
  }

  // where a car keeps to: right of the middle on two-way streets
  laneOffset(edge) {
    const { right, left } = this.sides(edge), half = Math.min(right, left);
    if (edge.oneway) return (right - left) / 2 + (edge.width > 11 ? half * 0.22 : 0);
    return Math.max(1.6, (half - (edge.width > 9 ? 2.4 : 0)) * 0.5);
  }

  // how far the road goes either side of its middle line, by the kerbs where
  // they have been looked at (kerbs.js)
  sides(edge) {
    const half = edge.width / 2, room = edge.room;
    return room ? room : (edge.half ||= { right: half, left: half });
  }

  // how many abreast go each way, inside the parked cars
  lanes(edge) {
    if (edge.quick) return 3;
    if (edge.pace) return 1;
    // inside the parked cars, one lane to every five metres or so
    const { right, left } = this.sides(edge), room = edge.oneway ? right + left - 4.8 : Math.min(right, left) - 2.4;
    return Math.max(1, Math.min(edge.oneway ? 6 : 3, Math.floor(room / 5.5)));
  }

  laneAt(edge, lane) {
    const n = this.lanes(edge);
    if (n === 1) return this.laneOffset(edge);
    const i = lane % n;
    if (edge.quick) return (i - 1) * 3.7;
    const { right, left } = this.sides(edge), room = edge.oneway ? right + left - 4.8 : Math.min(right, left) - 2.4;
    const apart = Math.min(6, room / n);          // the whole roadway is used
    return edge.oneway ? (right - left) / 2 + (i - (n - 1) / 2) * apart : 1.2 + apart / 2 + i * apart;
  }

  // where a car goes next: down its own list of streets if it has been given one
  onward(car, straight = 0.75) {
    if (car.plan) {
      const i = car.plan.findIndex((q) => q.edge === car.edge && q.dir === car.dir), step = car.plan[i + 1];
      if (i >= 0 && step && this.edges.has(step.edge)) return step;
      car.astray = i < 0;
    }
    return this.next(car.edge, car.dir, true, straight);
  }

  // somewhere to go from the end of an edge
  // `straight` is how often whoever it is carries on the way they were going
  next(edge, dir, forCars = true, straight = 0) {
    const node = dir > 0 ? edge.b : edge.a;
    let all = (this.at[node] || []).filter((c) => c.edge !== edge && (!forCars || (c.edge.drive && !(c.edge.oneway && c.dir < 0))));
    // through traffic keeps to the streets
    if (forCars && !back(edge) && all.some((c) => !back(c.edge))) all = all.filter((c) => !back(c.edge));
    if (all.length > 1 && Math.random() < straight) {
      const now = this.point(edge, dir, edge.len, 0);
      const on = (c) => { const q = this.point(c.edge, c.dir, Math.min(6, c.edge.len), 0); return q.fx * now.fx + q.fz * now.fz; };
      return all.reduce((best, c) => (on(c) > on(best) ? c : best));
    }
    return all.length ? pick(all) : { edge, dir: -dir };
  }

  nearest(x, z, filter = () => true) {
    let best = null, far = 1e18;
    const look = (edge) => {
      if (!filter(edge)) return;
      const { pts, cum } = edge;
      for (let i = 1; i < pts.length; i++) {
        const { d, t, dx, dz } = toStretch(x, z, pts[i - 1], pts[i]);
        if (d >= far) continue;
        far = d;
        const span = cum[i] - cum[i - 1];
        best = { edge, s: cum[i - 1] + span * t, x: pts[i - 1][0] + dx * t, z: pts[i - 1][1] + dz * t, fx: dx / (span || 1), fz: dz / (span || 1) };
      }
    };
    // outwards ring by ring, until nothing farther out could be closer
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let ring = 0; ring <= 8 && !(best && far <= ((ring - 1) * CELL) ** 2); ring++) {
      for (let i = ci - ring; i <= ci + ring; i++) {
        for (let j = cj - ring; j <= cj + ring; j++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) === ring) this.cells.get(cellKey(i, j))?.forEach(look);
        }
      }
    }
    if (!best) this.edges.forEach(look);
    if (best) best.distance = Math.sqrt(far);
    return best;
  }

  // is this spot out in the roadway of any street?
  inRoad(x, z) {
    for (const e of this.around(x, z, 36)) {
      if (!e.drive) continue;
      for (let k = 1; k < e.pts.length; k++) if (toStretch(x, z, e.pts[k - 1], e.pts[k]).d < (e.width / 2 - 0.4) ** 2) return true;
    }
    return false;
  }

  // nothing to walk along inside a fenced place: footpaths that cross it are left out
  clearWalks(x0, x1, z0, z1) {
    this.keepOut = { x0, x1, z0, z1 };
    for (const [tag, edges] of this.chunks) {
      if (tag === 'shipyard') continue;
      const gone = new Set(edges.filter((e) => this.#fencedIn(e.drive, e.pts)));
      if (!gone.size) continue;
      this.chunks.set(tag, edges.filter((e) => !gone.has(e)));
      for (const e of gone) {
        this.edges.delete(e);
        for (const k of e.cells) this.cells.set(k, this.cells.get(k).filter((o) => o !== e));
        for (const n of [e.a, e.b]) this.at[n] = this.at[n].filter((c) => c.edge !== e);
      }
    }
  }

  #fencedIn(drive, pts) {
    const box = this.keepOut;
    if (drive || !box) return false;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4) || 1;
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        if (x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1) return true;
      }
    }
    return false;
  }

  // a way along the streets from one place to another, as [x, z] points
  // by road unless told otherwise: a map line down a footpath is no use in a car
  // the bends of an edge lying between two distances along it, in order
  #between(edge, from, to) {
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const bends = edge.pts.filter((_, i) => edge.cum[i] > lo + 0.5 && edge.cum[i] < hi - 0.5);
    return from > to ? bends.reverse() : bends;
  }

  // the street a car is driving along: at a junction, the one it is pointing down
  #underway(from, yaw, ok) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let best = null, score = Infinity;
    for (const edge of this.around(from.x, from.z, 30)) {
      if (!ok(edge)) continue;
      const { pts, cum } = edge;
      for (let i = 1; i < pts.length; i++) {
        const { d, t, dx, dz } = toStretch(from.x, from.z, pts[i - 1], pts[i]);
        const span = cum[i] - cum[i - 1] || 1;
        const value = Math.sqrt(d) + (1 - Math.abs(dx * fx + dz * fz) / span) * 14;
        if (value >= score) continue;
        score = value;
        best = { edge, s: cum[i - 1] + span * t, x: pts[i - 1][0] + dx * t, z: pts[i - 1][1] + dz * t, fx: dx / span, fz: dz / span };
      }
    }
    return best;
  }

  // `legal` keeps to the direction of one-way streets, as a driver must (the
  // street data has small gaps, so against the arrows is dear, not impossible). `yaw`
  // is which way a car is already pointing, so it is not told to turn round
  route(from, to, ok = (e) => e.drive || e.service, { legal = false, yaw = null, turn = 90, arrive = 0 } = {}) {
    let a = this.nearest(from.x, from.z, ok);
    const b = this.nearest(to.x, to.z, ok);
    if (!a || !b) return Object.assign([[to.x, to.z]], { lost: true });
    if (yaw != null) a = this.#underway(from, yaw, ok) || a;
    const forward = (e) => legal && e.oneway;          // only from its a end to its b end
    const dear = (e, dir) => (dir < 0 && forward(e) ? 60 : 1);
    const done_ = (way) => Object.assign(way, { start: [a.x, a.z] });
    // on the same block, and ahead: straight along it, not out to a corner and back
    if (a.edge === b.edge && !(forward(a.edge) && b.s < a.s - 1) && !(arrive && (b.s - a.s) * arrive < 1)) {
      return Object.assign(done_([...this.#between(a.edge, a.s, b.s), [b.x, b.z], [to.x, to.z]]), { steps: [{ edge: a.edge, dir: b.s < a.s ? -1 : 1 }], from: a, to: b });
    }
    const cost = new Map(), came = new Map(), done = new Set();
    const heap = [];              // [cost so far plus the straight line left, node]
    const left = (n) => Math.hypot(this.nodes[n][0] - b.x, this.nodes[n][1] - b.z);
    const push = (node, g, prev) => {
      if (cost.has(node) && cost.get(node) <= g) return;
      cost.set(node, g);
      came.set(node, prev);
      let i = heap.push([g + left(node), node]) - 1;
      for (let up; i && heap[up = (i - 1) >> 1][0] > heap[i][0]; i = up) [heap[i], heap[up]] = [heap[up], heap[i]];
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (!heap.length) return top[1];
      heap[0] = last;
      for (let i = 0; ;) {
        let k = i * 2 + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
        if (heap[i][0] <= heap[k][0]) break;
        [heap[i], heap[k]] = [heap[k], heap[i]];
        i = k;
      }
      return top[1];
    };
    // turning round costs: worth it only if it saves a fair distance
    const fx = Math.sin(yaw ?? 0), fz = Math.cos(yaw ?? 0);
    const turning = yaw == null ? 0 : fx * a.fx + fz * a.fz;
    push(a.edge.a, a.s * dear(a.edge, -1) + (turning > 0.5 ? (forward(a.edge) ? 4000 : turn) : 0), null);
    push(a.edge.b, a.edge.len - a.s + (turning < -0.5 ? turn : 0), null);
    // (`arrive`: which way along the last street he has to come, to stop on the right side of it)
    const goals = arrive ? [arrive > 0 ? b.edge.a : b.edge.b] : [b.edge.a, b.edge.b];
    while (heap.length && done.size < 12000 && !goals.every((n) => done.has(n))) {
      const node = pop();
      if (done.has(node)) continue;
      done.add(node);
      for (const { edge, dir } of this.at[node] || []) if (ok(edge)) push(dir > 0 ? edge.b : edge.a, cost.get(node) + edge.len * dear(edge, dir), { node, edge, dir });
    }
    const into = (n) => (cost.get(n) ?? 1e12) + (n === b.edge.a ? b.s : (b.edge.len - b.s) * dear(b.edge, -1));
    const end = goals.reduce((best, n) => (into(n) < into(best) ? n : best));
    const lost = !goals.some((n) => cost.has(n));
    const way = [...this.#between(b.edge, end === b.edge.a ? 0 : b.edge.len, b.s), [b.x, b.z], [to.x, to.z]];
    way.lost = lost;
    let node = end;
    const seen = new Set(), steps = [{ edge: b.edge, dir: end === b.edge.a ? 1 : -1 }];
    while (node != null && !seen.has(node)) {
      seen.add(node);
      way.unshift(this.nodes[node]);
      const step = came.get(node);
      if (!step) break;
      const pts = step.dir > 0 ? step.edge.pts : [...step.edge.pts].reverse();
      steps.unshift({ edge: step.edge, dir: step.dir });
      if (step.edge.loose) way.splice(0, 1, ...pts); else way.splice(0, 0, ...pts.slice(1, -1));
      node = step.node;
    }
    // the bends of the street he is on, up to its corner
    if (node != null) { way.unshift(...this.#between(a.edge, a.s, node === a.edge.a ? 0 : a.edge.len)); steps.unshift({ edge: a.edge, dir: node === a.edge.a ? -1 : 1 }); }
    return Object.assign(done_(way), { steps, from: a, to: b });
  }
}
