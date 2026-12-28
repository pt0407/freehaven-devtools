// The acts. Each is written once and used by the player, by the crowd and in
// the studio. `a` is the one doing it.
import * as THREE from 'three';
import { Item, KINDS } from './items.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// where things are carried between bites: [ahead, to the right, up] from the chest
const AT = {
  hotdog: { at: [0.29, 0.05, -0.13], turn: -1.0, tilt: 0.2 }, burger: { at: [0.29, 0.0, -0.13], turn: 0, tilt: 0.15 }, pizza: { at: [0.3, 0.1, -0.13], turn: -0.9, tilt: 0.1 },
  sandwich: { at: [0.29, 0.05, -0.13], turn: -0.9, tilt: 0.25 }, doughnut: { at: [0.27, 0.1, -0.13], turn: 0, tilt: 0.3 }, taco: { at: [0.29, 0.05, -0.13], turn: -0.95, tilt: 0.2 }, wrap: { at: [0.29, 0.05, -0.13], turn: -0.95, tilt: 0.2 }, energy: { at: [0.27, 0.14, -0.28], turn: 0, tilt: 0 }, apple: { at: [0.26, 0.14, -0.17], turn: 0, tilt: 0 },
  coffee: { at: [0.27, 0.14, -0.27], turn: 0, tilt: 0 }, delicup: { at: [0.27, 0.14, -0.26], turn: 0, tilt: 0 }, soda: { at: [0.27, 0.14, -0.27], turn: 0, tilt: 0 }, wrapper: { at: [0.24, 0.2, -0.3], turn: 0, tilt: 0 },
};
const placeFor = (item) => AT[item.kind] || { at: [0.28, 0.12, -0.2], turn: 0, tilt: 0 };

// ready at the chest, in both hands if it takes both
export function* ready(a, side = 'R', seconds = 0.5) {
  const item = a.body.hands[side].held;
  if (!item) return;
  const p = placeFor(item), s = side === 'R' ? 1 : -1, moves = [a.carry(side, [p.at[0], p.at[1] * s, p.at[2]], seconds, { turn: p.turn * s, tilt: p.tilt })];
  if (item.spec.both) moves.push(second(a, side, item, seconds));
  yield moves;
}

// the other hand on the same thing, wherever that goes
function second(a, side, item, seconds) {
  const other = side === 'R' ? 'L' : 'R', hand = a.body.hands[other];
  let on = false;
  return () => {
    if (!on) {
      on = true;
      a.body.shape(other, item, item.grips.other);
      hand.send(a.body.onto(other, item.grips.other, () => { const p = V(), q = new THREE.Quaternion(); item.object.updateWorldMatrix(true, false); item.object.matrixWorld.decompose(p, q, V()); return new THREE.Matrix4().compose(p, q, V(1, 1, 1)); }), seconds, 0.02);
    }
    return hand.there;
  };
}

// one bite: up, open, in, shut, away, and chew
export function* bite(a, side = 'R', { chew = 2.2, taste = null } = {}) {
  const { body, world } = a, item = body.hands[side].held, face = body.face;
  if (!item?.spec.eat || item.done) return false;
  const deep = item.spec.chunk[2], other = item.spec.both ? (side === 'R' ? 'L' : 'R') : null;
  face.chew(false);
  a.look(item.object);
  // the head comes down to meet it
  body.wantNod = 0.2;
  body.wantLean = 0.07;
  const up = a.toMouth(side, { seconds: 0.55, deep: -0.035, other });
  let opened = false;
  yield [up, () => { if (!opened && body.hands[side].t > 0.5) { opened = true; face.open(1); body.gaze = null; } return opened; }];
  // in between the teeth
  const from = -0.035;
  let t = 0;
  yield (dt) => { t += dt / 0.17; up.how.deep = from + (deep - from) * Math.min(1, t); return t >= 1; };
  face.open(0.12);
  yield 0.09;
  const lips = face.mouth();
  item.bite(lips.at, lips.ahead);
  world.bitten?.(lips, item, a.who);
  a.mark('bite');
  taste?.(item);
  face.wantJaw = 0;
  face.seal = 0.7;
  // and away, with a little pull to it
  t = 0;
  body.wantNod = 0.03;
  yield (dt) => { t += dt / 0.22; up.how.deep = deep - 0.075 * Math.min(1, t) * Math.min(1, t); return t >= 1; };
  body.wantNod = 0;
  body.wantLean = 0;
  face.chew(true);
  if (item.done) { yield* finished(a, side, item); yield Math.max(0, chew - 0.6); } else yield [ready(a, side, 0.5), chew];
  face.chew(false);
  // and down it goes
  face.seal = 1;
  body.wantNod = 0.07;
  yield 0.16;
  body.wantNod = 0;
  face.seal = 0;
  yield 0.2;
  return true;
}

