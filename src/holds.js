// How people hold weapons. The weapon leads: it is placed in a frame fixed to
// the shoulders, then each arm is solved to reach its grip, the wrist turned to
// match and the fingers closed round it, over whatever the body is doing.
//
// Body space: x to the right, y up, -z ahead. Key poses below are written as
// [ahead, right, up] from the point between the shoulders.
import * as THREE from 'three';
import { reach } from './ragdoll.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const local = ([a, r, u], out = V()) => out.set(r, u, -a);

// ---- hands ----

// where the palm's middle is from the wrist: along the fingers, then out of the palm
const ALONG = 0.072, OUT = 0.028;

const m = new THREE.Matrix4(), n = V(), t = V(), f = V(), w = V(), axis = V(), elbow = V(), wrist = V();
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();

// a rotation whose x is the fingers and y the palm
function basis(fingers, palm, out) {
  f.copy(fingers).normalize();
  n.copy(palm).addScaledVector(f, -palm.dot(f)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(f, n, t.crossVectors(f, n)));
}

// each model's hands are built a little differently: measure them once
function hands(person) {
  if (person.palms) return person.palms;
  const bones = person.bones;
  person.palms = {};
  for (const side of ['L', 'R']) {
    const middle = bones[`${side}_Finger2`], index = bones[`${side}_Finger1`], little = bones[`${side}_Finger4`];
    if (!middle || !index || !little) continue;
    const along = middle.position.clone().normalize();
    const thumbward = index.position.clone().sub(little.position);
    thumbward.addScaledVector(along, -thumbward.dot(along)).normalize();
    const palm = side === 'R' ? V().crossVectors(thumbward, along) : V().crossVectors(along, thumbward);
    bones[`${side}_Hand`].updateWorldMatrix(true, false);
    person.palms[side] = { along, palm, inverse: basis(along, palm, new THREE.Quaternion()).clone().invert(), scale: bones[`${side}_Hand`].getWorldScale(V()).x };
  }
  return person.palms;
}

export const handShapes = hands;

// the side of the hand the thumb is on, from where the fingers and palm point
const thumbOf = (side, fingers, palm, out) => (side === 'R' ? out.crossVectors(fingers, palm) : out.crossVectors(palm, fingers));
const palmOf = (side, fingers, thumb, out) => (side === 'R' ? out.crossVectors(thumb, fingers) : out.crossVectors(fingers, thumb));

// the hand as it is now: wrist, fingers, palm, in the world
export function handNow(person, side) {
  const bone = person.bones[`${side}_Hand`], shape = hands(person)[side];
  bone.updateWorldMatrix(true, false);
  const turn = bone.getWorldQuaternion(new THREE.Quaternion());
  return {
    wrist: bone.getWorldPosition(V()),
    fingers: shape.along.clone().applyQuaternion(turn),
    palm: shape.palm.clone().applyQuaternion(turn),
  };
}

// put a hand somewhere, turned a given way; `pole` is where the elbow goes
export function setHand(person, side, at, fingers, palm, pole, weight = 1) {
  if (weight <= 0.001 || !hands(person)[side]) return;
  const bones = person.bones, now = handNow(person, side);
  const bone = bones[`${side}_Hand`], fore = bones[`${side}_Forearm`];
  const was = bone.getWorldQuaternion(new THREE.Quaternion());
  const want = basis(fingers, palm, new THREE.Quaternion()).multiply(hands(person)[side].inverse);
  const turn = was.slerp(want, weight);
  const to = now.wrist.lerp(at, weight);
  reach(person, `${side}_UpperArm`, `${side}_Forearm`, `${side}_Hand`, to, pole);
  // the forearm takes most of the roll, or the wrist wrings
  fore.updateWorldMatrix(true, true);
  fore.getWorldPosition(elbow);
  bone.getWorldPosition(wrist);
  axis.copy(wrist).sub(elbow).normalize();
  bone.getWorldQuaternion(qa).invert();
  qb.copy(turn).multiply(qa);
  let roll = 2 * Math.atan2(qb.x * axis.x + qb.y * axis.y + qb.z * axis.z, qb.w);
  if (roll > Math.PI) roll -= Math.PI * 2;
  if (roll < -Math.PI) roll += Math.PI * 2;
  fore.getWorldQuaternion(qa).premultiply(qc.setFromAxisAngle(axis, roll * 0.75));
  fore.parent.getWorldQuaternion(qc).invert();
  fore.quaternion.copy(qc.multiply(qa));
  fore.updateWorldMatrix(false, true);
  bone.parent.getWorldQuaternion(qa).invert();
  bone.quaternion.copy(qa.multiply(turn));
  bone.updateWorldMatrix(false, true);
}

