// The law, by hand: a snatched phone, a hand on the shoulder, the cuffs, the
// search, the walk to the car, and what the other officer writes down.
import * as THREE from 'three';
import { FLAT, POINT, turnOf } from './body.js';
import { Item } from './items.js';
import './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (r, dt) => 1 - Math.exp(-r * dt);
const boneAt = (who, name) => { const b = who.person.bones[name]; b.updateWorldMatrix(true, false); return b.getWorldPosition(V()); };
export const wrist = (who, side) => boneAt(who, `${side}_Hand`);

// a hand laid on someone: `on` is the middle of what it takes hold of, asked again
// every step; `fingers` and `palm` are given from the chest of the one reaching
export function grab(a, side, on, fingers, palm, { r = 0.034, seconds = 0.5, close = 0.9, arc = 0.03, elbow = null } = {}) {
  const hand = a.body.hands[side];
  let go = false;
  return () => {
    if (!go) {
      go = true;
      hand.wantFingers = FLAT.map((f) => f.map((x) => x + 0.12));
      hand.wantThumb = [0.3, 0.05];
      hand.send(() => {
        const f = a.body.way(...fingers), p = a.body.way(...palm), turn = turnOf(f, p);
        f.set(1, 0, 0).applyQuaternion(turn); p.set(0, 1, 0).applyQuaternion(turn);
        return { at: on().clone().addScaledVector(f, -0.076).addScaledVector(p, -(r + 0.014)), turn, pole: elbow ? a.body.way(...elbow) : a.body.pole(side) };
      }, seconds, arc, true);
    }
    if (hand.t > 0.8 && close) { hand.wantFingers = [[close, close, close * 0.6], [close, close, close * 0.6], [close, close, close * 0.6], [close, close, close * 0.6]]; hand.wantThumb = [0.8, 0.4]; }
    return hand.there;
  };
}

// ---- hands up, hands down ----

export const handsUp = (s, seconds = 0.6) => ['L', 'R'].map((side) => { const k = side === 'R' ? 1 : -1; s.fingers(side, 'flat'); return s.hold(side, [0.13, 0.34 * k, 0.3], [0.05, 0.08 * k, 1], [1, -0.15 * k, 0], seconds, [0, k, -0.7]); });
// one of them brought round to the small of the back
export const behind = (s, side, seconds = 0.8, out = 0) => { const k = side === 'R' ? 1 : -1; s.body.hands[side].wantFingers = [[0.3, 0.4, 0.25], [0.35, 0.45, 0.25], [0.4, 0.5, 0.3], [0.45, 0.5, 0.3]]; return s.hold(side, [-0.185 - out, 0.062 * k, -0.33], [-0.12, -0.45 * k, -0.85], [-1, 0.1 * k, 0.1], seconds, [-0.7, 0.75 * k, -0.1], 0); };

// shut round both wrists, with the chain between: goes with them until it is taken off
export function shackle(body) {
  if (body.cuffs) return body.cuffs;
  const { person } = body, rings = {}, chain = new Item('links');
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1.13, 1.1, 1.13);
  const cuffs = body.cuffs = {
    rings, chain,
    on(side) {
      const item = rings[side] = new Item('cuff'), fore = person.bones[`${side}_Forearm`], hand = person.bones[`${side}_Hand`];
      hand.updateWorldMatrix(true, false);
      const at = hand.getWorldPosition(V()), along = at.clone().sub(fore.getWorldPosition(V())).normalize();
      q.setFromUnitVectors(UP, along);
      const scale = V();
      fore.matrixWorld.decompose(V(), new THREE.Quaternion(), scale);
      m.compose(at.addScaledVector(along, -0.022), q, one).premultiply(fore.matrixWorld.clone().invert()).decompose(item.object.position, item.object.quaternion, item.object.scale);
      fore.add(item.object);
      if (rings.L && rings.R) person.bones.Pelvis.add(chain.object);
    },
    // the chain runs from one to the other, wherever they are
    tick() {
      if (!chain.object.parent) return;
      const a = rings.L.object.getWorldPosition(V()), b = rings.R.object.getWorldPosition(V()), long = a.distanceTo(b);
      const way = b.clone().sub(a).normalize(), gap = Math.max(0.012, long - 0.066);
      m.compose(a.add(b).multiplyScalar(0.5), q.setFromUnitVectors(V(0, 0, 1), way), V(1, 1, gap));
      chain.object.parent.updateWorldMatrix(true, false);
      m.premultiply(chain.object.parent.matrixWorld.clone().invert()).decompose(chain.object.position, chain.object.quaternion, chain.object.scale);
    },
    remove() { for (const item of [rings.L, rings.R, chain]) item?.dispose(); body.cuffs = null; },
  };
  return cuffs;
}

