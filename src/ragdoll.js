// The active ragdoll of the Godot game, on the same physics engine: fifteen
// capsules made from the pose at the moment of a knock-down.
//
//   knees and elbows are hinges that only bend the right way; hips, shoulders,
//   spine and neck have cone limits measured from an anatomical neutral
//   muscles hold the pose for a moment and give out: the body braces, reaches
//   toward the fall, buckles, then goes limp
//   a hit is spread over the body by height, so a bumper takes the legs and the
//   torso rolls over the top
//
// And the way back up, through two held positions for each way of landing.
import * as THREE from 'three';
import { physics } from './physics.js';
import { CUTS, share } from './cuts.js';

// [name, parent, radius, mass, joint, limit a, limit b, bone, far end]
// hinge: a = most flexion (degrees). cone: a = swing, b = twist
const SEGMENTS = [
  ['pelvis', null, 0.115, 13, null, 0, 0, 'Pelvis', 'Spine'],
  ['belly', 'pelvis', 0.11, 11, 'cone', 28, 18, 'Spine', 'Spine2'],
  ['chest', 'belly', 0.13, 16, 'cone', 22, 18, 'Spine2', 'Neck'],
  ['head', 'chest', 0.1, 5.5, 'cone', 38, 45, 'Neck', 'Head'],
  ['arm_l', 'chest', 0.05, 2.4, 'cone', 95, 45, 'L_UpperArm', 'L_Forearm'],
  ['fore_l', 'arm_l', 0.042, 1.8, 'hinge', 140, 0, 'L_Forearm', 'L_Hand'],
  ['arm_r', 'chest', 0.05, 2.4, 'cone', 95, 45, 'R_UpperArm', 'R_Forearm'],
  ['fore_r', 'arm_r', 0.042, 1.8, 'hinge', 140, 0, 'R_Forearm', 'R_Hand'],
  ['thigh_l', 'pelvis', 0.078, 8.5, 'cone', 62, 18, 'L_Thigh', 'L_Calf'],
  ['shin_l', 'thigh_l', 0.056, 4.5, 'hinge', 140, 0, 'L_Calf', 'L_Foot'],
  ['foot_l', 'shin_l', 0.045, 1.2, 'cone', 22, 8, 'L_Foot', 'L_Toe0'],
  ['thigh_r', 'pelvis', 0.078, 8.5, 'cone', 62, 18, 'R_Thigh', 'R_Calf'],
  ['shin_r', 'thigh_r', 0.056, 4.5, 'hinge', 140, 0, 'R_Calf', 'R_Foot'],
  ['foot_r', 'shin_r', 0.045, 1.2, 'cone', 22, 8, 'R_Foot', 'R_Toe0'],
];
const INDEX = Object.fromEntries(SEGMENTS.map((s, i) => [s[0], i]));
// limbs may touch each other, but not their neighbours at a shared joint
const NEIGHBOURS = [['belly', 'arm_l'], ['belly', 'arm_r'], ['thigh_l', 'thigh_r'], ['pelvis', 'chest'], ['head', 'arm_l'], ['head', 'arm_r'], ['thigh_l', 'belly'], ['thigh_r', 'belly'], ['arm_l', 'arm_r']];
const RISE = 5.5, CARRY = 15;      // most speed up, and along, in metres a second
const MIN_DOWN = 1.4, MAX_DOWN = 7, STILL = 0.45, SETTLE = 0.8, MOST = 14;
const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m1 = new THREE.Matrix4();
let filtered = false;

const where = (bone) => bone.getWorldPosition(new THREE.Vector3());
const across = (axis, v) => v.clone().addScaledVector(axis, -v.dot(axis));
const depth = (bone) => { let n = 0; for (let o = bone; o.parent; o = o.parent) n++; return n; };

// set a bone as it should be seen in the world, its parents being already set
function set(bone, quaternion, position) {
  bone.parent.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(q3).invert();
  bone.quaternion.copy(q3.multiply(quaternion));
  if (position) bone.position.copy(bone.parent.worldToLocal(v4.copy(position)));
  bone.updateWorldMatrix(false, false);
}

