// The face: blinking, eyes that look at things, a jaw that opens, chews and
// talks, lips that stay shut over a mouthful. The scanned heads have the bones
// for all of it; nothing in the motion capture moves them, so they are set
// outright every step from how they were made.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = V(), w = V();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const toward = (now, want, rate, dt) => now + (want - now) * (1 - Math.exp(-rate * dt));

// which way is left, up and ahead in the skull's own space, and where the lips
// are: measured once for each head
const SKULLS = new WeakMap();
function skull(person) {
  const key = person.clips;
  if (SKULLS.has(key)) return SKULLS.get(key);
  const b = person.bones;
  let made = null;
  if (b.MJaw && b.LEye && b.REye && b.MUpperLip && b.MBottomLip && b.MMiddleEyebrow) {
    const at = (name) => {
      const p = b[name].position.clone();
      for (let up = b[name].parent; up && up !== b.Head; up = up.parent) p.applyQuaternion(up.quaternion).add(up.position);
      return p;
    };
    const left = at('LEye').sub(at('REye')).normalize();
    const up = at('MMiddleEyebrow').sub(at('MUpperLip'));
    up.addScaledVector(left, -up.dot(left)).normalize();
    const ahead = V().crossVectors(left, up);
    const eyes = at('LEye').distanceTo(at('REye'));
    made = {
      left, up, ahead,
      size: eyes / 0.064,                                   // the skull's units to a metre: eyes stand 64 mm apart
      lips: at('MUpperLip').add(at('MBottomLip')).multiplyScalar(0.5).addScaledVector(ahead, 0.006 * eyes / 0.064),
      rest: new Map(),
    };
    for (const name of Object.keys(b)) {
      let p = b[name].parent;
      while (p && p !== b.Head) p = p.parent;
      if (p) made.rest.set(name, { at: b[name].position.clone(), turn: b[name].quaternion.clone(), jaw: b[name].parent === b.MJaw });
    }
  }
  SKULLS.set(key, made);
  return made;
}

export class Face {
  constructor(person) {
    this.person = person;
    this.skull = skull(person);
    this.jaw = 0;              // 0 shut, 1 as wide as it goes
    this.wantJaw = 0;
    this.side = 0;             // the jaw pushed to one side
    this.seal = 0;             // lips held together whatever the jaw does
    this.lids = 0;             // 1 shut
    this.squint = 0;
    this.smile = 0; this.wantSmile = 0;
    this.brow = 0; this.wantBrow = 0;          // up, or down and together
    this.full = 0;             // a mouthful, in one cheek
    this.mode = null;          // 'chew', 'talk'
    this.t = Math.random() * 10;
    this.blinkIn = Math.random() * 4;
    this.dart = V();
    this.dartIn = 0;
    this.look = null;          // yaw and pitch of the eyes in the skull
  }

  get ok() { return !!this.skull; }

  // the middle of the lips, and which way the mouth points, in the world
  mouth(out = { at: V(), ahead: V(), up: V() }) {
    const head = this.person.bones.Head, s = this.skull;
    head.updateWorldMatrix(true, false);
    if (!s) { head.getWorldPosition(out.at); return out; }
    out.at.copy(s.lips);
    head.localToWorld(out.at);
    head.getWorldQuaternion(q);
    out.ahead.copy(s.ahead).applyQuaternion(q);
    out.up.copy(s.up).applyQuaternion(q);
    return out;
  }

  open(k) { this.wantJaw = k; this.mode = null; this.seal = 0; }
  chew(on = true) { this.mode = on ? 'chew' : null; this.t = 0; if (!on) this.wantJaw = 0; }
  talk(seconds) { this.mode = 'talk'; this.left = seconds; }

