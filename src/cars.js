// Cars: the generated models, how they drive and move on their springs, lane
// traffic, parked cars, and what happens when they hit things.
import * as THREE from 'three';
import { back } from './nav.js';
import { Drivers } from './drivers.js';
import { AROUND, CarWorks, FLEET, HIRE, MODELS, swingDoor } from './cargen/index.js';
import { loadCatalog } from './cargen/editor.js';
import { GROW } from './scale.js';
import { NIGHT } from './world.js';
import { CASTERS } from './shadows.js';
import { abroad } from './day.js';
import { Chassis, fit } from './drive/chassis.js';
import { clamp, damp, lerp, pick, wrap } from './util.js';

// every kind that can be on the street, and how it goes
export const KINDS = Object.fromEntries([...Object.keys(MODELS).filter((k) => !MODELS[k].cabOnly), ...Object.keys(FLEET)].map((kind) => (
  [kind, { ...MODELS[FLEET[kind]?.model || kind].drive, ...FLEET[kind]?.drive }])));

// How each kind drives, beyond its figures. turn: how fast the nose answers the
// wheel; wheel: how fast the wheel goes over; side: cornering it can hold; hold:
// how fast a slide dies; pull: how long it keeps accelerating; lean: body roll;
// tail: how readily the back steps out; note: how high the engine sings.
export const FEEL = {
  'supercar': { turn: 15, wheel: 6.5, side: 16, hold: 11, pull: 3, lean: 0.35, tail: 0.8, note: 1.38 },
  'grand tourer': { turn: 11, wheel: 5.5, side: 14, hold: 9.5, pull: 2.6, lean: 0.55, tail: 1, note: 1.15 },
  'muscle car': { turn: 8, wheel: 5, side: 11.5, hold: 5.5, pull: 2.2, lean: 0.95, tail: 1.6, note: 0.74 },
  'executive saloon': { turn: 9, wheel: 4.8, side: 12.5, hold: 9.5, pull: 2.4, lean: 0.75, tail: 0.6, note: 1 },
  'full-size saloon': { turn: 7, wheel: 4.2, side: 10.5, hold: 7, pull: 2, lean: 1.25, tail: 1.1, note: 0.86 },
  'saloon': { turn: 8.5, wheel: 5, side: 11, hold: 8.5, pull: 1.9, lean: 1, tail: 0.5, note: 1.05 },
  'electric saloon': { turn: 12, wheel: 5.5, side: 13.5, hold: 11, pull: 1.6, lean: 0.6, tail: 0.6, note: 1.7 },
  'hatchback': { turn: 12, wheel: 6.5, side: 12, hold: 9, pull: 1.7, lean: 0.9, tail: 0.7, note: 1.22 },
  'compact SUV': { turn: 7, wheel: 4.5, side: 10, hold: 7.5, pull: 1.7, lean: 1.45, tail: 0.6, note: 1.02 },
  'family SUV': { turn: 6, wheel: 4, side: 9.5, hold: 7, pull: 1.7, lean: 1.55, tail: 0.6, note: 0.92 },
  'off-roader': { turn: 5, wheel: 3.6, side: 8.5, hold: 6, pull: 1.5, lean: 1.9, tail: 0.8, note: 0.82 },
  'people carrier': { turn: 5.5, wheel: 3.8, side: 8.5, hold: 7, pull: 1.5, lean: 1.7, tail: 0.5, note: 0.9 },
  'pickup': { turn: 5, wheel: 3.5, side: 8.5, hold: 4.8, pull: 1.4, lean: 1.8, tail: 1.4, note: 0.68 },
  'delivery van': { turn: 4, wheel: 3.2, side: 7.5, hold: 5, pull: 1.3, lean: 2.1, tail: 0.7, note: 0.7 },
  'sports car': { turn: 14, wheel: 6.2, side: 15.2, hold: 10.5, pull: 2.8, lean: 0.42, tail: 0.95, note: 1.3 },
  'roadster': { turn: 14.5, wheel: 7, side: 13.5, hold: 8, pull: 1.9, lean: 0.85, tail: 1.25, note: 1.3 },
  'electric hypercar': { turn: 15, wheel: 6.3, side: 15.8, hold: 12, pull: 1.8, lean: 0.35, tail: 0.6, note: 1.85 },
  'classic muscle': { turn: 5.5, wheel: 4, side: 9.2, hold: 4.4, pull: 2, lean: 1.6, tail: 1.9, note: 0.64 },
  'classic cruiser': { turn: 4.2, wheel: 3.2, side: 7.8, hold: 5.2, pull: 1.5, lean: 2, tail: 0.9, note: 0.66 },
  'luxury saloon': { turn: 7, wheel: 4.2, side: 11, hold: 9, pull: 2.2, lean: 0.95, tail: 0.4, note: 0.78 },
  'luxury SUV': { turn: 6.8, wheel: 4.3, side: 10.5, hold: 8, pull: 1.9, lean: 1.2, tail: 0.5, note: 0.86 },
  'estate': { turn: 9, wheel: 5, side: 12, hold: 9.4, pull: 1.9, lean: 0.85, tail: 0.5, note: 0.98 },
  'city car': { turn: 13, wheel: 7, side: 10.8, hold: 8.2, pull: 1.4, lean: 1.3, tail: 0.6, note: 1.34 },
  'electric SUV': { turn: 9, wheel: 4.8, side: 12, hold: 10, pull: 1.6, lean: 0.85, tail: 0.5, note: 1.7 },
  'classic saloon': { turn: 4.8, wheel: 3.4, side: 8, hold: 5.4, pull: 1.5, lean: 1.9, tail: 0.8, note: 0.7 },
  'robotaxi': { turn: 9, wheel: 5, side: 11, hold: 10, pull: 1.4, lean: 0.8, tail: 0.3, note: 1.8 },
  'city bus': { turn: 2.6, wheel: 2.4, side: 6, hold: 6, pull: 1.2, lean: 1.6, tail: 0.3, note: 0.52 },
};
const PLAIN = FEEL.saloon;
const INPUT = { steer: 0, throttle: 0, hand: false, brake: 0 };
const PLAINLY = { power: 1, top: 1, side: 1, brake: 1, grip: 1, turn: 1, lean: 1 };

