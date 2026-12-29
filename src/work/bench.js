// Work done by hand. He stands at a real workstation and sees his own hands: the
// right one goes where the mouse goes, takes hold of things, presses and turns
// them; what a job asks of him is written as a script (work/jobs). The game and
// the page /bench run the same ones.
//
// The bench has its own measure, from where he stands: x to his right, y up from
// the floor, z towards him (so the worktop lies at about z = -0.6).
import * as THREE from 'three';
import { Act } from '../acts/act.js';
import { POINT, turnOf } from '../acts/body.js';
import { clay } from '../acts/clay.js';
import { Item } from '../acts/items.js';
import { Desk } from './desk.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const damp = (r, dt) => 1 - Math.exp(-r * dt);
const ease = (t) => t * t * (3 - 2 * t);
const UP = V(0, 1, 0), t0 = V(), t1 = V(), t2 = V(), q0 = new THREE.Quaternion(), m0 = new THREE.Matrix4();
const TIP = 0.172;                       // from the wrist to the end of the first finger

// how something without a grip of its own is taken: round its side if it is slim,
// over its top edge if it is not
export function gripFor([hx, hy, hz], mid = hy) {
  if (Math.max(hx, hz) < 0.052 && hy > 0.035) return { on: [0, mid + hy * 0.12, 0], thumb: [0, 1, 0], fingers: [-0.35, 0, -0.94], thumbL: [0, 1, 0], fingersL: [0.35, 0, -0.94], r: hx, over: [0.85, 0.5] };
  // round its right side, whatever stands up tall enough for it
  if (hy > 0.045 && hz < 0.075) { const r = Math.min(hx, 0.034); return { on: [hx - r, mid + hy * 0.15, 0], thumb: [0.12, 1, 0], fingers: [-0.32, 0, -0.95], thumbL: [0, 1, 0], fingersL: [0.35, 0, -0.94], r, over: [0.8, 0.45] }; }
  if (hy < 0.02) return { on: [hx * 0.55, mid + hy, hz * 0.2], thumb: [-0.55, 0, 0.84], fingers: [-0.8, -0.3, -0.52], r: 0.004, along: 0.105, over: [0.7, 0.6] };
  return { on: [0, mid + hy, 0], thumb: [-1, 0, 0], fingers: [0, -0.4, -0.92], thumbL: [1, 0, 0], fingersL: [0, -0.4, -0.92], r: Math.max(0.004, 0.02 - hz * 0.2), along: 0.088, over: [0.55, 0.5] };
}

// Bent over his work his own chest would fill the picture: at the bench only his
// arms are drawn. The same corners, fewer triangles; put back when he leaves.
const ARM = /Clavicle|UpperArm|Forearm|Twist|Hand|Finger/i, arms = new WeakMap();
export function armsOnly(person) {
  const back = [];
  person.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.index) return;
    const g = o.geometry;
    if (!arms.has(g)) {
      const arm = o.skeleton.bones.map((b) => ARM.test(b.name)), { skinIndex, skinWeight } = g.attributes, n = skinIndex.count, on = new Uint8Array(n);
      for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (arm[skinIndex.getComponent(i, k)]) w += skinWeight.getComponent(i, k); on[i] = w > 0.12 ? 1 : 0; }
      const from = g.index, some = [], groups = [];
      for (const part of g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }]) {
        const start = some.length, end = Math.min(from.count, part.start + part.count);
        for (let i = part.start; i < end; i += 3) { const a = from.getX(i), b = from.getX(i + 1), c = from.getX(i + 2); if (on[a] && on[b] && on[c]) some.push(a, b, c); }
        groups.push([start, some.length - start, part.materialIndex]);
      }
      const h = new THREE.BufferGeometry();
      for (const name in g.attributes) h.setAttribute(name, g.attributes[name]);
      h.setIndex(some);
      if (g.groups.length) for (const [a, b, c] of groups) h.addGroup(a, b, c);
      h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox;
      arms.set(g, h);
    }
    back.push([o, g]);
    o.geometry = arms.get(g);
  });
  return () => { for (const [o, g] of back) o.geometry = g; };
}

let mist = null;
function haze() { if (!mist) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 2, 32, 32, 31); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.5, 'rgba(255,255,255,.4)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); mist = new THREE.CanvasTexture(c); } return mist; }

// a made thing in colours that change as it cooks, wets or wears: `parts` are
// [kind, turned over, height]; paint(k, colour) dyes one of them
export class Dyed {
  constructor(parts, shape, grips) {
    this.object = new THREE.Group(); this.spec = {}; this.settling = 1; this.owner = null; this.shape = shape; this.grips = grips;
    this.parts = parts.map(([kind, over = 0, y = 0]) => { const one = new Item(kind), mesh = new THREE.Mesh(one.mesh.geometry, clay()); mesh.rotation.x = over ? Math.PI : 0; mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; this.object.add(mesh); return mesh; });
  }
  paint(k, colour) { this.parts[k].material.color.copy(colour); }
  tick() {}
  dispose() { for (const m of this.parts) m.material.dispose(); }
}

