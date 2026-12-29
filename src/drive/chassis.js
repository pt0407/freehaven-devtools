// From open-city-streets (github.com/rami-maalouf/open-city-streets), Copyright (c) 2026
// Rami Maalouf, MIT licence: see LICENSE.txt in this folder. Rewritten from Rust, and
// fitted to the cars of this game: any of them, whoever is at the wheel.
//
// How a car drives: an engine with gears, weight that shifts from axle to axle, and four
// contact patches that each hold only so much. On a street, above walking pace, rules of
// its own lie over that: the path swings round to where the nose points, so that a slide
// carries the car into the corner. Forces are newtons for each kilogram.
const { abs, atan, atan2, cos, exp, hypot, max, min, sign, sin, sqrt, tan, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), approach = (v, to, step) => v + clamp(to - v, -step, step);
export const IDLE = 900;

// ---- what a car is ----

// where the weight sits and which wheels pull, by what drives them
const LAYOUT = { rwd: [0.5, 0], fwd: [0.61, 1], awd: [0.53, 0.4] };

// `body` has the size of it: halfL, halfW, height, wheelbase. `drive` is what the catalogue
// says of it (mass in tonnes, power, top, grip, brake, wheels) and `feel` how it answers.
export function fit(drive, feel, body) {
  const { halfL, halfW, height, wheelbase } = body, [front, pulls] = LAYOUT[drive.wheels] || LAYOUT.rwd;
  const mass = drive.mass * 1000, tall = 0.36 * height + 0.02, heavy = drive.mass > 2.3 || height > 1.9;
  // the figures of the catalogue are for a game that ran quicker than life. These are close to life
  const launch = clamp(4.6 + 0.42 * drive.power, 3.4, 13), top = drive.top, power = 78 + 13.4 * drive.power;
  const gears = [], electric = feel.note > 1.6, many = electric ? 1 : top > 45 ? 7 : 6, low = many === 1 ? top * 1.08 : 9.5 + 0.09 * top + 0.2 * drive.power;
  for (let i = 0; i < many; i++) gears.push(many === 1 ? low : low * ((top * 1.1) / low) ** (i / (many - 1)) );
  const spec = {
    electric, mass, inertia: (mass * ((2 * halfL) ** 2 + (2 * halfW) ** 2)) / 12, wheelbase, halfL, halfW, halfTrack: halfW * 0.85,
    front, pulls, height: tall, lock: 0.56, slip: 0.12 + (heavy ? 0.024 : 0), grip: 12.4 * clamp(drive.grip, 0.7, 1.3) ** 0.8, aero: 0.0001, balance: 0.45,
    top, power, launch, brake: clamp(5.2 + 0.34 * drive.brake, 7.5, 14), drag: 0.00028, rotating: 0.15,
    gears, rpm: 6900 * clamp(feel.note, 0.6, 1.35), shift: many === 1 ? 0.01 : clamp(0.19 - 0.006 * drive.power, 0.07, 0.17), cut: many === 1 ? 0 : 0.45, falloff: 0.7,
  };
  // the street rules, beside a plain saloon
  const long = clamp((2.8 / wheelbase) ** 0.7, 0.4, 1.1), k = feel.side / 11;
  spec.street = {
    grip: clamp(0.62 + 0.38 * k, 0.8, 1.2), response: clamp(0.72 + 0.033 * feel.turn, 0.78, 1.16) * long, brakes: clamp(drive.brake / 19, 0.62, 1.25), torque: launch / 8, pull: 0.95,
    tail: feel.tail, air: 0,
  };
  // the air holds it at just the speed the catalogue gives it
  const pull = (electric ? power : 0.862 * power) / top;
  spec.street.air = max(0.0001, (spec.street.pull * pull * 0.96 - 0.19) / (top * top) - spec.drag);
  return spec;
}

// ---- its tyres ----