// the last of it went in: a wrapper to be rid of, or nothing at all
function* finished(a, side, item) {
  const paper = !!item.paper;
  if (item.spec.both) a.free(side === 'R' ? 'L' : 'R', 0.4)(0);
  const { body } = a, hand = body.hands[side];
  item.object.visible = false;
  hand.held = hand.grip = null;
  item.dispose();
  if (paper) {
    // crushed into a ball
    const ball = new Item('wrapper');
    body.attach(side, ball, ball.grips.main);
    ball.object.scale.multiplyScalar(1);
    yield ready(a, side, 0.45);
  } else yield a.free(side, 0.5);
}

export function* sip(a, side = 'R', { taste = null, long = 0.8 } = {}) {
  const { body } = a, item = body.hands[side].held, face = body.face;
  if (!item?.spec.drink || item.done) return false;
  const [low, high] = item.spec.mouth.tip;
  let tip = 0;
  a.look(item.object);
  const up = a.toMouth(side, { seconds: 0.65, tip: () => tip, deep: -0.002 });
  let opened = false;
  yield [up, () => { if (!opened && body.hands[side].t > 0.6) { opened = true; face.open(0.16); body.gaze = null; } return opened; }];
  // the emptier it is the further it goes back, and the head with it
  const want = low + (high - low) * item.share;
  body.wantNod = -0.12 - item.share * 0.22;
  let t = 0;
  yield (dt) => { t += dt; tip = want * Math.min(1, t / 0.35); return t > 0.35 + long; };
  item.sip();
  a.mark('sip');
  taste?.(item);
  t = 0;
  body.wantNod = 0;
  yield (dt) => { t += dt; tip = want * Math.max(0, 1 - t / 0.25); return t > 0.25; };
  face.open(0);
  face.seal = 1;
  yield [ready(a, side, 0.6), 0.5];
  body.wantNod = 0.05;
  yield 0.14;
  body.wantNod = 0;
  face.seal = 0;
  return true;
}

export const consume = (a, side = 'R', how) => (a.body.hands[side].held?.spec.drink ? sip(a, side, how) : bite(a, side, how));

// the lot, stood where they are
export function* finish(a, item, side = 'R') {
  a.body.attach(side, item, item.grips.main);
  yield ready(a, side, 0.01);
  yield 0.4;
  while (!item.done) { yield* consume(a, side); yield 0.25; }
  yield 0.6;
}

// ---- buying it ----

// out of a pocket: the hand goes down to the hip, in, and comes up with it
export function* pocket(a, side, item) {
  const s = side === 'R' ? 1 : -1;
  a.fingers(side, 'flat');
  yield a.hold(side, [0.03, 0.215 * s, -0.43], [0.12, 0.02 * s, -1], [0.1, -1 * s, 0], 0.42, [-0.7, 0.5 * s, 0.2]);
  yield a.hold(side, [0.02, 0.2 * s, -0.49], [0.12, 0.02 * s, -1], [0.1, -1 * s, 0], 0.16, [-0.7, 0.5 * s, 0.2]);
  yield 0.18;
  if (item) a.body.attach(side, item, item.grips.main);
  return item;
}