// anything that is not one of the made things but can be held like one
export class Prop {
  constructor(object, half, grip = null, mid = half[1]) {
    Object.assign(this, { object, spec: {}, owner: null, settling: 1, half });
    this.shape = [{ box: [0, mid, 0], half }];
    this.grips = { main: grip || gripFor(half, mid) };
    object.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  tick() {}
  dispose() { this.object.removeFromParent(); this.object.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
}

export class Thing {
  constructor(bench, item, at, yaw, how) {
    Object.assign(this, { bench, item, obj: item.object, yaw, tilt: 0, lift: 0.07, live: true, grip: item.grips?.main || null }, how);
    this.box = new THREE.Box3();
    item.object.updateMatrixWorld(true);
    const back = item.object.matrixWorld.clone().invert();
    item.object.traverse((o) => { if (o.isMesh) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); this.box.union(o.geometry.boundingBox.clone().applyMatrix4(m0.multiplyMatrices(back, o.matrixWorld))); } });
    if (!this.grip) { const s = this.box.getSize(V()), c = this.box.getCenter(V()); this.grip = gripFor([s.x / 2, s.y / 2, s.z / 2], c.y); (item.grips ||= {}).main ||= this.grip; }
    this.home = { at: V(...at), yaw, tilt: this.tilt };
    this.obj.position.copy(this.home.at);
    this.obj.rotation.set(this.tilt, yaw, 0, 'YXZ');
    bench.root.add(this.obj);
  }
  get at() { return this.obj.position; }
  get held() { return this.bench.hand.thing === this; }
  // where a finger is put to press it
  get spot() { if (this.touch) return this.touch(); return this.press3 ? V(...this.press3).applyMatrix4(this.obj.matrix) : this.box.getCenter(V()).setY(this.box.max.y).applyMatrix4(this.obj.matrix); }
  remove() { const { bench } = this; if (this.held) bench.release(true); bench.things.delete(this); this.item.dispose?.(); this.obj.removeFromParent(); this.gone = true; }
}

