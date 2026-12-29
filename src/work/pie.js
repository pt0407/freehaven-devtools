// A pizza from a ball of dough to a boxed one: its edge is wherever it has been
// pushed to, what is on it is painted where it was put, and it bakes.
import * as THREE from 'three';
import { Item } from '../acts/items.js';
import { clay } from '../acts/clay.js';

const N = 72, RINGS = 14, TAU = Math.PI * 2, SIZE = 768, FULL = 0.165, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c.getContext('2d'); };
let flour = null;

export class Pie {
  constructor() {
    this.R = new Float32Array(N).fill(0.056);
    this.baked = 0; this.cuts = []; this.on = {}; this.grid = { sauce: new Uint8Array(324), shreds: new Uint8Array(324) };
    this.object = new THREE.Group(); this.object.userData.item = this; this.spec = {}; this.settling = 1; this.owner = null;
    this.shape = [{ box: [0, 0.01, 0], half: [0.16, 0.01, 0.16] }];
    const n = (RINGS + 2) * N + 1, g = (this.geometry = new THREE.BufferGeometry()), uv = new Float32Array(n * 2), index = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let r = 0; r <= RINGS + 1; r++) for (let i = 0; i < N; i++) { const k = Math.min(1, r / RINGS), a = i / N * TAU, at = r * N + i; uv[at * 2] = 0.5 + Math.cos(a) * k * 0.5; uv[at * 2 + 1] = 0.5 - Math.sin(a) * k * 0.5; if (r <= RINGS) { const j = (i + 1) % N; index.push(at, r * N + j, at + N, at + N, r * N + j, (r + 1) * N + j); } }
    uv[(n - 1) * 2] = uv[(n - 1) * 2 + 1] = 0.5;
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
    this.paint = sheet(); this.sauce = sheet(); this.raw = sheet(); this.melt = sheet();
    if (!flour) { flour = sheet(); flour.fillStyle = '#f3e4c4'; flour.fillRect(0, 0, SIZE, SIZE); for (let i = 0; i < 2600; i++) { flour.fillStyle = `rgba(${i % 2 ? '255,250,238' : '206,178,128'},${0.05 + Math.random() * 0.12})`; flour.beginPath(); flour.arc(Math.random() * SIZE, Math.random() * SIZE, 1 + Math.random() * 7, 0, TAU); flour.fill(); } }
    this.map = new THREE.CanvasTexture(this.paint.canvas); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8;
    this.skin = new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.62 });
    this.mesh = new THREE.Mesh(g, this.skin); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.object.add(this.mesh);
    this.bits = {};
    this.form(); this.draw();
  }
  get mean() { let s = 0; for (const r of this.R) s += r; return s / N; }
  // 1 when it is as big as the ring and as round
  get round() { const m = this.mean; let off = 0; for (const r of this.R) off += Math.abs(r - m); return clamp(1 - (off / N) / m * 5, 0, 1) * clamp(1 - Math.abs(m - FULL) / 0.05, 0, 1); }

  form() {
    const p = this.geometry.attributes.position, m = this.mean, s = clamp((m - 0.056) / 0.09, 0, 1), e = s * s * (3 - 2 * s), thin = Math.min(0.03, 1.1e-4 / (m * m)), puff = 0.006 + this.baked * 0.012;
    for (let r = 0; r <= RINGS + 1; r++) for (let i = 0; i < N; i++) {
      const k = Math.min(1, r / RINGS), a = i / N * TAU, at = r * N + i, R = this.R[i] * (r > RINGS ? 0.985 : 1), rim = Math.exp(-(((k - 0.93) / 0.07) ** 2)) * puff * (1 + 0.18 * Math.sin(i * 1.7) * Math.sin(i * 0.63));
      const ball = 0.044 * Math.sqrt(Math.max(0, 1 - k * k * 0.97)), flat = Math.min(0.012, thin + 0.002) * (k < 1 ? 1 : 0.35) + rim;
      p.setXYZ(at, Math.cos(a) * R * k, r > RINGS ? 0 : mix(ball, flat, e), Math.sin(a) * R * k);
    }
    p.setXYZ((RINGS + 2) * N, 0, 0, 0);
    p.needsUpdate = true; this.geometry.computeVertexNormals();
    this.top = Math.min(0.012, thin + 0.002);
  }
  // pushed out towards a place (on it, from its middle) by the heel of the hand
  push(x, z, dt) {
    const far = Math.hypot(x, z), a = Math.atan2(z, x); if (far < 0.02) return 0;
    let most = 0;
    for (let i = 0; i < N; i++) { const d = Math.atan2(Math.sin(i / N * TAU - a), Math.cos(i / N * TAU - a)), w = Math.exp(-((d / 0.5) ** 2)), want = Math.min(0.17, far + 0.012); if (want > this.R[i]) { const by = Math.min((want - this.R[i]) * w, dt * 0.3 * w); this.R[i] += by; most = Math.max(most, by); } }
    // it evens itself out a little
    const was = this.R.slice(); for (let i = 0; i < N; i++) this.R[i] = mix(was[i], (was[(i + N - 1) % N] + was[(i + 1) % N]) / 2, 0.25);
    this.form(); return most;
  }
  // where on the sheet a place on it is: [x, y, how far out, 0 to 1]
  spot(x, z) { const a = Math.atan2(z, x), i = ((a / TAU * N) % N + N) % N, R = this.R[Math.round(i) % N], k = Math.hypot(x, z) / R; return [SIZE * (0.5 + Math.cos(a) * k * 0.5), SIZE * (0.5 + Math.sin(a) * k * 0.5), k]; }
  #mark(kind, px, py, r) { const g = this.grid[kind]; for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) if (Math.hypot((x + 0.5) / 18 * SIZE - px, (y + 0.5) / 18 * SIZE - py) < r) g[y * 18 + x] = 1; }
  cover(kind) { let on = 0, all = 0; for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) if (Math.hypot((x + 0.5) / 18 - 0.5, (y + 0.5) / 18 - 0.5) < 0.4) { all++; on += this.grid[kind][y * 18 + x]; } return on / all; }

  ladle(x, z) {
    const [px, py, k] = this.spot(x, z); if (k > 0.9) return false;
    const s = this.sauce, r = 62; for (let i = 0; i < 5; i++) { const ox = (Math.random() - 0.5) * 34, oy = (Math.random() - 0.5) * 34, g = s.createRadialGradient(px + ox, py + oy, 4, px + ox, py + oy, r); g.addColorStop(0, 'rgba(176,34,12,.6)'); g.addColorStop(0.72, 'rgba(190,48,20,.42)'); g.addColorStop(1, 'rgba(196,60,28,0)'); s.fillStyle = g; s.beginPath(); s.arc(px + ox, py + oy, r, 0, TAU); s.fill(); }
    if (Math.random() < 0.6) { s.fillStyle = 'rgba(110,18,6,.28)'; s.beginPath(); s.ellipse(px + (Math.random() - 0.5) * 60, py + (Math.random() - 0.5) * 60, 3 + Math.random() * 5, 2 + Math.random() * 3, Math.random() * 3, 0, TAU); s.fill(); }
    this.#mark('sauce', px, py, 62); this.stale = true; return true;
  }
  #put(kind, x, z, y, yaw, most) {
    let set = this.bits[kind];
    if (!set) { const m = clay(), mesh = new THREE.InstancedMesh(new Item(`one_${kind}`).mesh.geometry, m, most); mesh.count = 0; mesh.castShadow = kind !== 'shreds'; mesh.receiveShadow = true; mesh.frustumCulled = false; this.object.add(mesh); set = this.bits[kind] = { mesh, at: [] }; }
    if (set.at.length >= most) return;
    set.at.push([x, y, z, yaw, Math.random() * 0.5 - 0.25]); set.mesh.count = set.at.length; this.#lay(set, set.at.length - 1);
  }
  #lay(set, i, low = 1) { const [x, y, z, yaw, tip] = set.at[i]; set.mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, this.top + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip * 0.4 * low, yaw, tip * 0.4, 'YXZ')), new THREE.Vector3(1, low, 1))); set.mesh.instanceMatrix.needsUpdate = true; }
  shake(x, z) {
    const [, , k0] = this.spot(x, z); if (k0 > 0.93) return false;
    for (let i = 0; i < 9; i++) {
      const X = x + (Math.random() - 0.5) * 0.07, Z = z + (Math.random() - 0.5) * 0.07, [px, py, k] = this.spot(X, Z); if (k > 0.91) continue;
      const a = Math.random() * 3.14; this.raw.save(); this.raw.translate(px, py); this.raw.rotate(a); this.raw.fillStyle = Math.random() < 0.5 ? '#f8ecc4' : '#eedba0'; this.raw.fillRect(-22, -3.4, 44, 6.8); this.raw.restore();
      const g = this.melt.createRadialGradient(px, py, 3, px, py, 40); g.addColorStop(0, 'rgba(247,221,142,.72)'); g.addColorStop(0.7, 'rgba(244,208,118,.45)'); g.addColorStop(1, 'rgba(240,190,96,0)'); this.melt.fillStyle = g; this.melt.beginPath(); this.melt.arc(px, py, 40, 0, TAU); this.melt.fill();
      if (i % 2) this.#put('shreds', X, Z, 0.002 + Math.random() * 0.002, -a, 420);
      this.#mark('shreds', px, py, 40);
    }
    this.stale = true; return true;
  }
  lay(kind, x, z) { const [px, py, k] = this.spot(x, z); if (k > 0.86) return false; this.on[kind] = (this.on[kind] || 0) + 1; this.#put(kind, x, z, 0.0042, Math.random() * TAU, 60); void px; void py; return true; }
  // in the oven: `by` is how much further it is done; 1 is right
  bake(by) {
    const was = this.baked; this.baked = Math.min(2.2, this.baked + by);
    if (Math.floor(was * 24) === Math.floor(this.baked * 24)) return;
    this.form(); this.draw();
    const low = clamp(1 - this.baked * 1.4, 0, 1), dark = clamp((this.baked - 0.35) / 1.4, 0, 1);
    for (const kind in this.bits) { const { mesh, at } = this.bits[kind]; if (kind === 'shreds') { mesh.visible = low > 0.02; if (mesh.visible) for (let i = 0; i < at.length; i++) this.#lay(this.bits[kind], i, Math.max(0.02, low)); } else mesh.material.color.setScalar(1 - dark * (kind === 'basil' ? 0.75 : 0.62)); }
  }
  // the whole of it drawn again
  draw() {
    const g = this.paint, b = this.baked, melted = clamp((b - 0.15) / 0.5, 0, 1), late = clamp((b - 0.55) / 0.6, 0, 1), burnt = clamp((b - 1.25) / 0.7, 0, 1);
    g.globalAlpha = 1; g.drawImage(flour.canvas, 0, 0);
    if (b > 0.05) {
      const k = g.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.36, SIZE / 2, SIZE / 2, SIZE * 0.5); k.addColorStop(0, `rgba(214,150,70,${0.25 * clamp(b, 0, 1)})`); k.addColorStop(0.55, `rgba(190,112,40,${0.85 * clamp(b, 0, 1)})`); k.addColorStop(1, `rgba(206,140,66,${0.7 * clamp(b, 0, 1)})`); g.fillStyle = k; g.fillRect(0, 0, SIZE, SIZE);
      if (late) for (let i = 0; i < 46; i++) { const a = i * 2.4, r = SIZE * (0.455 + 0.028 * Math.sin(i * 7)), n = 5 + (i * 13) % 13; g.fillStyle = `rgba(52,24,10,${late * (0.3 + (i % 4) * 0.14)})`; g.beginPath(); g.ellipse(SIZE / 2 + Math.cos(a) * r, SIZE / 2 + Math.sin(a) * r, n, n * 0.6, a + 1.57, 0, TAU); g.fill(); }
    }
    g.drawImage(this.sauce.canvas, 0, 0);
    if (melted < 1) { g.globalAlpha = 1 - melted; g.drawImage(this.raw.canvas, 0, 0); }
    if (melted) { g.globalAlpha = melted; g.drawImage(this.melt.canvas, 0, 0); }
    g.globalAlpha = 1;
    if (late) { g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 80; i++) { const x = SIZE * (0.5 + 0.4 * Math.sin(i * 12.9) * Math.sqrt((i % 11) / 11)), y = SIZE * (0.5 + 0.4 * Math.cos(i * 7.3) * Math.sqrt((i % 13) / 13)), c = Math.floor(y / SIZE * 18) * 18 + Math.floor(x / SIZE * 18); if (!this.grid.shreds[c]) continue; const n = 6 + (i * 17) % 20, q = g.createRadialGradient(x, y, 1, x, y, n); q.addColorStop(0, `rgba(150,74,22,${late * 0.62})`); q.addColorStop(1, 'rgba(170,96,30,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, n, 0, TAU); g.fill(); } g.restore(); }
    if (burnt) { g.fillStyle = `rgba(20,12,8,${burnt * 0.86})`; g.fillRect(0, 0, SIZE, SIZE); }
    for (const a of this.cuts) { g.save(); g.translate(SIZE / 2, SIZE / 2); g.rotate(a); g.fillStyle = 'rgba(70,34,14,.9)'; g.fillRect(-SIZE / 2, -3, SIZE, 6); g.fillStyle = 'rgba(255,236,196,.55)'; g.fillRect(-SIZE / 2, 3, SIZE, 3); g.restore(); }
    this.skin.roughness = 0.62 - melted * 0.2; this.map.needsUpdate = true; this.stale = false;
  }
  tick() {}
  dispose() { this.map.dispose(); this.skin.dispose(); this.geometry.dispose(); for (const k in this.bits) { this.bits[k].mesh.material.dispose(); this.bits[k].mesh.dispose(); } }
}