// ---- the arrest ----

// `a` is the officer, a few steps off and facing `suspect`. `carry`: what is found
// on them. `walk(a, s)`: what comes after, with a hand still on their arm
export function* arrest(a, { suspect, carry = 'phone', words = 'Police! Let me see your hands!', walk = null, click = null, chirp = null }) {
  const s = a.join(suspect), them = suspect;
  const toward = () => Math.atan2(them.pos.x - a.pos.x, them.pos.z - a.pos.z);
  a.look(them);
  s.look(a.who);
  // the free hand out, the other on the holster
  yield [a.turn(toward()), a.hold('L', [0.46, -0.08, -0.02], [0.35, 0, 1], [1, 0.05, -0.2], 0.35), a.hold('R', [0.0, 0.25, -0.42], [0.35, 0.05, -1], [0, -1, 0], 0.35, [-0.8, 0.6, 0]), a.say(words, 1.1)];
  a.fingers('L', 'flat');
  a.mark('hands');
  yield [s.turn(toward() + Math.PI), handsUp(s, 0.55)];
  yield 0.35;
  a.say('Turn around. Slowly.', 1);
  s.look(null);
  const back = toward();
  yield s.turn(back);
  yield 0.2;
  // in close, a little to the right of them
  const fx = Math.sin(back), fz = Math.cos(back);
  yield a.go(them.pos.x - fx * 0.56 - fz * -0.04, them.pos.z - fz * 0.56 + fx * -0.04, back, 1.25);
  a.say('Hands behind your back.', 1.1);
  // off the belt with them
  const cuffs = new Item('cuffs');
  yield a.hold('R', [-0.1, 0.2, -0.44], [0.1, -0.3, -1], [0.2, -1, 0], 0.4, [-0.9, 0.5, 0]);
  a.body.attach('R', cuffs, cuffs.grips.main);
  // the left wrist first: taken, brought down, and shut
  a.look(() => wrist(them, 'L'));
  yield [grab(a, 'L', () => wrist(them, 'L'), [0.75, 0.55, 0.35], [0.4, 0.2, -0.9], { seconds: 0.5 }), a.carry('R', [0.27, 0.12, -0.24], 0.5, { turn: 0.4 })];
  s.free('R', 0.01);
  const down = behind(s, 'L', 0.85);
  s.hold('R', [0.12, 0.3, 0.2], [0.05, 0.1, 1], [1, -0.15, 0], 0.4);
  yield down;
  yield [a.to('R', () => wrist(them, 'L').add(V(0, 0.07, 0)).addScaledVector(V(fx, 0, fz), -0.05), [0.8, -0.35, -0.4], [0.25, -0.75, 0.2], 0.4)];
  shackle(s.body).on('L');
  click?.(1);
  a.mark('cuff');
  yield 0.25;
  // then the other
  a.look(() => wrist(them, 'R'));
  yield grab(a, 'L', () => wrist(them, 'R'), [0.75, 0.35, 0.45], [0.4, 0.75, -0.5], { seconds: 0.5 });
  yield behind(s, 'R', 0.75);
  yield a.to('R', () => wrist(them, 'R').add(V(0, 0.07, 0)).addScaledVector(V(fx, 0, fz), -0.05), [0.8, -0.35, -0.4], [0.25, -0.75, 0.2], 0.35);
  shackle(s.body).on('R');
  a.body.hands.R.held = a.body.hands.R.grip = null;
  cuffs.dispose();
  click?.(2);
  a.mark('cuff');
  a.fingers('R', null);
  yield 0.3;
  yield* search(a, s, carry);
  // a hand on the arm from here on
  a.look(null);
  yield [grab(a, 'R', () => arm(them, 'R'), [0.8, -0.2, 0.25], [0.3, -0.9, 0], { r: 0.045, seconds: 0.45, close: 0.8 }), a.free('L', 0.4)];
  if (walk) yield* walk(a, s);
  a.body.rest(0.4);
}
const arm = (who, side) => boneAt(who, `${side}_UpperArm`).lerp(boneAt(who, `${side}_Forearm`), 0.72);

