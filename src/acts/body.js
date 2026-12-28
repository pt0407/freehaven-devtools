// What a person's own doings lay over the motion capture: hands that go to
// things and close on them, a back that bends when the arm is too short, a head
// and eyes that turn to what is being done, and the face. Whatever the legs are
// up to, walking, standing or sat down, carries on underneath.
import * as THREE from 'three';
import { frame, handNow, handShapes, setHand } from '../holds.js';
import { Face } from './face.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), Z = V(0, 0, 1);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// starts and stops gently, as an arm does
export const glide = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const local = ([a, r, u]) => V(r, u, -a);
// from the wrist to the middle of the palm: along the fingers, out of the palm, and how thick the flesh is there
const ALONG = 0.076, SKIN = 0.016, TIP = 0.0085;
const m = new THREE.Matrix4(), f = V(), n = V(), t = V(), q = new THREE.Quaternion();

// a rotation whose x is the fingers and y the palm
export function turnOf(fingers, palm, out = new THREE.Quaternion()) {
  f.copy(fingers).normalize();
  n.copy(palm).addScaledVector(f, -palm.dot(f)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(f, n, t.crossVectors(f, n)));
}
const palmFor = (side, fingers, thumb) => (side === 'R' ? V().crossVectors(thumb, fingers) : V().crossVectors(fingers, thumb)).normalize();

// ---- holding ----

// A grip, in the thing's own space: `on` a point in the middle of what the hand
// closes round, `thumb` along it, `fingers` the way they set out before curling,
// `r` how thick it is there. The palm works out for itself where it lies.
export function gripAt(grip, side) {
  const fingers = V(...(side === 'L' && grip.fingersL || grip.fingers)).normalize(), thumb = V(...(side === 'L' && grip.thumbL || grip.thumb)).normalize();
  const palm = palmFor(side, fingers, thumb);
  // the wrist, and the way the hand is turned
  const at = V(...grip.on).addScaledVector(fingers, -(grip.along ?? ALONG)).addScaledVector(palm, -(grip.r + SKIN));
  return { at, turn: turnOf(fingers, palm) };
}

