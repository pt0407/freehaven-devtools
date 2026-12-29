// How people drive in town. A driver looks along the way the car will really go,
// round the corner and all, and keeps to whatever is the slowest thing on it: the
// car in front, a light, somebody crossing. They do not stop on a crossing or in
// a junction they cannot get out of, wait for oncoming cars before turning left,
// take their turn at a stop sign, get into the lane they need, and go round what
// is not going to move. The interstates keep their own rules (cars.js).
import { behind } from './signals.js';
import { clamp, damp, wrap } from './util.js';

// as fast as it may go and still stop short of something `gap` metres off that is
// itself doing `lead`, braking at `brake` after a moment's thought
export function safe(gap, lead = 0, brake = 3.6, think = 0.8) {
  const b = brake * think;
  return Math.max(0, -b + Math.sqrt(b * b + lead * lead + 2 * brake * Math.max(0, gap)));
}

// the way ahead as a line of points, and how far along it something stands
export class Way {
  constructor() { this.x = new Float64Array(16); this.z = new Float64Array(16); this.d = new Float64Array(16); this.n = 0; }

  start(x, z) { this.x[0] = x; this.z[0] = z; this.d[0] = 0; this.n = 1; }

  add(x, z) {
    const n = this.n, dx = x - this.x[n - 1], dz = z - this.z[n - 1], l = Math.hypot(dx, dz);
    if (l < 0.3 || n > 15) return;
    this.x[n] = x; this.z[n] = z; this.d[n] = this.d[n - 1] + l;
    this.n++;
  }

  get long() { return this.d[this.n - 1]; }

  // how far along it something at (x, z) comes within `wide`, or -1. `side` is
  // left as how far to the right of it that is
  meets(x, z, wide) {
    for (let i = 1; i < this.n; i++) {
      const ax = this.x[i - 1], az = this.z[i - 1], l = this.d[i] - this.d[i - 1], dx = (this.x[i] - ax) / l, dz = (this.z[i] - az) / l;
      const u = (x - ax) * dx + (z - az) * dz;
      if (u < (i === 1 ? 0 : -wide) || u > l) continue;
      const side = (z - az) * dx - (x - ax) * dz;
      if (Math.abs(side) >= wide) continue;
      this.side = side;
      this.fx = dx; this.fz = dz;
      return this.d[i - 1] + Math.max(0, u);
    }
    return -1;
  }
}

const way = new Way(), P = {}, Q = {};
const LOOK = [2.5, 6, 9.5, 13, 17, 21.5, 26.5, 32, 38, 45];

// which way a car turns from one street into the next: 1 right, -1 left, 0 on
function turning(nav, edge, dir, next) {
  const a = nav.point(edge, dir, edge.len, 0, P), b = nav.point(next.edge, next.dir, Math.min(6, next.edge.len), 0, Q), turn = a.fx * b.fz - a.fz * b.fx, on = a.fx * b.fx + a.fz * b.fz;
  return on < -0.8 ? -1 : turn > 0.45 ? 1 : turn < -0.45 ? -1 : 0;
}

export class Drivers {
  constructor(fleet) {
    this.fleet = fleet;
    this.wait = 0;
  }

  // cars each waiting for the next, right round to the first: nobody would ever
  // move again. One of them is let through the others
  untie(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.5;
    for (const car of this.fleet.cars) {
      if (car.type !== 'traffic') continue;
      if (car.free && (car.freed -= 0.5) <= 0) car.free = null;
      if (!car.after || !(car.still > 3) || car.free) continue;
      const ring = [car];
      let o = car.after;
      while (o && o !== car && o.type === 'traffic' && ring.length < 14 && !ring.includes(o)) { ring.push(o); if (o.free) break; o = o.after; }
      if (o !== car) continue;
      // whoever is farthest into the junction has the best claim
      const first = ring.reduce((a, b) => ((b.round ?? -1) > (a.round ?? -1) ? b : a));
      first.free = new Set(ring);
      first.freed = 5;
    }
  }

