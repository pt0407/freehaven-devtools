// Shop names. All of them are made up.
import * as THREE from 'three';
import { once } from '../pace.js';

const NAMES = { shop: ['HOLLIS HARDWARE', 'THE CORNER BAKERY', 'PARSONS PHARMACY', 'BLUEBIRD CAFE', 'MAIN STREET BOOKS', 'DOVER & SONS JEWELERS', 'KEYSTONE LOAN & TRUST', 'OLD MILL ANTIQUES', 'TWIN PINES LIQUOR', 'RITA\'S HAIR STUDIO', 'NORTH END BARBER', 'GOLDEN WOK', 'SPIN CYCLE LAUNDRY', 'VALLEY FLORIST', 'BIG AL\'S PAWN', 'COPPER KETTLE TAVERN'],
  gas: ['MERIDIAN', 'PETROLA', 'ROADRUNNER FUEL', 'EAGLE ONE GAS'], burger: ['BURGER BARON', 'CLUCKERS', 'TACO TORO', 'PATTY PALACE'], diner: ['MOONLIGHT DINER', 'ROUTE 9 DINER', 'THE SILVER SPOON', 'DOTTIE\'S'],
  bigbox: ['VALUMAX', 'HOMESTEAD DEPOT', 'MEGAMART', 'BARGAIN BARN'], motel: ['STARLITE MOTEL', 'SLEEPY PINE MOTEL', 'THE WAYSIDE INN', 'BUDGET NIGHTS'] };
const ALL = Object.values(NAMES).flat(), FACES = ['800 58px "Arial Narrow", Arial', '700 52px Georgia', 'italic 700 54px Georgia', '900 54px Impact, "Arial Black"', '700 52px "Trebuchet MS"'], INK = ['#fff6e0', '#ffffff', '#ffd75e', '#f4ecd8'];

export class Boards {
  constructor(scene, night) {
    const c = document.createElement('canvas'), n = ALL.length;
    c.width = 1024; c.height = n * 64;
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    ALL.forEach((name, i) => { g.font = FACES[i % 5]; g.fillStyle = INK[i % 4]; g.fillText(name, 512, i * 64 + 33, 960); });
    const map = once(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const material = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.4 });
    material.onBeforeCompile = (shader) => { shader.uniforms.night = night; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float line;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y = 1.0 - (line + 1.0 - uv.y) / ${n.toFixed(1)}; vEmissiveMapUv = vMapUv;`); shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb * (0.2 + night * 3.0);'); };
    this.line = new THREE.InstancedBufferAttribute(new Float32Array(256), 1);
    const plane = new THREE.PlaneGeometry(1, 1); plane.setAttribute('line', this.line);
    this.mesh = new THREE.InstancedMesh(plane, material, 256);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  set(lots, models, library) {
    const m = new THREE.Matrix4();
    let n = 0;
    for (const h of lots) (models[h.id].plan.boards || []).forEach(([x, y, z, w, tall], k) => {
      if (n >= 256) return;
      const list = NAMES[library.list[h.id].recipe.use] || NAMES.shop, pick = ALL.indexOf(list[Math.floor((h.r * 9973 + k * 5) % list.length)]), wide = Math.min(w * 0.94, tall * 0.86 * 14);
      m.makeScale(wide, tall * 0.86, 1).setPosition(x, y, z).premultiply(h.matrix || new THREE.Matrix4());
      this.mesh.setMatrixAt(n, m); this.line.array[n++] = pick;
    });
    this.mesh.count = n; this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = this.line.needsUpdate = true;
  }
}