  // eyes turned on a point in the world, as far as eyes go
  watch(point) {
    if (!point || !this.skull) { this.look = null; return; }
    const head = this.person.bones.Head, s = this.skull;
    head.updateWorldMatrix(true, false);
    head.worldToLocal(v.copy(point));
    w.copy(this.person.bones.LEye.position).add(this.person.bones.REye.position).multiplyScalar(0.5);
    v.sub(w);
    const x = v.dot(s.left), y = v.dot(s.up), z = v.dot(s.ahead);
    this.look = z < 0 ? null : { yaw: clamp(Math.atan2(x, z), -0.6, 0.6), pitch: clamp(Math.atan2(y, Math.hypot(x, z)), -0.45, 0.35) };
  }

  tick(dt) {
    const s = this.skull;
    if (!s) return;
    this.t += dt;
    // blinking: every few seconds, now and then twice
    if ((this.blinkIn -= dt) < 0) { this.blink = 0; this.blinkIn = Math.random() < 0.15 ? 0.32 : 2 + Math.random() * 3.6; }
    if (this.blink != null) {
      this.blink += dt;
      this.lids = this.blink < 0.07 ? this.blink / 0.07 : Math.max(0, 1 - (this.blink - 0.09) / 0.13);
      if (this.blink > 0.25) { this.blink = null; this.lids = 0; }
    }
    // eyes are never still
    if ((this.dartIn -= dt) < 0) { this.dartIn = 0.3 + Math.random() * 1.7; this.dart.set((Math.random() - 0.5) * (this.look ? 0.05 : 0.24), (Math.random() - 0.5) * (this.look ? 0.03 : 0.09), 0); }
    let jaw = this.wantJaw, side = 0, seal = this.seal, full = 0, purse = 0;
    if (this.mode === 'chew') {
      // round and round: down, across, up; the lips stay shut and one cheek is full
      const a = this.t * 8.4;
      jaw = 0.13 + 0.16 * Math.max(0, Math.sin(a));
      side = Math.sin(a - 0.9) * 0.6;
      seal = 1;
      full = 1;
    } else if (this.mode === 'talk') {
      // syllables, in words, with a breath between
      const t = this.t, word = Math.max(0, Math.sin(t * 2.3) * 0.6 + Math.sin(t * 3.7 + 1) * 0.4 + 0.35);
      jaw = Math.min(0.42, word * (0.1 + 0.32 * Math.max(0, Math.sin(t * 17) * 0.6 + Math.sin(t * 11.3) * 0.5)));
      purse = Math.max(0, Math.sin(t * 7.1)) * 0.6 * word;
      if ((this.left -= dt) <= 0) { this.mode = null; this.wantJaw = 0; }
    }
    this.jaw = toward(this.jaw, jaw, this.mode ? 26 : 13, dt);
    this.side = toward(this.side, side, 18, dt);
    this.sealed = toward(this.sealed || 0, seal, 14, dt);
    this.full = toward(this.full, full, 6, dt);
    this.purse = toward(this.purse || 0, purse, 14, dt);
    this.smile = toward(this.smile, this.wantSmile, 5, dt);
    this.brow = toward(this.brow, this.wantBrow, 6, dt);
    const yaw = (this.look?.yaw || 0) + this.dart.x, pitch = (this.look?.pitch || 0) + this.dart.y;
    this.eyeYaw = toward(this.eyeYaw || 0, yaw, 30, dt);
    this.eyePitch = toward(this.eyePitch || 0, pitch, 30, dt);
    this.#set();
  }

  // left alone, too far off for it to be seen: eyes open and mouth shut
  still() { this.live = false; this.lids = this.jaw = this.side = this.full = this.purse = this.smile = this.brow = this.eyeYaw = this.eyePitch = 0; this.mode = this.blink = null; if (this.skull) this.#set(); }

  // everything about the head's own axes, in metres
  #move(name, left, up, ahead, turn = 0, about = null) {
    const s = this.skull, bone = this.person.bones[name], rest = s.rest.get(name);
    if (!bone || !rest) return;
    v.set(0, 0, 0).addScaledVector(s.left, left * s.size).addScaledVector(s.up, up * s.size).addScaledVector(s.ahead, ahead * s.size);
    if (rest.jaw) v.applyQuaternion(q2.copy(s.rest.get('MJaw').turn).invert());
    bone.position.copy(rest.at).add(v);
    bone.quaternion.copy(rest.turn);
    if (turn) bone.quaternion.premultiply(q.setFromAxisAngle(about, turn));
  }