  // the curve from its lane into the lane it turns into
  #bend(car) {
    const { nav } = this.fleet, { edge, dir, ahead } = car, lane = car.lane || 0;
    const a = nav.point(edge, dir, edge.len, 0, P), L = nav.laneAt(edge, lane) + (car.slide || 0), fx = a.fx, fz = a.fz, jx = a.x, jz = a.z;
    const b = nav.point(ahead.edge, ahead.dir, Math.min(8, ahead.edge.len * 0.4), 0, Q), N = nav.laneAt(ahead.edge, this.#into(car));
    const gx = b.fx, gz = b.fz, det = fx * gz - fz * gx, on = fx * gx + fz * gz;
    let u, v, r;
    if (Math.abs(det) > 0.35) {
      // where the two lanes would cross, and round it
      const ex = -gz * N + fz * L, ez = gx * N - fx * L;
      u = (gx * ez - gz * ex) / det; v = (fz * ex - fx * ez) / det;
      r = car.turn > 0 ? 7.5 : 11;
    } else if (on < 0) { u = 3; v = 3; r = 3; } else return null;      // straight on, or back the way it came
    r = clamp(r, 2.5, Math.max(2.5, Math.min(edge.len - u - car.s - 0.2, ahead.edge.len * 0.6)));
    const s0 = Math.min(edge.len, edge.len - u - r), s1 = Math.max(0.5, v + r);
    if (s0 < car.s - 0.5 || s1 > ahead.edge.len) return null;
    const A = nav.point(edge, dir, s0, L, {}), B = nav.point(ahead.edge, ahead.dir, s1, N, {});
    const h = on < -0.8 ? Math.hypot(B.x - A.x, B.z - A.z) * 0.7 : r * 0.56, x = [], z = [], d = [0];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, k = 1 - t, a3 = k * k * k, b3 = 3 * k * k * t, c3 = 3 * k * t * t, d3 = t * t * t;
      x.push(a3 * A.x + b3 * (A.x + A.fx * h) + c3 * (B.x - B.fx * h) + d3 * B.x);
      z.push(a3 * A.z + b3 * (A.z + A.fz * h) + c3 * (B.z - B.fz * h) + d3 * B.z);
      if (i) d.push(d[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
    }
    return { x, z, d, long: d[10], s0, s1, lane: this.#into(car), next: ahead, tight: Math.sqrt(2.9 * Math.max(4, r)) };
  }

  // the lane it will be in after the corner
  #into(car) {
    // two lanes that turn together stay side by side
    const { nav } = this.fleet, n = nav.lanes(car.ahead.edge), m = nav.lanes(car.edge), now = (car.lane || 0) % m;
    return car.turn > 0 ? Math.max(0, n - (m - now)) : Math.min(now, n - 1);
  }

  // where it will be `d` metres further on, and which way it will face
  #spot(car, d, out) {
    const { nav } = this.fleet, bend = car.bend, { edge, dir, ahead } = car;
    let c = car.round != null ? car.round + d : null;
    if (c == null) {
      const s = car.s + d;
      if (bend && s > bend.s0) c = s - bend.s0;
      else {
        const slide = this.#slid(car, d);
        if (s <= edge.len || !ahead) return nav.point(edge, dir, Math.min(s, edge.len), nav.laneAt(edge, car.lane || 0) + slide, out);
        return nav.point(ahead.edge, ahead.dir, Math.min(s - edge.len, ahead.edge.len), nav.laneAt(ahead.edge, this.#into(car)), out);
      }
    }
    if (c >= bend.long) return nav.point(bend.next.edge, bend.next.dir, Math.min(bend.s1 + c - bend.long, bend.next.edge.len), nav.laneAt(bend.next.edge, bend.lane), out);
    let i = 1;
    while (i < 10 && bend.d[i] < c) i++;
    const l = bend.d[i] - bend.d[i - 1] || 1, t = (c - bend.d[i - 1]) / l, dx = bend.x[i] - bend.x[i - 1], dz = bend.z[i] - bend.z[i - 1];
    out.x = bend.x[i - 1] + dx * t; out.z = bend.z[i - 1] + dz * t; out.fx = dx / l; out.fz = dz / l;
    return out;
  }

  // how far out of its lane it will be by then
  #slid(car, d) {
    const now = car.slide || 0, to = car.slideTo || 0, step = d * (car.keen ? 0.5 : 0.28);
    return now < to ? Math.min(to, now + step) : Math.max(to, now - step);
  }

  // is there room for it that far over, alongside and behind
  room(car, lateral, back = 2.2) {
    return this.beside(car, lateral - this.fleet.nav.laneAt(car.edge, car.lane || 0) - (car.slide || 0), car.pace, back);
  }

  // the same for any car: `side` metres to its right, looking `back` seconds behind it
  beside(car, side, pace, back = 2.2) {
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    for (const o of this.fleet.cars) {
      if (o === car) continue;
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40 || Math.abs(o.pos.y - car.pos.y) > 2.5) continue;
      const along = dx * fx + dz * fz, across = dz * fx - dx * fz, gain = (o.vel.x * fx + o.vel.y * fz) - pace;
      if (Math.abs(across - side) > car.halfW + o.halfW + 0.5) continue;
      if (along > -(car.halfL + o.halfL + 2 + Math.max(0, gain) * back) && along < car.halfL + o.halfL + 4 + Math.max(0, -gain) * 1.5) return false;
    }
    return true;
  }