const F = { x: 0, y: 0, slip: 0 };
// a circle of friction for each contact. What it holds sideways climbs smoothly to the slip
// where it holds most, and then falls; there is more in reserve behind, to stay stable
function tyre(peak, stiff, vx, vy, along, grip, frontSine, ease) {
  const q = atan2(vy, max(abs(vx), 3.5)) / peak, a = abs(q), b = clamp((a - 0.015) / 0.11, 0, 1);
  const demand = min(a, 1) * (1 + (stiff - 1) * (1 - b * b * (3 - 2 * b))), slide = max(a - 1, 0), steers = frontSine !== null;
  const side = -sign(q) * demand * (2 - demand) * (1 - ((steers ? 0.32 : 0.12) * slide) / (1 + slide));
  F.slip = a;
  if (steers && vx * along <= 0) {
    // far over, part of the braking points out of the corner: less of it, where it works against the tyre
    const limit = grip * (0.985 - 0.31 * abs(side)) * ease, against = max(frontSine * sign(vx) * sign(side) - 0.08, 0);
    const fx = clamp(along, -limit, limit) * (1 - 1.3 * against * abs(side)), left = sqrt(max(grip * grip - fx * fx, 0));
    const lateral = clamp(side * grip, -left, left), use = min(abs(fx) / grip, 1);
    F.x = fx;
    F.y = lateral + (side * left - lateral) * use * use;
  } else {
    const share = (vx * along < 0 ? 0.5 : 0.245) * clamp(along, -grip, grip);
    F.y = side * sqrt(max(grip * grip - share * share, 0));
    const limit = sqrt(max(grip * grip - F.y * F.y, 0));
    F.x = clamp(along, -limit, limit);
  }
}

// how fast a wheel is turned: in quickly, and back quicker
const wheelRate = (now, want, fast) => (want === 0 || now * want < 0 ? 6.5 : 4.2 - 1.9 * fast);

export class Chassis {
  constructor(spec) {
    this.spec = spec;
    this.reset();
  }

  reset() {
    this.along = this.across = 0;                // metres a second, forward and to its right
    this.yaw = 0;                                // turning to the right, radians a second
    this.steer = this.slide = this.rack = 0;     // the wheel, the wheel as the street has it, the angle of the front wheels
    this.transfer = this.load = 0;               // the push it feels along and across
    this.slip = 0;                               // of the back tyres: 1 is as much as they hold
    this.request = this.shift = this.wait = 0;
    this.hand = this.throttle = this.brake = 0;
    this.gear = 1;
    this.rpm = IDLE;
  }