export class Ragdoll {
  // `strike` is what hit them, spread over the body about `height` above the
  // feet; `motion` is how they were already moving
  constructor(person, strike = new THREE.Vector3(), { motion = null, height = 0.9 } = {}) {
    person.doll?.dispose();
    this.person = person;
    this.time = 0;
    this.still = 0;
    this.asleep = false;
    this.gone = false;
    this.writhe = false;
    this.twitch = 1;
    this.parts = new Map();
    this.joints = new Map();
    this.muscles = [];
    const bones = person.bones;
    person.root.updateWorldMatrix(true, true);
    // the animation lets go, and the body stays as it was
    const held = Object.values(bones).map((b) => [b, b.position.clone(), b.quaternion.clone()]);
    person.halt();
    for (const [b, p, q] of held) { b.position.copy(p); b.quaternion.copy(q); }
    person.root.updateWorldMatrix(true, true);
    person.doll = this;
    for (const mesh of person.meshes) mesh.frustumCulled = false;

    if (!filtered) {
      filtered = true;
      for (const [name, parent] of SEGMENTS) if (parent) physics.apart(INDEX[name], INDEX[parent]);
      for (const [a, b] of NEIGHBOURS) physics.apart(INDEX[a], INDEX[b]);
    }

    const joint = {}, end = {};
    for (const [name, , , , , , , bone, far] of SEGMENTS) {
      joint[name] = bones[bone] ? where(bones[bone]) : null;
      end[name] = bones[far] ? where(bones[far]) : null;
    }
    const up = joint.chest.clone().sub(joint.pelvis).normalize();
    if (up.lengthSq() < 0.5) up.copy(UP);
    const lateral = across(up, joint.thigh_r.clone().sub(joint.thigh_l)).normalize();
    let forward = new THREE.Vector3();
    for (const side of ['l', 'r']) if (end[`foot_${side}`]) forward.add(end[`foot_${side}`]).sub(joint[`foot_${side}`]);
    forward = across(lateral, across(up, forward));
    if (forward.lengthSq() < 0.0001) forward.crossVectors(up, lateral);
    forward.normalize();
    const feet = Math.min(joint.foot_l.y, joint.foot_r.y);
    this.hips = joint.pelvis.clone();
    this.ignoreCar(joint.pelvis);

    const severed = person.severed || new Set();
    const lost = new Set([...severed].flatMap((c) => CUTS[c].lost));
    const directions = {};
    const group = ++physics.groups;
    for (const [name, , radius, mass, , , , bone] of SEGMENTS) {
      if (!joint[name]) continue;
      let start = joint[name].clone(), finish = end[name]?.clone();
      if (name.startsWith('foot') && !finish) finish = start.clone().addScaledVector(forward, 0.14);
      if (!finish) continue;
      if (name === 'head') finish.addScaledVector(v1.subVectors(finish, start).normalize(), 0.13);
      else if (name.startsWith('fore')) finish.addScaledVector(v1.subVectors(finish, start).normalize(), 0.09);   // the hand
      else if (name === 'pelvis') { start = joint.thigh_l.clone().lerp(joint.thigh_r, -0.1); finish = joint.thigh_r.clone().lerp(joint.thigh_l, -0.1); }
      else if (name === 'chest') finish = start.clone().lerp(finish, 0.8);
      const along = finish.clone().sub(start);
      let length = Math.max(along.length(), 0.06);
      along.normalize();
      if (!along.lengthSq()) along.copy(up);
      directions[name] = along;
      if (lost.has(name)) continue;
      // a stump is only as long as what is left of it
      const left = this.#leftOf(name, bone);
      if (left < 1) { length = Math.max(length * left, radius); finish = start.clone().addScaledVector(along, length); }
      let side = across(along, lateral);
      if (side.lengthSq() < 0.05) side = across(along, forward);
      side.normalize();
      const quaternion = new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(side, along, side.clone().cross(along).normalize()));
      const long = Math.max(length + radius * 0.5, radius * 2.05);
      const thing = physics.body(physics.capsule(long, radius), start.clone().lerp(finish, 0.5), quaternion,
        { mass, friction: 0.75, linear: 0.15, angular: 1.4, group, part: INDEX[name] });
      Object.assign(thing, { radius, length: long, name });
      this.parts.set(name, thing);
    }