// fingers closed by 0..1 each, thumb first. The motion capture only rewrites a
// bone when its value changes, so what was there is put back before the next step.
const BEND = [1.25, 1.35, 0.85];
const Z = V(0, 0, 1);
export function curl(person, side, amounts, weight = 1) {
  if (weight <= 0.001) return;
  const bones = person.bones, shape = hands(person)[side];
  if (!shape) return;
  person.posed ||= new Map();
  const keep = (bone) => { if (!person.posed.has(bone)) person.posed.set(bone, bone.quaternion.clone()); };
  for (let i = 1; i < 5; i++) {
    ['', '1', '2'].forEach((joint, j) => {
      const bone = bones[`${side}_Finger${i}${joint}`];
      if (!bone) return;
      keep(bone);
      bone.quaternion.slerp(qa.setFromAxisAngle(Z, amounts[i] * BEND[j]), weight);
    });
  }
  // the thumb comes round across the palm, toward the fingers
  const [root, mid, tip] = ['', '1', '2'].map((j) => bones[`${side}_Finger0${j}`]);
  if (!root || !mid || !tip) return;
  keep(root);
  keep(mid);
  const hand = handNow(person, side);
  thumbOf(side, hand.fingers, hand.palm, w);
  const k = amounts[0];
  const first = hand.fingers.clone().multiplyScalar(0.75).addScaledVector(w, 0.6 - 0.35 * k).addScaledVector(hand.palm, 0.45).normalize();
  const second = hand.fingers.clone().multiplyScalar(0.85).addScaledVector(w, 0.2 - 0.55 * k).addScaledVector(hand.palm, 0.25 + 0.35 * k).normalize();
  person.point(`${side}_Finger0`, `${side}_Finger01`, first, weight);
  person.point(`${side}_Finger01`, `${side}_Finger02`, second, weight);
}

export const FIST = [0.9, 1.25, 1.3, 1.3, 1.3];
export const WRAP = [0.7, 0.9, 1.05, 1.1, 1.15];
export const TRIGGER = [0.55, 0.35, 1.0, 1.1, 1.15];
export const OPEN = [0.1, 0.15, 0.2, 0.25, 0.3];

// ---- the weapons' own grips, in model space ----

const grip = (at, thumb, fingers) => ({ at: V(...at), thumb: V(...thumb).normalize(), fingers: V(...fingers).normalize() });
const HAFT = grip([0, 0, 0], [0, 1, 0], [0, 0, -1]);
const LOWER = grip([0, -0.078, 0], [0, 1, 0], [0, 0, -1]);
export const GRIPS = {
  pistol: { gun: true, right: grip([0, 0.006, 0.008], [0, 0.955, -0.3], [0, -0.3, -0.955]), left: grip([-0.016, -0.012, 0.004], [0, 0.55, -0.84], [0.55, -0.45, -0.7]), curlR: TRIGGER, curlL: WRAP },
  rifle: { gun: true, right: grip([0, 0.004, 0.002], [0, 0.94, -0.34], [0, -0.34, -0.94]), left: grip([0, 0.07, -0.31], [0, 0, -1], [1, 0.1, 0]), curlR: TRIGGER, curlL: [0.4, 0.75, 0.8, 0.85, 0.9] },
  shotgun: { gun: true, right: grip([0, -0.004, -0.024], [0, 0.88, -0.47], [0, -0.47, -0.88]), left: grip([0, 0.012, -0.43], [0, 0, -1], [1, 0.1, 0]), curlR: TRIGGER, curlL: [0.4, 0.8, 0.85, 0.9, 0.95] },
  bat: { right: grip([0, 0.012, 0], [0, 1, 0], [0, 0, -1]), left: LOWER, curlR: WRAP, curlL: WRAP },
  axe: { right: HAFT, left: LOWER, curlR: WRAP, curlL: WRAP },
  crowbar: { right: HAFT, curlR: WRAP },
  knife: { right: HAFT, curlR: WRAP },
  machete: { right: HAFT, curlR: WRAP },
  hatchet: { right: HAFT, curlR: WRAP },
};