  // the engine at that speed, geared to reach `top`: how fast it turns, how hard it pulls
  #engine(v, top, throttle) {
    const s = this.spec, ratio = abs(v) / top, revs = min(1.03, max(ratio, 0.13 + 0.27 * throttle + 0.17 * ratio)), off = min(revs, 1) - 0.76;
    // (an electric motor pulls all it can from standing, and has no gears)
    const pull = min(s.electric ? 99 : (s.power / (0.862 * top)) * (1 - (off < 0 ? s.falloff : 2.35) * off * off), s.power / max(abs(v), 1));
    // turning the engine and the wheels faster takes some of it
    const spin = s.electric ? 0 : (s.rpm * (PI / 30)) / top, extra = 0.055 + (s.rotating * spin * spin) / s.mass, held = 0.19 + s.drag * v * v;
    this.revs = s.rpm * revs;
    return throttle * min(pull - (max(pull - held, 0) * extra) / (1 + extra), s.launch);
  }

  // The other way round, for a driver who knows where the road goes: how far to turn the
  // wheel for a bend that sharp (one over its radius, more than nought to the right)
  wheel(bend, speed) {
    const s = this.spec, v = max(abs(speed), 0.5), street = clamp((v - 2) / 3, 0, 1), limit = min((s.wheelbase * s.grip) / (v * v + 16) + s.slip * 0.44, s.lock);
    const over = min(1, abs(bend) * street * (1 + 0.014 * v * v) / (0.235 * s.street.response) + ((1 - street) * atan(abs(bend) * s.wheelbase)) / limit);
    return (sign(bend) * (sqrt(0.7056 + 0.64 * over) - 0.84)) / 0.32;
  }

  // and how far to push which pedal to gain or lose so much speed each second: above
  // nought is the throttle, below it the brake
  foot(accel, on) {
    const s = this.spec, st = s.street, v = max(0, this.along), coast = 1.05 + 0.0017 * v * v, uphill = 9.81 * (on.slope || 0), ask = accel + uphill;
    if (ask < -coast * 0.8) return max(-1, ask / (13.6 * st.brakes * on.traction));
    const full = min(this.#engine(v, s.gears[max(0, this.gear - 1)], 1) * st.pull * (on.power ?? 1), 8.1 * st.torque * on.traction);
    return clamp((ask + coast) / max(0.6, full + coast - 0.19 - (s.drag + st.air) * v * v), 0, 1);
  }

  #select(along, pedal, dt) {
    const { gears, shift } = this.spec;
    this.shift = max(0, this.shift - dt);
    if (abs(along) < 0.1) { if (pedal) this.gear = pedal < 0 ? -1 : 1; this.shift = 0; return; }
    if (this.gear < 1 || this.shift) return;
    const g = this.gear - 1, up = 0.48 + 0.49 * this.throttle, down = this.brake > 0 ? 0.79 : 0.33 + 0.51 * this.throttle;
    if (!this.brake && this.throttle > 0 && along > gears[g] * up && g + 1 < gears.length) this.gear++;
    else if (g > 0 && along < gears[g - 1] * down) this.gear--;
    else return;
    this.shift = shift;
  }

  // `drive`: steer -1 to 1 (to the right), pedal -1 to 1, hand, brake (0 to 1, on top of the
  // pedal). `on`: traction of the road's surface, paved, slope along it, power, side (both of
  // what is usual), pull (a bent car drags to one side). `steps` a second, at least
  step(dt, drive, on, rate = 240) {
    const n = max(1, Math.ceil(dt * rate - 0.01)), h = dt / n;
    for (let i = 0; i < n; i++) this.#tick(h, drive, on, dt);
    // the engine takes a moment to come up
    this.#engine(this.along, this.gear < 0 ? 12 : this.spec.gears[this.gear - 1], this.throttle);
    this.rpm = approach(this.rpm, abs(this.along) < 0.1 && !this.throttle ? IDLE : max(IDLE, this.revs), 27000 * dt);
  }

  #tick(dt, drive, on, whole) {
    const s = this.spec, st = s.street, { traction, paved } = on, handbrake = !!drive.hand;
    const speed = this.along, across = this.across, pace = hypot(speed, across), axis = clamp(drive.pedal, -1, 1), want = clamp(drive.steer, -1, 1);
    // the other pedal brakes down to nothing before it takes him the other way
    const stopping = axis * speed < 0 && abs(speed) > 0.05;
    if (stopping && axis < 0) this.wait = 0.16; else this.wait = axis >= 0 ? 0 : max(0, this.wait - dt);
    const braking = stopping || this.wait > 0 || drive.brake > 0;
    let press = braking ? max(drive.brake || 0, stopping || this.wait > 0 ? abs(axis) : 0) : 0;
    this.brake = handbrake ? 1 : press;
    const pedal = braking || handbrake ? 0 : axis;
    this.throttle = abs(pedal);
    this.#select(speed, pedal, dt);
    this.hand = approach(this.hand, handbrake ? min(pace / 2.5, 1) : 0, (handbrake ? 10 : 3.6) * dt);
    const fast = min(pace / 38, 1), eased = want * (0.84 + 0.16 * abs(want));
    this.steer = approach(this.steer, eased, wheelRate(this.steer, eased, fast) * dt);

    // ---- how far the front wheels go over ----
    const grip0 = s.grip * traction * (paved ? 1 : 1 - 0.26 * max(abs(this.steer), press)), gripAt = grip0 + s.aero * traction * speed * speed;
    const frontPeak = s.slip * 1.12, rearPeak = s.slip * 0.85, a = s.wheelbase * (1 - s.front), b = s.wheelbase * s.front;
    const limitS = min((s.wheelbase * (grip0 + s.aero * traction * pace * pace)) / (pace * pace + 16) + s.slip * 0.44, s.lock);
    let rack = this.steer * limitS;
    if (speed > 2 && limitS > frontPeak && this.steer) {
      const rolling = max(atan2((across + a * this.yaw) * sign(this.steer), speed + s.halfTrack * abs(this.yaw)), 0), useful = rolling + frontPeak;
      if (useful < limitS) {
        const knee = 0.8 * useful, more = max(abs(rack) - knee, 0) / (limitS - knee);
        rack -= sign(rack) * more * (limitS - useful) * min((speed - 2) / 5, 1);
      }
    }
    // the wheels straighten themselves in a skid, unless he holds them
    if (speed > 3 && this.slip > 0.94) {
      const skid = clamp((this.slip - 0.94) / 1.25, 0, 1), free = max(1 - abs(this.steer) / 0.65, 0);
      rack = clamp(rack + (across * this.steer > 0 ? s.lock * this.steer - rack : (atan2(across + this.yaw * a, speed) - rack) * free * free) * skid, -s.lock, s.lock);
    }
    rack = clamp(rack + (on.pull || 0) * 0.3 * min(abs(speed) / 12, 1), -s.lock, s.lock);
    this.rack = rack;

    // ---- engine and brakes ----
    const share = 1 / max(hypot(axis, want), 1), gas = this.throttle * share, coast = 1.05 + 0.0017 * speed * speed, air = 0.19 + (s.drag + st.air) * speed * speed;
    const rolling = min(this.brake > 0 ? 0 : on.free ? 0.19 : coast + (air - coast) * gas, abs(speed) / dt);
    if (handbrake && pace < 2.5) press = 1;
    const brakeMost = min(gripAt * 0.98, s.brake), slow = press ? min((brakeMost * press) / (press + ((1 - press) * brakeMost) / s.brake), max(abs(speed) / dt - rolling, 0)) : 0;
    const street = clamp((speed - 2) / 3, 0, 1), limit = this.gear < 0 ? 12 : s.gears[this.gear - 1];
    const low = max(1 - abs(speed) / (s.gears[1] || s.gears[0] * 0.4), 0), spinning = max(1 - 2 * max(this.slip - 0.85, 0) * (1 - street), 0);
    const power = on.power ?? 1;
    this.request = min(spinning * this.#engine(speed, limit, this.throttle), this.request + (s.launch * dt) / (0.04 + 0.11 * low));
    const phase = s.shift ? this.shift / s.shift : 0, back = this.gear < 0, governor = clamp(((back ? 9 : s.top * (on.top ?? 1) * 1.02) - (back ? -speed : speed)) * 2, 0, 1);
    const engine = this.request * (1 - s.cut * 4 * phase * (1 - phase)) * (back ? -1 : 1) * governor * st.pull * power;

    // ---- four contact patches ----
    let forward = 0, side = 0, moment = 0, rearSlip = 0;
    if (street < 1) {
      const roll = (s.grip * traction * s.height) / 9.81, ft = clamp((s.front * grip0 + s.balance * s.aero * speed * speed - (this.transfer * roll) / s.wheelbase) / gripAt, 0.16, 0.84);
      const lean = clamp((this.load * roll) / (2 * s.halfTrack * gripAt), -0.48, 0.48), whole4 = gripAt * (1 - 0.32 * lean * lean), left = 0.5 + lean;
      const demand = min(slow / brakeMost, 1), ease = slow > 0 ? 1 - 0.3 * demand * (1 - demand) : 1, bias = min(ft + 0.018, 0.85), sr = sin(rack), cr = cos(rack);
      for (let f = 0; f < 2; f++) {
        const front = f === 0, x = front ? a : -b, load = (front ? ft : 1 - ft) * whole4, peak = front ? frontPeak : rearPeak, rest = (front ? s.front : 1 - s.front) * whole4;
        const stiff = clamp((rest * peak) / (load * s.slip), 0.5, 2), vy = across + this.yaw * x;
        let push = engine * 0.5 * (front ? s.pulls : 1 - s.pulls);
        if (push) { const even = load * min(left, 1 - left) * 0.997, c = clamp(push, -even, even); push = c + (push - c) * min(abs(this.yaw) * s.halfTrack * 5, 1); }
        for (let k = 0; k < 2; k++) {
          const y = k ? s.halfTrack : -s.halfTrack, w = k ? 1 - left : left, vx = speed - this.yaw * y, grip = load * w;
          const u = front ? cr * vx + sr * vy : vx, v = front ? cr * vy - sr * vx : vy;
          tyre(peak, stiff, u, v, push - slow * (front ? bias : 1 - bias) * (0.5 + 0.86 * (w - 0.5)) * sign(u), grip, front ? sr : null, ease);
          let fx = F.x, fy = F.y;
          if (!front && this.hand > 0) { const skid = (0.91 * grip) / max(hypot(u, v), 0.12); fx += (-u * skid - fx) * this.hand; fy += (-v * skid - fy) * this.hand; }
          const X = front ? cr * fx - sr * fy : fx, Y = front ? sr * fx + cr * fy : fy;
          forward += X; side += Y; moment += x * Y - y * X;
          if (!front) rearSlip = max(rearSlip, F.slip);
        }
      }
    }

    // ---- and the rules of the street ----
    if (street > 0) {
      const lock = this.hand, both = 1 / sqrt(1 + axis * axis), ask = clamp(want, -both, both), aim = ask * (0.84 + 0.16 * abs(ask));
      this.slide = approach(this.slide, aim, wheelRate(this.slide, aim, clamp(speed / 38, 0, 1)) * dt);
      const steer = this.slide + (on.pull || 0) * min(speed / 25, 0.5), moving = clamp((speed - 7) / 6, 0, 1), turn = clamp((abs(steer) - 0.23) / 0.47, 0, 1);
      const caught = clamp((across * steer - 0.25) / 1.75, 0, 1);
      const loose = (paved ? turn : 0) * turn * (3 - 2 * turn) * moving * (0.62 + 0.48 * gas) * (1 - lock) * (1 - 0.72 * caught) * (0.55 + 0.45 * st.tail);
      // sliding far enough out, no more turn: a long corner must not become a spin
      const steady = 0.32 * clamp(-across * steer - 2.6, 0, 1) * moving * (1 - lock), load = clamp(-this.transfer / 12, -1, 1);
      const yaw = steer * speed * ((0.235 * st.response) / (1 + 0.014 * speed * speed)) * (1 - 0.38 * (1 - traction) * moving) * (1 + 0.12 * load + 1.1 * lock + 0.1 * loose - steady);
      const turnBy = (yaw - this.yaw) * (18 - 7 * lock - 4 * clamp(speed / 38, 0, 1) + 4 * caught);
      // far more than a real tyre holds, on purpose: it is what turns the path. The hand brake
      // takes most of it away, and a pavement about half
      const hold = (paved ? 18.5 : 10.5) * st.grip * (on.side ?? 1) * traction * (1 - 0.23 * abs(load)) * (1 - 0.72 * lock);
      const settle = ((paved ? 15 : 8) * traction * (1 - 0.91 * lock)) / (1 + 3.15 * loose);
      const corner = clamp((this.yaw * speed * min(whole, 1 / 60) - across) * settle, -hold, hold);
      let thrust;
      if (this.brake > 0) thrust = -(handbrake ? 8.8 : (paved ? 13.6 : 10) * (drive.brake > 0 ? 1 : share)) * this.brake * st.brakes * traction;
      else thrust = clamp(engine, -8.1, 8.1 * st.torque * traction * max(power, 1)) * share;
      forward += (thrust - forward) * street;
      side += (corner - side) * street;
      moment += ((turnBy * s.inertia) / s.mass - moment) * street;
      rearSlip *= 1 - street;
      this.skid = loose * 0.6 + lock + max(0, abs(across) - 1.6) * 0.25;
    } else { this.slide = 0; this.skid = max(0, rearSlip - 1); }

    // ---- where that takes it ----
    const ax = forward - rolling * sign(speed) - 9.81 * (on.slope || 0) * min(pace * 2, 1), was = this.yaw;
    this.yaw += ((s.mass * moment) / s.inertia) * dt;
    // the way it goes stays where it was in the world while the nose turns under it
    const t = (was + this.yaw) * 0.5 * dt, c = cos(t), q = sin(t), A = speed + ax * dt, B = across + side * dt;
    this.along = A * c + B * q;
    this.across = B * c - A * q;
    this.turned = (this.turned || 0) + t;
    this.transfer += (forward - this.transfer) * min(dt * 16, 1);
    this.load += (side - this.load) * min(dt * 16, 1);
    this.slip = rearSlip;
    if (this.along ** 2 + this.across ** 2 < 0.0025 && !pedal) this.along = this.across = this.yaw = this.transfer = this.load = this.slip = 0;
  }
}