    const down = up.clone().negate();
    const neutral = {
      belly: up, chest: up, head: up,
      arm_l: down.clone().addScaledVector(lateral, -0.35).addScaledVector(forward, 0.45).normalize(),
      arm_r: down.clone().addScaledVector(lateral, 0.35).addScaledVector(forward, 0.45).normalize(),
      thigh_l: down.clone().addScaledVector(forward, 0.45).normalize(),
      thigh_r: down.clone().addScaledVector(forward, 0.45).normalize(),
      foot_l: directions.foot_l, foot_r: directions.foot_r,
    };
    for (const [name, parent, , , kind, a, b] of SEGMENTS) {
      if (!parent || !this.parts.has(name) || !this.parts.has(parent)) continue;
      // a body cut in two has nothing across the waist
      if (name === 'chest' && severed.has('torso')) continue;
      const along = directions[name], anchor = joint[name];
      if (kind === 'hinge') {
        const before = directions[parent];
        const toward = name.startsWith('fore') ? forward : forward.clone().negate();
        const axis = before.clone().cross(along);
        if (axis.length() < 0.25) axis.crossVectors(before, toward);
        if (axis.length() < 0.05) axis.copy(lateral);
        axis.normalize();
        // turning forward about the axis is flexion
        if (v1.crossVectors(axis, before).dot(toward) < 0) axis.negate();
        const n1 = across(axis, before).normalize(), n2 = across(axis, along).normalize();
        this.joints.set(name, physics.hinge(this.parts.get(parent), this.parts.get(name), anchor, axis, n1, n2,
          -THREE.MathUtils.degToRad(2), THREE.MathUtils.degToRad(a)));
      } else {
        const rest = neutral[name];
        // widen the cone if the animation already holds the limb outside it
        const swing = Math.max(THREE.MathUtils.degToRad(a), rest.angleTo(along) + 0.05);
        const back = along.dot(rest) > -0.99 ? q1.setFromUnitVectors(along, rest) : q1.identity();
        let plane1 = across(rest, lateral.clone().applyQuaternion(back));
        if (plane1.lengthSq() < 0.001) plane1 = across(rest, forward);
        let plane2 = across(along, lateral);
        if (plane2.lengthSq() < 0.001) plane2 = across(along, forward);
        this.joints.set(name, physics.cone(this.parts.get(parent), this.parts.get(name), anchor, rest, plane1.normalize(), along, plane2.normalize(),
          swing, THREE.MathUtils.degToRad(b)));
      }
    }

    // muscle targets: hold the pose, bend the knees, throw the arms out
    motion ||= new THREE.Vector3();
    const travel = motion.clone().add(strike);
    const fall = new THREE.Vector3(travel.x, 0, travel.z);
    if (fall.length() > 0.5) fall.normalize(); else fall.copy(forward);
    for (const [name, parent] of SEGMENTS) {
      if (!parent || !this.parts.has(name) || !this.parts.has(parent) || (name === 'chest' && severed.has('torso'))) continue;
      const child = this.parts.get(name), above = this.parts.get(parent);
      physics.read(child, v1, q1);
      physics.read(above, v2, q2);
      let strength = 0.35;
      if (name.startsWith('arm')) {
        const out = lateral.clone().multiplyScalar(name.endsWith('l') ? -1 : 1);
        const to = fall.clone().multiplyScalar(0.8).addScaledVector(out, 0.45).addScaledVector(up, -0.2).normalize();
        q1.premultiply(new THREE.Quaternion().setFromUnitVectors(directions[name], to));
        strength = 0.55;
      } else if (name === 'belly' || name === 'chest' || name === 'head') strength = 0.6;
      else if (name.startsWith('shin')) {
        const bend = v3.crossVectors(lateral, directions[parent]).dot(forward) < 0 ? lateral : lateral.clone().negate();
        q1.premultiply(new THREE.Quaternion().setFromAxisAngle(bend, THREE.MathUtils.degToRad(35)));
      }
      this.muscles.push([child, above, q2.clone().invert().multiply(q1), strength]);
    }

    // the strike is spread over the body: full force at its height, less above
    const power = strike.length();
    for (const thing of this.parts.values()) {
      const high = thing.at.y - feet;
      const part = THREE.MathUtils.clamp(1 - Math.abs(high - height) * 0.75, 0.3, 1);
      const lift = THREE.MathUtils.clamp(power * 0.16, 0, 3.2) * THREE.MathUtils.clamp(1.2 - Math.abs(high - 0.8), 0.2, 1);
      physics.setVelocity(thing, v1.copy(motion).addScaledVector(strike, part).addScaledVector(UP, lift));
      physics.setSpin(thing, v1.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(Math.min(2 + power * 0.2, 4)));
    }
    if (severed.has('torso')) this.#halves(strike);
    this.tone = 1;
    this.decay = THREE.MathUtils.clamp(0.55 + power * 0.09, 0.7, 2.2);   // harder hits go limp sooner