// weapon orientation from where it points (`d`) and its top or cutting edge (`e`)
export function facing(gun, d, e, out = new THREE.Quaternion()) {
  t.copy(d).normalize();
  w.copy(e).addScaledVector(t, -e.dot(t));
  if (w.lengthSq() < 1e-4) w.copy(UP).addScaledVector(t, -t.y);
  w.normalize();
  if (gun) {
    // the model points down -z with its top up +y
    const z = t.clone().negate();
    return out.setFromRotationMatrix(m.makeBasis(V().crossVectors(w, z), w, z));
  }
  // the model's length is +y and its edge -z
  const z = w.clone().negate();
  return out.setFromRotationMatrix(m.makeBasis(V().crossVectors(t, z), t, z));
}

// lay the weapon in the hand as the hand is
export function inHand(person, id, model, side = 'R') {
  const spec = GRIPS[id].right, hand = handNow(person, side);
  const thumb = thumbOf(side, hand.fingers, hand.palm, V());
  const from = basis(spec.fingers, spec.thumb, new THREE.Quaternion()).invert();
  model.quaternion.copy(basis(hand.fingers, thumb, new THREE.Quaternion()).multiply(from));
  model.position.copy(hand.wrist).addScaledVector(hand.fingers, ALONG).addScaledVector(hand.palm, OUT)
    .sub(spec.at.clone().applyQuaternion(model.quaternion));
  model.updateMatrixWorld(true);
}

// bring a hand onto a grip of a weapon standing at `position`/`quaternion`
export function onGrip(person, side, spec, position, quaternion, pole, weight = 1) {
  const at = spec.at.clone().applyQuaternion(quaternion).add(position);
  const fingers = spec.fingers.clone().applyQuaternion(quaternion);
  const thumb = spec.thumb.clone().applyQuaternion(quaternion);
  const palm = palmOf(side, fingers, thumb, V());
  at.addScaledVector(fingers, -ALONG).addScaledVector(palm, -OUT);
  setHand(person, side, at, fingers, palm, pole, weight);
}

// ---- the trunk ----

// turn the chest: positive takes the right shoulder back
export function twist(person, angle) {
  if (Math.abs(angle) < 0.001) return;
  person.lean('Spine', UP, -angle * 0.25);
  person.lean('Spine1', UP, -angle * 0.4);
  person.lean('Spine2', UP, -angle * 0.35);
  // the eyes stay on what is in front
  person.lean('Neck', UP, angle * 0.45);
  person.lean('Head', UP, angle * 0.4);
}

// the frame everything is held in: between the shoulders, facing `yaw`, tipped by `pitch`
export function frame(person, yaw, pitch = 0) {
  const bones = person.bones;
  bones.R_UpperArm.updateWorldMatrix(true, false);
  bones.L_UpperArm.updateWorldMatrix(true, false);
  const origin = bones.R_UpperArm.getWorldPosition(V()).add(bones.L_UpperArm.getWorldPosition(w)).multiplyScalar(0.5);
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, yaw + Math.PI);
  if (pitch) turn.multiply(qa.setFromAxisAngle(V(1, 0, 0), pitch));
  return {
    origin, turn,
    point: (p, out = V()) => out.copy(p).applyQuaternion(turn).add(origin),
    way: (p, out = V()) => out.copy(p).applyQuaternion(turn),
  };
}

// ---- poses ----

// p grip point, d barrel or haft, e top or edge, twist and lean of the trunk,
// r and l where the elbows go
const pose = (gun, p, d, e, more = {}) => ({
  p: local(p), q: facing(gun, local(d), local(e)),
  twist: more.twist || 0, lean: more.lean || 0,
  r: local(more.r || [-0.3, 0.8, -0.7]), l: local(more.l || [-0.3, -0.8, -0.7]),
});
const gunPose = (p, d, more, e = [0, 0, 1]) => pose(true, p, d, e, more);