// how often each is met: a lot of cabs, this being New York
const TRAFFIC = [...Object.keys(MODELS).filter((k) => MODELS[k].weight).map((k) => [k, MODELS[k].weight]), ...HIRE.map((k) => [k, FLEET[k].cab]), ['ambulance', 0.6], ['icecream', 0.5]];
// and away from it hardly a cab; the further out, the more pickups
const OUT = [['downtown', {}, 1], ['town', { transit: 0.4, pickup: 2.2, 'family SUV': 1.6, 'delivery van': 1.2 }], ['country', { transit: 0, pickup: 5, 'off-roader': 2.4, 'family SUV': 1.6, supercar: 0.15, 'grand tourer': 0.3, 'sports car': 0.3, 'electric hypercar': 0.1, 'luxury saloon': 0.2, 'city car': 0.4, 'classic muscle': 2, icecream: 0 }]];
const MIXES = Object.fromEntries(OUT.map(([place, more, hire]) => [place, TRAFFIC.map(([k, w]) => [k, FLEET[k]?.cab ? FLEET[k].out * hire : w * (more[k] ?? more[MODELS[k]?.class] ?? 1)])]));
const mixAt = (x, z) => { const out = abroad.at?.(x, z); return !out ? TRAFFIC : MIXES[out.feet > 0.4 ? 'downtown' : out.feet > 0.02 ? 'town' : 'country']; };
function draw(list) {
  let at = Math.random() * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, w] of list) if ((at -= w) <= 0) return kind;
  return list[0][0];
}

export class Garage {
  async load(progress) {
    this.works = new CarWorks(await loadCatalog(), { lite: true });
    // shadows are cast by the plain far-off shape, not by every bolt
    this.caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    for (const kind of Object.keys(KINDS)) {
      this.works.template(FLEET[kind]?.model || kind, FLEET[kind]?.livery || null);
      progress?.();
      await new Promise((done) => setTimeout(done));     // let the screen show it
    }
  }

  // `how` is left out for a factory car, or is a set of editor options
  make(kind, how) {
    const rig = this.works.assemble(kind, how);
    rig.near.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    const caster = new THREE.Mesh(rig.t.far.paint, this.caster);
    caster.castShadow = true;
    caster.userData.shadow = true;
    caster.layers.set(CASTERS);        // the sun sees it and the player does not
    rig.near.add(caster);
    return new Car(kind, rig, this.works);
  }
}

// the way the steering column points, for the wheel to turn about
const COLUMN = new THREE.Vector3(0, Math.sin(0.35), Math.cos(0.35));