export class Bench {
  // `world`: { scene, camera, sound, person(name), done(person), skip(minutes) }
  // `me`: { person, pos, yaw }; `place`: { x, y, z, yaw } where he stands and the way he looks
  constructor(world, me, place, job, about = {}) {
    Object.assign(this, { game: world, me, job, about });
    this.root = new THREE.Group();
    this.root.name = 'bench';
    this.root.position.set(place.x, place.y || 0, place.z);
    this.root.rotation.y = place.yaw + Math.PI;
    world.scene.add(this.root);
    this.root.updateMatrixWorld(true);
    this.back = this.root.matrixWorld.clone().invert();
    this.turn = new THREE.Quaternion().setFromRotationMatrix(this.root.matrixWorld);
    me.pos.copy(this.root.position);
    me.yaw = place.yaw;
    this.things = new Set();
    this.boards = new Set();
    this.zones = new Map();
    this.guests = new Set();
    this.tweens = [];
    this.ticks = new Set();
    this.top = job.top ?? 0.9;                          // the worktop
    this.area = { x: [-0.95, 0.95], z: [-0.98, -0.2], ...job.area };
    this.wall = null;                                   // work on something upright: its z, with area.y
    this.cur = { x: innerWidth / 2, y: innerHeight * 0.6, down: false, since: 0, moved: 0 };
    this.aim = V(0.2, this.top, -0.55);
    this.point = this.aim.clone();
    this.speed = 0;
    this.hand = { state: 'free', thing: null, t: 0 };
    this.eye = V(...(job.eye || [0, 1.63, -0.08]));
    this.at = V(...(job.look || [0, 0.95, -0.72]));
    this.fov = job.fov || 58;
    this.want = { eye: this.eye.clone(), at: this.at.clone(), fov: this.fov, rate: 5 };
    this.sway = { x: 0, y: 0 };
    this.foot = V(); this.along = 0; this.turned = 0; this.stood = { x: 0, z: 0, turn: 0 };
    this.time = 0;
    this.score = { good: 0, all: 0, tips: 0, wrong: 0, rounds: 0, of: job.rounds || 6, notes: [] };
    this.over = false;
    const self = this;
    this.world = {
      scene: world.scene, floor: () => place.y || 0, say: (words, who) => self.desk.bubble(words, who), drop: (item) => item.dispose?.(),
      touch: () => {}, bitten: () => {}, tasted: () => {},
    };
    this.desk = new Desk(this);
    this.sound = new Proxy({}, { get: (_, name) => (...a) => world.sound?.[name]?.(...a) });
    const { person } = me;
    this.saved = { fov: world.camera.fov, near: world.camera.near };
    person.bones.Head.scale.setScalar(0.001);
    this.whole = armsOnly(person);
    this.act = new Act(me, this.world, function* () { yield* job.play(self); yield* self.#close(); });
    this.body = this.act.body;
    // the elbow well out to the side, so that the arm does not lie over the work
    this.body.pole = (side) => this.way3(side === 'R' ? [1, -0.45, 0.25] : [-1, -0.45, 0.25]);
    for (const side of ['L', 'R']) if (this.body.hands[side].held) this.body.detach(side, world.scene).dispose?.();
    this.free();
    if (job.left !== null) this.left(job.left || [-0.34, this.top + 0.012, -0.36]);
  }

  // ---- places ----

  world3(at, out = V()) { return (at.isVector3 ? out.copy(at) : out.set(...at)).applyMatrix4(this.root.matrixWorld); }
  way3(dir) { return V(...dir).applyQuaternion(this.turn); }
  local3(at) { return at.clone().applyMatrix4(this.back); }
  heading(yaw) { return yaw + this.root.rotation.y; }

  // ---- things ----

  put(kind, at, yaw = 0, how = {}) {
    const thing = new Thing(this, typeof kind === 'string' ? new Item(kind) : kind, at, yaw, how);
    this.things.add(thing);
    return thing;
  }
  // part of the furniture: nothing to do with it
  set(kind, at, yaw = 0) { const thing = this.put(kind, at, yaw); thing.live = false; return thing; }
  zone(name, at, half, more = {}) { this.zones.set(name, { name, at: V(...at), half, ...more }); }
  zoneAt(p) { let best = null; for (const z of this.zones.values()) if (!z.off && Math.abs(p.x - z.at.x) < z.half[0] && Math.abs(p.z - z.at.z) < z.half[1] && (!z.half[2] || Math.abs(p.y - z.at.y) < z.half[2]) && (!best || z.at.distanceToSquared(p) < best.at.distanceToSquared(p))) best = z; return best; }

  // ---- things that move by themselves ----

  tween(seconds, fn, done = null) { const w = { t: 0, seconds: Math.max(0.01, seconds), fn, done }; this.tweens.push(w); return () => w.over; }
  fly(thing, at, yaw = thing.yaw, seconds = 0.28, arc = 0.05, tilt = thing.home.tilt, done = null) {
    const from = thing.obj.position.clone(), q = thing.obj.quaternion.clone(), to = V(...(at.isVector3 ? at.toArray() : at)), q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')), mark = (thing.flight = {});
    return this.tween(seconds, (k) => {
      if (thing.flight !== mark || thing.gone) return;
      const e = ease(k);
      thing.obj.position.lerpVectors(from, to, e); thing.obj.position.y += Math.sin(k * Math.PI) * arc;
      thing.obj.quaternion.slerpQuaternions(q, q2, e);
    }, () => { if (thing.flight === mark) thing.flight = null; done?.(); });
  }
  toHome(thing, seconds = 0.3) { return this.fly(thing, thing.home.at, thing.home.yaw, seconds, 0.06, thing.home.tilt); }
  // steam and smoke: soft puffs that rise and thin out
  puff(at, { size = 0.05, rise = 0.16, life = 1.6, colour = 0xffffff, k = 0.16, spread = 0.02 } = {}) {
    this.puffs ||= Array.from({ length: 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haze(), transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; this.root.add(s); return { s, t: 9, life: 1 }; });
    const p = this.puffs.find((q) => q.t >= q.life) || this.puffs[0];
    Object.assign(p, { t: 0, life: life * (0.8 + Math.random() * 0.4), size, rise, k, dx: (Math.random() - 0.5) * 0.05 });
    p.s.position.set(at.x ?? at[0], at.y ?? at[1], at.z ?? at[2]).add(t0.set((Math.random() - 0.5) * spread * 2, 0, (Math.random() - 0.5) * spread * 2)); p.s.material.color.set(colour); p.s.material.rotation = Math.random() * 6; p.s.visible = true;
  }
  every(fn) { this.ticks.add(fn); return () => this.ticks.delete(fn); }

  // ---- the view ----

  look(eye, at, fov = this.want.fov, rate = 5) { this.want.eye.set(...eye); this.want.at.set(...at); Object.assign(this.want, { fov, rate }); }
  // a step to the side, or round to something else
  stand(x = 0, z = 0, turn = 0) { this.stood = { x, z, turn }; }
  lookBack() { this.look(this.job.eye || [0, 1.63, -0.08], this.job.look || [0, 0.95, -0.72], this.job.fov || 58); }

  view(camera) {
    // held still while he works at something small (calm 1)
    this.still = (this.still || 0) + ((this.calm || 0) - (this.still || 0)) * 0.08; const free = 1 - this.still * 0.85, sway = { x: this.sway.x * free, y: this.sway.y * free };
    // bent forward to reach, his head goes with him
    const bow = this.bow = (this.bow || 0) + ((this.body.auto + this.body.lean) - (this.bow || 0)) * 0.12, c = Math.cos(this.turned), s = Math.sin(this.turned), out = Math.sin(bow) * 0.2, low = (1 - Math.cos(bow)) * 0.2;
    camera.position.copy(this.world3(t1.set(this.eye.x + this.along - s * out, this.eye.y - low, this.eye.z - c * out), t0));
    camera.lookAt(this.world3(t1.set(this.at.x + this.along - s * out * 0.8, this.at.y - low * 0.6, this.at.z - c * out * 0.8), t1));
    camera.rotateOnWorldAxis(UP, -sway.x * (this.job.pan ?? 0.2));
    camera.rotateX(-sway.y * (this.job.tip ?? 0.13));
    camera.rotateZ(Math.sin(this.time * 0.7) * 0.0025);
    if (Math.abs(camera.fov - this.fov) > 0.01 || camera.near !== 0.04) { camera.fov = this.fov; camera.near = 0.04; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);
  }

  // ---- the mouse ----

  move(dx, dy) { this.to(this.cur.x + dx, this.cur.y + dy); }
  to(x, y) { const c = this.cur; c.moved += Math.abs(x - c.x) + Math.abs(y - c.y); c.x = clamp(x, 6, innerWidth - 6); c.y = clamp(y, 6, innerHeight - 6); }

  down(button = 0) {
    if (this.desk.card) { if (this.time > this.desk.card.from) this.desk.card.ok = true; return; }
    const { hand, cur } = this, thing = this.hover;
    if (button === 2) { this.other?.(); if (hand.tool) this.stowTool(); return; }
    cur.down = true; cur.since = this.time; cur.moved = 0;
    if (this.held) return;
    if (this.boardHit) { this.#poke(this.boardHit); return; }
    if (!thing) { this.miss?.(); return; }
    if (hand.tool) {
      if (thing.use) { thing.use(hand.tool, this); return; }
      if (hand.tool.home0 === thing || !thing.take) { if (!thing.press && !thing.hold) { this.stowTool(); return; } } else this.stowTool(true);
    }
    if (thing.take && (typeof thing.take !== 'function' || thing.take())) this.grab(thing);
    else if (thing.press || thing.hold) this.#press(thing);
  }

  up() {
    const { hand, cur } = this;
    if (!cur.down) return;
    cur.down = false;
    if (hand.load) { const thing = hand.load, at = this.tipAt(); hand.load = null; if (this.time - cur.since < 0.26 && cur.moved < 14) { this.fly(thing, thing.home.at, thing.home.yaw, 0.06, 0, thing.home.tilt); thing.quick?.(); } else if (!thing.drop?.(this.zoneAt(at), at)) this.toHome(thing); return; }
    if (hand.state === 'reach' || hand.state === 'carry') {
      if (hand.thing.tap && this.time - cur.since < 0.24 && cur.moved < 14) { this.release(true); return; }
      if (hand.state === 'carry') { if (!hand.thing.tool) this.release(); } else hand.soon = true;
    } else if (hand.state === 'press' && hand.on) { hand.thing.let?.(this.time - hand.from); this.free(0.22); }
  }

  key(code) { this.keyed?.(code); if (code === 'KeyE') { if (this.desk.card) { this.desk.card.ok = true; return; } if (this.time - (this.asked || -9) < 3) this.quit = true; else { this.asked = this.time; this.desk.note('Press E again to clock out early'); } } }

  get held() { return this.hand.state === 'carry' && !this.hand.thing.tool ? this.hand.thing : null; }

  // ---- his right hand ----

  #ready() {
    const at = V(), F = V(), P = V();
    return () => {
      // the finger over the place, the hand coming from behind and to the right of it
      const lean = clamp(this.point.x * 0.5, -0.4, 0.4);
      if (this.wall != null) { F.set(-lean * 0.7, 0.12, -1); P.set(0, -1, -0.1); } else { F.set(lean - 0.42, -0.5, -0.78); P.set(-0.12, -0.85, 0.5); }
      F.normalize().applyQuaternion(this.turn); P.applyQuaternion(this.turn);
      this.world3(this.point, at);
      at.y += this.wall != null ? 0 : this.hover ? 0.03 : 0.055;
      if (this.wall != null) at.addScaledVector(F, -0.05);
      at.addScaledVector(F, -TIP);
      return { at, turn: turnOf(F, P), pole: this.body.pole('R') };
    };
  }

  free(seconds = 0.25) {
    const { hands } = this.body;
    Object.assign(this.hand, { state: 'free', thing: null, on: false, soon: false, t: 0 });
    hands.R.send(this.#ready(), seconds, 0.02, true);
    hands.R.wantFingers = [[0.12, 0.2, 0.12], [0.24, 0.32, 0.2], [0.34, 0.42, 0.26], [0.42, 0.46, 0.3]];
    hands.R.wantThumb = [0.45, 0.25];
  }

  grab(thing) {
    const { hand, body } = this;
    Object.assign(hand, { state: 'reach', thing, soon: false, on: false, t: 0 });
    thing.flight = null;
    body.ready('R');
    body.hands.R.send(body.onto('R', thing.grip, () => { thing.obj.updateWorldMatrix(true, false); return m0.copy(thing.obj.matrixWorld).clone(); }), thing.reach || 0.15, 0.015, true);
    thing.taken?.();
  }

  // lifted on the end of the tool he has in his hand
  scoop(thing) { this.hand.load = thing; thing.flight = null; }
  // the working end of what he holds, on the bench
  tipAt(out = V()) { const { thing } = this.hand; if (!thing) return out.copy(this.point); thing.obj.updateWorldMatrix(true, false); return out.set(...(thing.tip || [0, 0, 0])).applyMatrix4(thing.obj.matrixWorld).applyMatrix4(this.back); }

  // where the thing in his hand is to be
  #carry() {
    const at = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = V(1, 1, 1);
    return () => {
      const thing = this.hand.thing;
      if (!thing) return m;
      this.world3(this.carryAt, at);
      q.setFromEuler(new THREE.Euler(thing.carryTilt ?? thing.tilt, thing.carryYaw ?? thing.yaw, thing.carryRoll || 0, 'YXZ')).premultiply(this.turn);
      if (thing.tip) at.sub(t0.set(...thing.tip).applyQuaternion(q));
      return m.compose(at, q, one);
    };
  }

  release(back = false) {
    const { hand, body } = this, { thing } = hand;
    if (!thing) return;
    const inHand = hand.state === 'carry' && body.hands.R.held;
    if (inHand) { body.detach('R', this.root); thing.obj.scale.setScalar(1); }
    const at = this.carryAt?.clone() || thing.at.clone();
    thing.carryRoll = 0;
    this.free(0.2);
    if (thing.gone) return;
    if (back) { if (thing.tap && !thing.tool) { this.fly(thing, thing.home.at, thing.home.yaw, 0.1, 0, thing.home.tilt); thing.tap(); } else this.toHome(thing, 0.2); return; }
    const zone = this.zoneAt(at);
    if (thing.drop?.(zone, at)) return;
    this.sound.burst(0.06, 0.06, 900, 260);
    if (thing.stay && !zone?.solid) this.rest(thing, at); else this.toHome(thing);
  }
  // what is held turned half way round in the hand: it is taken again from its other side
  spin() {
    const { hand, body } = this, { thing } = hand;
    if (hand.state !== 'carry') return;
    const { closed, ...g } = thing.grip, flip = (v) => v && [-v[0], v[1], -v[2]];
    thing.grip = { ...g, on: flip(g.on), thumb: flip(g.thumb), fingers: flip(g.fingers), thumbL: flip(g.thumbL), fingersL: flip(g.fingersL) };
    thing.carryYaw = (thing.carryYaw ?? thing.yaw) + Math.PI;
    body.attach('R', thing.item, thing.grip);
    body.hands.R.send(body.onto('R', thing.grip, this.#carry()), 0.08, 0, true);
    this.sound.burst(0.03, 0.05, 1200, 500);
  }
  // set down where it is
  rest(thing, at, y = this.heightAt?.(at) ?? this.top) { thing.home = { at: V(at.x, y, at.z), yaw: thing.carryYaw ?? thing.yaw, tilt: 0 }; return this.fly(thing, thing.home.at, thing.home.yaw, 0.12, 0, 0); }
  stowTool(quick = false) { const { tool } = this.hand; if (!tool) return; this.hand.tool = null; if (this.hand.thing === tool) { this.body.detach('R', this.root); tool.obj.scale.setScalar(1); this.toHome(tool, 0.22); this.free(quick ? 0.1 : 0.2); } }

  #press(thing) {
    const { hand, body } = this;
    Object.assign(hand, { state: 'press', thing, on: false, t: 0 });
    const at = V(), F = V(), P = V();
    body.hands.R.send(() => {
      const w = this.wall != null || thing.flat;
      this.world3(thing.spot, at);
      F.set(...(thing.way || (w ? [-0.25, 0.05, -1] : [-0.35, -0.7, -0.62]))).normalize().applyQuaternion(this.turn);
      P.set(...(thing.palm || (w ? [0, -1, 0] : [0, -0.65, 0.75]))).applyQuaternion(this.turn);
      at.addScaledVector(F, -(thing.whole ? 0.09 : TIP));
      return { at, turn: turnOf(F, P), pole: body.pole('R') };
    }, 0.13, 0.01, true);
    if (thing.whole) { body.hands.R.wantFingers = thing.whole; body.hands.R.wantThumb = [0.7, 0.5]; } else { body.hands.R.wantFingers = POINT; body.hands.R.wantThumb = [0.8, 0.9]; }
  }
  // a finger put to a screen
  #poke(hit) {
    const at = hit.point.clone();
    this.#press({ spot: at, flat: hit.board.upright, live: true, press: () => hit.board.press(hit.u, hit.v), held: false });
  }

  #handle(dt) {
    const { hand, body, cur } = this, R = body.hands.R;
    hand.t += dt;
    if (hand.state === 'reach') {
      if (hand.thing.gone) { this.free(); return; }
      if (R.t > 0.45 && !hand.shaped) { hand.shaped = true; body.shape('R', hand.thing.item, hand.thing.grip); }
      if (!R.there) return;
      hand.shaped = false;
      this.carryAt = hand.thing.tip ? this.tipAt() : hand.thing.at.clone();
      body.attach('R', hand.thing.item, hand.thing.grip);
      hand.state = 'carry';
      if (hand.thing.tool) hand.tool = hand.thing;
      const mat = this.#carry();
      R.send(body.onto('R', hand.thing.grip, mat), 0.08, 0, true);
      this.sound.burst(0.035, 0.05, 1500, 500);
      hand.thing.got?.();
      if (hand.soon) { hand.soon = false; if (!hand.thing.tool) this.release(); }
    } else if (hand.state === 'carry') {
      const { thing } = hand, was = t0.copy(this.carryAt);
      const to = t1.copy(this.point);
      if (this.wall == null) to.y = (thing.level ?? this.heightAt?.(this.point) ?? this.top) + thing.lift;
      if (thing.keep) thing.keep(to, dt);
      this.carryAt.lerp(to, damp(thing.heavy ? 7 : 17, dt));
      this.speed += (was.distanceTo(this.carryAt) / Math.max(dt, 1e-4) - this.speed) * damp(14, dt);
      if (hand.load) { const l = hand.load; this.tipAt(l.obj.position); l.obj.position.y += l.deep || 0; l.obj.rotation.set(l.home.tilt, l.yaw, 0, 'YXZ'); l.over?.(dt); }
      thing.moved?.(dt, this.carryAt, this.speed);
    } else if (hand.state === 'press') {
      const { thing } = hand;
      if (!hand.on && R.t > 0.8) {
        hand.on = true; hand.from = this.time;
        thing.press?.();
        if (hand.state !== 'press') return;
        if (!thing.hold) { this.free(0.2); return; }
      }
      if (hand.on && thing.hold) { if (cur.down) thing.hold(dt, this.time - hand.from); else { thing.let?.(this.time - hand.from); this.free(0.22); } }
    }
  }

  // his left hand lies somewhere, or is given something to do; null: down by his side
  left(at, fingers = [0.35, -0.12, -0.93], palm = [0, -1, 0], seconds = 0.35, shape = [[0.08, 0.1, 0.06], [0.08, 0.1, 0.06], [0.1, 0.12, 0.08], [0.12, 0.14, 0.1]]) {
    const L = this.body.hands.L;
    if (!at) { L.send(null, seconds, 0); L.wantFingers = null; return; }
    const w = V(), turn = new THREE.Quaternion();
    L.send(() => { this.world3(typeof at === 'function' ? at() : at, w); return { at: w, turn: turnOf(this.way3(fingers), this.way3(palm), turn), pole: this.body.pole('L') }; }, seconds, 0.02, false);
    L.wantFingers = shape; L.wantThumb = [0.3, 0.1];
  }

  // ---- what is under the mouse ----

  #pick() {
    const { camera } = this.game, c = this.cur;
    const o = camera.getWorldPosition(V()).applyMatrix4(this.back);
    const d = V(c.x / innerWidth * 2 - 1, 1 - c.y / innerHeight * 2, 0.5).unproject(camera).applyMatrix4(this.back).sub(o).normalize();
    this.ray = { o, d };
    // the place meant: on the worktop, or on what stands up in front of him
    const { area } = this, p = this.point;
    if (this.wall != null) {
      const k = (this.wall - o.z) / Math.min(-0.05, d.z);
      p.set(clamp(o.x + d.x * k, ...area.x), clamp(o.y + d.y * k, ...(area.y || [0.2, 1.9])), this.wall);
    } else {
      const lift = this.held ? this.held.lift : 0.02;
      let y = this.held?.level ?? this.top;
      // things stand at different heights: the place pointed at is looked for again at the height found there
      for (let i = 0; i < 3; i++) {
        const k = d.y < -0.06 ? (y + lift - o.y) / d.y : 9;
        p.set(clamp(o.x + d.x * k, ...area.x), y, clamp(o.z + d.z * k, ...area.z));
        if (!this.heightAt || this.held?.level != null) break;
        const h = this.heightAt(p); if (Math.abs(h - y) < 0.004) break; y = h;
      }
    }
    this.hover = null; this.boardHit = null;
    if (this.held || this.hand.state === 'press') return;
    const { tool } = this.hand;
    let best = 1e9;
    for (const board of this.boards) {
      if (!board.live || tool && board.paper) continue;
      const hit = board.hit(this.ray, this.back);
      if (hit && hit.far < best && (hit.far < 1.6 || this.job.reach === 'far')) { best = hit.far; this.boardHit = hit; }
    }
    const ray = new THREE.Ray(), back = new THREE.Matrix4(), box = new THREE.Box3(), at = V(), near = [];
    for (const thing of this.things) {
      if (!thing.live || thing === tool || !(thing.take || thing.press || thing.hold || tool && thing.use)) continue;
      thing.obj.updateMatrix();
      back.copy(thing.obj.matrix).invert();
      ray.origin.copy(o).applyMatrix4(back); ray.direction.copy(d).transformDirection(back);
      box.copy(thing.box).expandByScalar(thing.easy ?? 0.008);
      if (ray.intersectBox(box, at)) { const far = at.applyMatrix4(thing.obj.matrix).distanceTo(o) - (thing.first || 0); if (far < best) { best = far; this.hover = thing; this.boardHit = null; } } else if (!this.hover && !this.boardHit) near.push(thing);
    }
    if (this.hover || this.boardHit) return;
    // a near miss is as good as a hit
    let least = 26;
    for (const thing of near) {
      thing.box.getCenter(at).applyMatrix4(thing.obj.matrix);
      const s = this.screen(at), miss = Math.hypot(s.x - c.x, s.y - c.y);
      if (miss < least) { least = miss; this.hover = thing; }
    }
  }