  // anyone coming the other way in the next `far` metres
  oncoming(car, far) {
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    return this.fleet.cars.some((o) => {
      if (o === car || o.speed < 0.5 || Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz > -0.6) return false;
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, along = dx * fx + dz * fz, across = dz * fx - dx * fz;
      return along > -4 && along < far && across > -8 && across < 2;
    });
  }

  // one driver, one moment
  drive(car, dt, people) {
    const { fleet } = this, { nav, lights } = fleet, signals = lights?.game.signals, { edge, dir } = car, fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const left = edge.len - car.s, lanes = nav.lanes(edge);
    let want = car.cruise, queued = false, someone = false, blocker = null, near = 1e9, aside = 0, who = null, leader = null;
    const slow = (v) => { if (v < want) want = v; };

    // where it is going next, settled in time to be in the right lane for it
    if (car.ahead && !nav.edges.has(car.ahead.edge)) car.ahead = car.bend = car.round = null;
    if (!car.ahead && left < 62) {
      // where the lane it is in goes, unless there is time to change
      const now = (car.lane || 0) % lanes;
      for (let k = 0; k < 5; k++) {
        car.ahead = nav.onward(car);
        car.turn = turning(nav, edge, dir, car.ahead);
        if (car.plan || !car.turn || now === (car.turn > 0 ? lanes - 1 : 0)) break;
      }
      car.bend = null;
    }
    if (car.ahead && lanes > 1 && car.turn && car.round == null && left > 24 && !car.berth && !car.slideTo && Math.abs(car.slide || 0) < 0.3) {
      const now = car.lane % lanes, aim = car.turn > 0 ? lanes - 1 : 0;
      if (now !== aim) this.#over(car, now + Math.sign(aim - now));
    }
    if (car.ahead && car.bend == null && car.round == null && left < 30 && !car.berth && (left < 16 || Math.abs((car.slideTo || 0) - (car.slide || 0)) < 0.2)) car.bend = this.#bend(car) || false;

    // the way its nose will go
    const see = car.halfL + 7 + car.pace * 2.6;
    way.start(car.pos.x, car.pos.z);
    for (const d of LOOK) { this.#spot(car, d, P); way.add(P.x, P.z); if (d > see) break; }

    // round a corner no faster than it can be taken
    if (car.round != null) slow(car.bend.tight);
    else if (car.bend) slow(Math.sqrt(car.bend.tight ** 2 + 2 * 2.4 * Math.max(0, car.bend.s0 - car.s)));

    for (const o of fleet.cars) {
      if (o === car || o === car.passing || car.free?.has(o)) continue;
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z;
      if (Math.abs(dx) > see + 12 || Math.abs(dz) > see + 12 || Math.abs(o.pos.y - car.pos.y) > 2.5) continue;
      const sn = Math.abs(Math.sin(o.yaw) * fz - Math.cos(o.yaw) * fx), cs = Math.sqrt(Math.max(0, 1 - sn * sn));
      let d = way.meets(o.pos.x, o.pos.z, car.halfW + 0.2 + o.halfW * cs + (sn > 0.12 ? o.halfL * sn * 0.9 : 0)), lead = 0, long = o.halfL * cs + o.halfW * sn;
      if (d >= 0) {
        lead = Math.max(0, o.vel.x * way.fx + o.vel.y * way.fz);
        // one beside it, or that it has half passed already, is not in front of it
        if (d < car.halfL * 0.5 && dx * fx + dz * fz < car.halfL * 0.5) continue;
      } else if (o.speed > 1.5 && (o.type === 'traffic' || o.type === 'player' || o.type === 'police')) {
        // about to cross in front of it, from the right or already out there
        d = way.meets(o.pos.x + o.vel.x * 0.9, o.pos.z + o.vel.y * 0.9, car.halfW + 0.4 + o.halfW * cs + o.halfL * sn * 0.7);
        if (d < 0 || d < car.halfL || sn < 0.55 && o.type === 'traffic') continue;
        if (o.type === 'traffic' && dz * fx - dx * fz < 0 && car.pace > o.pace) continue;
      } else continue;
      // room is left to get out round something that is only standing there
      const stood = o.speed < 0.3 && (o.type !== 'traffic' || !!o.berth), gap = d - car.halfL - long, v = safe(gap - (stood ? 3.4 : 1.7), lead, 3.8, 0.75);
      if (v < want) { want = v; leader = o; queued = !!(o.waiting || o.turning) && o.type === 'traffic'; }
      if (gap < near && gap < 26) { near = gap; blocker = o; aside = way.side; }
    }
    for (const p of people) {
      const dx = p.x - car.pos.x, dz = p.z - car.pos.z;
      if (Math.abs(dx) > see || Math.abs(dz) > see || Math.abs(p.y - car.pos.y) > 2.5 || p === car.passing?.pos) continue;
      const d = way.meets(p.x, p.z, car.halfW + (p.soon ? 0.5 : 0.85));
      if (d < 0) continue;
      const v = safe(d - car.halfL - 2, 0, 5, 0.45);
      if (v < want) { want = v; someone = true; who = p; }
    }

    // the junction ahead: the light, the stop sign, and whether there is a way out
    let hold = false;
    if (car.round == null && left < 80) {
      const node = dir > 0 ? edge.b : edge.a, j = signals?.junction(node), blue = !!car.trick?.siren, red = blue ? null : lights?.limit(car, fx, fz);
      // on a call: through a red, but not blind
      if (blue && left < 26) slow(8);
      if (red != null) { hold = true; slow(red); } else if (j && j.roads.length > 2 && left < 50) {
        const line = left - signals.stopLine(j, fx, fz) - car.halfL;
        if (line > -1.5 && car.ahead) {
          if (!blue && !j.lit && !edge.ramp && car.halted !== node && this.#mustStop(car, j)) {
            hold = true;
            slow(safe(line, 0, 2.6));
            if (car.pace < 0.4 && line < 1.6 && ((car.paused = (car.paused || 0) + dt) > 5 || car.paused > 0.7 && this.#empty(car, j))) { car.halted = node; car.paused = 0; }
          }
          // full on the far side: wait here, not in the middle or on the stripes
          const need = signals.stopLine(j, fx, fz) - behind(j.x, j.z) + behind(j.x, j.z) * 0.7 + car.halfL * 2 + 2.5;
          for (const o of fleet.cars) {
            if (o === car || o.edge !== car.ahead.edge || o.dir !== car.ahead.dir || o.type !== 'traffic' || o.pace > 1.6 || o.s - o.halfL > need) continue;
            if (nav.lanes(o.edge) > 1 && (o.lane || 0) % nav.lanes(o.edge) !== this.#into(car) || o.berth) continue;
            hold = true;
            slow(safe(line));
            break;
          }
        }
      }
    }
    // a left turn waits in the middle for whoever is coming
    car.turning = false;
    if (car.turn < 0 && car.bend && !hold && (car.round ?? 0) < 4 && car.s > car.bend.s0 - 9 && this.oncoming(car, 30)) {
      car.turning = (car.gave = (car.gave || 0) + dt) < 14;
      if (car.turning) slow(safe(car.bend.s0 + 2 - car.s - (car.round || 0), 0, 4));
    } else if (car.round == null && !(car.turn < 0)) car.gave = 0;

    // leaving it at the kerb
    if (car.berth) {
      const to = car.berth.s - car.s, lane = nav.laneAt(edge, car.lane || 0), over = car.berth.lateral - lane;
      slow(safe(to, 0, 2.2, 0.35));
      if (to < Math.abs(over - (car.slide || 0)) / 0.27 + 2) car.slideTo = over;
    }

    // over for a siren behind; first out of its way, then slow
    const siren = fleet.siren;
    if (siren && siren !== car) {
      const dx = car.pos.x - siren.pos.x, dz = car.pos.z - siren.pos.z, sx = Math.sin(siren.yaw), sz = Math.cos(siren.yaw), along = dx * sx + dz * sz, across = -dx * sz + dz * sx;
      if (along > -6 && along < 65 && Math.abs(across) < 7) {
        const same = sx * fx + sz * fz > 0 ? 1 : -1, at = nav.laneAt(edge, car.lane || 0), most = Math.max(Math.abs(at), edge.width / 2 - 3.4);
        car.slideTo = clamp(at + (edge.oneway && across * same < 0 ? -2.6 : 2.6), -most, most) - at;
        car.pulled = true;
        car.give = Math.abs(car.slideTo);
        slow(Math.abs((car.slide || 0) - car.slideTo) < 0.8 || car.give < 1.2 ? 2.5 : 8);
      } else if (car.pulled && along < -6) { car.pulled = false; car.slideTo = 0; }
    } else if (car.pulled) { car.pulled = false; car.slideTo = 0; }

    // round something that is not going to move
    if (car.passing) {
      const o = car.passing, along = (o.pos.x - car.pos.x) * fx + (o.pos.z - car.pos.z) * fz;
      if (along < -(o.halfL + car.halfL + 0.8) || along > 34 || !o.pos.isVector3 || o.speed > 2 || car.round != null) { car.passing = null; car.slideTo = 0; } else slow(5);
    } else if (blocker && !queued && !hold && car.round == null && !car.berth && !car.pulled && blocker.speed < 0.3 && left > near + 14
      && !(blocker.type === 'traffic' && !blocker.berth && !(blocker.held > 6)) && (car.blocked = (car.blocked || 0) + dt) > (blocker.type === 'player' ? 1.6 : 0.5)) {
      car.blocked = 0;
      const now = car.lane % lanes, side = [now - 1, now + 1].find((l) => l >= 0 && l < lanes && Math.abs(nav.laneAt(edge, l) - nav.laneAt(edge, now)) > blocker.halfW + car.halfW && this.room(car, nav.laneAt(edge, l)));
      if (side != null) this.#over(car, side);
      else {
        // past it on whichever side there is room, if nobody is coming
        const at = nav.laneAt(edge, now) + (car.slide || 0), clear = blocker.halfW + car.halfW + 0.7, wide = edge.width / 2 - car.halfW - 0.3;
        for (const to of [at + aside - clear, at + aside + clear]) {
          if (to < -wide || to > wide || !this.room(car, to) || !edge.oneway && to < 0.8 && this.oncoming(car, 42)) continue;
          car.passing = blocker;
          car.keen = true;
          car.slideTo = to - nav.laneAt(edge, now);
          break;
        }
      }
    } else if (who && !who.soon && car.pace < 0.2 && !hold && car.round == null && !car.berth && (car.blocked = (car.blocked || 0) + dt) > 3.5) {
      // somebody is just standing in the road: a word from the horn, then round them
      car.blocked = 0;
      if (!(car.honked > fleet.time - 9)) { car.honked = fleet.time; fleet.onHonk?.(car); } else {
        const at = nav.laneAt(edge, car.lane || 0) + (car.slide || 0), wide = edge.width / 2 - car.halfW - 0.3;
        for (const to of [at - 2.3, at + 2.3]) {
          if (to < -wide || to > wide || !this.room(car, to) || !edge.oneway && to < 0.8 && this.oncoming(car, 30)) continue;
          Object.assign(car, { passing: { pos: who, halfL: 0.4, halfW: 0.4, speed: 0 }, slideTo: to - nav.laneAt(edge, car.lane || 0), keen: true });
          break;
        }
      }
    } else if (!blocker && !who) car.blocked = 0;

    // sat at a light, or behind someone who is, is not a jam
    car.waiting = hold || queued || car.turning;
    car.still = car.pace < 0.3 && !(hold && lights?.limit(car, fx, fz) != null) ? (car.still || 0) + dt : 0;
    if (car.free) slow(3.2);
    car.after = want < 0.5 && !hold && !car.turning ? leader || who : null;      // whom it is stood behind
    if (want < 0.5 && !car.waiting && !someone && !car.berth) car.held += dt; else car.held = 0;
    if (car.held > 5 && blocker?.type === 'player' && !car.auto && !(car.honked > fleet.time - 7)) { car.honked = fleet.time; fleet.onHonk?.(car); }
    if (car.held > 9) want = Math.max(want, blocker && near < 0.6 && blocker.type === 'player' ? 0 : 1.6);          // nudge out of a jam

    // a driver's foot, not a switch: gently off, firmly on when it has to be
    const need = car.pace - want;
    if (car.real) {
      // pressed until the speed is what he wants, and held down once it stands
      this.foot = want < 0.05 && car.pace < 0.6 ? -4 : clamp((want - car.pace) * 5, need > 3 ? -9 : need > 1.2 ? -6 : -4, car.pace < 5 ? 2.6 : 1.9);
      this.#go(car, dt, want, fx, fz);
      return;
    }
    car.pace = need < 0 ? Math.min(want, car.pace + (car.pace < 5 ? 2.6 : 1.9) * dt) : Math.max(want, car.pace - (need > 3 ? 9 : need > 1.2 ? 6 : 4) * dt);
    if (car.pace < 0.02) car.pace = 0;
    this.#go(car, dt, want, fx, fz);
  }

  // into the next lane over, sliding across as it goes
  #over(car, lane) {
    const { nav } = this.fleet;
    if (!this.room(car, nav.laneAt(car.edge, lane))) return;
    car.slide = (car.slide || 0) + nav.laneAt(car.edge, car.lane || 0) - nav.laneAt(car.edge, lane);
    car.lane = lane;
    car.slideTo = 0;
    car.bend = null;
  }

  // the bigger road goes first; where neither is, everyone stops
  #mustStop(car, j) {
    const mine = car.edge.width / 2, most = Math.max(...j.roads.map((a) => a.half));
    if (mine < most - 0.6) return true;
    const through = j.roads.filter((a) => a.half >= mine - 0.6).length;
    return through > 2;
  }

  // nobody else in the junction, or about to be
  #empty(car, j) {
    return !this.fleet.cars.some((o) => o !== car && o.speed > 1 && o.type !== 'parked' && Math.hypot(o.pos.x + o.vel.x * 0.8 - j.x, o.pos.z + o.vel.y * 0.8 - j.z) < 15 && !(o.edge === car.edge && o.dir === car.dir));
  }

  // move it on, and turn it the way it is moving
  #go(car, dt, want, fx, fz) {
    const { nav, world } = this.fleet;
    let step = car.pace * dt;
    // sideways only as fast as it is going forwards
    const to = car.slideTo || 0, was = car.slide || 0, most = Math.min(1.9, car.pace * (car.keen ? 0.52 : 0.3)) * dt;
    car.slide = was + clamp(to - was, -most, most);
    if (car.keen && !car.passing && car.slide === to) car.keen = false;
    if (car.real) {
      // it goes where its wheels take it; how far along the lane that is comes after
      if (car.pace > 0 || want > 0.05 || Math.abs(car.sway.pitch[1]) > 0.002) {
        const aim = this.#spot(car, clamp(2.6 + car.pace * 0.5, 3, 11), Q);
        car.follow(dt, aim, this.foot, world, car.edge.air ? (x, z) => world.along?.(x, z, fx, fz) ?? world.floorAt(x, z, 1e4) : (x, z) => world.floorAt(x, z, car.pos.y), car.close && !car.edge.air);
      }
      car.pace = Math.max(0, car.forward);
      if (car.pace < 0.02) car.pace = 0;
      const at = this.#spot(car, 0, P), out = (car.pos.z - at.z) * at.fx - (car.pos.x - at.x) * at.fz, off = out - clamp(out, -0.45, 0.45), k = off * damp(1.4, dt);
      step = clamp((car.pos.x - at.x) * at.fx + (car.pos.z - at.z) * at.fz, 0, 2.5);
      car.stray = out;
      car.pos.x += at.fz * k; car.pos.z -= at.fx * k;
      car.heading = car.yaw;
    }
    if (car.round != null) {
      car.round += step;
      if (car.round >= car.bend.long) {
        const { next, s1, long, lane } = car.bend;
        Object.assign(car, { edge: next.edge, dir: next.dir, s: s1 + car.round - long, lane, slide: 0, slideTo: 0, ahead: null, bend: null, round: null, turn: 0, gave: 0, off: null });
      }
    } else {
      car.s += step;
      if (car.bend && car.s >= car.bend.s0) { car.round = car.s - car.bend.s0; car.slideTo = 0; }
      else if (car.s >= car.edge.len) {
        // straight over: into the lane it finds itself in front of
        const next = car.ahead || nav.onward(car), lane = car.ahead ? this.#into(car) : car.lane || 0, s = car.s - car.edge.len;
        const q = nav.point(next.edge, next.dir, Math.min(s, next.edge.len), 0, P), out = (car.pos.z - q.z) * q.fx - (car.pos.x - q.x) * q.fz;
        Object.assign(car, { edge: next.edge, dir: next.dir, s, lane, ahead: null, bend: null, turn: 0, off: null });
        car.slide = clamp(out - nav.laneAt(next.edge, lane), -5, 5);
        car.slideTo = 0;
      }
    }
    if (car.real) { this.#shown(car); return; }
    const p = this.#spot(car, 0, P), t = damp(9, dt);
    const nx = car.pos.x + (p.x - car.pos.x) * t, nz = car.pos.z + (p.z - car.pos.z) * t;
    car.vel.set((nx - car.pos.x) / dt, (nz - car.pos.z) / dt);
    car.pos.x = nx;
    car.pos.z = nz;
    car.pos.y = (car.edge.air ? world.along?.(nx, nz, Math.sin(car.yaw), Math.cos(car.yaw)) : null) ?? world.floorAt(nx, nz, car.edge.air ? 1e4 : car.pos.y);
    // it points where it is going, leaning into a change of lane
    const drift = dt > 0 && car.round == null ? clamp((car.slide - was) / dt, -2, 2) : 0, pace = Math.max(car.pace, 0.6);
    const face = Math.atan2(p.fx * pace - p.fz * drift, p.fz * pace + p.fx * drift);
    car.yaw += wrap(face - car.yaw) * damp(car.pace > 0.3 ? 7 : 0, dt);
    car.mesh.rotation.set(0, car.yaw, 0);
    const turned = wrap(car.yaw - (car.heading ?? car.yaw)) / dt;
    car.heading = car.yaw;
    car.braking = want < car.pace - 0.5 || car.pace < 0.4;
    car.steer += (clamp(-turned * car.wheelbase / Math.max(3, car.pace), -1, 1) - car.steer) * damp(6, dt);
    car.roll(dt, car.pace, turned);
    this.#shown(car);
  }

  // shown before it is done: a turn, a lane, a stop at the kerb
  #shown(car) {
    const move = (car.slideTo || 0) - car.slide;
    car.blink = car.berth ? (car.berth.lateral > 0 ? 2 : 1) : Math.abs(move) > 0.7 ? (move > 0 ? 2 : 1) : car.turn && car.edge.len - car.s < 42 ? (car.turn > 0 ? 2 : 1) : car.pulled ? 2 : 0;
  }
}
