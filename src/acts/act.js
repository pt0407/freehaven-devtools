// Doing something from beginning to end, a step at a time. An act is a plain
// function* that yields what to wait for:
//
//   function* drinkUp(a, cup) {
//     yield a.take('R', cup);            // walk is separate: a.go(x, z, yaw)
//     yield* sip(a, 'R');
//     yield [a.put('R', place), 0.4];    // several at once: waits for them all
//   }
//
// A number is seconds; a function is called every step until it is true; a list
// waits for everything in it. The studio (/studio) plays any act on any person,
// and the game runs the very same ones on him and on the crowd.
import * as THREE from 'three';
import { Body, FLAT, glide, PINCH, POINT } from './body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (r, dt) => 1 - Math.exp(-r * dt);

function waiter(what) {
  if (what == null) return () => true;
  if (typeof what === 'number') { let left = what; return (dt) => (left -= dt) <= 0; }
  if (Array.isArray(what)) { const all = what.map(waiter); return (dt) => { let done = true; for (const [i, w] of all.entries()) if (w) { if (w(dt)) all[i] = null; else done = false; } return done; }; }
  if (typeof what.next === 'function') { const inner = new Run(what); return (dt) => inner.step(dt); }
  return what;
}

export class Run {
  constructor(gen) { this.gen = gen; this.wait = null; }
  step(dt) {
    for (let guard = 0; guard < 60; guard++) {
      if (this.wait && !this.wait(dt)) return false;
      const got = this.gen.next();
      if (got.done) return true;
      this.wait = waiter(got.value);
      dt = 0;
    }
    return false;
  }
}

// `who`: { person, pos, yaw } and whatever else; pos and yaw are written to when
// the act walks or turns them. `world`: { scene, fx, sound, floor(x, z), say(words, who) }
export class Act {
  constructor(who, world, make, ...rest) {
    this.who = who;
    this.world = world;
    this.person = who.person;
    this.body = this.person.body ||= new Body(this.person);
    this.legs = false;             // true while the act is moving them about
    this.clip = null;
    this.mine = [];                // things made for it, cleared away if it is stopped
    this.run = make ? new Run(make(this, ...rest)) : null;   // none: a second body in someone else's act
    this.others = [];
    this.body.awake = true;
    this.over = false;
    this.marks = [];               // what the studio writes along its timeline
    this.time = 0;
  }

  get pos() { return this.who.pos; }

  // one step of what is being done; the body itself is written by Body.apply
  step(dt) {
    if (this.over) return true;
    this.time += dt;
    this.body.pass(dt);
    for (const other of this.others) other.body.pass(dt);
    if (this.run?.step(dt)) this.finish();
    return this.over;
  }

  finish() {
    if (this.over) return;
    this.over = true;
    this.body.rest(0.4);
    for (const other of this.others) other.finish();
  }

  // someone else drawn into it: the same steps, on their body
  join(who) { const other = new Act(who, this.world, null); other.lock = other.brave = true; if (!who.player) who.deed = other; this.others.push(other); return other; }

  // broken off: struck, shot at or called away. What was in the hands falls
  stop(drop = true) {
    if (this.over) return;
    this.run?.gen.return?.();
    for (const other of this.others) other.stop(drop);
    if (drop) for (const side of ['L', 'R']) if (this.body.hands[side].held) this.world.drop?.(this.body.detach(side, this.world.scene), this.who);
    this.finish();
  }

  mark(words) { this.marks.push([this.time, words]); }

  // ---- the feet ----

  // there on foot, and turned to face `yaw` on arrival
  go(x, z, yaw = null, pace = 1.35) {
    let began = false, still = 0, best = Infinity, held = 0;
    return (dt) => {
      const { pos, person } = this;
      if (!began) { began = true; this.legs = true; this.clip = null; }
      const dx = x - pos.x, dz = z - pos.z, far = Math.hypot(dx, dz);
      // someone in the way who will not move: near enough is where he is
      if (far < best - 0.02) { best = far; held = 0; } else held += dt;
      if (far > 0.05 && held < 2.5) {
        const speed = Math.min(pace, 0.35 + far * 2.2), step = Math.min(far, speed * dt), want = Math.atan2(dx, dz);
        const off = wrap(want - this.who.yaw);
        this.who.yaw += off * damp(9, dt);
        // turned the wrong way he turns first
        const k = Math.max(0, Math.cos(off)) ** 2;
        pos.x += dx / far * step * k; pos.z += dz / far * step * k;
        if (this.world.floor) pos.y += (this.world.floor(pos.x, pos.z) - pos.y) * damp(18, dt);
        person.move(speed * k);
        if ((still += k < 0.02 ? dt : 0) > 3) pos.x = x, pos.z = z;
        return false;
      }
      person.move(0);
      return yaw == null || this.#swing(yaw, dt);
    };
  }

