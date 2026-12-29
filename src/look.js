// How the picture looks: the light of the hour off the clock and the weather, rooms, and
// how a picture is put together (light/picture.js: soft edges, dark corners, glow, what
// the eye is used to, colours like a camera's). Ultra (U) adds light seen in the air,
// mirrors of the real street, finer shadows and more pixels.
import * as THREE from 'three';
import { AIR, SHARED, set, put } from './shade.js';
import { sunAt } from './sky.js';
import { Heights } from './field.js';
import { RoomLight } from './roomlight.js';
import { NIGHT } from './world.js';
import { awake } from './bldgen/materials.js';
import { settings } from './settings.js';
import { Picture } from './light/picture.js';
import { capacity, follow, moving } from './light/motion.js';
import { Beams } from './beams.js';
import { Lantern } from './lantern.js';
import { Mirrors } from './mirrors.js';

const RAD = Math.PI / 180;
// at night the lamps count for this much of what a camera set for them would show, so that
// is given back when the picture is made; and how bright a street under lamps is, as a power of two
const DARKER = 0.625, NIGHTLY = -5;
// how many pixels the picture has to a point of the screen
const CANVAS = 1.6;
const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const CLEAR = { sun: 1, fog: 1, sky: 1, rain: 0, cover: 0, snow: 0 };
const put3 = (row, r, g, b) => set(row, r, g, b), scale3 = (row, k) => { for (let i = row * 4; i < row * 4 + 3; i++) AIR[i] *= k; };
// the parts of a body: from which joint to which, how thick, and how far it goes on past the end, in metres
const PARTS = [['Pelvis', null, 0.19, 0.1], ['Spine1', 'Neck', 0.2, 0.06], ['Head', null, 0.15, 0.16], ...['L', 'R'].flatMap((s) => [
  [`${s}_UpperArm`, `${s}_Forearm`, 0.085, 0.02], [`${s}_Forearm`, `${s}_Hand`, 0.075, 0.2], [`${s}_Thigh`, `${s}_Calf`, 0.115, 0.03], [`${s}_Calf`, `${s}_Foot`, 0.1, 0.12]])];
const FLAT = [0.42, 0.98, 0.42], RODE = [0, 0.95, 0], RIDES = [0.45, 0.98, 0.95], UNDER = [0.35, 0.98, 0.95];
const mid3 = [0, 0, 0], half3 = [0, 0, 0];
function limbs(person) {
  if (!person?.bones?.Head || person.root.visible === false) return false;
  person.root.updateMatrixWorld(true);
  for (const [name, end, thick, past] of PARTS) {
    const bone = person.bones[name], next = person.bones[end];
    if (!bone || (end && !next)) continue;
    // a joint's own x runs along the limb; the bones may have a measure of their own
    const e = bone.matrixWorld.elements, k = 1 / (Math.hypot(e[0], e[1], e[2]) || 1), long = next ? next.position.length() : 0, from = next ? -0.04 * k : -thick * k, to = long + (next ? past : thick) * k;
    mid3[0] = (from + to) / 2 + (next ? 0 : (past - thick) * 0.5 * k); half3[0] = (to - from) / 2; half3[1] = half3[2] = thick * k;
    follow(bone, bone.matrixWorld, mid3, half3);
  }
  return true;
}
const where = new THREE.Matrix4(), CAR = [0, 0.88, 0], MAN = [0, 0.99, 0], MANS = [0.5, 0.95, 0.5], size3 = [0, 0, 0];
// the picture is laid out finer than the scene is drawn: a few pictures add up to it
export const FINER = 0.8;
export const LAMPS = { street: [4.4, 3.25, 1.95] };
const SIGNAL = { red: [1, 0.1, 0.05], amber: [1, 0.55, 0.06], green: [0.08, 1, 0.42] };
const SHOPS = [[1.5, 1.15, 0.72], [1.25, 1.2, 1.05], [1.6, 1.0, 0.55], [1.1, 1.2, 1.3], [1.5, 1.2, 0.8]];