    // which bones each capsule carries
    this.drivers = [];
    for (const [name, , , , , , , bone] of SEGMENTS) {
      const thing = this.parts.get(name);
      if (!thing) continue;
      const one = bones[bone];
      if (name === 'pelvis') {
        // carry the whole hierarchy with the hips, so no stray bone is left behind
        let top = one;
        while (top.parent?.isBone) top = top.parent;
        if (top !== one) this.#drive(top, thing, true);
      }
      this.#drive(one, thing, name === 'pelvis' || (name === 'chest' && severed.has('torso')));
    }
    this.drivers.sort((a, b) => a.depth - b.depth);
    physics.ragdolls.add(this);
    this.#thin();
  }

  #drive(bone, thing, carried) {
    physics.read(thing, v1, q1);
    bone.getWorldQuaternion(q2);
    bone.getWorldPosition(v2);
    q1.invert();
    this.drivers.push({ bone, thing, carried, depth: depth(bone), turn: q1.clone().multiply(q2), from: v2.sub(v1).applyQuaternion(q1).clone() });
  }

  // too many bodies in the physics at once: the oldest are left as they lie
  #thin() {
    for (const doll of physics.ragdolls) {
      if (physics.ragdolls.size <= MOST) return;
      if (doll !== this && doll.asleep) doll.dispose();
    }
    for (const doll of physics.ragdolls) {
      if (physics.ragdolls.size <= MOST + 4) return;
      if (doll !== this) doll.dispose();
    }
  }

  // someone thrown out of a car starts inside its shape
  ignoreCar(at) {
    for (const car of physics.world.fleet?.cars || []) {
      if (Math.abs(car.pos.x - at.x) > 4 || Math.abs(car.pos.z - at.z) > 4) continue;
      const l = car.local(at.x, at.z);
      if (Math.abs(l.x) < car.halfW && Math.abs(l.z) < car.halfL && at.y < car.pos.y + car.height) car.ghost = physics.clock + 0.9;
    }
  }

  #leftOf(segment, bone) {
    if (segment === 'head') return this.person.severed?.has('head') ? 0.45 : 1;
    return /^(arm|thigh)/.test(segment) ? share(this.person, bone) || 1 : 1;
  }

  // the upper half goes one way and the legs stay behind
  #halves(strike) {
    const away = new THREE.Vector3(strike.x, 0, strike.z);
    if (away.length() < 0.5) away.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    away.normalize();
    for (const name of ['chest', 'head', 'arm_l', 'fore_l', 'arm_r', 'fore_r']) {
      const thing = this.parts.get(name);
      if (thing) physics.setVelocity(thing, physics.velocity(thing, v1).addScaledVector(away, 1.3).addScaledVector(UP, 0.9));
    }
    for (const name of ['pelvis', 'belly']) {
      const thing = this.parts.get(name);
      if (thing) physics.setVelocity(thing, physics.velocity(thing, v1).addScaledVector(away, -0.5));
    }
  }

  // something has come off a body that is already down
  drop(cut) {
    if (this.gone) return;
    for (const name of CUTS[cut].lost) {
      const thing = this.parts.get(name);
      if (!thing) continue;
      this.#unjoin(name);
      this.muscles = this.muscles.filter((m) => m[0] !== thing && m[1] !== thing);
      this.drivers = this.drivers.filter((d) => d.thing !== thing);
      this.parts.delete(name);
      physics.remove(thing);
    }
    if (cut === 'torso' && this.parts.has('chest')) {
      const chest = this.parts.get('chest');
      this.#unjoin('chest');
      this.muscles = this.muscles.filter((m) => m[0] !== chest);
      for (const driver of this.drivers) if (driver.thing === chest) driver.carried = true;
      this.#halves(v2.set(0, 0, 0));
    }
    // shorten the stump that stays
    const stump = this.parts.get(cut);
    if (stump && /^(head|arm|thigh)/.test(cut)) {
      const long = Math.max(stump.length * (cut === 'head' ? 0.45 : CUTS[cut].at), stump.radius * 2.05);
      physics.setShape(stump, physics.compound([{ kind: 'capsule', size: [long, stump.radius], at: { x: 0, y: -(stump.length - long) / 2, z: 0 } }]));
    }
    this.#stir();
  }

  #unjoin(name) {
    const joint = this.joints.get(name);
    if (!joint) return;
    physics.unjoin(joint);
    this.joints.delete(name);
  }

  #stir() {
    this.asleep = false;
    this.still = 0;
    for (const thing of this.parts.values()) physics.wake(thing);
  }

  // another blow on a body already loose
  push(strike, point = null) {
    if (this.gone) return;
    let near = this.parts.get(['chest', 'belly', 'pelvis'][Math.floor(Math.random() * 3)]) || this.parts.values().next().value;
    if (point) {
      let far = 1e9;
      for (const thing of this.parts.values()) {
        const d = physics.read(thing, v1).distanceToSquared(point);
        if (d < far) { far = d; near = thing; }
      }
    }
    for (const thing of this.parts.values()) {
      physics.setVelocity(thing, physics.velocity(thing, v1).addScaledVector(strike, thing === near ? 0.9 : 0.25));
    }
    this.time = Math.min(this.time, 1);
    this.#stir();
  }

  get at() { return this.hips; }
  // lying still long enough that they could get up
  get settled() { return this.time >= MAX_DOWN || (this.time >= MIN_DOWN && this.still >= STILL); }

  step(dt) {
    if (this.gone) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    if (this.writhe && (this.twitch -= dt) <= 0) {
      // alive and hurt: a leg draws up, an arm goes to the wound
      this.twitch = 0.6 + Math.random() * 1.8;
      const thing = this.parts.get(['fore_l', 'fore_r', 'shin_l', 'shin_r', 'head'][Math.floor(Math.random() * 5)]);
      if (thing) { physics.setSpin(thing, v1.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(6)); this.asleep = false; }
    }
    if (this.asleep) {
      // nothing is pushed on a sleeping body; something knocking it wakes it
      let stirred = false;
      for (const thing of this.parts.values()) stirred ||= physics.awake(thing) && physics.velocity(thing, v1).length() > 0.45;
      if (!stirred) { this.still += dt; if (this.still > 6 && !this.writhe) this.dispose(); return; }
      this.asleep = false;
      this.still = 0;
    }
    this.tone = Math.max(0.06, this.tone - dt * this.decay);
    for (const [child, parent, relative, strength] of this.muscles) {
      if (!physics.awake(child)) continue;
      physics.read(child, v1, q1);
      physics.read(parent, v2, q2);
      q2.multiply(relative).multiply(q1.invert());
      if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
      v1.set(q2.x, q2.y, q2.z);
      if (v1.lengthSq() > 0.000001) v1.normalize().multiplyScalar(2 * Math.acos(THREE.MathUtils.clamp(q2.w, -1, 1)));
      const grip = strength * this.tone * Math.min(1, dt * 30);
      physics.spin(parent, v2).addScaledVector(v1, 7);
      physics.setSpin(child, physics.spin(child, v3).lerp(v2, grip));
    }
    let fastest = 0;
    for (const thing of this.parts.values()) {
      physics.velocity(thing, v1);
      // a car is all weight to the solver: keep what it throws to what a body would do
      if (v1.y > RISE || v1.x * v1.x + v1.z * v1.z > CARRY * CARRY) {
        const flat = Math.hypot(v1.x, v1.z), k = flat > CARRY ? CARRY / flat : 1;
        physics.setVelocity(thing, v1.set(v1.x * k, Math.min(v1.y, RISE), v1.z * k));
      }
      fastest = Math.max(fastest, v1.length());
      // never let one fall through the street
      physics.read(thing, v2);
      const floor = physics.world.floorAt(v2.x, v2.z, physics.world.lofty ? v2.y + 0.35 : null);
      if (v2.y < floor - 0.25) { v2.y = floor + thing.radius; physics.setPosition(thing, v2); }
    }
    // bleed off the jitter that would otherwise keep a resting body twitching
    if (this.time > 1 && fastest < 0.9 && !this.writhe) {
      for (const thing of this.parts.values()) {
        if (!physics.awake(thing)) continue;
        physics.setVelocity(thing, physics.velocity(thing, v1).multiplyScalar(1 - Math.min(1, dt * 4)));
        physics.setSpin(thing, physics.spin(thing, v1).multiplyScalar(1 - Math.min(1, dt * 6)));
      }
    }
    this.still = fastest < 0.35 ? this.still + dt : 0;
    if (this.still >= SETTLE && this.time >= MIN_DOWN && !this.writhe) {
      this.apply();
      this.asleep = true;
      for (const thing of this.parts.values()) physics.sleep(thing);
    }
  }

  // turn the skeleton to where the capsules are
  apply() {
    if (this.gone || this.asleep) return;
    const pelvis = this.parts.get('pelvis');
    if (!pelvis) return;
    physics.read(pelvis, this.hips);
    // the person is wherever their hips are, for everything that looks for them
    const root = this.person.root;
    v1.set(this.hips.x, physics.world.floorAt(this.hips.x, this.hips.z), this.hips.z);
    if (root.parent) root.position.copy(root.parent.worldToLocal(v1));
    root.updateWorldMatrix(true, false);
    for (const { bone, thing, carried, turn, from } of this.drivers) {
      physics.read(thing, v1, q1);
      const position = carried ? v2.copy(from).applyQuaternion(q1).add(v1) : null;
      set(bone, q1.multiply(turn), position);
    }
  }

  // out of the physics: the body keeps the pose it has
  dispose() {
    if (this.gone) return;
    this.gone = true;
    for (const name of [...this.joints.keys()]) this.#unjoin(name);
    for (const thing of this.parts.values()) physics.remove(thing);
    this.parts.clear();
    physics.ragdolls.delete(this);
    if (this.person.doll === this) this.person.doll = null;
  }
}