// down one side and the other, and into the pockets
function* search(a, s, carry) {
  const on = (ahead, right, up) => () => s.body.spot(ahead, right, up);
  a.say('Anything on you I should know about?', 1.8);
  a.look(on(0, 0, -0.4));
  for (const [ahead, right, up, long] of [[0.02, 0.17, -0.06, 0.45], [0.05, 0.165, -0.22, 0.32], [0.07, 0.16, -0.36, 0.32], [0.02, 0.185, -0.5, 0.35], [0.0, 0.18, -0.66, 0.4]]) {
    yield [1, -1].map((k) => grab(a, k > 0 ? 'R' : 'L', on(ahead, right * k, up), [0.92, 0, -0.25 + up * 0.3], [0.05, -k, 0], { r: 0.004, seconds: long, close: 0.16, arc: 0 }));
    yield 0.12;
  }
  if (carry) {
    a.free('L', 0.5);
    yield grab(a, 'R', on(0.03, 0.175, -0.52), [0.45, -0.12, -0.9], [0, -1, 0], { r: 0.0, seconds: 0.35, close: 0.25, arc: 0 });
    yield 0.25;
    const item = new Item(carry);
    a.body.attach('R', item, item.grips.main);
    a.look(item.object);
    yield a.carry('R', [0.3, 0.17, -0.1], 0.55, { turn: 0.15, tilt: 0.8 });
    yield [a.say('And whose is this?', 1.2), 0.9];
    s.look(null);
    s.say('… Found it.', 0.8);
    yield a.hold('R', [0.02, 0.2, -0.4], [0.2, -0.1, -1], [0, -1, 0.1], 0.5, [-0.8, 0.6, 0]);
    a.body.hands.R.held = a.body.hands.R.grip = null;
    item.dispose();
    a.fingers('R', null);
  }
  a.mark('searched');
}

// along a line of places, the one behind keeping hold of the one in front
export function* escort(a, s, path, pace = 1.12) {
  let speed = 0;
  const follow = (dt) => {
    const { pos, who } = s, yaw = who.yaw, x = pos.x - Math.sin(yaw) * 0.42 - Math.cos(yaw) * 0.34, z = pos.z - Math.cos(yaw) * 0.42 + Math.sin(yaw) * 0.34;
    const dx = x - a.pos.x, dz = z - a.pos.z, k = damp(9, dt);
    a.pos.x += dx * k; a.pos.z += dz * k;
    if (a.world.floor) a.pos.y += (a.world.floor(a.pos.x, a.pos.z) - a.pos.y) * damp(18, dt);
    a.who.yaw += wrap(yaw - a.who.yaw) * damp(7, dt);
    speed += (Math.hypot(dx, dz) * k / Math.max(dt, 1e-4) - speed) * damp(8, dt);
    a.legs = true;
    a.person.move(speed < 0.12 ? 0 : Math.min(speed, 1.8));
    return true;
  };
  for (const [x, z] of path) { const go = s.go(x, z, null, pace); yield (dt) => { const there = dt > 0 && go(dt); if (dt > 0) follow(dt); return there; }; }
  let t = 0;
  yield (dt) => { t += dt; if (dt > 0) { s.person.move(0); follow(dt); } return t > 0.35; };
}

// ---- what happened, sir ----