export class Look {
  constructor(game) {
    this.game = game;
    const { scene, sun } = game;
    this.sky = game.sky;
    this.way = new THREE.Vector3();          // to the sun
    this.moon = new THREE.Vector3();
    this.light = new THREE.Vector3(0, 1, 0); // to whichever of them is lighting things
    this.night = 0;
    this.inside = false;
    this.last = performance.now();
    sun.shadow.radius = 2.5;
    this.ultra = false;
    this.heights = new Heights(game);
    this.lamps = game.lamps;
    this.rooms = new RoomLight(game);
    // `used`: how bright a view the eye is used to, as a power of two; `asked`: what the hour asks for
    this.seeing = { used: { value: -2.15 }, asked: { value: 1 } };
    this.picture = new Picture(game.renderer, SHARED, this.seeing);
    this.lantern = new Lantern(game);
    this.mirrors = new Mirrors(game);
    this.#stand();
    this.hour(game.clock.hour);
    if (settings.values.ultra) this.setUltra(true);
  }

  // the lamps that are always there: over the kerbs, and what falls out of shop windows
  #stand() {
    const { world } = this.game;
    for (const l of world.lamps) {
      const x = l.x + Math.cos(l.yaw) * 1.2, z = l.z - Math.sin(l.yaw) * 1.2;
      const lamp = this.lamps.add('street', x, world.heightAt(x, z) + 6.15, z, 42, LAMPS.street, 0.62);
      l.light = lamp;
    }
    for (const s of world.buildings.shops) {
      const tint = SHOPS[(Math.abs(Math.round(s.x * 7 + s.z * 3)) % SHOPS.length)];
      this.lamps.add('shops', s.x + s.nx * 0.7, 2.6, s.z + s.nz * 0.7, 4.5 + Math.min(4, s.len * 0.5), tint, 0, null, 2.4, Math.min(3, s.len * 0.32));
    }
  }

  // 0 between the towers of a city, 1 under a wide sky
  #open() {
    const { state, player } = this.game, p = player?.at;
    if (!state?.giga || !p) return (this.wide = 0);
    const size = state.sizes[0], town = state.town(p.x, p.z), want = state.surveyed(Math.floor(p.x / size), Math.floor(p.z / size)) ? 0 : town?.city ? smooth(0.1, 0.34, town.share) : 1;
    const jump = !this.wideAt || Math.abs(p.x - this.wideAt[0]) + Math.abs(p.z - this.wideAt[1]) > 300;
    this.wideAt = [p.x, p.z];
    return (this.wide = jump ? want : this.wide + (want - this.wide) * 0.03);
  }

  // the light at any minute of the day, under whatever weather there is
  hour(h) {
    const { scene, sun } = this.game, w = { ...CLEAR, ...this.game.weather?.now }, { sky } = this, u = sky.uniforms, hop = Math.abs(h - (this.clocked ?? h));
    this.inside = false;
    // hours later at a stroke: nothing of the last picture belongs in this one
    if (hop > 0.2 && hop < 23.8) this.picture.forget();
    this.clocked = h;
    sky.dome.visible = true;
    sunAt(h, this.way);
    const up = Math.asin(this.way.y) / RAD, night = (this.night = 1 - smooth(-8, 5, up)), lid = w.cover, flash = this.game.weather?.flash || 0;
    // what was laid over the light of the last picture (a room, a flash, high walls) comes off again
    if (this.touched) { sky.last[0] = 9; this.touched = false; }
    sky.light(this.way, { cover: lid, rain: w.rain, snow: w.snow, fog: w.fog });

    // the sun until it is under, then the moon, with a moment of neither between
    sunAt((h + 12.8) % 24, this.moon);
    const age = (this.game.clock.day + 11) % 29.5 / 29.5, full = 0.5 - 0.5 * Math.cos(age * Math.PI * 2);
    const moonlit = smooth(-5.5, -11, up), open = this.#open(), { r, g, b } = sky.sunlight, most = Math.max(r, g, b);
    if (moonlit > 0) {
      this.light.copy(this.moon);
      if (this.light.y < 0.45) { this.light.y = 0.45; this.light.normalize(); }
      sun.color.setRGB(0.62, 0.74, 1);
      // the moon is nothing much beside street lamps
      sun.intensity = (0.1 + 0.2 * full) * moonlit * (1 - lid * 0.75) * mix(0.42, 1, open);
    } else {
      this.light.copy(this.way);
      if (this.light.y < 0.035) { this.light.y = 0.035; this.light.normalize(); }
      if (most > 0) sun.color.copy(sky.sunlight).multiplyScalar(1 / most);
      sun.intensity = most * Math.PI;
    }
    this.moonlit = moonlit;
    u.moonWay.value.copy(this.moon);
    u.phase.value = age * Math.PI * 2;
    u.moonlight.value = moonlit * full * (1 - lid);

    // what comes off the sunlit parts of the streets, place by place: field.js
    set(13, sun.color.r * sun.intensity * 0.42, sun.color.g * sun.intensity * 0.385, sun.color.b * sun.intensity * 0.34, 1);
    // one sees so far, and what lies beyond is the sky
    put(4, 3, 5400 * settings.values.view * Math.min(1, Math.max(0.12, w.fog * 1.1)));
    this.haze = Math.min(1, Math.max(0, 1700 / (mix(2700, 1700, night) * settings.values.view * w.fog) - 1.2) * 0.12);
    if (flash > 0.01) {
      for (const row of [1, 2, 4]) for (let c = 0; c < 3; c++) AIR[row * 4 + c] += flash * [0.8, 0.88, 1][c] * (row === 1 ? 1.4 : 0.5);
      this.touched = true;
    }
    scene.environmentIntensity = 1;
    scene.fog.color.setRGB(...sky.skyline);
    this.seeing.used.value = mix(-2.15, NIGHTLY, night);
    this.seeing.asked.value = mix(1, 1 / DARKER, night ** 1.4) * settings.values.brightness;
    NIGHT.value = night;
    this.game.world.lampGlass.emissiveIntensity = 0.3 + night * 5.5;
    awake(h, performance.now() / 1000);
  }

  // between high walls at night: hardly any sky gets down there
  alley(k = 1) {
    this.game.sun.intensity *= 1 - 0.7 * k;
    for (const row of [1, 2, 3, 4, 14]) scale3(row, 1 - 0.55 * k);
    this.touched = true;
  }

  // ---- rooms ----

  // the street as it looks from this door, kept for the windows inside
  glimpse(door, high) { this.rooms.outside(door, high); }

  enter(room, door = null) {
    if (!room.parts) return;
    this.room = room;
    this.rooms.enter(room, door);
    if (room.view) {
      room.view.material.map = this.rooms.street.texture;
      room.view.material.needsUpdate = true;
    }
    this.frame();
    this.lit = this.game.clock.total;
    this.indoors();
    this.update(this.game.player.at);
    this.rooms.reflect();
    this.picture.forget();
  }

  // the shadow map drawn in to the size of the room
  frame() {
    const { sun } = this.game, { room } = this, reach = Math.hypot(room.w, room.d) / 2 + 0.6;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    sun.shadow.camera.updateProjectionMatrix();
    (this.middle ||= new THREE.Vector3()).set(room.cx, 0, room.cz + room.d / 2);
  }

  leave() {
    if (!this.room) return;
    this.room = null;
    this.rooms.leave();
    this.game.graphics();
    this.hour(this.game.clock.hour);
    this.sky.reflect(0, true);
    this.picture.forget();
  }

  flick() {
    const { room } = this;
    if (!room) return;
    room.lit = !room.lit;
    this.relight = true;
  }

  // the sun cannot see into a room, so the room lights itself
  indoors() {
    const { scene, sun } = this.game, { room } = this;
    this.inside = this.touched = true;
    this.sky.dome.visible = false;
    if (room) {
      const { clock } = this.game;
      // an hour gone, or the switch: the light is worked out again
      if (this.relight || (room.view && Math.abs(clock.total - this.lit) > 75)) {
        this.relight = false;
        this.lit = clock.total;
        this.rooms.again();
      }
      const beam = this.rooms.sun, most = beam ? Math.max(beam.r, beam.g, beam.b) : 0;
      if (beam) {
        this.light.copy(beam);
        sun.color.setRGB(beam.r / most, beam.g / most, beam.b / most);
        sun.intensity = Math.min(7, most * 0.85);
      } else {
        this.light.set(0.16, 0.95, -0.26).normalize();
        sun.color.set(0xfff1dc);
        sun.intensity = room.lit ? 0.55 : 0;
      }
      for (const m of room.solid || []) m.castShadow = !!beam;
      if (room.glow) room.glow.color.setScalar(room.lit ? 1.35 : 0.5);
      if (room.view) room.view.material.color.setScalar(mix(3.4, 1.3, this.night) * Math.min(1.6, Math.max(0.7, this.rooms.gain)));
      scene.environmentIntensity = 1;
      set(0, this.light.x, this.light.y, this.light.z);
      set(4, 0, 0, 0, 1e6);
      put(1, 3, 0);
      set(5, 0, 0, 0);
      this.seeing.used.value = -2.6;
      this.seeing.asked.value = 0.9 * settings.values.brightness;
      NIGHT.value = 0;
      return;
    }
    sun.color.set(0xfff1dc);
    sun.intensity = 0.9;
    this.light.set(0.18, 0.93, -0.32);
    // an even light from all round, where nobody has worked out a better one
    put3(1, 0.5, 0.47, 0.43); put3(2, 0.21, 0.18, 0.15); put3(3, 0, 0, 0); put3(14, 0, 0, 0);
    scene.environmentIntensity = 0.3;
    set(4, 0.3, 0.28, 0.25, 1e6);
    put(1, 3, 0);
    set(5, 0, 0, 0);
    this.seeing.used.value = -2.4;
    this.seeing.asked.value = settings.values.brightness;
    NIGHT.value = 0;
  }

  // Ultra's own light is in the shaders behind the kind of haze the scene has. They are
  // made beside the running game and swapped in when they are there
  setUltra(on) {
    const { scene, renderer, camera } = this.game;
    this.plain ||= scene.fog;
    this.rich ||= new THREE.FogExp2(0xb9c8d8, 1e-5);
    this.rich.color = this.plain.color;
    const want = on ? this.rich : this.plain, now = scene.fog, turn = this.turn = (this.turn || 0) + 1;
    if (want !== now) {
      if (this.game.last && renderer.compileAsync) {
        scene.fog = want;
        const made = renderer.compileAsync(scene, camera);
        scene.fog = now;
        made.finally(() => { if (this.turn === turn) scene.fog = want; });
      } else scene.fog = want;
    }
    this.ultra = on;
    if (on) this.beams ||= new Beams(this.game);
    settings.set('ultra', on);
    this.resize();
    this.game.extra?.set(on);
    if (!on) this.mirrors.off();
    return on;
  }

  // `ratio` is the setting: the scene is drawn at a part of what the canvas has, and moving
  // that part costs nothing but the drawing itself
  resize() {
    const { renderer, ratio } = this.game, fine = Math.min(devicePixelRatio, this.ultra ? 2 : CANVAS);
    if (renderer.getPixelRatio() !== fine) renderer.setPixelRatio(fine);
    this.picture.share = Math.min(1, Math.round(ratio * FINER / fine * 50) / 50);
    this.dots = innerHeight * fine * this.picture.share;
    this.beams?.setSize(innerWidth * fine * this.picture.share, innerHeight * fine * this.picture.share);
  }

  // last thing before the picture is drawn: the pictures from above, and the sky's own
  update(at) {
    const { sun, camera, weather } = this.game;
    if (this.inside && this.room) at = this.middle;
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const reach = sun.shadow.camera.right, { shadows } = this.game;
    shadows.aim(at, this.light);
    put(6, 0, (AIR[24] + dt) % 600);
    put(6, 2, reach);
    put(9, 0, shadows.at.x);
    put(9, 1, shadows.at.z);
    if (this.inside) {
      this.heights.off();
      put(6, 1, 0);
      this.blasts();
      this.lamps.update(dt, at, camera, 0, 0, false);
      return;
    }
    if (weather) {
      put(1, 3, weather.wet);
      set(5, weather.snowed, weather.wet * weather.wet * 0.44, weather.now.rain);
      this.sky.uniforms.flash.value = weather.flash;
    }
    this.lantern.update(dt, this.game.player.at || at, smooth(0.12, 0.6, this.night));
    shadows.lantern = this.lantern;
    this.lights(dt);
    this.heights.update(dt, at, this.light, reach);
    this.lamps.update(dt, at, camera, smooth(0.12, 0.6, this.night), AIR[25]);
    const { state } = this.game;
    this.sky.update(dt, camera.position, state?.fx || 0, state?.fz || 0, AIR[25]);
    this.sky.reflect(dt);
  }

  // shots, blasts and fires, day or night, in the street or in a room
  blasts() {
    const { fx, burning } = this.game;
    for (const f of fx?.lights || []) {
      const k = Math.min(9, f.left * 0.05 + 0.6), wide = Math.min(32, 5 + Math.sqrt(f.power) * 1.3);
      this.lamps.flash(f.x, f.y + 0.4, f.z, wide, f.color.r * k, f.color.g * k, f.color.b * k, f.power > 100 ? 5 : 0.5);
    }
    for (const b of burning || []) {
      const k = 1.6 + Math.random() * 0.9;
      this.lamps.flash(b.car.pos.x, b.car.pos.y + 1.6, b.car.pos.z, 13, k * 1.9, k * 0.85, k * 0.25, 1.6);
    }
  }

  // what is lit and moving: headlights, tail lights and sirens
  lights(dt) {
    const { fleet, camera, player } = this.game, { lamps } = this;
    const dark = smooth(0.12, 0.5, this.night), gloom = Math.max(dark, (this.game.weather?.now.rain || 0) * 0.6);
    this.beat = (this.beat || 0) + dt;
    this.blasts();
    // the signals throw their colour down on the crossing
    const { signals } = this.game;
    if (gloom > 0) {
      for (const h of signals.heads) {
        const c = SIGNAL[signals.state(h.axis)], k = gloom * 2.4;
        lamps.flash(h.x, h.y, h.z, 9, c[0] * k, c[1] * k, c[2] * k, 0.36, h.fx, h.fz, -1, 5.6);
      }
    }
    for (const car of fleet.cars) {
      if (car.type === 'wreck') continue;
      const gap = car.pos.distanceTo(camera.position);
      if (gap > 260) continue;
      const sin = Math.sin(car.yaw), cos = Math.cos(car.yaw), y = car.pos.y;
      if (car.trick?.siren || car.type === 'police' && car.siren !== false && (this.game.police?.level > 0 || car.chasing)) {
        const red = Math.floor(this.beat * 5) % 2, flash = 3.4 * (0.5 + 0.5 * Math.sin(this.beat * 34) ** 2);
        lamps.flash(car.pos.x, y + 1.9, car.pos.z, 17, red ? flash : 0, 0.05, red ? 0 : flash * 1.35, 1.1);
      }
      if (car.type === 'parked' && !car.beam || !gloom || car.dark && car === player.car || car.beam === 0) continue;
      const lit = gap < 170, high = car.beam === 2 ? 1.55 : 1;
      for (const side of [-1, 1]) {
        const x = car.pos.x + sin * car.halfL + cos * car.halfW * 0.72 * side, z = car.pos.z + cos * car.halfL - sin * car.halfW * 0.72 * side;
        const own = car === this.lantern.car ? 1 - this.lantern.share : 1;
        if (lit && side > 0 && own) lamps.flash(car.pos.x + sin * car.halfL, y + 0.95, car.pos.z + cos * car.halfL, 34 * high, 2.1 * gloom * own * high, 2.0 * gloom * own * high, 1.75 * gloom * own * high, 0, sin, cos, 0.2);
        lamps.flash(x, y + 0.68, z, 0, 3.4 * gloom, 3.25 * gloom, 2.9 * gloom, 0.36, sin, cos, 0.2);
        const bx = car.pos.x - sin * car.halfL + cos * car.halfW * 0.74 * side, bz = car.pos.z - cos * car.halfL - sin * car.halfW * 0.74 * side;
        const stop = car.braking ? 2.6 : 1;
        lamps.flash(bx, y + 0.8, bz, 0, 1.5 * stop * gloom, 0.05, 0.03, 0.2 + 0.06 * stop, -sin, -cos, -1);
        if (lit && side > 0) lamps.flash(car.pos.x - sin * (car.halfL + 0.3), y + 0.8, car.pos.z - cos * (car.halfL + 0.3), 4.6, 0.62 * stop * gloom, 0.03, 0.02, 0);
      }
    }
  }

  // the things that go their own way, for the picture to add up what is the same on them
  #movers() {
    const { fleet, player, crowd, camera } = this.game, eye = camera.position;
    for (const car of fleet.cars) {
      if (car.pos.distanceToSquared(eye) > 150 * 150) continue;
      (car.userData ||= {}).own = car === player.car;
      size3[0] = car.halfW + 0.12; size3[1] = 0.84; size3[2] = car.halfL + 0.12;
      CAR[1] = 0.85;
      follow(car, where.makeRotationY(car.yaw).setPosition(car.pos), CAR, size3);
    }
    const man = (o, pos, yaw) => { if (pos.distanceToSquared(eye) < 60 * 60) follow(o, where.makeRotationY(yaw).setPosition(pos), MAN, MANS); };
    // close by, an arm goes its own way and not the body's
    if (!player.car && !limbs(player.person)) man(player, player.pos, player.yaw || 0);
    let whole = 5;
    for (const ped of crowd.peds) if (!ped.ragdoll && !(whole > 0 && ped.pos.distanceToSquared(eye) < 200 && limbs(ped.person) && whole--)) man(ped, ped.pos, ped.person?.root.rotation.y || 0);
    const { rides } = this.game;
    const wheeled = (o, group, yaw, half) => { if (group.position.distanceToSquared(eye) < 80 * 80) follow(o, where.makeRotationY(yaw).setPosition(group.position), RODE, half); };
    for (const r of rides?.riders || []) wheeled(r, r.group, r.yaw, RIDES);
    if (rides?.on) wheeled(rides.on, rides.on.group, rides.on.yaw, UNDER);
    // the crowd farther off, as far as there is room for it
    const walkers = this.game.density?.walkers, e = camera.matrixWorld.elements;
    for (let i = 0; walkers && i < walkers.length && moving.count < capacity - 8; i++) {
      const w = walkers[i], x = w.x - eye.x, z = w.z - eye.z, d = x * x + z * z;
      if (d < 90 * 90 && -(x * e[8] + z * e[10]) > 0.4 * Math.sqrt(d)) follow(w, where.makeTranslation(w.x, w.y, w.z), MAN, FLAT);
    }
  }

  // the cars and the people nearest to the eye: hardly any light gets under them
  #stands() {
    const { fleet, player, crowd, camera } = this.game, eye = camera.position, { shCars, shFeet } = SHARED, near = [], feet = [];
    if (!this.inside) for (const car of fleet.cars) { const d = car.pos.distanceToSquared(eye); if (d < 2500 && !(car.airborne > 0.3)) near.push([d, car]); }
    for (const ped of crowd.peds) { const d = ped.pos.distanceToSquared(eye); if (d < 900 && !ped.ragdoll) feet.push([d, ped.pos]); }
    if (!player.car) feet.push([0, player.pos]);
    near.sort((a, b) => a[0] - b[0]); feet.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < 8; i++) {
      const car = near[i]?.[1], at = i * 8;
      shCars.value[at] = car ? car.pos.x : 1e6;
      if (!car) continue;
      shCars.value[at + 1] = car.pos.z; shCars.value[at + 2] = Math.sin(car.yaw); shCars.value[at + 3] = Math.cos(car.yaw);
      shCars.value[at + 4] = car.halfW; shCars.value[at + 5] = car.halfL; shCars.value[at + 6] = car.pos.y;
    }
    for (let i = 0; i < 10; i++) { const p = feet[i]?.[1], at = i * 3; shFeet.value[at] = p ? p.x : 1e6; if (p) { shFeet.value[at + 1] = p.y; shFeet.value[at + 2] = p.z; } }
  }

  render() {
    const { scene, camera } = this.game;
    if (!this.dots) this.resize();
    if (this.ultra) {
      this.mirrors.update();
      this.game.extra?.reflect();
    }
    SHARED.shTurn.value = (this.picture.turn + 1) % 64;
    this.#movers();
    this.#stands();
    this.picture.draw(scene, camera, this.ultra ? (drawn, depth) => this.beams.lay(drawn, depth) : null);
  }
}