  #set() {
    const s = this.skull, b = this.person.bones;
    // down to open: the hinge is by the ears, across the skull
    const wide = this.jaw * 0.36;
    this.#move('MJaw', this.side * 0.004, 0, 0, wide, s.left);
    // where the lower lip has gone, and brought back by as much as it is held shut
    const drop = Math.sin(wide) * 0.1, shut = this.sealed;
    for (const [name, k] of [['MBottomLip', 1], ['LMouthBottom', 0.95], ['RMouthBottom', 0.95]]) this.#move(name, 0, drop * shut * k + this.purse * 0.001, this.purse * 0.006 + drop * shut * 0.12);
    this.#move('MTongue', 0, 0, -this.jaw * 0.006);
    this.#move('MUpperLip', 0, (1 - shut) * this.jaw * 0.004 - shut * drop * 0.12, this.purse * 0.006);
    this.#move('LUpperlip', 0, (1 - shut) * this.jaw * 0.004 - shut * drop * 0.1, this.purse * 0.005);
    this.#move('RUpperlip', 0, (1 - shut) * this.jaw * 0.004 - shut * drop * 0.1, this.purse * 0.005);
    for (const [name, side] of [['LMouthCorner', 1], ['RMouthCorner', -1]]) this.#move(name, side * (this.smile * 0.006 - this.jaw * 0.004 - this.purse * 0.006), this.smile * 0.006 - drop * 0.42 * (1 - shut) - drop * shut * 0.25, -this.smile * 0.004 + this.purse * 0.003);
    for (const [name, side] of [['LCheek', 1], ['RCheek', -1]]) this.#move(name, side * (side > 0 ? this.full * 0.005 : this.full * 0.001), this.smile * 0.004, this.smile * 0.002 + (side > 0 ? this.full * 0.004 : 0));
    for (const [name, side] of [['LMasseter', 1], ['RMasseter', -1]]) this.#move(name, side * (this.full * 0.003 * (1 - this.jaw * 2)), 0, 0);
    // the lids slide over the eye, and go with it when it looks down
    const down = Math.max(this.lids, this.squint * 0.4) * 0.0088 - Math.min(0, this.eyePitch) * 0.009 - Math.max(0, this.eyePitch) * 0.004;
    for (const name of ['LEyeBlinkTop', 'REyeBlinkTop']) this.#move(name, 0, -down, down * 0.12, down * 26, s.left);
    for (const name of ['LEyeBlinkBottom', 'REyeBlinkBottom']) this.#move(name, 0, this.lids * 0.0012 + this.squint * 0.002 + this.smile * 0.001 + Math.min(0, this.eyePitch) * 0.002, 0);
    for (const name of ['LInnerEyebrow', 'RInnerEyebrow', 'MMiddleEyebrow']) this.#move(name, (name[0] === 'M' ? 0 : name[0] === 'L' ? 1 : -1) * Math.min(0, this.brow) * 0.004, this.brow * 0.006, 0);
    for (const name of ['LOuterEyebrow', 'ROuterEyebrow']) this.#move(name, 0, Math.max(0, this.brow) * 0.005, 0);
    for (const name of ['LEye', 'REye']) {
      const rest = s.rest.get(name);
      if (!rest) continue;
      b[name].quaternion.copy(rest.turn).premultiply(q.setFromAxisAngle(s.left, -this.eyePitch)).premultiply(q.setFromAxisAngle(s.up, this.eyeYaw));
    }
  }
}