export class Car {
  constructor(kind, rig, works) {
    const t = rig.t;
    Object.assign(this, { kind, rig, works, mesh: rig.group, halfW: t.halfW, halfL: t.halfL, height: t.height, spec: KINDS[kind] });
    const model = MODELS[FLEET[kind]?.model || kind];
    this.feel = FEEL[model.class] || (this.spec.mass > 2.2 ? FEEL['delivery van'] : PLAIN);
    // a squad car is a full-size saloon that has been worked on
    if (kind === 'police' || kind === 'patrol') this.feel = { ...this.feel, turn: 10, side: 13, hold: 10, lean: 0.8 };
    this.pos = this.mesh.position;
    this.auto = !!FLEET[kind]?.auto;  // drives itself: nobody at the wheel
    this.pilotless = !!model.pilotless;
    this.armour = model.tricks?.includes('armour') ? 0.35 : 1;
    this.tune = null;                 // what its tricks are doing to it: tricks.js
    this.radius = t.r;
    this.wheelbase = t.zF - t.zR;
    this.yaw = 0;
    this.yawRate = 0;
    this.vel = new THREE.Vector2();   // x, z
    this.vy = 0;
    this.airborne = 0;
    this.damage = 0;
    this.type = 'parked';             // parked, traffic, player, police, loose, wreck
    this.steer = 0;
    this.throttle = 0;
    this.braking = false;
    this.spin = 0;
    this.impact = 0;                  // the hardest knock this step
    this.drift = 0;
    this.pivots = rig.pivots;
    this.works = works;
    this.tip = { a: 0, v: 0 };        // rolled over: the angle, and how fast
    this.knock = 0;                   // seconds the tyres have lost their grip
    this.bent = 0;                    // steering pulled out of true
    this.lost = [false, false, false, false];
    this.doors = {};                  // the ones that are moving
    this.contact = null;              // where the hardest knock landed
    this.upset = 0;                   // seconds spent on its side or roof
    // the body on its springs: [where, how fast]
    this.sway = { pitch: [0, 0], roll: [0, 0], lift: [0, 0] };
    this.was = 0;                     // forward speed last step
    this.flight = null;               // the one with thrusters: thrusters.js
    this.chassis = new Chassis(fit(this.spec, this.feel, this));
    this.on = { traction: 1, paved: true, slope: 0, power: 1, side: 1, top: 1, pull: 0, free: false };
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.y); }
  get forward() { return this.vel.x * Math.sin(this.yaw) + this.vel.y * Math.cos(this.yaw); }

  openDoor() { this.swing('door', 1, 0.35); }

  // move a door to `want`; an opened one shuts itself after `hold` seconds
  swing(name, want, hold = 0.35) {
    const d = this.doors[name] || (this.doors[name] = { at: this.rig.leaves[name]?.open || 0, vel: 0 });
    if (d.loose) return;
    d.want = want;
    d.hold = hold;
  }

  // a blow: a change of speed (dvx, dvz) landing at (rx, rz) from the middle
  shove(dvx, dvz, rx, rz) {
    const hard = Math.hypot(dvx, dvz);
    if (hard < 0.6) return;
    this.yawRate = clamp(this.yawRate + (rz * dvx - rx * dvz) / ((this.halfL ** 2 + this.halfW ** 2) / 3) * 0.8, -6, 6);
    this.knock = Math.max(this.knock, Math.min(1.4, hard * 0.09));
    // across the car, hard enough, and it goes over
    const across = dvx * Math.cos(this.yaw) - dvz * Math.sin(this.yaw);
    if (Math.abs(across) > 5) this.tip.v -= Math.sign(across) * (Math.abs(across) - 5) * 1.15 * this.height / (2 * this.halfW);
    this.sway.roll[1] += clamp(across * 0.12, -1.2, 1.2);
  }

  // over onto a side or the roof, and sometimes back
  tumble(dt) {
    const tip = this.tip;
    if (!tip.a && !tip.v) return;
    const crit = Math.atan(this.halfW / (this.height * 0.42));
    const half = Math.PI / 2;
    const rest = Math.abs(tip.a) < crit ? 0 : Math.abs(tip.a) < half + 0.75 ? Math.sign(tip.a) * half : Math.sign(tip.a) * Math.PI;
    const gap = rest - tip.a;
    tip.v += Math.sign(gap) * Math.min(1, Math.abs(gap) * 5) * 8.5 * dt;
    const was = tip.a;
    tip.a += tip.v * dt;
    // came down on to a face
    if ((was - rest) * (tip.a - rest) <= 0 && was !== rest) {
      if (Math.abs(tip.v) > 2) {
        tip.a = rest;
        tip.v *= -0.28;
        this.impact = Math.max(this.impact, Math.abs(tip.v) * 5);
      } else { tip.a = rest; tip.v = 0; }
    }
    if (tip.a > Math.PI) tip.a -= Math.PI * 2;
    if (tip.a < -Math.PI) tip.a += Math.PI * 2;
    // roll about the edge on the road, not through it
    const s = Math.sin(tip.a), c = Math.cos(tip.a), w = this.halfW, h = this.height;
    this.rig.hull.rotation.z = tip.a;
    this.rig.hull.position.y = -Math.min(-w * s, w * s, -w * s + h * c, w * s + h * c);
  }

  place(x, z, yaw, world, y = null) {
    this.pos.set(x, world.floorAt(x, z, y), z);
    this.yaw = yaw;
    this.mesh.rotation.set(0, yaw, 0);
  }

  // a point in the world, in the car's own frame (x left, z ahead)
  local(x, z, out = {}) {
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    out.x = dx * c - dz * s;
    out.z = dx * s + dz * c;
    return out;
  }

  // One step of driving, whoever has the wheel: the player, the police, a driver in
  // traffic near by, or nobody. The engine, the tyres and the weight of it are in
  // drive/chassis.js; here is what this game does to a car on top of that.
  // `rate`: how finely it is worked out, in steps a second
  drive(dt, input, world, rate = 240, lane = false) {
    this.flight?.step(dt, input, world);
    const { chassis, on, spec } = this, air = this.airborne > 0.05, tune = this.tune || PLAINLY;
    const gone = this.lost.filter(Boolean).length, flipped = Math.abs(this.tip.a) > 0.7;
    this.knock = Math.max(0, this.knock - dt);
    if (flipped) input = null;
    const throttle = input?.throttle || 0, hand = !!input?.hand;
    // what others have done to it since: knocks, pushes, a tow, a blast
    let fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx;
    let ahead = chassis.along = this.vel.x * fx + this.vel.y * fz, side = chassis.across = this.vel.x * rx + this.vel.y * rz;
    chassis.yaw = -this.yawRate;
    this.throttle = throttle;
    this.braking = !!input && (hand || (input.brake || 0) > 0.05 || (throttle < 0 && ahead > 0.5) || (throttle > 0 && ahead < -0.5));
    if (!air) {
      // a knock leaves it sliding, and with nobody in it, or on its side, it only scrapes to a stop
      if (!input || this.knock > 0) {
        const [drag, road] = flipped ? [1.4, 9] : !input ? [0.5, 3] : [0.12, 0.9], bite = spec.grip * (this.knock ? 2.2 : 6);
        ahead -= ahead * drag * dt + Math.sign(ahead) * Math.min(Math.abs(ahead), road * dt);
        side *= Math.exp(-bite * dt);
        this.yawRate *= Math.exp(-(input ? 1.4 : 2.4) * dt);
        this.yaw += this.yawRate * dt;
        this.steer += ((input?.steer || 0) - this.steer) * damp(4, dt);
        chassis.along = ahead; chassis.across = side; chassis.slide = this.steer;
        fx = Math.sin(this.yaw); fz = Math.cos(this.yaw); rx = -fz; rz = fx;
      } else {
        // a bent front end, or a wheel short, drags to one side
        on.pull = this.bent + (this.lost[0] ? -0.2 : 0) + (this.lost[1] ? 0.2 : 0) + (this.lost[2] ? -0.08 : 0) + (this.lost[3] ? 0.08 : 0);
        on.traction = this.surface(world) * tune.grip * (1 - gone * 0.2);
        on.paved = this.paved !== false;
        on.power = tune.power * clamp(1 - this.damage / 160, 0.35, 1) * (1 - gone * 0.22);
        on.top = tune.top;
        on.side = tune.side;
        on.slope = Math.tan(-this.mesh.rotation.x || 0);
        chassis.step(dt, { steer: clamp((input.steer || 0) * (tune.turn > 1 ? 1.06 : 1), -1, 1), pedal: throttle, hand, brake: input.brake || 0 }, on, rate);
        this.yaw -= chassis.turned || 0;
        chassis.turned = 0;
        this.yawRate = -chassis.yaw;
        ahead = chassis.along;
        side = chassis.across;
        // brakes that have been worked on: the rest of what they do
        if (tune.brake > 1 && this.braking && Math.abs(ahead) > 1) ahead -= Math.sign(ahead) * Math.min(Math.abs(ahead), 9 * (tune.brake - 1) * dt);
        this.steer = Math.abs(ahead) > 3 ? chassis.slide : chassis.steer;
        fx = Math.sin(this.yaw); fz = Math.cos(this.yaw); rx = -fz; rz = fx;
      }
    } else { this.yaw += this.yawRate * dt; this.yawRate *= Math.exp(-0.3 * dt); }
    if ((flipped || gone) && this.speed > 3 && Math.random() < dt * 14) this.scrape = true;
    if (!air) this.vel.set(fx * ahead + rx * side, fz * ahead + rz * side);
    this.drift = !air && Math.abs(ahead) > 7 && (Math.abs(side) > 2.6 || (hand && Math.abs(side) > 1.2)) ? Math.abs(side) : 0;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    // (in traffic it is on its lane, and the lane knows how high it lies)
    if (lane) { this.roll(dt, ahead, this.yawRate); return; }
    this.#walls(world);
    const fall = this.airborne > 0.1 ? this.vy : 0;
    this.#ground(dt, world);
    if (fall < -3 && !this.airborne) {
      this.sway.lift[1] = Math.max(-1.6, fall * 0.18);   // the springs take the landing
      // coming down crooked can put it over
      if (!this.flight && (Math.abs(side) > 4 || Math.abs(this.yawRate) > 1.2)) this.tip.v += (side || this.yawRate) * -0.35;
    }
    this.#lie(dt, world);
    this.mesh.rotation.y = this.yaw;
    this.roll(dt, ahead, this.yawRate, hand);
  }

  // One moment of a driver in traffic: steer for `aim`, a point of the lane ahead, and
  // gain or lose `accel` metres a second each second. `high` is how the lane lies here
  follow(dt, aim, accel, world, high, near) {
    const { chassis, on } = this, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), back = this.wheelbase * 0.5;
    const dx = aim.x - this.pos.x + fx * back, dz = aim.z - this.pos.z + fz * back, gap = Math.max(2.5, Math.hypot(dx, dz)), v = this.forward;
    const bend = -2 * (dx * fz - dz * fx) / (gap * gap), foot = accel < -3 && v < 0.4 ? -1 : chassis.foot(accel, on);
    INPUT.steer = chassis.wheel(bend, v);
    INPUT.throttle = Math.max(0, foot);
    INPUT.brake = Math.max(0, -foot);
    this.drive(dt, INPUT, world, near ? 120 : 60, true);
    this.pos.y = high(this.pos.x, this.pos.z);
    this.airborne = 0;
    if (near) { this.#lie(dt, world); this.mesh.rotation.y = this.yaw; } else this.mesh.rotation.set(0, this.yaw, 0);
  }

  // how much the road holds, wet, white or dry. Looked up now and then
  surface(world) {
    return Car.weather?.() ?? 1;
  }

  // the whole car takes the slope under its four wheels: kerbs, ramps, then nose-down in the air
  #lie(dt, world) {
    let pitch, lean = 0;
    if (this.airborne > 0.05) {
      pitch = this.flight ? this.flight.pitch : clamp(-this.vy * 0.035, -0.35, 0.35);
    } else {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const a = this.wheelbase / 2, w = this.halfW * 0.85;
      const at = (ahead, left) => clamp(world.floorAt(this.pos.x + fx * ahead + fz * left, this.pos.z + fz * ahead - fx * left, this.pos.y) - this.pos.y, -0.7, 0.7);
      const fl = at(a, w), fr = at(a, -w), bl = at(-a, w), br = at(-a, -w);
      pitch = -Math.atan2((fl + fr - bl - br) / 2, this.wheelbase);
      lean = Math.atan2((fl + bl - fr - br) / 2, w * 2);
      // hitting a kerb is felt in the springs
      const rough = fl + fr + bl + br;
      if (this.speed > 3 && Math.abs(rough - (this.rough ?? rough)) > 0.08) this.sway.lift[1] += clamp((rough - this.rough) * this.speed * 0.12, -0.7, 0.7);
      this.rough = rough;
    }
    const k = damp(this.airborne > 0.05 ? (this.flight ? 20 : 4) : 14, dt);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.rotation.x += (pitch - this.mesh.rotation.x) * k;
    this.mesh.rotation.z += (lean - this.mesh.rotation.z) * k;
  }

  // what is seen moving: the body on its springs, the wheels and the lamps
  roll(dt, ahead, yawRate, locked = false) {
    const accel = clamp((ahead - this.was) / Math.max(1e-3, dt), -25, 25);
    this.was = ahead;
    const soft = this.feel.lean * (this.tune?.lean ?? 1);
    const spring = (s, want) => {
      s[1] += ((want - s[0]) * 80 - s[1] * 9) * dt;
      s[0] = clamp(s[0] + s[1] * dt, -0.09, 0.09);
    };
    const { pitch, roll, lift } = this.sway;
    spring(pitch, clamp(-accel * 0.0022 * soft, -0.04, 0.045));        // squat and dive
    spring(roll, clamp(yawRate * ahead * 0.0033 * soft, -0.055, 0.055));
    spring(lift, 0);
    const body = this.rig.body;
    body.rotation.x = pitch[0];
    body.rotation.z = roll[0];
    const pose = this.trick?.pose;
    if (pose) { this.height2 = (this.height2 || 0) + ((this.trick.level || 0) * 0.065 - (this.trick.sport ? 0.02 : 0) - (this.height2 || 0)) * damp(1.6, dt); body.rotation.x += pose.pitch; body.rotation.z += pose.roll; }
    // sitting down on the corner that has no wheel
    body.position.y = (pose ? pose.y + this.height2 : 0) + lift[0] - (this.lost.some(Boolean) ? 0.07 : 0) - (this.sag || 0);
    if (this.lost.some(Boolean)) {
      body.rotation.x += ((this.lost[0] || this.lost[1]) - (this.lost[2] || this.lost[3])) * 0.04;
      body.rotation.z += ((this.lost[1] || this.lost[3]) - (this.lost[0] || this.lost[2])) * -0.07;
    }
    if (!locked) this.spin = (this.spin + ahead / this.radius * dt) % (Math.PI * 2);
    const turn = -this.steer * lerp(0.56, 0.12, clamp(Math.abs(ahead) / 30, 0, 1) ** 0.6);
    this.helm = turn * 5.4;                                // some fifteen to one, eased for the hands
    if (this.rig.helm?.visible) this.rig.helm.quaternion.setFromAxisAngle(COLUMN, -this.helm);
    this.pivots.forEach((p, i) => p.rotation.set(locked && i > 1 ? p.rotation.x : this.spin, i < 2 ? turn : 0, 0));
  }

  // doors and lamps
  dress(dt, time) {
    const accel = -this.sway.pitch[0] * 300, side = this.yawRate * this.forward;
    for (const [name, d] of Object.entries(this.doors)) {
      if (d.loose) {
        // swinging on a broken catch: braking and corners throw it about
        const hood = name === 'hood';
        const left = name === 'door' || name === 'door2' ? 1 : -1;
        const push = hood ? clamp(this.forward / 26, 0, 1) * 5 * Math.abs(Math.sin(time * 11)) - 1.6 : -accel * 0.3 - left * side * 0.25 - 0.5;
        d.vel = (d.vel + push * dt) * Math.exp(-0.8 * dt);
        d.at += d.vel * dt;
        if (d.at < 0.04) { d.at = 0.04; d.vel = Math.abs(d.vel) * 0.35; }
        if (d.at > 1.1) { d.at = 1.1; d.vel = -Math.abs(d.vel) * 0.35; }
      } else {
        d.at += clamp(d.want - d.at, -3.6 * dt, 4.2 * dt);
        if (d.want && d.at >= d.want - 0.01 && (d.hold -= dt) <= 0) d.want = 0;
        if (!d.want && d.at <= 0.001) delete this.doors[name];
      }
      swingDoor(this.works, this.rig, d.at, name);
    }
    this.works.lamps(this.rig, { brake: this.braking, flash: this.type === 'police' || this.trick?.siren ? 1 + (Math.floor(time * 5) % 2) : 0, on: this.type === 'parked' && !this.starting || this.type === 'wreck' ? 0 : this.beam != null ? (this.beam ? 2 : 0) : NIGHT.value > 0.25 ? 2 : 1, back: this.type !== 'parked' && this.forward < -0.3, blink: this.blink && time % 0.8 < 0.45 ? this.blink : 0 });
  }

  #walls(world) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    for (const k of [1, -1, 0]) {
      const off = k * (this.halfL - this.halfW);
      const p = { x: this.pos.x + fx * off, z: this.pos.z + fz * off };
      // it can clear a car or a fence, never a house: nothing built is flown into from above
      const push = world.pushCircle(p, this.halfW, (this.flight ? Math.min(this.pos.y, world.floorAt(p.x, p.z, this.pos.y) + 2.6) : this.pos.y) + 0.3);
      if (!push) continue;
      this.pos.x += push.x;
      this.pos.z += push.z;
      const len = Math.hypot(push.x, push.z);
      const nx = push.x / len, nz = push.z / len;
      const into = this.vel.x * nx + this.vel.y * nz;
      if (into < 0) {
        this.vel.x -= nx * into * 1.25;
        this.vel.y -= nz * into * 1.25;
        this.vel.multiplyScalar(1 - Math.min(0.25, -into * 0.012));
        if (-into > this.impact) this.contact = { x: p.x - nx * this.halfW, z: p.z - nz * this.halfW, nx, nz };
        this.impact = Math.max(this.impact, -into);
        this.shove(-nx * into * 0.7, -nz * into * 0.7, p.x - nx * this.halfW - this.pos.x, p.z - nz * this.halfW - this.pos.z);
      }
    }
  }

  #ground(dt, world) {
    const floor = world.floorAt(this.pos.x, this.pos.z, this.pos.y);
    // how fast a slope is carrying the car up. A kerb is a step, not a slope: it
    // shows in only one of the two stretches behind the car, so it counts for nothing.
    const ahead = this.forward, back = (ahead < 0 ? -1 : 1) * this.wheelbase * 0.35;
    const fx = Math.sin(this.yaw) * back, fz = Math.cos(this.yaw) * back;
    const mid = world.floorAt(this.pos.x - fx, this.pos.z - fz, this.pos.y), tail = world.floorAt(this.pos.x - fx * 2, this.pos.z - fz * 2, this.pos.y);
    const slope = Math.max(0, Math.min(floor - mid, mid - tail)) / Math.max(0.1, Math.abs(back));
    const rise = Math.min(9, slope * Math.abs(ahead));
    if (this.pos.y > floor + 0.08 || (this.airborne && this.vy > 0.5)) {
      this.vy -= 12 * dt;
      this.pos.y += this.vy * dt;
      this.airborne += dt;
      if (this.pos.y <= floor) {
        this.pos.y = floor;
        if (this.vy < -7) this.impact = Math.max(this.impact, -this.vy * 0.7);
        this.vy = rise;
        this.airborne = 0;
      }
    } else {
      // a ramp gives the lift that carries the car off its end
      this.vy = rise;
      this.pos.y = floor;
      this.airborne = 0;
    }
  }
}