export const GUN = {
  pistol: {
    aim: gunPose([0.47, 0.035, 0.085], [1, 0, 0], { r: [0, 0.5, -1], l: [0, -0.7, -1], lean: 0.06, twist: 0.08 }),
    ready: gunPose([0.33, 0.06, -0.17], [1, -0.04, -0.22], { r: [-0.3, 0.7, -0.8], l: [-0.2, -0.7, -0.8] }),
  },
  rifle: {
    aim: gunPose([0.27, 0.115, 0.0], [1, 0, 0], { r: [-0.1, 1, -0.6], l: [0.1, -0.3, -1], twist: 0.6, lean: 0.1 }),
    ready: gunPose([0.2, 0.15, -0.36], [0.62, -0.66, -0.34], { r: [-0.6, 0.8, -0.3], l: [0, -0.7, -0.8], twist: 0.35 }, [0.3, 0.2, 0.93]),
    run: gunPose([0.18, 0.16, -0.32], [0.3, -0.62, 0.72], { r: [-0.6, 0.8, -0.5], l: [0.1, -0.6, -0.8], twist: 0.15 }, [0.9, 0.1, -0.3]),
  },
  shotgun: {
    aim: gunPose([0.22, 0.115, 0.005], [1, 0, 0], { r: [-0.1, 1, -0.55], l: [0.1, -0.35, -1], twist: 0.75, lean: 0.14 }),
    ready: gunPose([0.14, 0.17, -0.38], [0.62, -0.66, -0.3], { r: [-0.6, 0.8, -0.3], l: [0, -0.7, -0.8], twist: 0.45 }, [0.3, 0.2, 0.93]),
    run: gunPose([0.14, 0.17, -0.33], [0.32, -0.6, 0.72], { r: [-0.6, 0.8, -0.5], l: [0.1, -0.6, -0.8], twist: 0.2 }, [0.9, 0.1, -0.3]),
  },
};

// where the weapon goes while it is being drawn
export const HOLSTER = {
  hip: gunPose([0.02, 0.27, -0.5], [0.15, 0, -1], { r: [-1, 0.5, 0] }, [1, 0, 0]),
  back: pose(false, [-0.06, 0.23, 0.12], [-0.6, -0.1, 0.8], [0, -1, 0], { r: [0.3, 1, -0.2], twist: 0.2 }),
  side: pose(false, [0.0, 0.29, -0.46], [0.5, 0, -0.85], [0.85, 0, 0.5], { r: [-1, 0.5, 0] }),
};

const melee = (p, d, more) => pose(false, p, d, d, more);
// the edge leads: it faces the way the head of the weapon is travelling
function swingPath(keys, length = 0.5, flat = false) {
  const tips = keys.map(([, k]) => k.p.clone().addScaledVector(V(0, 1, 0).applyQuaternion(k.q), length));
  keys.forEach(([, k], i) => {
    const way = tips[Math.min(i + 1, keys.length - 1)].clone().sub(tips[Math.max(i - 1, 0)]);
    const d = V(0, 1, 0).applyQuaternion(k.q);
    way.addScaledVector(d, -way.dot(d));
    if (way.lengthSq() < 0.001) way.copy(local([1, 0, flat ? -1 : 0]));
    facing(false, d, way, k.q);
  });
  return keys;
}

// two hands: standing with it, and the swings
export const STANCE = {
  bat: melee([0.2, 0.17, -0.22], [-0.2, 0.25, 0.95], { r: [-0.2, 1, -0.5], l: [0, -0.3, -1], twist: 0.3 }),
  axe: melee([0.25, 0.14, -0.3], [0.2, -0.55, 0.8], { r: [-0.3, 1, -0.5], l: [0, -0.5, -1], twist: 0.25 }),
  crowbar: melee([0.27, 0.27, -0.27], [0.55, 0.1, 0.83]),
  machete: melee([0.27, 0.27, -0.27], [0.6, 0.05, 0.8]),
  knife: melee([0.3, 0.2, -0.24], [1, -0.1, 0.2]),
  hatchet: melee([0.24, 0.3, -0.22], [0.3, 0.1, 0.95]),
};
// carried: long ones over the shoulder when walking about
export const CARRY = {
  bat: melee([0.18, 0.2, -0.24], [-0.62, 0.12, 0.78], { r: [0, 0.8, -1] }),
  axe: melee([0.2, 0.2, -0.27], [-0.55, 0.14, 0.82], { r: [0, 0.8, -1] }),
};