const ASKED = ['Tell me what happened.', 'What did they look like?', 'Which way did they go?', 'And your number, in case we need it?'];
const TOLD = ['I was just walking. They took it right out of my hand.', 'I only saw them from behind. It was so fast.', 'Straight down the block. You got them, right?', 'It’s, uh, on the phone you’re holding.'];
export function* statement(a, { victim, lines = 3 }) {
  const b = a.join(victim), to = Math.atan2(victim.pos.x - a.pos.x, victim.pos.z - a.pos.z);
  yield [a.turn(to), b.turn(to + Math.PI)];
  a.look(victim);
  b.look(a.who);
  const pad = new Item('notebook'), pen = new Item('pen');
  yield a.hold('L', [0.02, -0.2, -0.36], [0.3, 0, -1], [0, 1, 0], 0.45);
  a.body.attach('L', pad, pad.grips.main);
  yield [a.carry('L', [0.35, -0.05, -0.12], 0.55, { turn: -0.25, tilt: 0.55 }), a.hold('R', [0.12, 0.09, -0.06], [0.1, -0.7, 0.4], [-1, -0.2, 0], 0.5)];
  a.body.attach('R', pen, pen.grips.main);
  // the point goes along the lines of the page
  let t = 0, line = 0, busy = false;
  const page = () => { const o = pad.object; o.updateWorldMatrix(true, false); return clean(o.matrixWorld); };
  const nib = () => { const k = busy ? (t * 0.28) % 1 : 0.3, x = -0.026 + k * 0.05, z = 0.004 + line * 0.011; return page().multiply(new THREE.Matrix4().compose(V(x, 0.0035 + (busy ? Math.abs(Math.sin(t * 17)) * 0.0011 : 0.014), z + (busy ? Math.sin(t * 23) * 0.0016 : 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, -0.55)), V(1, 1, 1))); };
  // where the page is has to be known before the pen can be put to it
  a.body.hands.R.follows = true;
  yield a.step1(() => a.body.hands.R.send(a.body.onto('R', pen.grips.main, nib), 0.5, 0.02), 0.55);
  for (let i = 0; i < lines; i++) {
    a.look(victim);
    yield a.say(ASKED[i % 4]);
    yield 0.25;
    const say = b.say(TOLD[i % 4]);
    let on = 0;
    yield (dt) => {
      on += dt; t += dt;
      if (!busy && on > 0.7) { busy = true; a.look(pad.object); }
      return say(dt);
    };
    let more = 0;
    yield (dt) => { more += dt; t += dt; return more > 0.8; };
    busy = false;
    line++;
  }
  a.look(victim);
  yield a.say('We’ll be in touch.', 1);
  a.body.hands.R.follows = false;
  yield a.hold('R', [0.12, 0.12, -0.1], [0.1, -0.5, 0.6], [-0.4, -0.9, 0], 0.4);
  for (const side of ['R', 'L']) { const hand = a.body.hands[side]; if (side === 'L') yield a.hold('L', [0.02, -0.2, -0.36], [0.3, 0, -1], [0, 1, 0], 0.45); hand.held?.dispose(); hand.held = hand.grip = null; hand.wantFingers = hand.wantThumb = null; }
  b.look(null);
  a.body.rest(0.4);
}

// ---- how it began ----

// walking along with their eyes on it
export function* texting(a, phone) {
  a.body.attach('R', phone, phone.grips.main);
  a.look(phone.object);
  yield a.carry('R', [0.3, 0.06, -0.1], 0.4, { turn: 0.1, tilt: 0.75 });
  for (;;) { yield 1.5 + Math.random() * 3; a.look(null); yield 0.5 + Math.random(); a.look(phone.object); }
}

// out of their hand and away with it
export function* snatch(a, phone) {
  yield a.take('R', phone, { grip: 'give', seconds: 0.28, arc: 0 });
  a.look(null);
  yield a.carry('R', [0.12, 0.16, -0.24], 0.35);
}

export function* pocketed(a, item) {
  yield a.hold('R', [0.03, 0.2, -0.42], [0.2, -0.1, -1], [0, -1, 0.1], 0.35, [-0.8, 0.6, 0]);
  a.body.hands.R.held = a.body.hands.R.grip = null;
  item.dispose();
  a.fingers('R', null);
}

export function* robbed(a, at, words = 'Hey! My phone! Stop them!') {
  const spin = a.turn(Math.atan2(at().x - a.pos.x, at().z - a.pos.z));
  a.look(at);
  yield [spin, a.say(words, 1.6), 0.25];
  a.fingers('R', 'point');
  const k = () => a.body.way(0, 0, 1);
  yield a.to('R', () => { const p = at().clone().setY(a.pos.y + 1.38), o = a.body.spot(0.05, 0.18, 0); return o.addScaledVector(p.sub(o).setY(0).normalize(), 0.56); }, [1, 0, 0.02], [0, -0.4, -1], 0.4, 0.02);
  void k;
  yield 1.4;
  yield a.say('Somebody call the police!', 1.4);
  a.fingers('R', null);
  // both hands to the head
  yield ['L', 'R'].map((side) => { const s = side === 'R' ? 1 : -1; return a.hold(side, [0.03, 0.13 * s, 0.3], [-0.5, -0.5 * s, 0.6], [-0.2, -s, 0], 0.6, [0.3, s, -0.1]); });
  yield 1.6;
  yield a.rest(0.6);
}

