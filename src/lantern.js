// The one lamp that throws shadows, in Ultra. Every other lamp in the city lights
// things without them, all together, out of one picture (field.js). This one is
// taken out of that picture and worked out for itself: his own headlights when he
// drives by night, or the street lamp he is nearest to when he is on foot. As he
// walks from one to the next the first fades back into the picture and the other
// comes out of it, so nothing is seen to change over.
import * as THREE from 'three';
import { SHARED } from './shade.js';
import { CASTERS } from './shadows.js';
import { BRIGHT } from './field.js';

const SIZE = 1024, FADE = 0.35;
const list = { visible: true, layers: { test: () => false }, children: [] }, middle = new THREE.Vector3();

export class Lantern {
  constructor(game) {
    this.game = game;
    this.lamp = null;                    // the street lamp it is now
    this.car = null;                     // or the car whose headlights it is
    this.share = 0;                      // how much of its light is taken out of the picture
    const light = (this.light = new THREE.SpotLight(0xffffff, 1));
    light.shadow.mapSize.set(SIZE, SIZE);
    light.shadow.camera.layers.enable(CASTERS);
    light.shadow.radius = 1;
    this.fresh = 0;
    list.traverse = (f) => game.scene.traverse(f);
  }

  get on() { return this.share > 0.004; }

  // which it should be, and how far in it has come
  update(dt, at, night) {
    const { game } = this, { look, player } = game, one = SHARED.one.value;
    const wanted = look.ultra && !look.inside && night > 0.05;
    const drive = player.car && !player.car.dark && player.car.beam !== 0 && player.car.type !== 'wreck' ? player.car : null;
    let lamp = null, car = null;
    if (wanted && drive) car = drive;
    else if (wanted) {
      let best = 26;
      for (const l of look.lamps.around(at.x, at.z, 30)) {
        if (!l.on || !l.flare || l.radius < 26) continue;
        const d = Math.hypot(l.x - at.x, l.z - at.z) - (l === this.lamp ? 4 : 0);
        if (d < best) { best = d; lamp = l; }
      }
    }
    const same = car ? car === this.car : lamp ? lamp === this.lamp : false;
    this.share = same ? Math.min(1, this.share + dt / FADE) : this.share - dt / FADE;
    if (this.share <= 0) { this.share = 0; this.lamp = lamp; this.car = car; }
    if (this.lamp) this.lamp.aside = this.share;
    if (this.was && this.was !== this.lamp) this.was.aside = 0;
    this.was = this.lamp;
    one[12] = 0;
    if (!this.share || !(this.lamp || this.car)) return;
    const { light } = this, tint = [0, 0, 0];
    if (this.car) {
      const c = this.car, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), x = c.pos.x + fx * (c.halfL + 0.05), z = c.pos.z + fz * (c.halfL + 0.05), y = c.pos.y + 0.78;
      light.position.set(x, y, z);
      light.target.position.set(x + fx * 12, y - 0.55, z + fz * 12);
      light.angle = 0.62;
      const high = c.beam === 2;
      light.distance = high ? 58 : 38;
      light.shadow.camera.near = 0.35;
      const g = Math.max(night, 0) * (high ? 1.5 : 1);
      tint[0] = 4.4 * g; tint[1] = 4.2 * g; tint[2] = 3.75 * g;
      one.set([x, y, z, light.distance, fx, 0, fz, 1]);
    } else {
      const l = this.lamp;
      light.position.set(l.x, l.y, l.z);
      light.target.position.set(l.x, l.y - 5, l.z + 0.01);
      light.angle = 1.17;
      light.distance = 30;
      light.shadow.camera.near = 0.6;
      tint[0] = l.r * night * BRIGHT; tint[1] = l.g * night * BRIGHT; tint[2] = l.b * night * BRIGHT;
      one.set([l.x, l.y, l.z, l.radius, 0, -1, 0, 0]);
    }
    one.set([tint[0] * this.share, tint[1] * this.share, tint[2] * this.share, this.lamp ? this.lamp.high ?? 6.4 : 0.8], 8);
    one[12] = 1;
  }

  // drawn with the sun's (shadows.js), from the same list of what throws one
  draw(map, plain, all, make, camera) {
    if (!this.on || !SHARED.one.value[12]) return;
    const { light } = this, { shadow } = light, at = light.position, far = this.car ? 34 : 22;
    if (!shadow.map) { shadow.map = make(SIZE); SHARED.oneMap.value = shadow.map.depthTexture; }
    list.children.length = 0;
    for (const o of all) {
      // people, cars, trees and what stands on the pavement; the buildings are too big to be worth it
      const ball = o.isBatchedMesh || o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
      if (o.isSkinnedMesh) middle.setFromMatrixPosition(o.matrixWorld);
      else {
        if (!ball || ball.radius > 60) continue;
        middle.copy(ball.center).applyMatrix4(o.matrixWorld);
      }
      const r = o.isSkinnedMesh ? 2 : ball.radius;
      if (Math.abs(middle.x - at.x) > far + r || Math.abs(middle.z - at.z) > far + r) continue;
      list.children.push(o);
    }
    this.drawn = list.children.length;
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    map.needsUpdate = true;
    plain.call(map, [light], list, camera);
    SHARED.oneWay.value.copy(shadow.matrix);
  }
}