// t, pose; the blow lands at 0.46
const overhead = { r: [0.3, 1, 0.1], l: [0.3, -1, 0.1] };
const low = { r: [-0.3, 0.9, -0.5], l: [-0.3, -0.9, -0.5] };
export const SWINGS = {
  // two handed
  slash2: swingPath([
    [0.14, melee([0.14, 0.24, -0.1], [-0.55, 0.45, 0.7], { twist: 0.55 })],
    [0.28, melee([0.0, 0.27, -0.02], [-0.8, 0.45, 0.4], { twist: 0.9, lean: -0.05, r: [-0.5, 1, -0.3] })],
    [0.38, melee([0.26, 0.29, -0.13], [-0.1, 0.99, 0.1], { twist: 0.35 })],
    [0.46, melee([0.44, 0.04, -0.2], [0.94, 0.34, 0.02], { twist: -0.2, lean: 0.12, ...low })],
    [0.56, melee([0.38, -0.2, -0.17], [0.15, -0.98, 0.08], { twist: -0.65, lean: 0.14 })],
    [0.72, melee([0.14, -0.24, 0.02], [-0.65, -0.55, 0.5], { twist: -0.9, lean: 0.05 })],
  ]),
  chop2: swingPath([
    [0.14, melee([0.26, 0.08, 0.08], [0.1, 0, 1], {})],
    [0.24, melee([0.04, 0.05, 0.31], [-0.75, 0.05, 0.66], { lean: -0.15, ...overhead })],
    [0.31, melee([0.03, 0.04, 0.34], [-0.96, 0.04, 0.2], { lean: -0.18, ...overhead })],
    [0.38, melee([0.3, 0.03, 0.27], [0.25, 0, 0.97], { lean: 0.08, ...overhead })],
    [0.45, melee([0.47, 0.02, -0.1], [0.97, 0, 0.12], { lean: 0.32, ...low })],
    [0.56, melee([0.4, 0.02, -0.42], [0.62, 0, -0.78], { lean: 0.5, ...low })],
    [0.72, melee([0.38, 0.03, -0.42], [0.6, 0, -0.76], { lean: 0.45, ...low })],
  ], 0.6, true),
  // one handed
  slash: swingPath([
    [0.15, melee([0.16, 0.38, 0.0], [-0.1, 0.35, 0.93], { twist: 0.35 })],
    [0.28, melee([0.0, 0.42, 0.13], [-0.7, 0.35, 0.62], { twist: 0.65, r: [-0.6, 0.8, -0.2] })],
    [0.38, melee([0.27, 0.36, 0.06], [0.2, 0.9, 0.38], { twist: 0.25 })],
    [0.46, melee([0.48, 0.08, -0.1], [0.93, 0.33, 0.14], { twist: -0.1, lean: 0.12 })],
    [0.58, melee([0.34, -0.17, -0.33], [0.3, -0.86, -0.41], { twist: -0.55, lean: 0.18 })],
    [0.74, melee([0.2, -0.14, -0.4], [-0.15, -0.9, -0.4], { twist: -0.65, lean: 0.1 })],
  ]),
  chop: swingPath([
    [0.15, melee([0.24, 0.28, 0.14], [0.05, 0.1, 1], { twist: 0.25 })],
    [0.3, melee([0.02, 0.26, 0.34], [-0.85, 0.05, 0.52], { twist: 0.4, lean: -0.12, r: [0.3, 1, 0] })],
    [0.4, melee([0.3, 0.2, 0.3], [0.2, 0, 0.98], { twist: 0.1, r: [0, 1, -0.3] })],
    [0.46, melee([0.5, 0.12, -0.06], [0.96, -0.05, 0.22], { twist: -0.25, lean: 0.2 })],
    [0.58, melee([0.38, 0.08, -0.4], [0.62, -0.1, -0.77], { twist: -0.35, lean: 0.34 })],
    [0.72, melee([0.34, 0.09, -0.42], [0.55, -0.12, -0.82], { twist: -0.3, lean: 0.28 })],
  ], 0.5, true),
  stab: [
    [0.18, melee([0.12, 0.25, -0.24], [1, 0, 0.08], { twist: 0.35, r: [-1, 0.6, -0.2] })],
    [0.3, melee([0.04, 0.26, -0.22], [1, -0.05, 0.05], { twist: 0.5, lean: -0.04, r: [-1, 0.6, -0.2] })],
    [0.46, melee([0.55, 0.07, -0.13], [1, -0.08, 0], { twist: -0.35, lean: 0.2 })],
    [0.58, melee([0.54, 0.07, -0.13], [1, -0.08, 0], { twist: -0.35, lean: 0.2 })],
    [0.76, melee([0.24, 0.2, -0.23], [1, -0.05, 0.15], {})],
  ],
  hurl: swingPath([
    [0.16, melee([0.08, 0.33, 0.1], [-0.2, 0.05, 0.98], { twist: 0.35 })],
    [0.32, melee([-0.14, 0.27, 0.3], [-0.92, 0.02, 0.4], { twist: 0.65, lean: -0.14, r: [0, 1, -0.2] })],
    [0.4, melee([0.14, 0.27, 0.34], [-0.1, 0, 1], { twist: 0.2, r: [0, 1, -0.2] })],
    [0.46, melee([0.45, 0.2, 0.2], [0.62, 0, 0.79], { twist: -0.2, lean: 0.14 })],
    [0.6, melee([0.48, 0.02, -0.18], [0.9, -0.15, -0.42], { twist: -0.55, lean: 0.34 })],
    [0.76, melee([0.24, -0.08, -0.44], [0.35, -0.4, -0.85], { twist: -0.5, lean: 0.22 })],
  ], 0.3, true),
};

