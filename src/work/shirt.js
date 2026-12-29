// A shirt laid flat that is folded by hand: the left third over, the right third
// over, the hem up to the collar. Each fold turns about its own line.
import * as THREE from 'three';
import { PRINT } from '../acts/items.js';

const PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const NU = 40, NV = 48, SIDE = 0.125, HALF = 0.03, TALL = 0.66;
let knit = null, tags = {};
const stitches = () => {
  if (knit) return knit;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) { g.strokeStyle = '#eee'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 7); g.lineTo(x + 8, y); g.stroke(); }
  knit = new THREE.CanvasTexture(c); knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.repeat.set(38, 38); knit.anisotropy = 8; return knit;
};
// the paper tag that hangs from the neck, with its size
const tagOf = (size) => { if (tags[size]) return tags[size]; const c = document.createElement('canvas'); c.width = 128; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 128, 200); g.fillStyle = '#1c1c1e'; g.textAlign = 'center'; g.font = '900 84px Arial'; g.fillText(size, 64, 104); g.font = '700 17px Georgia, serif'; g.fillText('NORTH & PIKE', 64, 30); for (let i = 0; i < 26; i++) if (i % 3) g.fillRect(16 + i * 3.8, 134, 1 + i % 3, 44); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (tags[size] = t); };
void PRINT;

// half of its width at a height from the hem (0) to the shoulders (1), and how far down its neck is
const half = (v) => 0.232 + 0.006 * Math.sin(v * 9) + smooth(0.665, 0.70, v) * 0.128 - smooth(0.74, 1, v) * 0.045;
export class Shirt {
  constructor(colour, size, { stripe = null } = {}) {
    Object.assign(this, { colour, size, spec: {}, settling: 1, owner: null, turned: [0, 0, 0], shape: [{ box: [0, 0.015, 0], half: [0.12, 0.015, 0.16] }] });
    this.object = new THREE.Group();
    const n = (NU + 1) * (NV + 1), g = (this.geometry = new THREE.BufferGeometry()), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), index = [], base = new THREE.Color(colour), dark = base.clone().multiplyScalar(0.72), band = stripe && new THREE.Color(stripe), c = new THREE.Color();
    this.flat = new Float32Array(n * 3);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const v = j / NV, u = i / NU * 2 - 1, at = j * (NU + 1) + i, x = u * half(v), drop = (1 - Math.min(1, Math.abs(x) / 0.36)) * 0 + smooth(0.68, 1, v) * Math.max(0, Math.abs(x) - 0.09) * 0.42, neck = smooth(0.8, 1, v) * Math.max(0, 1 - (x / 0.085) ** 2) * 0.045;
      const z = TALL / 2 - v * TALL + drop + neck, y = 0.004 + 0.0025 * Math.sin(x * 31 + z * 12) * Math.sin(z * 27 - x * 9) + 0.0015 * Math.sin(x * 70 + 2);
      this.flat.set([x, Math.max(0.001, y) + 0.003 * (1 - Math.abs(u) ** 8), z], at * 3); uv[at * 2] = x + 0.5; uv[at * 2 + 1] = z + 0.5;
      // hem, cuffs and collar are double
      const edge = v < 0.03 || Math.abs(u) > 0.955 && v > 0.68 || neck > 0.032 && v > 0.97 || neck > 0.035; c.copy(base); if (band && Math.floor(z / 0.05 + 40) % 2) c.copy(band); if (edge) c.lerp(dark, 0.55); c.toArray(col, at * 3);
      if (i < NU && j < NV) index.push(at, at + 1, at + NU + 1, at + 1, at + NU + 2, at + NU + 1);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(index);
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, bumpMap: stitches(), bumpScale: 0.7, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.object.add(this.mesh);
    this.tag = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.053).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tagOf(size), roughness: 0.7, side: THREE.DoubleSide })); this.object.add(this.tag);
    this.pose();
  }
  get folded() { return this.turned.every((t) => t > PI - 0.01); }
  pose() {
    const p = this.geometry.attributes.position, [L, R, B] = this.turned, sL = Math.sin(L), cL = Math.cos(L), sR = Math.sin(R), cR = Math.cos(R), sB = Math.sin(B), cB = Math.cos(B);
    for (let i = 0; i < p.count; i++) {
      let x = this.flat[i * 3], y = this.flat[i * 3 + 1], z = this.flat[i * 3 + 2];
      if (L && x < -SIDE) { const d = -SIDE - x; x = -SIDE - d * cL; y = y * cL + d * sL + 0.0075 * (L / PI); }
      if (R && x > SIDE) { const d = x - SIDE; x = SIDE + d * cR; y = y * cR + d * sR + 0.0115 * (R / PI); }
      if (B && z > HALF) { const d = z - HALF; z = HALF + d * cB; y = y * cB + d * sB + 0.026 * (B / PI); }
      p.setXYZ(i, x, Math.max(0.0012, y), z);
    }
    p.needsUpdate = true; this.geometry.computeVertexNormals();
    const up = B > 2 ? 0.0275 : 0.012; this.tag.position.set(0.035, up, -TALL / 2 + 0.085); this.tag.rotation.y = 0.2;
  }
  fold(k, angle) { this.turned[k] = clamp(angle, 0, PI); this.pose(); }
  shut() { this.turned = [PI, PI, PI]; this.pose(); return this; }
  // which fold a place on it belongs to
  part(x, z) { if (!this.turned[0] && x < -SIDE - 0.02) return 0; if (!this.turned[1] && x > SIDE + 0.02) return 1; if (!this.turned[2] && z > HALF + 0.09) return 2; return -1; }
  tick() {}
  dispose() { this.geometry.dispose(); this.material.dispose(); this.tag.geometry.dispose(); this.tag.material.dispose(); }
}
export const FOLD = { SIDE, HALF };