// ---- two bones reaching for a point ----

// bend `upper` and `mid` so that `tip` lands on `target`, the joint between
// them pushed toward `toward`
export function reach(person, upper, mid, tip, target, toward) {
  const bones = person.bones;
  if (!bones[upper] || !bones[mid] || !bones[tip]) return;
  bones[upper].updateWorldMatrix(true, true);
  const root = where(bones[upper]), elbow = where(bones[mid]), hand = where(bones[tip]);
  const a = root.distanceTo(elbow), b = elbow.distanceTo(hand);
  const way = target.clone().sub(root);
  const far = THREE.MathUtils.clamp(way.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
  way.normalize();
  const pole = across(way, toward);
  if (pole.lengthSq() < 0.0001) pole.copy(across(way, UP));
  pole.normalize();
  const cos = THREE.MathUtils.clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1);
  const bend = root.clone().addScaledVector(way, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
  person.point(upper, mid, bend.clone().sub(root).normalize());
  person.point(mid, tip, root.clone().addScaledVector(way, far).sub(where(bones[mid])).normalize());
}

// ---- from the ground back onto the feet ----

// distances in metres from the point between the standing feet: ahead, to the
// right, up. angles in radians.
const SIT = { hips: [-0.06, 0, 0.17], pitch: -0.42, roll: 0, bend: 0.3, nod: 0.25,
  feet: [[0.52, -0.16, 0.1], [0.42, 0.17, 0.1]], knees: [[0.2, -0.15, 1], [0.2, 0.15, 1]],
  hands: [[-0.4, -0.3, 0.05], [-0.4, 0.3, 0.05]] };
const SQUAT = { hips: [-0.1, 0, 0.43], pitch: 0.6, roll: 0, bend: 0.3, nod: -0.55,
  feet: [[0.12, -0.16, 0.102], [-0.02, 0.17, 0.102]], knees: [[1, -0.4, 0.3], [1, 0.4, 0.3]],
  hands: [[0.32, -0.2, 0.5], [0.3, 0.22, 0.45]] };
const ALL_FOURS = { hips: [-0.3, 0, 0.5], pitch: 1.3, roll: 0, bend: 0.12, nod: -0.85,
  feet: [[-0.7, -0.15, 0.09], [-0.7, 0.15, 0.09]], knees: [[0.25, -0.1, -1], [0.25, 0.1, -1]],
  hands: [[0.27, -0.21, 0.05], [0.27, 0.21, 0.05]] };
const ONE_KNEE = { hips: [-0.06, 0, 0.55], pitch: 0.34, roll: 0, bend: 0.15, nod: -0.3,
  feet: [[0.33, -0.14, 0.102], [-0.45, 0.15, 0.1]], knees: [[1, -0.15, 0.5], [0.4, 0.1, -1]],
  hands: [[0.33, -0.17, 0.6], [0.1, 0.3, 0.52]] };
// propped on the right hand; mirrored for the left
const PROPPED = { hips: [-0.02, 0, 0.2], pitch: 0.15, roll: 0.65, bend: 0.18, nod: -0.1,
  feet: [[0.2, -0.45, 0.1], [0.42, -0.2, 0.1]], knees: [[0.8, -0.2, 0.7], [0.5, 0.3, 0.8]],
  hands: [[0.3, 0.05, 0.38], [0.08, 0.52, 0.05]] };
const flip = ([f, r, u]) => [f, -r, u];
const mirrored = (s) => ({ ...s, roll: -s.roll, hips: flip(s.hips), feet: [flip(s.feet[1]), flip(s.feet[0])],
  knees: [flip(s.knees[1]), flip(s.knees[0])], hands: [flip(s.hands[1]), flip(s.hands[0])] });
const TIMES = [0.42, 0.4, 0.4];
const LIMBS = [['L_Thigh', 'L_Calf', 'L_Foot'], ['R_Thigh', 'R_Calf', 'R_Foot'], ['L_UpperArm', 'L_Forearm', 'L_Hand'], ['R_UpperArm', 'R_Forearm', 'R_Hand']];

export class GetUp {
  // `upright`: they are on their way out of a seat, not up off the ground
  constructor(person, world, { upright = false } = {}) {
    person.doll?.dispose();
    this.person = person;
    this.time = 0;
    const root = person.root, bones = person.bones;
    root.updateWorldMatrix(true, true);
    this.bones = Object.values(bones).sort((a, b) => depth(a) - depth(b));

    // how they lie, read from the body itself
    const hips = where(bones.Pelvis);
    const spine = where(bones.Spine2).sub(hips);
    const up = spine.clone().normalize();
    const lateral = across(up, where(bones.R_Thigh).sub(where(bones.L_Thigh))).normalize();
    const back = lateral.clone().cross(up).normalize();
    const flat = new THREE.Vector3(spine.x, 0, spine.z).normalize();
    const sat = hips.y - world.floorAt(hips.x, hips.z) < 0.55;
    this.lay = upright ? 'stand' : up.y > 0.7 ? (sat ? 'sit' : 'stand') : Math.abs(back.y) < 0.55 ? 'side' : back.y < 0 ? 'back' : 'front';
    let face = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(q1));
    let headRight = false;
    if (this.lay === 'sit') face = new THREE.Vector3(-back.x, 0, -back.z).normalize();
    else if (this.lay === 'back') face = flat.clone().negate();        // sit up facing the feet
    else if (this.lay === 'front') face = flat.clone();
    else if (this.lay === 'side') {
      face = new THREE.Vector3(-back.x, 0, -back.z).normalize();
      headRight = flat.dot(v1.crossVectors(face, UP)) > 0;
    }
    this.yaw = Math.atan2(face.x, face.z);
    const floor = world.floorAt(hips.x, hips.z);
    this.from = { q: root.quaternion.clone(), p: root.position.clone() };
    this.to = { q: new THREE.Quaternion().setFromAxisAngle(UP, this.yaw), p: new THREE.Vector3(hips.x, floor, hips.z) };

    const lying = this.#read();
    const held = this.bones.map((b) => [b.getWorldPosition(new THREE.Vector3()), b.getWorldQuaternion(new THREE.Quaternion())]);
    if (this.lay !== 'stand') {
      // the owner moves under them; nothing seen may move
      root.position.copy(this.to.p);
      root.quaternion.copy(this.to.q);
      root.updateWorldMatrix(true, false);
      this.bones.forEach((b, i) => set(b, held[i][1], held[i][0]));
    }
    this.fallen = this.lay === 'stand' ? lying : this.#read();

    // the standing pose everything else is built from
    person.halt();
    for (const [bone, p, q] of person.bind) { bone.position.copy(p); bone.quaternion.copy(q); }
    person.play('idle', 0);
    person.tick(0);
    this.standing = this.#read();
    this.poses = [];
    if (this.lay !== 'stand') {
      const path = this.lay === 'back' || this.lay === 'sit' ? [SIT, SQUAT] : this.lay === 'front' ? [ALL_FOURS, ONE_KNEE] : [headRight ? PROPPED : mirrored(PROPPED), ONE_KNEE];
      for (const stance of path) {
        this.#write(this.standing);
        this.#stance(stance);
        this.poses.push(this.#read());
      }
    }
    person.halt();
    if (this.lay !== 'stand') this.spots = [this.fallen, ...this.poses, this.standing].map((pose) => this.#measure(pose));
    this.#write(this.fallen);
  }

  #read() { return this.bones.map((b) => [b.position.clone(), b.quaternion.clone()]); }
  #write(pose) { this.bones.forEach((b, i) => { b.position.copy(pose[i][0]); b.quaternion.copy(pose[i][1]); }); }

  // one of the held positions, built on the standing pose
  #stance(s) {
    const { person } = this, { bones } = person, root = person.root;
    root.quaternion.copy(this.to.q);
    const rootWas = root.position.clone();
    root.position.copy(this.to.p);
    root.updateWorldMatrix(true, true);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.to.q);
    const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(this.to.q);
    const feet = this.to.p;
    const place = ([f, r, u]) => feet.clone().addScaledVector(forward, f).addScaledVector(right, r).addScaledVector(UP, u);
    const way = ([f, r, u]) => new THREE.Vector3().addScaledVector(forward, f).addScaledVector(right, r).addScaledVector(UP, u).normalize();
    const footTurn = ['L_Foot', 'R_Foot'].map((n) => bones[n].getWorldQuaternion(new THREE.Quaternion()));
    bones.Pelvis.position.copy(bones.Pelvis.parent.worldToLocal(place(s.hips)));
    const bow = UP.clone().cross(forward).normalize();
    person.lean('Pelvis', bow, s.pitch);
    person.lean('Pelvis', forward, s.roll);
    person.lean('Spine1', bow, s.bend * 0.5);
    person.lean('Spine2', bow, s.bend * 0.5);
    person.lean('Head', bow, s.nod);
    ['L', 'R'].forEach((side, i) => {
      reach(person, `${side}_Thigh`, `${side}_Calf`, `${side}_Foot`, place(s.feet[i]), way(s.knees[i]));
      set(bones[`${side}_Foot`], footTurn[i]);
      const out = right.clone().multiplyScalar(i === 0 ? -1 : 1);
      reach(person, `${side}_UpperArm`, `${side}_Forearm`, `${side}_Hand`, place(s.hands[i]), out.multiplyScalar(0.6).addScaledVector(forward, -0.6).normalize());
    });
    root.position.copy(rootWas);
  }

  // where hands and feet are in a pose, and which way the joints point
  #measure(pose) {
    this.#write(pose);
    this.person.root.updateWorldMatrix(true, true);
    const b = this.person.bones;
    return LIMBS.map(([a, m, t]) => {
      const root = where(b[a]), mid = where(b[m]), tip = where(b[t]);
      return [tip, mid.sub(root.add(tip).multiplyScalar(0.5))];
    });
  }

  // true when they are up
  step(dt) {
    this.time += dt;
    const { person } = this, root = person.root;
    if (this.lay === 'stand') {
      // not lying: ease onto the spot and into the standing pose
      const w = Math.min(1, this.time / 0.55), ease = w * w * (3 - 2 * w);
      this.bones.forEach((b, i) => {
        b.quaternion.slerpQuaternions(this.fallen[i][1], this.standing[i][1], ease);
        b.position.lerpVectors(this.fallen[i][0], this.standing[i][0], ease);
      });
      root.quaternion.slerpQuaternions(this.from.q, this.to.q, ease);
      root.position.lerpVectors(this.from.p, this.to.p, ease);
      return w >= 1 && this.#done();
    }
    // the trunk turns from one pose to the next; hands and feet travel from
    // place to place above the floor, so no limb swings down through it
    let left = Math.min(this.time, TIMES[0] + TIMES[1] + TIMES[2]), leg = 0;
    while (leg < 2 && left > TIMES[leg]) { left -= TIMES[leg]; leg++; }
    const t = Math.min(1, left / TIMES[leg]), w = t * t * (3 - 2 * t);
    const from = leg === 0 ? this.fallen : this.poses[leg - 1];
    const to = leg === 2 ? this.standing : this.poses[leg];
    this.bones.forEach((b, i) => { b.position.lerpVectors(from[i][0], to[i][0], w); b.quaternion.slerpQuaternions(from[i][1], to[i][1], w); });
    root.updateWorldMatrix(true, true);
    const floor = this.to.p.y;
    LIMBS.forEach(([a, m, tip], k) => {
      const was = this.spots[leg][k], next = this.spots[leg + 1][k];
      const low = floor + (k < 2 ? 0.075 : 0.035);
      const target = was[0].clone().lerp(next[0], w);
      target.y = Math.max(target.y, Math.min(low, Math.min(was[0].y, next[0].y) + 0.2));
      const toward = was[1].clone().lerp(next[1], w);
      if (toward.length() < 0.03) toward.copy(UP);
      reach(person, a, m, tip, target, toward);
    });
    return this.time >= TIMES[0] + TIMES[1] + TIMES[2] && this.#done();
  }

  #done() {
    const { person } = this;
    person.root.rotation.set(0, this.yaw, 0);
    for (const mesh of person.meshes) mesh.frustumCulled = true;
    person.halt();
    person.play('idle', 0);
    person.tick(0);
    return true;
  }
}