export function blank() {
  return { p: V(), q: new THREE.Quaternion(), r: local([-0.3, 0.8, -0.7]), l: local([-0.3, -0.8, -0.7]), twist: 0, lean: 0 };
}

export function mix(a, b, k, out) {
  out.p.lerpVectors(a.p, b.p, k);
  out.q.slerpQuaternions(a.q, b.q, k);
  out.r.lerpVectors(a.r, b.r, k);
  out.l.lerpVectors(a.l, b.l, k);
  out.twist = a.twist + (b.twist - a.twist) * k;
  out.lean = a.lean + (b.lean - a.lean) * k;
  return out;
}

// a path through keys at time t, from `home` and back to it
const spot = [V(), V(), V(), V()];
export function along(keys, t, home, out) {
  const all = keys.length;
  let i = 0;
  while (i < all && t > keys[i][0]) i++;
  const [t0, a] = i ? keys[i - 1] : [0, home];
  const [t1, b] = i < all ? keys[i] : [1, home];
  const k = THREE.MathUtils.clamp((t - t0) / Math.max(1e-4, t1 - t0), 0, 1);
  // fastest through the blow, settling at either end
  const ease = i === 0 ? k * k * (3 - 2 * k) : i === all ? k * k * (3 - 2 * k) : k;
  mix(a, b, ease, out);
  // and the grip runs on a curve through the keys rather than corner to corner
  const before = i > 1 ? keys[i - 2][1] : home, after = i + 1 < all ? keys[i + 1][1] : home;
  spot[0].copy(before.p); spot[1].copy(a.p); spot[2].copy(b.p); spot[3].copy(after.p);
  const k2 = ease * ease, k3 = k2 * ease;
  for (const c of ['x', 'y', 'z']) {
    const p0 = spot[0][c], p1 = spot[1][c], p2 = spot[2][c], p3 = spot[3][c];
    out.p[c] = 0.5 * (2 * p1 + (p2 - p0) * ease + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (3 * p1 - p0 - 3 * p2 + p3) * k3);
  }
  return out;
}

// bare hands: wrists in body space, and which way the palm faces
export function fist(person, body, side, at, fingers, palm, pole, weight) {
  setHand(person, side, body.point(local(at)), body.way(local(fingers)), body.way(local(palm)), body.way(local(pole)), weight);
  curl(person, side, FIST, weight);
}

// a right from the shoulder, `k` 0..1 from cocked to landed
export function jab(person, yaw, k) {
  twist(person, 0.4 - k);
  const body = frame(person, yaw);
  fist(person, body, 'R', [0.14 + 0.46 * k, 0.17 - 0.15 * k, -0.02 + 0.06 * k], [0.6 + 0.4 * k, 0, 0.8 - 0.8 * k], [0, -1 + k, -k], [0, 0.6, -1], 1);
  fist(person, body, 'L', [0.28, -0.1, 0.04], [0.5, 0.12, 0.85], [0, 1, 0], [0, -0.55, -1], 1);
}

// both hands up beside the head, palms out; an officer keeps them lower
export function surrender(person, yaw, k, low = false) {
  if (k <= 0) return;
  const body = frame(person, yaw);
  const s0 = k * k * (3 - 2 * k);
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    const at = low ? [0.24, 0.36 * s, 0.0] : [0.1, 0.34 * s, 0.3];
    setHand(person, side, body.point(local(at)), body.way(local([0.05, 0.08 * s, 1])), body.way(local([1, -0.15 * s, 0])), body.way(local([0, s, -0.7])), s0);
    curl(person, side, OPEN, s0);
  }
}

// one arm straight up and out to the street, the way a cab is stopped; `t` rocks it
export function hail(person, yaw, k, t = 0) {
  if (k <= 0) return;
  const body = frame(person, yaw), s0 = k * k * (3 - 2 * k), sway = Math.sin(t * 9) * 0.05;
  setHand(person, 'R', body.point(local([0.3 + sway, -0.26, 0.58])), body.way(local([0.35 + sway * 2, -0.1, 1])), body.way(local([1, 0.1, -0.25])), body.way(local([0, -1, -0.4])), s0);
  curl(person, 'R', OPEN, s0);
}

export { local, V };