export class Fleet {
  constructor(scene, garage, nav, world) {
    Object.assign(this, { scene, garage, nav, world });
    this.cars = [];
    this.drivers = new Drivers(this);
    this.traffic = 20;
    this.parked = 16;
    this.onCrash = () => {};
  }

  add(car) {
    this.cars.push(car);
    this.scene.add(car.mesh);
    return car;
  }

  remove(car) {
    this.onRemove?.(car);
    car.mesh.removeFromParent();
    const i = this.cars.indexOf(car);
    if (i >= 0) this.cars.splice(i, 1);
  }

  free(x, z, clear = 8) {
    return this.cars.every((c) => Math.hypot(c.pos.x - x, c.pos.z - z) > clear);
  }

  // top up the traffic and the parked cars round the player
  fill(at, near = 45, budget = 2, look = null) {
    let made = 0;
    this.look = look;
    // nothing appears where he is looking, unless the street is still empty
    const seen = (x, z, far) => {
      if (!look || this.cars.length < 10) return false;
      const dx = x - at.x, dz = z - at.z, d = Math.hypot(dx, dz) || 1;
      return d < far && (dx * look.x + dz * look.z) / d > 0.4;
    };
    // crashes leave cars lying about: clear the farthest of them once there are too many
    if (this.cars.length > 130) {
      const spare = this.cars.filter((c) => (c.type === 'loose' || c.type === 'parked') && !c.keep && Math.hypot(c.pos.x - at.x, c.pos.z - at.z) > 60)
        .sort((a, b) => Math.hypot(b.pos.x - at.x, b.pos.z - at.z) - Math.hypot(a.pos.x - at.x, a.pos.z - at.z));
      for (const car of spare.slice(0, this.cars.length - 130)) this.remove(car);
    }
    let driving = this.cars.filter((c) => c.type === 'traffic').length;
    // out on an interstate it has to be seen, and to come and go, from much farther off
    const reach = (this.reach = this.nav.around(at.x, at.z, 40, true).some((e) => e.quick) ? 430 : 190);
    const edges = this.nav.around(at.x, at.z, reach, true);
    // on the interstate himself: most of them are there with him, not in the streets below
    const fast = reach > 190 ? edges.filter((e) => e.quick) : [], mine = fast.length && this.nav.around(at.x, at.z, 16, true).some((e) => e.quick && (!e.air || this.world.bridge?.(at.x, at.z, at.y) != null));
    // a street far short of its cars is made up quickly
    const most = this.traffic - driving > 15 ? Math.max(budget, 5) : budget;
    for (let tries = 0; edges.length && driving < this.traffic && tries < 120 && made < most; tries++) {
      const edge = mine && Math.random() < 0.72 ? pick(fast) : pick(edges);
      if (back(edge)) continue;
      // the avenues carry far more than the side streets, block for block
      if (Math.random() > Math.min(1, edge.len / 90) * (edge.quick || edge.width > 17 * GROW ? 1 : edge.ramp ? 0.12 : 0.45)) continue;
      const lane = Math.floor(Math.random() * this.nav.lanes(edge));
      const dir = edge.oneway || Math.random() < 0.5 ? 1 : -1;
      const s = Math.random() * edge.len;
      const p = this.nav.point(edge, dir, s, this.nav.laneAt(edge, lane));
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < near || d > reach || seen(p.x, p.z, reach > 190 ? 330 : 110) || !this.free(p.x, p.z, 5.5)) continue;
      const car = this.add(this.garage.make(draw(mixAt(p.x, p.z))));
      Object.assign(car, { type: 'traffic', edge, dir, s, lane, cruise: 8.5 + Math.random() * 3, held: 0, pace: 0, off: null, ahead: null });
      // already under way, not waiting to be noticed
      car.pace = edge.pace ? this.#pace(car) : car.cruise * 0.7;
      car.place(p.x, p.z, Math.atan2(p.fx, p.fz), this.world, edge.air ? this.world.along?.(p.x, p.z, p.fx, p.fz) ?? 1e4 : -1e4);
      driving++;
      made++;
    }
    let parked = this.cars.filter((c) => c.type === 'parked').length;
    const close = this.nav.around(at.x, at.z, 130, true);
    for (let tries = 0; close.length && parked < this.parked && tries < 80 && made < most + budget; tries++) {
      const edge = pick(close);
      if (edge.width < 9 || edge.pace) continue;
      const side = Math.random() < 0.5 && edge.oneway ? -1 : 1;
      const p = this.nav.point(edge, 1, 8 + Math.random() * Math.max(0, edge.len - 16), side * (edge.width / 2 - 1.15));
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < near * 0.6 || d > 130 || seen(p.x, p.z, 80) || !this.free(p.x, p.z, 7) || !this.world.onRoad(p.x, p.z)) continue;
      // nobody leaves a car across the wash or the garage
      if (this.clear?.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < 8)) continue;
      const car = this.add(this.garage.make(draw(mixAt(p.x, p.z).filter(([k]) => !FLEET[k]?.cab && !['transit', 'ambulance', 'icecream'].includes(k)))));
      car.place(p.x, p.z, Math.atan2(p.fx * side, p.fz * side), this.world, -1e4);
      parked++;
      made++;
    }
  }

  update(dt, at, playerInput, people) {
    this.time = (this.time || 0) + dt;
    this.drivers.untie(dt);
    AROUND.town.value = -1;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      const far = Math.hypot(car.pos.x - at.x, car.pos.z - at.z);
      if (far > ((this.reach || 190) > 190 ? 500 : 230) && car.type !== 'player' && car.type !== 'police' && !car.keep) { this.remove(car); continue; }
      // hopelessly stuck, and out of his sight: it is somewhere else by now
      if (car.still > 45 && car.type === 'traffic' && !car.keep && !car.berth && far > 50 && (far > 120 || this.look && ((car.pos.x - at.x) * this.look.x + (car.pos.z - at.z) * this.look.z) / far < 0.35)) { this.remove(car); continue; }
      car.mesh.visible = far < 170 || (this.reach || 190) > 190;
      // full detail close to, the plain shape further off
      const plain = car.type !== 'player' && far > (car.plain ? 34 : 40);
      if (plain !== car.plain) {
        car.plain = plain;
        car.rig.near.visible = !plain;
        car.rig.far.visible = plain;
      }
      if (car.rig.helm) car.rig.helm.visible = !plain && far < 14;
      car.impact = 0;
      if (car.type === 'script') { car.ai?.(dt); car.roll(dt, car.pace || 0, 0); car.mesh.rotation.y = car.yaw; }
      else if (car.type === 'traffic') {
        // near him they are driven, each with its own engine and tyres; farther off they only follow the lane
        car.real = far < (car.real ? 82 : 72) + (car.edge?.quick ? 40 : 0) && !car.knock;
        car.close = far < 45;
        car.owed = (car.owed || 0) + dt;
        // once a picture, though the driven ones take two steps to it; far off it
        // is drawn as a plain shape, and 30 steps a second is plenty
        if (car.owed > (far < 60 ? dt * 1.5 : 0.03)) { this.#rail(car, car.owed, people); car.owed = 0; }
      }
      else if (car.type === 'player') car.drive(dt, playerInput, this.world);
      else if (car.type === 'police') car.drive(dt, car.ai(dt), this.world);
      else if (car.speed > 0.05 || car.airborne || Math.abs(car.yawRate) > 0.03) car.drive(dt, null, this.world);
      else if (Math.abs(car.sway.pitch[1]) + Math.abs(car.sway.roll[1]) + Math.abs(car.sway.lift[1]) > 0.002) car.roll(dt, 0, 0);
      car.tumble(dt);
      car.upset = Math.abs(car.tip.a) > 1.2 ? car.upset + dt : 0;
      if (car.type !== 'wreck' && car.mesh.visible) car.dress(dt, this.time);
      // a shaken driver gets out once the car has stopped
      if (car.type === 'loose' && car.shaken && car.riders?.length && car.speed < 1 && (car.shaken -= dt) <= 0) this.onAbandon?.(car);
    }
    this.#collide();
    for (const car of this.cars) {
      if (car.impact > 6 && car.type !== 'wreck') {
        car.damage += (car.impact - 6) * (car.type === 'player' ? 2.2 : 3) * car.armour;
        this.onCrash(car, car.impact);
      }
    }
  }

  // how fast this one goes on the road it is on: the outside lane fastest
  #pace(car, edge = car.edge) {
    if (!edge.pace) return car.cruise;
    return edge.pace * (0.84 + (car.cruise - 8.5) * 0.07) * (edge.quick ? 1.1 - (car.lane || 0) % 3 * 0.09 : 1);
  }

  // along the lane, slowing for whatever is in front
  #rail(car, dt, people) {
    if (!car.edge.pace) { this.drivers.drive(car, dt, people); return; }
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    let want = this.#pace(car), queued = false;
    const quick = car.pace > 13;
    if (car.edge.pace) {
      // it knows where it will turn, and is slow enough by the time it gets there
      car.ahead ||= this.nav.onward(car, car.edge.quick ? 0.86 : 0.75);
      const left = Math.max(0, car.edge.len - car.s), then = this.#pace(car, car.ahead.edge) * (car.ahead.edge.quick || car.edge.quick ? 1 : 0.8);
      if (then < want) want = Math.min(want, Math.sqrt(then * then + 5 * left));
      if (car.edge.quick && car.ahead.edge.ramp && left < 420) car.lane = 2;
    }
    const ahead = (x, z, reach, wide = 0.7) => {
      const dx = x - car.pos.x, dz = z - car.pos.z;
      const along = dx * fx + dz * fz;
      return along > 0 && along < reach && Math.abs(dx * fz - dz * fx) < car.halfW + wide ? along : 0;
    };
    // which way it is about to move over: into another lane, or where the road narrows
    const on = car.s + Math.max(7, car.pace * 1.2), past = on > car.edge.len && car.ahead, edge2 = past ? car.ahead.edge : car.edge, soon = this.nav.point(edge2, past ? car.ahead.dir : car.dir, Math.min(edge2.len, past ? on - car.edge.len : on), this.nav.laneAt(edge2, car.lane || 0));
    const over = -(soon.x - car.pos.x) * fz + (soon.z - car.pos.z) * fx, to = Math.sign(over);
    for (const other of this.cars) {
      if (other === car) continue;
      const reach = car.halfL + other.halfL + 9 + (quick ? car.pace * 1.5 : 0);
      if (Math.abs(other.pos.x - car.pos.x) > reach + 26 || Math.abs(other.pos.z - car.pos.z) > reach + 26) continue;
      if (Math.abs(other.pos.y - car.pos.y) > 2.5) continue;         // on the road under this one, or over it
      // one standing across the lane is as wide as it is long
      const turned = Math.abs(Math.sin(other.yaw) * fz - Math.cos(other.yaw) * fx);
      let d = ahead(other.pos.x, other.pos.z, reach, turned > 0.4 ? 0.7 + turned * (other.halfL - 0.9) : 0.7);
      // someone level with it on that side goes first
      if (!d && Math.abs(over) > 0.6) {
        const dx = other.pos.x - car.pos.x, dz = other.pos.z - car.pos.z, along = dx * fx + dz * fz, across = (-dx * fz + dz * fx) * to;
        if (along > 0.3 && along < car.halfL + other.halfL + 3 && across > 0 && across < car.halfW + other.halfW + 0.3 + Math.abs(over)) { const by = Math.max(0, other.vel.x * fx + other.vel.y * fz - 1.5); if (by < want) { want = by; queued = !!other.waiting; } continue; }
      }
      // and give way to one about to cross from the right
      if (!d && other.type === 'traffic' && (other.pos.z - car.pos.z) * fx - (other.pos.x - car.pos.x) * fz > 0 && Math.abs(Math.sin(other.yaw) * fx + Math.cos(other.yaw) * fz) < 0.7) {
        d = ahead(other.pos.x + other.vel.x * 0.9, other.pos.z + other.vel.y * 0.9, reach);
      }
      if (!d) continue;
      let room = Math.max(0, (d - car.halfL - other.halfL - 1.2) * 1.3);
      if (quick) {
        // at speed it keeps its distance from one going the same way, or goes round it
        const same = Math.max(0, other.vel.x * fx + other.vel.y * fz);
        room = Math.max(room * 0.6, same + (d - car.halfL - other.halfL - car.pace * 0.7) * 0.6);
        if (room < want - 2 && car.edge.quick && !car.ahead?.edge.ramp && (car.passing = (car.passing || 0) + dt) > 0.8) { car.passing = 0; const to = car.lane % 3 === 0 ? 1 : car.lane % 3 - (Math.random() < 0.75 ? 1 : -1); if (to < 3 && this.#clear(car, to)) car.lane = to; }
      }
      // behind one that is waiting at a light: that is a queue, not a jam
      if (room < want) { want = room; queued = !!other.waiting; }
    }
    let someone = false;
    for (const p of people) {
      const d = Math.abs(p.y - car.pos.y) < 2.5 && ahead(p.x, p.z, car.halfL + 13, 1.3);
      if (!d) continue;
      const room = Math.max(0, (d - car.halfL - 2) * 1.3);
      if (room < want) { want = room; someone = true; }
    }
    // out of the way first, then slow
    if (car.pulled && this.siren) want = Math.min(want, Math.abs(car.aside || 0) > 1.2 || car.give < 1.2 ? 2.5 : 8);
    const red = this.lights?.limit(car, fx, fz);
    if (red != null && red < want) want = red;
    // sat at a red is not a jam
    car.waiting = red != null || queued;
    // nobody creeps out of a jam through a person
    if (want < 0.5 && !car.waiting && !someone) car.held += dt; else car.held = 0;
    if (car.held > 9) want = 2;       // nudge out of a jam
    if (car.real) {
      // its foot, its wheel, and then where along the lane that has brought it
      const side = (car.off ?? this.nav.laneAt(car.edge, car.lane || 0)) + (car.aside || 0), d = car.s + clamp(3 + car.pace * 0.55, 4, 26);
      const far2 = d > car.edge.len && car.ahead, aim = far2 ? this.nav.point(car.ahead.edge, car.ahead.dir, Math.min(car.ahead.edge.len, d - car.edge.len), this.nav.laneAt(car.ahead.edge, car.lane || 0) + (car.aside || 0), {}) : this.nav.point(car.edge, car.dir, Math.min(d, car.edge.len), side, {});
      const over = car.edge.air ? (x, z) => this.world.along?.(x, z, fx, fz) ?? this.world.floorAt(x, z, 1e4) : (x, z) => this.world.floorAt(x, z, car.pos.y);
      car.follow(dt, aim, want < 0.05 && car.pace < 0.6 ? -4 : clamp((want - car.pace) * 4, -10, 3), this.world, over, car.close && !car.edge.air);
      car.pace = Math.max(0, car.forward);
      const at = this.nav.point(car.edge, car.dir, Math.min(car.s, car.edge.len), side, {}), out = (car.pos.z - at.z) * at.fx - (car.pos.x - at.x) * at.fz;
      car.s += clamp((car.pos.x - at.x) * at.fx + (car.pos.z - at.z) * at.fz, 0, 3);
      const off = out - clamp(out, -0.5, 0.5), k = off * damp(1.2, dt);
      car.pos.x += at.fz * k; car.pos.z -= at.fx * k;
      car.heading = car.yaw;
      car.lead = want;
    } else {
      car.pace = car.pace < want ? Math.min(want, car.pace + 3.5 * dt) : Math.max(want, car.pace - 12 * dt);
      car.s += car.pace * dt;
    }
    if (car.s >= car.edge.len) {
      const next = car.ahead && this.nav.edges.has(car.ahead.edge) ? car.ahead : this.nav.onward(car);
      car.ahead = null;
      if (car.edge.ramp && next.edge.quick) car.lane = 2;
      car.s -= car.edge.len;
      car.edge = next.edge;
      car.dir = next.dir;
    }
    const lane = this.nav.laneAt(car.edge, car.lane || 0);
    // from lane to lane at a walking pace, not in a jump
    if (!car.edge.pace) car.off = null; else car.off = car.off == null ? lane : car.off + clamp(lane - car.off, -1.5 * dt, 1.5 * dt);
    // over to the side for a siren behind
    let aside = 0;
    const siren = this.siren;
    if (siren && siren !== car) {
      const dx = car.pos.x - siren.pos.x, dz = car.pos.z - siren.pos.z, sx = Math.sin(siren.yaw), sz = Math.cos(siren.yaw), along = dx * sx + dz * sz, across = -dx * sz + dz * sx;
      if (along > -6 && along < 65 && Math.abs(across) < 7) {
        const same = sx * fx + sz * fz > 0 ? 1 : -1, at = car.off ?? lane, edge = Math.max(Math.abs(at), car.edge.width / 2 - (car.edge.pace ? 1.3 : 3.4));
        // away from its path, but always to the right on a road that goes both ways
        aside = clamp(at + (car.edge.oneway && across * same < 0 ? -2.6 : 2.6), -edge, edge) - at;
        car.pulled = true;
        car.give = Math.abs(aside);
      }
    }
    if (car.pulled) { car.aside = (car.aside || 0) + clamp(aside - (car.aside || 0), -2.8 * dt, 2.8 * dt); if (!aside && Math.abs(car.aside) < 0.02) { car.aside = 0; car.pulled = false; } }
    if (car.real) { this.#signal(car); return; }
    const p = this.nav.point(car.edge, car.dir, car.s, (car.off ?? lane) + (car.aside || 0));
    const t = damp(car.pace > 13 ? 9 : 5, dt);
    const nx = car.pos.x + (p.x - car.pos.x) * t, nz = car.pos.z + (p.z - car.pos.z) * t;
    car.vel.set((nx - car.pos.x) / dt, (nz - car.pos.z) / dt);
    car.pos.x = nx;
    car.pos.z = nz;
    car.pos.y = (car.edge.air ? this.world.along?.(nx, nz, Math.sin(car.yaw), Math.cos(car.yaw)) : null) ?? this.world.floorAt(nx, nz, car.edge.air ? 1e4 : car.pos.y);
    car.yaw += wrap(Math.atan2(p.fx, p.fz) - car.yaw) * damp(car.pace > 0.5 ? 4.5 : 0, dt);
    car.mesh.rotation.set(0, car.yaw, 0);
    const turned = wrap(car.yaw - (car.heading ?? car.yaw)) / dt;
    car.heading = car.yaw;
    car.braking = want < car.pace - 0.4 || car.pace < 0.5;
    car.steer += (clamp(-turned * car.wheelbase / Math.max(3, car.pace), -1, 1) - car.steer) * damp(6, dt);
    car.roll(dt, car.pace, turned);
    this.#signal(car);
  }

  // it shows which way it is going to turn, or which lane it is moving to
  #signal(car) {
    const { edge } = car, left = edge.len - car.s;
    // in town the way on is picked a little before the corner, so it can be shown
    if (!edge.pace && !car.ahead && left < 26) car.ahead = this.nav.onward(car);
    let way = 0;
    if (car.ahead && left < (edge.pace ? 70 : 26)) {
      const a = this.nav.point(edge, car.dir, edge.len, 0, {}), b = this.nav.point(car.ahead.edge, car.ahead.dir, Math.min(6, car.ahead.edge.len), 0, {}), turn = a.fx * b.fz - a.fz * b.fx;
      if (Math.abs(turn) > 0.45) way = turn > 0 ? 2 : 1;
    }
    if (!way && edge.pace && car.off != null) { const to = this.nav.laneAt(edge, car.lane || 0) - car.off; if (Math.abs(to) > 0.7) way = to > 0 ? 2 : 1; }
    car.blink = car.pulled ? 2 : way;
  }

  // is there room for it in that lane
  #clear(car, lane) {
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), side = this.nav.laneAt(car.edge, lane) - (car.off ?? 0);
    for (const o of this.cars) {
      if (o === car) continue;
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, along = dx * fx + dz * fz, across = -dx * fz + dz * fx;
      if (Math.abs(along) < 24 && Math.abs(across - side) < 2.6) return false;
    }
    return true;
  }

  // cars against cars, each as three circles
  #collide() {
    const list = this.cars;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const reach = a.halfL + b.halfL;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        if (a.tow === b || b.tow === a || a.free?.has(b) || b.free?.has(a)) continue;
        if (dx * dx + dz * dz > reach * reach || Math.abs(a.pos.y - b.pos.y) > 1.6) continue;
        if (a.type !== 'player' && a.type !== 'police' && b.type !== 'player' && b.type !== 'police' && a.speed < 3 && b.speed < 3) continue;
        let deep = 0, nx = 0, nz = 0;
        for (const ka of [1, 0, -1]) {
          const ax = a.pos.x + Math.sin(a.yaw) * ka * (a.halfL - a.halfW), az = a.pos.z + Math.cos(a.yaw) * ka * (a.halfL - a.halfW);
          for (const kb of [1, 0, -1]) {
            const bx = b.pos.x + Math.sin(b.yaw) * kb * (b.halfL - b.halfW), bz = b.pos.z + Math.cos(b.yaw) * kb * (b.halfL - b.halfW);
            const d = Math.hypot(bx - ax, bz - az);
            const over = a.halfW + b.halfW - d;
            if (over > deep && d > 1e-4) { deep = over; nx = (bx - ax) / d; nz = (bz - az) / d; }
          }
        }
        if (!deep) continue;
        const ma = a.spec.mass, mb = b.spec.mass;
        const sa = mb / (ma + mb), sb = ma / (ma + mb);
        a.pos.x -= nx * deep * sa; a.pos.z -= nz * deep * sa;
        b.pos.x += nx * deep * sb; b.pos.z += nz * deep * sb;
        // drivers in traffic touch and part: nobody is wrecked unless the player had a hand in it
        const his = (c) => c.type === 'player' || c.type === 'police' || c.byPlayer;
        if ((a.type === 'traffic' || b.type === 'traffic') && !his(a) && !his(b)) continue;
        if (a.type === 'player') b.byPlayer = true;
        if (b.type === 'player') a.byPlayer = true;
        const closing = (a.vel.x - b.vel.x) * nx + (a.vel.y - b.vel.y) * nz;
        if (closing <= 0) continue;
        // hit hard enough for what comes of it to be his doing
        if (closing > 10) { if (a.type === 'player') b.blame = this.time; if (b.type === 'player') a.blame = this.time; }
        const k = closing * 1.3;
        a.vel.x -= nx * k * sa; a.vel.y -= nz * k * sa;
        b.vel.x += nx * k * sb; b.vel.y += nz * k * sb;
        const hx = a.pos.x + nx * a.halfW + (b.pos.x - a.pos.x) * 0.25, hz = a.pos.z + nz * a.halfW + (b.pos.z - a.pos.z) * 0.25;
        if (closing * sa * 2 > a.impact) a.contact = { x: hx, z: hz, nx: -nx, nz: -nz };
        if (closing * sb * 2 > b.impact) b.contact = { x: hx, z: hz, nx, nz };
        a.impact = Math.max(a.impact, closing * sa * 2);
        b.impact = Math.max(b.impact, closing * sb * 2);
        a.shove(-nx * k * sa, -nz * k * sa, hx - a.pos.x, hz - a.pos.z);
        b.shove(nx * k * sb, nz * k * sb, hx - b.pos.x, hz - b.pos.z);
        // a car on rails knocked off them stays knocked
        for (const car of [a, b]) if (car.type === 'traffic' && closing > 3.5) { car.type = 'loose'; car.shaken = 1.2 + Math.random() * 1.5; }
      }
    }
  }
}