  #swing(yaw, dt) {
    const off = wrap(yaw - this.who.yaw);
    this.who.yaw += off * damp(8, dt);
    return Math.abs(off) < 0.05;
  }

  turn(yaw) { return (dt) => { this.legs = true; this.person.move(0); return this.#swing(yaw, dt); }; }

  // the whole body from the motion capture, for so long
  play(name, seconds = 0, fade = 0.25, rate = 1) {
    let left = seconds, on = false;
    return (dt) => { if (!on) { on = true; this.legs = true; this.clip = name; this.person.play(name, fade, rate); } return (left -= dt) <= 0; };
  }

  // ---- the hands ----

  #until(side, seconds, more) {
    let on = false, t = 0;
    const hand = this.body.hands[side];
    // (nobody looking, nobody drawn: the hand is not moved, but time still passes)
    return (dt) => { if (!on) { on = true; more(hand); } return hand.there || (t += dt) > seconds * 2 + 0.5; };
  }

  // to a place in front of the chest: metres ahead, to the right, up
  hold(side, [ahead, right, up], fingers, palm, seconds = 0.5, elbow = null, arc = 0.02) {
    return this.#until(side, seconds, (hand) => hand.send(this.body.pose(side, ahead, right, up, fingers, palm, elbow), seconds, arc));
  }

  // to a point in the world
  to(side, at, fingers, palm, seconds = 0.5, arc = 0.03) {
    const where = () => (typeof at === 'function' ? at() : at);
    return this.#until(side, seconds, (hand) => hand.send(() => ({ at: where().clone(), turn: turnFor(this.body, fingers, palm), pole: this.body.pole(side) }), seconds, arc, true));
  }

  // something set going, and so long given to it
  step1(make, seconds) { let on = false, t = 0; return (dt) => { if (!on) { on = true; make(); } return (t += dt) >= seconds; }; }

  fingers(side, how) { const hand = this.body.hands[side]; hand.wantFingers = { flat: FLAT, point: POINT, pinch: PINCH }[how] || how || null; hand.wantThumb = how === 'pinch' ? [0.9, 0.75] : how === 'point' ? [0.9, 0.8] : how === 'flat' ? [0.1, 0] : null; }

  // a thing standing in the world, or in someone else's hand, is taken hold of
  take(side, item, { grip = 'main', seconds = 0.6, arc = 0.035, look = true } = {}) {
    const g = item.grips[grip] || item.grips.main;
    let on = false, t = 0;
    const hand = this.body.hands[side];
    return (dt) => {
      if (!on) {
        on = true;
        if (look) this.look(item.object);
        this.body.ready(side);
        hand.send(this.body.onto(side, g, () => { item.object.updateWorldMatrix(true, false); return clean(item.object.matrixWorld); }), seconds, arc, true);
      }
      if (hand.t > 0.72 && hand.wantFingers !== g.closed?.[`${side}${this.person.name || ''}`]) this.body.shape(side, item, g);
      if (!hand.there) return false;
      // it is touched a moment before it moves
      if ((t += dt) < 0.07) return false;
      const from = item.owner;
      if (from) { const other = from.body.hands[from.side]; other.held = other.grip = null; other.wantFingers = other.wantThumb = null; }
      this.body.attach(side, item, g);
      this.world.touch?.(item);
      return true;
    };
  }

  // from one hand to the other
  swap(from, to, how) { return this.take(to, this.body.hands[from].held, how); }

  // set down so that it stands at `at` (world), turned by `yaw`; it is let go there
  put(side, at, yaw = 0, { seconds = 0.65, arc = 0.04, parent = null, look = true, tilt = null } = {}) {
    let on = false, t = 0;
    const hand = this.body.hands[side];
    return (dt) => {
      if (!hand.held && !on) return true;
      if (!on) {
        on = true;
        const where = new THREE.Matrix4().compose(at.clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt || 0, yaw, 0, 'YXZ')), V(1, 1, 1));
        if (look) this.look(at.clone());
        hand.send(this.body.onto(side, hand.grip, where), seconds, arc, true);
      }
      if (!hand.there) return false;
      if (hand.held) { const item = this.body.detach(side, parent || this.world.scene); item.object.rotation.set(tilt || 0, yaw, 0, 'YXZ'); this.world.touch?.(item, true); this.body.ready(side); }
      return (t += dt) > 0.12;
    };
  }

  // what is held is brought to a place before the chest, standing up straight
  carry(side, [ahead, right, up], seconds = 0.5, { turn = 0, tilt = 0, arc = 0.02 } = {}) {
    return this.#until(side, seconds, (hand) => hand.send(() => {
      const at = this.body.spot(ahead, right, up), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, this.body.facing + Math.PI + turn, 0, 'YXZ'));
      return this.body.onto(side, hand.grip, new THREE.Matrix4().compose(at, q, V(1, 1, 1)))();
    }, seconds, arc));
  }

  // held out for someone to take: `to` is where, in the world
  offer(side, to, seconds = 0.6, yaw = null) {
    return this.#until(side, seconds, (hand) => hand.send(() => this.body.onto(side, hand.grip, new THREE.Matrix4().compose(to.clone(), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw ?? this.body.facing), V(1, 1, 1)))(), seconds, 0.03, true));
  }

  free(side, seconds = 0.45) { return this.#until(side, seconds, () => this.body.free(side, seconds)); }
  rest(seconds = 0.45) { let on = false, t = 0; return (dt) => { if (!on) { on = true; this.body.rest(seconds); } return (t += dt) >= seconds; }; }

  // ---- the mouth ----

  // what is in that hand goes to the lips; `deep` that far into the mouth
  toMouth(side, { seconds = 0.5, tip = 0, deep = 0, other = null } = {}) {
    const item = this.body.hands[side].held, tipped = typeof tip === 'function' ? tip : () => tip, how = { deep };
    const at = () => item.atLips(this.body.face.mouth(), tipped(), -how.deep, side);
    const move = this.#until(side, seconds, (hand) => hand.send(() => { const g = this.body.onto(side, hand.grip, at)(); g.pole = this.body.way(-0.1, side === 'R' ? 0.75 : -0.75, -0.75); return g; }, seconds, 0));
    move.how = how;
    if (other) {
      const two = this.#until(other, seconds, (hand) => { this.body.shape(other, item, item.grips.other); hand.send(() => { const g = this.body.onto(other, item.grips.other, at)(); g.pole = this.body.way(-0.1, other === 'R' ? 0.75 : -0.75, -0.75); return g; }, seconds, 0); });
      const both = (dt) => { const a = move(dt), b = two(dt); return a && b; };
      both.how = how;
      return both;
    }
    return move;
  }

  // ---- the head ----

  look(what) { this.body.gaze = !what ? null : what.isObject3D ? () => what.getWorldPosition(V()) : what.person ? () => eyes(what.person) : what; }
  lean(k) { this.body.wantLean = k; }
  say(words, seconds = 0.6 + words.length * 0.055) { this.body.face.talk(seconds); this.world.say?.(words, this.who); let left = seconds; return (dt) => (left -= dt) <= 0; }
}

const eyes = (person) => { const head = person.bones.Head; head.updateWorldMatrix(true, false); return head.getWorldPosition(V()).add(V(0, 0.09, 0)); };
// a matrix with no scale in it: things in the hand are drawn in the bone's own units
function clean(m) { const p = V(), q = new THREE.Quaternion(), s = V(); m.decompose(p, q, s); return new THREE.Matrix4().compose(p, q, V(1, 1, 1)); }
function turnFor(body, fingers, palm) {
  const f = body.way(...fingers), p = body.way(...palm);
  p.addScaledVector(f, -p.dot(f)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, p, V().crossVectors(f, p)));
}
export { glide };