  // how far a place is from the line of the mouse
  offLine(at) { if (!this.ray) return 9; const { o, d } = this.ray; return t2.subVectors(at, o).cross(d).length(); }
  // where a place on the bench is on the screen
  screen(at) { const p = this.world3(at).project(this.game.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, seen: p.z < 1 }; }

  // ---- time passing ----

  step(dt) {
    if (this.over) return true;
    this.time += dt;
    const { me, want } = this;
    this.#pick();
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const w = this.tweens[i];
      w.t += dt; w.fn(Math.min(1, w.t / w.seconds));
      if (w.t >= w.seconds) { this.tweens.splice(this.tweens.indexOf(w), 1); w.over = true; w.done?.(); }
    }
    for (const fn of [...this.ticks]) fn(dt);
    for (const p of this.puffs || []) if (p.t < p.life) { p.t += dt; const u = p.t / p.life; p.s.position.y += p.rise * dt * (1 - u * 0.5); p.s.position.x += p.dx * dt; p.s.scale.setScalar(p.size * (0.7 + u * 1.9)); p.s.material.opacity = p.k * Math.min(1, u * 5) * (1 - u); p.s.visible = p.t < p.life; }
    this.#handle(dt);
    if (this.quit && !this.closing) { this.closing = true; this.act.run.gen.return?.(); this.act.run = null; this.over = true; } else this.act.step(dt);
    if (this.act.over) this.over = true;
    for (const g of this.guests) g.step(dt);
    const { person } = me;
    const w = this.stood, gone = damp(4.5, dt);
    // he moves along the counter to whatever he is reaching for
    if (this.job.roam) { const [k, most] = this.job.roam, to = clamp(this.point.x * k, -most, most); this.along += (to - this.along) * damp(2.4, dt); }
    this.foot.x += (w.x + this.along - this.foot.x) * gone; this.foot.z += (w.z - this.foot.z) * gone; this.turned += (w.turn - this.turned) * gone;
    this.world3(this.foot, me.pos);
    if (!this.act.legs) person.play(this.job.clip || 'idle', 0.3);
    person.root.position.copy(me.pos);
    if (this.job.seat) person.root.position.y += this.job.seat;
    // when he bends or steps in to look, the rest of him goes too
    const own = this.job.eye || [0, 1.63, -0.08], off = this.job.off || [0.05, -0.1, 0.16];
    person.root.position.add(this.way3([off[0], off[1] + Math.min(0, this.eye.y - own[1]), off[2] + this.eye.z - own[2]]));
    person.root.rotation.set(0, me.yaw + this.turned, 0);
    person.late = true;
    person.tick(dt);
    person.root.updateMatrixWorld(true);
    this.body.apply(dt);
    person.late = false;
    const k = damp(want.rate, dt);
    this.eye.lerp(want.eye, k); this.at.lerp(want.at, k); this.fov += (want.fov - this.fov) * k;
    const c = this.cur, s = this.sway, e = damp(6, dt);
    s.x += (c.x / innerWidth * 2 - 1 - s.x) * e; s.y += (c.y / innerHeight * 2 - 1 - s.y) * e;
    this.desk.step(dt);
    return this.over;
  }

  // ---- how the shift goes ----

  // one customer, car or patient after another. `one(i)` answers with how well it went, 0 to 1
  *shift(one, words = (i, n) => `${i + 1} of ${n}`) {
    const { score } = this;
    for (let i = 0; i < score.of; i++) {
      this.desk.round(words(i, score.of));
      const began = this.time, got = yield* one(i);
      const good = clamp(got?.good ?? got ?? 1, 0, 1), tip = got?.tip || 0;
      score.good += good; score.all++; score.tips += tip; score.rounds++;
      if (good < 0.75) score.wrong++;
      score.seconds = (score.seconds || 0) + this.time - began;
      this.desk.earned(this.pay());
      this.pass(this.job.minutes || 480 / score.of);
    }
  }
  // the clock moves on while he goes to the next
  pass(minutes) { let left = minutes; const stop = this.every((dt) => { const m = Math.min(left, minutes * dt / 1.6); left -= m; this.game.skip?.(m); if (left <= 0.001) stop(); }); }

  // half of the wage is for being there, the rest for how it was done
  pay() { const { score } = this, full = this.about.pay ?? this.job.pay ?? 100; return Math.round(full * (score.rounds / score.of) * (score.all ? 0.5 + 0.5 * score.good / score.all : 0)) + score.tips; }
  get grade() { const { score } = this; return score.all ? score.good / score.all : 0; }

  *#close() {
    if (this.job.quiet) return;
    const g = this.grade, { score } = this;
    this.sound.cash();
    this.desk.show(this.job.title, g > 0.92 ? 'A perfect shift' : g > 0.78 ? 'Good work' : g > 0.55 ? 'It will do' : 'A rough day', [
      [this.job.unit || 'Served', `${score.rounds}`], ['Done well', `${Math.round(g * 100)}%`], ...(score.tips ? [['Tips', `$${score.tips}`]] : []), ['Pay', `$${this.pay()}`]]);
    yield () => this.desk.card?.ok;
    this.desk.hide();
  }

  // ---- people on the other side ----

  // what someone else has taken with them
  give(thing) { this.things.delete(thing); if (this.hand.thing === thing) { this.hand.thing = null; this.free(); } return thing.item; }
  guest(name, at, yaw = 0) { const g = new Guest(this, name, at, yaw); this.guests.add(g); return g; }

  dispose() {
    const { camera } = this.game, { person } = this.me;
    for (const g of [...this.guests]) g.remove();
    for (const thing of [...this.things]) { if (this.hand.thing === thing) this.hand.thing = null; thing.item.dispose?.(); }
    for (const b of this.boards) b.dispose();
    for (const p of this.puffs || []) p.s.material.dispose();
    this.root.removeFromParent();
    this.whole();
    delete this.body.pole;
    this.body.empty();
    this.body.lean = this.body.auto = this.body.wantLean = this.body.wantNod = 0;
    person.bones.Head.scale.setScalar(this.about.first ? 0.001 : 1);
    camera.fov = this.saved.fov; camera.near = this.saved.near; camera.updateProjectionMatrix();
    this.desk.dispose();
  }
}