// and back into one, for good
export function* stow(a, side) {
  const s = side === 'R' ? 1 : -1;
  yield a.hold(side, [0.03, 0.215 * s, -0.42], [0.12, 0.02 * s, -1], [0.1, -1 * s, 0], 0.45, [-0.7, 0.5 * s, 0.2]);
  const hand = a.body.hands[side];
  hand.held?.dispose();
  hand.held = hand.grip = null;
  yield a.free(side, 0.4);
}

// the way it is made up, by the one who sells it: it ends in their left hand
const MAKING = {
  // out of the warm tray, a bun round it, and mustard from end to end
  hotdog: function* (b, item) {
    yield b.hold('L', [0.42, -0.1, -0.4], [0.75, 0.15, -0.65], [-0.4, 0.2, -0.9], 0.5);
    yield 0.35;
    b.body.attach('L', item, item.grips.give);
    b.look(item.object);
    const sauce = new Item('sauce');
    yield [b.carry('L', [0.33, -0.06, -0.24], 0.5, { turn: Math.PI / 2 }), b.hold('R', [0.42, 0.24, -0.36], [0.9, 0, -0.4], [0, -1, 0], 0.5)];
    b.body.attach('R', sauce, sauce.grips.main);
    // upside down, and along it
    let t = 0;
    const over = () => { const at = b.body.spot(0.33, -0.05 + Math.sin(t * 3.4) * 0.062, -0.015); return b.body.onto('R', sauce.grips.main, new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, b.body.facing, 0, 'YXZ')), V(1, 1, 1)))(); };
    b.body.hands.R.send(over, 0.5, 0.05);
    yield 0.5;
    yield (dt) => { t += dt; return t > 1.9; };
    yield b.hold('R', [0.42, 0.24, -0.36], [0.9, 0, -0.4], [0, -1, 0], 0.45);
    sauce.dispose(); b.body.hands.R.held = b.body.hands.R.grip = null;
    yield b.free('R', 0.35);
  },
  // from the machine or the shelf behind
  behind: function* (b, item, how) {
    const was = b.who.yaw;
    b.look(null);
    yield b.turn(was + Math.PI * 0.94);
    b.look(b.body.spot(0.5, 0, -0.25));
    yield [b.hold('R', [0.44, 0.12, -0.2], [0.9, 0, 0.1], [0, -1, 0], 0.5), b.hold('L', [0.4, -0.13, -0.22], [0.9, 0.2, -0.1], [0, 1, 0], 0.55)];
    // both hands busy with it
    let t = 0;
    const long = how.long || 1.8;
    b.body.hands.R.send(() => { const g = b.body.pose('R', 0.42 + Math.sin(t * 5.2) * 0.02, 0.1 + Math.cos(t * 4.1) * 0.025, -0.21 + Math.sin(t * 6.3) * 0.012, [0.85, -0.25, -0.35], [-0.2, -0.75, -0.6])(); return g; }, 0.2, 0);
    yield (dt) => { t += dt; return t > long; };
    b.body.attach('L', item, item.grips.give);
    yield [b.carry('L', [0.3, -0.08, -0.24], 0.45), b.free('R', 0.4)];
    b.look(null);
    yield b.turn(was);
  },
};