// given back what was theirs
export function* handback(a, victim, kind = 'phone') {
  const b = a.join(victim), item = new Item(kind), half = victim.pos.clone().add(a.pos).multiplyScalar(0.5).setY(a.pos.y + 1.12);
  yield a.hold('R', [0.02, 0.2, -0.4], [0.2, -0.1, -1], [0, -1, 0.1], 0.45, [-0.8, 0.6, 0]);
  a.body.attach('R', item, item.grips.give);
  a.look(victim); b.look(item.object);
  a.say('I believe this is yours.', 1.2);
  yield a.offer('R', half, 0.6, a.body.facing);
  yield b.take('R', item, { grip: 'main', seconds: 0.5 });
  b.body.face.wantSmile = 0.7;
  b.look(a.who);
  yield [b.carry('R', [0.28, 0.1, -0.12], 0.5, { turn: 0.1, tilt: 0.7 }), a.free('R', 0.5), b.say('Oh, thank you. Thank you so much.', 1.5)];
  yield 0.5;
  yield b.hold('R', [0.03, 0.2, -0.42], [0.2, -0.1, -1], [0, -1, 0.1], 0.5, [-0.8, 0.6, 0]);
  b.body.hands.R.held = b.body.hands.R.grip = null;
  item.dispose();
  b.fingers('R', null);
  b.body.face.wantSmile = 0;
  b.look(null);
  yield 0.2;
}

// somebody has to have it on video
export function* filming(a, at, seconds = 8) {
  const phone = new Item('phone'), p = at();
  yield a.turn(Math.atan2(p.x - a.pos.x, p.z - a.pos.z));
  yield a.hold('R', [0.03, 0.2, -0.42], [0.2, -0.1, -1], [0, -1, 0.1], 0.4, [-0.8, 0.6, 0]);
  a.body.attach('R', phone, phone.grips.main);
  a.look(phone.object);
  yield a.carry('R', [0.36, 0.05, 0.12], 0.7, { turn: 0.05, tilt: 1.35 });
  let t = 0;
  yield (dt) => (t += dt) > seconds;
  a.look(null);
  yield a.hold('R', [0.03, 0.2, -0.42], [0.2, -0.1, -1], [0, -1, 0.1], 0.6, [-0.8, 0.6, 0]);
  a.body.hands.R.held = a.body.hands.R.grip = null;
  phone.dispose();
  a.fingers('R', null);
}

function clean(m) { const p = V(), q = new THREE.Quaternion(); m.decompose(p, q, V()); return new THREE.Matrix4().compose(p, q, V(1, 1, 1)); }
void POINT;

export const ACTS = {
  arrest: { name: 'Arrest', items: ['phone'], others: ['male_adult_04'], stand: [[0, -2.6, 0], [0, 0, 0.3]], play: function* (a, how) { yield* arrest(a, { suspect: how.others[0], walk: (o, s) => escort(o, s, [[0.3, 1.5], [1.6, 2.2]]) }); } },
  statement: { name: 'Take a statement', items: ['notebook'], others: ['female_adult_01'], stand: [[0, 0, 0], [0, 1.05, Math.PI]], play: function* (a, how) { yield* statement(a, { victim: how.others[0], lines: 2 }); yield* handback(a, how.others[0]); } },
  film: { name: 'Film it', items: ['phone'], play: function* (a) { yield* filming(a, () => V(0, 1.2, 5), 3); } },
  snatch: { name: 'Snatch a phone', items: ['phone'], others: ['female_adult_01'], stand: [[-0.5, -0.2, 0.7], [0, 0.5, 0]], play: function* (a, how) {
    const phone = new Item('phone'), b = a.join(how.others[0]), run = texting(b, phone);
    yield run.next().value; yield* snatch(a, phone); b.over = false;
    yield robbed(b, () => a.pos.clone().add(V(0, 1.4, 0)));
  } },
};