// how far a point is outside a thing, from the simple shapes that stand for it
export function gap(shape, x) {
  let least = 1e9;
  for (const s of shape) {
    if (s.box) {
      const dx = Math.abs(x.x - s.box[0]) - s.half[0], dy = Math.abs(x.y - s.box[1]) - s.half[1], dz = Math.abs(x.z - s.box[2]) - s.half[2];
      const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
      least = Math.min(least, out - (s.r || 0));
    } else {
      const [a, b] = s.rod, ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
      const k = clamp(((x.x - a[0]) * ex + (x.y - a[1]) * ey + (x.z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1);
      least = Math.min(least, Math.hypot(x.x - a[0] - ex * k, x.y - a[1] - ey * k, x.z - a[2] - ez * k) - (s.r + ((s.r1 ?? s.r) - s.r) * k));
    }
  }
  return least;
}

const LIMIT = [1.55, 1.75, 1.15], LONG = 0.021;
// Bend each finger, knuckle by knuckle, until it lies on what is held.
// Everything is worked out in the hand's own space, so once does for good.
function close(person, side, shape, inverse, grip) {
  const bones = person.bones, scale = handShapes(person)[side].scale, made = [];
  const x = V(), out = V();
  for (let i = 1; i < 5; i++) {
    const chain = ['', '1', '2'].map((j) => bones[`${side}_Finger${i}${j}`]);
    if (chain.some((b) => !b)) { made.push([0.4, 0.4, 0.3]); continue; }
    const root = chain[0].position.clone().multiplyScalar(scale), long = [chain[1].position.length() * scale, chain[2].position.length() * scale, LONG];
    const angles = [];
    let turned = 0, at = root;
    for (let j = 0; j < 3; j++) {
      const touch = (a) => {
        const c = Math.cos(turned + a), s = Math.sin(turned + a);
        let least = 1e9;
        for (const k of j === 2 ? [0.5, 1] : [0.55, 1]) {
          x.set(at.x + c * long[j] * k, at.y + s * long[j] * k, at.z).applyMatrix4(inverse);
          least = Math.min(least, gap(shape, x) - TIP * (j === 2 ? 0.9 : 1));
        }
        return least;
      };
      let a = 0.04;
      if (touch(a) > 0) {
        const most = LIMIT[j] * (grip.loose ?? 1);
        while (a < most && touch(a + 0.06) > 0) a += 0.06;
        for (let k = 0, step = 0.03; k < 4 && a < most; k++, step /= 2) if (touch(a + step) > 0) a += step;
        a = Math.min(a, most);
      }
      angles.push(a);
      turned += a;
      at = out.set(at.x + Math.cos(turned) * long[j], at.y + Math.sin(turned) * long[j], at.z).clone();
    }
    made.push(angles);
  }
  return made;
}

// the thumb: how far over, and how far bent, from where the fingers and palm are
function setThumb(person, side, over, bend, weight) {
  const hand = handNow(person, side), across = side === 'R' ? V().crossVectors(hand.fingers, hand.palm) : V().crossVectors(hand.palm, hand.fingers);
  const first = hand.fingers.clone().multiplyScalar(0.72).addScaledVector(across, 0.62 - 0.5 * over).addScaledVector(hand.palm, 0.3 + 0.42 * over).normalize();
  const second = hand.fingers.clone().multiplyScalar(0.86).addScaledVector(across, 0.3 - 0.55 * bend).addScaledVector(hand.palm, 0.22 + 0.42 * bend).normalize();
  const third = hand.fingers.clone().multiplyScalar(0.86).addScaledVector(across, 0.12 - 0.75 * bend).addScaledVector(hand.palm, 0.2 + 0.25 * bend).normalize();
  person.point(`${side}_Finger0`, `${side}_Finger01`, first, weight);
  person.point(`${side}_Finger01`, `${side}_Finger02`, second, weight);
  return third;
}

const RELAXED = [[0.22, 0.3, 0.18], [0.27, 0.34, 0.2], [0.32, 0.36, 0.22], [0.36, 0.38, 0.24]];
export const FLAT = [[0.03, 0.05, 0.03], [0.03, 0.05, 0.03], [0.05, 0.05, 0.04], [0.06, 0.06, 0.05]];
export const POINT = [[0.05, 0.06, 0.04], [1.3, 1.5, 0.9], [1.35, 1.5, 0.9], [1.35, 1.5, 0.9]];
export const PINCH = [[0.75, 0.75, 0.35], [0.8, 0.8, 0.4], [1.0, 1.0, 0.6], [1.1, 1.1, 0.6]];

class Hand {
  constructor(body, side) {
    Object.assign(this, { body, side, held: null, grip: null, weight: 0, from: null, goal: null, t: 1, long: 1, arc: 0 });
    this.fingers = RELAXED.map((a) => [...a]);
    this.wantFingers = null;
    this.thumb = [0.2, 0.2];
    this.wantThumb = null;
    this.closed = 0;
  }

  // off to somewhere new, in so many seconds, rising over a curve on the way.
  // `goal()` gives { at, turn, pole } in the world, asked again every step
  // `out` for a place in the world: only then does the back bend to get there
  send(goal, seconds = 0.5, arc = 0.03, out = false) {
    this.out = out;
    this.from = this.last ? { ...this.last } : null;
    if (this.from) this.from.inBody = this.body.into(this.from);
    this.was = this.weight;
    this.goal = goal;
    this.t = 0;
    this.long = Math.max(0.02, seconds);
    this.arc = arc;
  }

  get there() { return this.t >= 1; }

  solve(dt) {
    this.t = Math.min(1, this.t + dt / this.long);
    const k = glide(this.t);
    this.weight = this.goal ? this.was + (1 - this.was) * k : (this.was || 0) * (1 - k);
    if (this.weight < 0.002) { this.last = null; return; }
    const to = this.goal?.(), from = this.from && this.body.outOf(this.from.inBody);
    let at, turn, pole;
    if (to && from) {
      at = from.at.lerp(to.at, k);
      turn = from.turn.slerp(to.turn, k);
      pole = from.pole.lerp(to.pole || this.body.pole(this.side), k);
    } else if (to || from) ({ at, turn, pole } = to || from);
    else { this.weight = 0; return; }
    pole ||= this.body.pole(this.side);
    if (this.arc && this.t < 1) at.y += Math.sin(this.t * Math.PI) * this.arc;
    this.last = { at: at.clone(), turn: turn.clone(), pole: pole.clone() };
    const { person } = this.body;
    setHand(person, this.side, at, f.set(1, 0, 0).applyQuaternion(turn).clone(), n.set(0, 1, 0).applyQuaternion(turn).clone(), pole, this.weight);
    // how far short it fell, for the back to make up
    this.short = this.weight > 0.6 ? person.bones[`${this.side}_Hand`].getWorldPosition(t).distanceTo(at) : 0;
  }

  curl(dt) {
    const { person } = this.body, rate = 1 - Math.exp(-dt * 16), want = this.wantFingers || RELAXED, on = this.wantFingers ? 1 : 0;
    this.closed += (on - this.closed) * rate;
    if (this.closed < 0.01 && !on) return;
    person.posed ||= new Map();
    const keep = (bone) => { if (!person.posed.has(bone)) person.posed.set(bone, bone.quaternion.clone()); };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const now = this.fingers[i];
      now[j] += (want[i][j] - now[j]) * rate;
      const bone = person.bones[`${this.side}_Finger${i + 1}${j || ''}`];
      if (!bone) continue;
      keep(bone);
      bone.quaternion.slerp(q.setFromAxisAngle(Z, now[j]), this.closed);
    }
    const thumb = this.wantThumb || [0.25, 0.2];
    for (let j = 0; j < 2; j++) this.thumb[j] += (thumb[j] - this.thumb[j]) * rate;
    for (const j of ['', '1']) { const bone = person.bones[`${this.side}_Finger0${j}`]; if (bone) keep(bone); }
    setThumb(person, this.side, this.thumb[0], this.thumb[1], this.closed);
  }
}

const far = (hand) => (hand.out && hand.goal ? hand.short || 0 : 0);

export class Body {
  constructor(person) {
    this.person = person;
    this.hands = { L: new Hand(this, 'L'), R: new Hand(this, 'R') };
    this.face = person.face ||= new Face(person);
    this.lean = 0; this.wantLean = 0;        // bowed forward
    this.twist = 0; this.wantTwist = 0;      // the right shoulder back
    this.auto = 0; this.autoTwist = 0;       // bent to reach
    this.nod = 0; this.wantNod = 0;
    this.gaze = null;                        // a point, or a function giving one
    this.head = { yaw: 0, pitch: 0 };
    this.yaw = null;                         // the way the chest faces, if not as the feet
  }

  get facing() { return this.yaw ?? this.person.root.rotation.y; }

  pole(side) { return local([-0.35, side === 'R' ? 0.6 : -0.6, -0.8]).applyQuaternion(q.setFromAxisAngle(UP, this.facing + Math.PI)); }

  // a place given from the chest as [ahead, to the right, up], and back again
  spot(ahead, right, up) { return this.chest.point(V(right, up, -ahead)); }
  way(ahead, right, up) { return this.chest.way(V(right, up, -ahead)).normalize(); }
  into(pose) { const back = this.chest.turn.clone().invert(); return { at: pose.at.clone().sub(this.chest.origin).applyQuaternion(back), turn: back.clone().multiply(pose.turn), pole: pose.pole.clone().applyQuaternion(back) }; }
  outOf(p) { return { at: this.chest.point(p.at), turn: this.chest.turn.clone().multiply(p.turn), pole: this.chest.way(p.pole) }; }

  get holding() { return this.hands.R.held || this.hands.L.held; }
  // nothing in hand, nothing being done: back to the motion capture alone
  get idle() { const { L, R } = this.hands; return !L.held && !R.held && !L.goal && !R.goal && L.weight < 0.01 && R.weight < 0.01 && !this.gaze && Math.abs(this.lean) + Math.abs(this.auto) + Math.abs(this.twist) + Math.abs(this.head.yaw) + Math.abs(this.head.pitch) < 0.02; }

  // whatever is in the hands is gone (he is taken off the street, or starts again)
  empty() { this.cuffs?.remove(); for (const side of ['L', 'R']) { const hand = this.hands[side]; hand.held?.dispose?.(); hand.held = hand.grip = hand.goal = null; hand.weight = 0; hand.wantFingers = hand.wantThumb = null; } this.gaze = null; this.lean = this.wantLean = this.twist = this.wantTwist = this.auto = this.autoTwist = this.nod = this.wantNod = 0; }

  // ---- after the motion capture has been written ----
  // people nobody is looking at are not posed at all: the hands get where they were
  // going all the same, or whoever waits for them would wait for ever
  pass(dt) {
    if (this.posed) { this.posed = false; this.unseen = 0; return; }
    if ((this.unseen = (this.unseen || 0) + dt) < 0.3) return;
    for (const hand of [this.hands.L, this.hands.R]) if (hand.t < 1) { hand.t = Math.min(1, hand.t + dt / hand.long); hand.weight = hand.goal ? 1 : 0; }
  }

  apply(dt) {
    this.posed = true;
    const { person, hands } = this, { bones } = person;
    const ease = (r) => 1 - Math.exp(-r * dt);
    // bend as far as it takes for the hands to get there
    const short = Math.max(far(hands.L), far(hands.R));
    this.auto = clamp(this.auto + (short > 0.012 ? short * 9 * dt : -0.7 * dt), 0, 0.95);
    const pull = far(hands.L) - far(hands.R);
    this.autoTwist = clamp(this.autoTwist + (Math.abs(pull) > 0.012 ? pull * 9 * dt : -this.autoTwist * ease(3)), -0.5, 0.5);
    this.lean += (this.wantLean - this.lean) * ease(7);
    this.twist += (this.wantTwist - this.twist) * ease(7);
    const lean = this.lean + this.auto, twist = this.twist + this.autoTwist;
    const yaw = this.facing, across = V(-Math.cos(yaw), 0, Math.sin(yaw));
    if (Math.abs(lean) > 0.002) for (const [name, k] of [['Spine', 0.45], ['Spine1', 0.3], ['Spine2', 0.25], ['Neck', -0.3], ['Head', -0.25]]) person.ease(name, across, -lean * k);
    if (Math.abs(twist) > 0.002) for (const [name, k] of [['Spine', 0.25], ['Spine1', 0.4], ['Spine2', 0.35], ['Neck', -0.4]]) person.ease(name, UP, -twist * k);
    this.#look(dt, yaw, across);
    this.chest = frame(person, yaw);
    // the hand with something in it first: the other may be on its way to that
    for (const side of hands.R.follows || hands.L.held && !hands.R.held ? ['L', 'R'] : ['R', 'L']) hands[side].solve(dt);
    for (const side of ['L', 'R']) hands[side].curl(dt);
    this.face.tick(dt);
    this.cuffs?.tick();
    for (const side of ['L', 'R']) {
      const item = hands[side].held;
      if (!item) continue;
      // into the palm, over the first moment it is held
      if (item.settling < 1) {
        item.settling = Math.min(1, item.settling + dt / 0.16);
        const k = item.settling >= 1 ? 1 : 1 - Math.exp(-dt * 18);
        item.object.position.lerp(t.copy(item.fitAt).multiplyScalar(1 / item.owner.scale), k);
        item.object.quaternion.slerp(item.fitTurn, k);
      }
      item.tick?.(dt);
    }
  }

  #look(dt, yaw, across) {
    const { person } = this, head = person.bones.Head;
    if (!head) return;
    const point = typeof this.gaze === 'function' ? this.gaze() : this.gaze;
    let y = 0, p = 0;
    if (point) {
      head.updateWorldMatrix(true, false);
      head.getWorldPosition(t);
      const dx = point.x - t.x, dy = point.y - t.y - 0.09, dz = point.z - t.z;
      y = clamp(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw)), -1.25, 1.25) * 0.8;
      p = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.95, 0.6) * 0.62;
    }
    this.nod += (this.wantNod - this.nod) * (1 - Math.exp(-10 * dt));
    const k = 1 - Math.exp(-7.5 * dt);
    this.head.yaw += (y - this.head.yaw) * k;
    this.head.pitch += (p - this.nod - this.head.pitch) * k;
    if (Math.abs(this.head.yaw) > 0.003) { person.ease('Neck', UP, this.head.yaw * 0.4); person.ease('Head', UP, this.head.yaw * 0.6); }
    if (Math.abs(this.head.pitch) > 0.003) { person.ease('Neck', across, this.head.pitch * 0.4); person.ease('Head', across, this.head.pitch * 0.6); }
    this.face.watch(point);
  }

  // ---- hands and things ----

  pose(side, ahead, right, up, fingers, palm, elbow = null) {
    return () => ({ at: this.spot(ahead, right, up), turn: turnOf(this.way(...fingers), this.way(...palm)), pole: elbow ? this.way(...elbow) : this.pole(side) });
  }

  // where the wrist has to be for a thing standing at `world` to be in that grip
  onto(side, grip, world) {
    // what it held has been taken from it: the hand stays where it was
    if (!grip) { const { last } = this.hands[side], p = last && this.into(last); return () => (p ? this.outOf(p) : null); }
    const g = gripAt(grip, side);
    return () => {
      const at = typeof world === 'function' ? world() : world;
      return { at: g.at.clone().applyMatrix4(at), turn: q.setFromRotationMatrix(m.extractRotation(at)).clone().multiply(g.turn), pole: this.pole(side) };
    };
  }

  // fingers opened to go round a thing, then closed on it
  shape(side, item, grip) {
    const hand = this.hands[side], key = `${side}${this.person.name || ''}`;
    grip.closed ||= {};
    if (!grip.closed[key]) {
      const g = gripAt(grip, side), hs = handShapes(this.person)[side];
      // from the hand's own space (in metres) to the thing's
      const inverse = new THREE.Matrix4().compose(g.at, g.turn.clone().multiply(hs.inverse), V(1, 1, 1));
      grip.closed[key] = close(this.person, side, item.shape, inverse, grip);
    }
    hand.wantFingers = grip.closed[key];
    hand.wantThumb = grip.over || [0.85, 0.5];
  }

  ready(side, wide = 0.45) {
    const hand = this.hands[side];
    hand.wantFingers = RELAXED.map((a) => a.map((x) => x * wide));
    hand.wantThumb = [0.35, 0.05];
  }

  // it goes with the hand from now on. What it is short of a perfect fit is made up at once but smoothly
  attach(side, item, grip) {
    const hand = this.hands[side], bone = this.person.bones[`${side}_Hand`], hs = handShapes(this.person)[side];
    const g = gripAt(grip, side), turn = hs.inverse.clone().invert();       // the hand's basis in its own space
    const fit = new THREE.Matrix4().compose(V(), turn, V(1, 1, 1)).multiply(new THREE.Matrix4().compose(V(), g.turn.clone().invert(), V(1, 1, 1))).multiply(new THREE.Matrix4().makeTranslation(-g.at.x, -g.at.y, -g.at.z));
    fit.decompose(item.fitAt ||= V(), item.fitTurn ||= new THREE.Quaternion(), t);
    const { object } = item;
    bone.updateWorldMatrix(true, false);
    if (object.parent) {
      object.updateWorldMatrix(true, false);
      const now = bone.matrixWorld.clone().invert().multiply(object.matrixWorld);
      now.decompose(object.position, object.quaternion, object.scale);
    } else { object.position.copy(item.fitAt).multiplyScalar(1 / hs.scale); object.quaternion.copy(item.fitTurn); }
    bone.add(object);
    object.scale.setScalar(1 / hs.scale);
    item.owner = { body: this, side, scale: hs.scale };
    item.settling = 0;
    hand.held = item;
    hand.grip = grip;
    this.shape(side, item, grip);
  }

  // left where it is, in the world or on `parent`
  detach(side, parent) {
    const hand = this.hands[side], item = hand.held;
    if (!item) return null;
    parent.updateWorldMatrix(true, false);
    parent.attach(item.object);
    item.owner = null;
    hand.held = hand.grip = null;
    hand.wantFingers = null;
    hand.wantThumb = null;
    return item;
  }

  free(side, seconds = 0.45) {
    const hand = this.hands[side];
    hand.send(null, seconds, 0);
    if (!hand.held) hand.wantFingers = hand.wantThumb = null;
  }

  rest(seconds = 0.45) {
    // what is held stays held
    for (const side of ['L', 'R']) if (!this.hands[side].held) this.free(side, seconds);
    this.gaze = null;
    this.wantLean = this.wantTwist = this.wantNod = 0;
    this.face.open(0);
    this.face.wantSmile = this.face.wantBrow = 0;
  }
}
