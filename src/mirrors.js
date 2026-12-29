// What car paint and glass see, in Ultra: the real street round about, windows and
// lamps and all, in place of the sky alone. Six small pictures from where he is, one
// every few frames, made into one that rough and smooth things can both be lit by.
import * as THREE from 'three';
import { AROUND } from './cargen/index.js';

const SIDE = 128, EVERY = 5;             // the same size as the sky's own, or every shader would be built again

export class Mirrors {
  constructor(game) {
    this.game = game;
    this.cube = new THREE.WebGLCubeRenderTarget(SIDE, { type: THREE.HalfFloatType });
    this.eye = new THREE.CubeCamera(0.3, 900, this.cube);
    this.eye.layers.set(1);
    for (const c of this.eye.children) c.layers.set(1);
    this.face = 0;
    this.count = 0;
    this.env = null;
    this.at = new THREE.Vector3(1e9, 0, 0);
    this.worn = new Set();
  }

  // a car's own materials, looked up once
  #skins(car) {
    if (car.skins && car.skinsAt > this.count - 40) return car.skins;
    const found = new Set();
    car.rig?.group?.traverse?.((o) => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial && /^car/.test(m.customProgramCacheKey?.() || '')) found.add(m); });
    car.skinsAt = this.count;
    return (car.skins = [...found]);
  }

  dress(on) {
    const { fleet, scene, player } = this.game, k = scene.environmentIntensity;
    for (const car of fleet.cars) {
      if (on && Math.hypot(car.pos.x - player.at.x, car.pos.z - player.at.z) > 140) continue;
      for (const m of this.#skins(car)) {
        m.envMap = on ? this.env.texture : null;
        m.envMapIntensity = on ? k : 1;
        if (on) this.worn.add(m); else this.worn.delete(m);
      }
    }
    if (!on) { for (const m of this.worn) m.envMap = null; this.worn.clear(); }
  }

  off() { if (this.env && this.worn.size) this.dress(false); AROUND.real = false; this.face = 0; }

  update() {
    const { game } = this, { renderer, scene, player, look } = game;
    if (!look.ultra || look.inside) { if (this.worn.size) this.off(); return; }
    if (this.env) this.dress(true);
    if (++this.count % EVERY && this.env) return;
    if (this.face === 0) { this.at.set(player.at.x, player.at.y + 1.6, player.at.z); this.eye.position.copy(this.at); this.eye.updateMatrixWorld(); }
    if (this.eye.coordinateSystem !== renderer.coordinateSystem) { this.eye.coordinateSystem = renderer.coordinateSystem; this.eye.updateCoordinateSystem(); }
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    do {
      const eye = this.eye.children[this.face];
      eye._reversedDepth = game.camera.reversedDepth;
      eye.updateProjectionMatrix();
      renderer.setRenderTarget(this.cube, this.face);
      renderer.render(scene, eye);
      this.face++;
    } while (!this.env && this.face < 6);
    if (this.face === 6) {
      this.face = 0;
      this.pmrem ||= new THREE.PMREMGenerator(renderer);
      this.cube.texture.needsPMREMUpdate = true;
      this.env = this.pmrem.fromCubemap(this.cube.texture, this.env);
      AROUND.real = true;
    }
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = auto;
  }
}