// `a` buys something of `b`, over a counter or a cart. How it is said, what it
// costs, `paid()` once the money is across: false if he has not got it
export function* serve(a, { server, kind, cost = 4, what = null, ask = 'One of those, please.', price = null, stand = null, make = null, paid = null, long = 1.8, high = 1.16 }) {
  const b = a.join(server), me = a.who, name = KINDS[kind].name;
  // face to face
  const to = Math.atan2(server.pos.x - (stand?.x ?? me.pos.x), server.pos.z - (stand?.z ?? me.pos.z));
  if (stand) yield a.go(stand.x, stand.z, to); else yield a.turn(to);
  a.look(server);
  b.look(me);
  b.body.face.wantSmile = 0.5;
  yield [b.turn(to + Math.PI), a.say(ask)];
  yield 0.15;
  yield b.say(price || `$${cost}.`, 1);
  // between the two of them, nearer whoever has the shorter way to go
  const gap = Math.hypot(server.pos.x - me.pos.x, server.pos.z - me.pos.z), mid = (k) => V(server.pos.x + (me.pos.x - server.pos.x) * k, me.pos.y + high, server.pos.z + (me.pos.z - server.pos.z) * k);
  const half = Math.min(0.6, Math.max(0.4, 0.5 - (gap - 1.3) * 0.08));
  // money, out of the pocket and into the hand held out for it
  const cash = new Item('cash');
  a.look(null);
  yield* pocket(a, 'R', cash);
  a.look(server);
  yield a.offer('R', mid(half), 0.55, a.body.facing + Math.PI / 2);
  if (paid && paid() === false) {
    yield a.say('… left it at home. Sorry.');
    yield* stow(a, 'R');
    return null;
  }
  yield b.take('L', cash, { grip: 'give', seconds: 0.5 });
  yield [b.hold('L', [0.3, -0.16, -0.42], [0.6, 0.1, -0.75], [-0.5, 0.2, -0.8], 0.45), a.free('R', 0.5)];
  cash.dispose(); b.body.hands.L.held = b.body.hands.L.grip = null;
  // made up while he watches
  const item = new Item(kind);
  item.name = what;
  yield* (make || MAKING[kind] || MAKING.behind)(b, item, { long });
  b.look(me);
  a.look(item.object);
  yield b.offer('L', mid(half).add(V(0, 0.02, 0)), 0.6);
  b.say('There you go.', 0.9);
  yield a.take('R', item, { grip: 'main', seconds: 0.55 });
  a.look(server);
  yield [ready(a, 'R', 0.6), b.free('L', 0.5), a.say('Thanks.', 0.6)];
  b.body.face.wantSmile = 0;
  a.look(null);
  b.finish();
  return item;
}

// going along with something in hand, a mouthful now and then
export function* along(a, item, taken = 0) {
  item.taken = taken;
  a.body.attach('R', item, item.grips.main);
  yield ready(a, 'R', 0.3);
  yield 0.5 + Math.random() * 3;
  while (!item.done) { yield* consume(a, 'R', { chew: 1.8 + Math.random() * 1.4 }); yield (item.spec.drink ? 4 : 1) + Math.random() * 5; }
  if (a.body.hands.R.held) yield* stow(a, 'R');
}

// what the studio can play
export const ACTS = {
  eat: { name: 'Eat it all', items: ['hotdog', 'burger', 'pizza', 'sandwich', 'wrap', 'taco', 'doughnut', 'apple'], play: function* (a, how) { yield* finish(a, new Item(how.item)); } },
  drink: { name: 'Drink it all', items: ['coffee', 'delicup', 'soda', 'energy'], play: function* (a, how) { yield* finish(a, new Item(how.item)); } },
  buy: { name: 'Buy it', items: ['hotdog', 'coffee', 'pizza', 'taco', 'wrap', 'burger', 'soda', 'sandwich'], others: ['delivery_male_01'], stand: [[0, -0.78, 0], [0, 0.78, Math.PI]],
    set(scene) { const counter = new THREE.Mesh(new THREE.BoxGeometry(2, 1.02, 0.55), new THREE.MeshStandardMaterial({ color: 0x8b8f94, roughness: 0.4 })); counter.position.y = 0.51; counter.castShadow = counter.receiveShadow = true; counter.userData.prop = true; scene.add(counter); },
    play: function* (a, how) { const item = yield* serve(a, { server: how.others[0], kind: how.item, cost: 4 }); yield 0.4; yield* consume(a); yield 0.5; } },
};