// a customer, a patient, a driver: walks up, speaks, hands things over, goes
export class Guest {
  constructor(bench, name, at, yaw) {
    this.bench = bench;
    this.person = bench.game.person(name);
    this.pos = bench.world3([at[0], 0, at[1]]);
    this.yaw = bench.heading(yaw);
    this.queue = [];
    bench.game.scene.add(this.person.root);
    this.person.root.position.copy(this.pos);
    this.person.root.rotation.set(0, this.yaw, 0);
    this.person.move?.(0);
  }
  // one thing after another; answers with a wait for it
  do(make) { const job = { make, over: false }; this.queue.push(job); return () => job.over; }
  go(x, z, yaw = null, pace = 1.25) { const at = this.bench.world3([x, 0, z]); return this.do(function* (a) { yield a.go(at.x, at.z, yaw == null ? null : a.who.bench.heading(yaw), pace); }); }
  say(words, seconds = 1.4 + words.length * 0.045) { return this.do(function* (a) { yield a.say(words, seconds); }); }
  // at once, whatever else is being done
  call(words, seconds = 1.2 + words.length * 0.045) { this.bench.desk.bubble(words, this, seconds); this.person.face?.talk?.(seconds); }
  head() { return this.person.bones.Head.getWorldPosition(V()); }

  step(dt) {
    const job = this.queue[0];
    if (job && !this.act) this.act = new Act(this, this.bench.world, job.make);
    if (this.act?.step(dt)) { this.act = null; job.over = true; this.queue.shift(); }
    const { person } = this;
    if (!this.act?.legs) { if (this.clip) person.play(this.clip, 0.3); else person.move(0); }
    person.root.position.copy(this.pos);
    if (this.high) person.root.position.y += this.high;
    person.root.rotation.set(0, this.yaw, 0);
    person.late = true;
    person.tick(dt);
    person.root.updateMatrixWorld(true);
    if (person.body?.awake) person.body.apply(dt); else person.face?.tick(dt);
    person.late = false;
    this.after?.(dt);
  }
  remove() { if (this.gone) return; this.gone = true; this.act?.stop(false); this.onGone?.(); this.person.body?.empty(); this.bench.guests.delete(this); this.bench.desk.forget(this); this.person.root.removeFromParent(); this.bench.game.done(this.person); }
}
