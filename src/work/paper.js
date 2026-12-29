// Paper that is written on, and what writes on it: a pen, a highlighter, a stamp.
import * as THREE from 'three';
import { Board } from './desk.js';
import { Prop } from './bench.js';

const V = (...a) => new THREE.Vector3(...a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), back = new THREE.Matrix4();
export const HAND = '"Bradley Hand", "Segoe Print", "Noteworthy", "Comic Sans MS", cursive';

// a sheet lying on the desk. `draw` prints it; ink stays on top of that
export class Paper extends Board {
  constructor(b, { at, w = 0.21, h = 0.297, wide = 840, yaw = 0, draw, parent = null, colour = '#fdfcf7' }) {
    super(b, { at, w, h, wide, yaw, tilt: -Math.PI / 2, rough: 0.9, parent, draw: (g, W, H, me) => { g.globalAlpha = 1; g.fillStyle = colour; g.fillRect(0, 0, W, H); draw(g, W, H, me); if (this.ink) g.drawImage(this.ink, 0, 0); } });
    this.paper = true; this.ink = document.createElement('canvas'); this.ink.width = this.canvas.width; this.ink.height = this.canvas.height; this.pen = this.ink.getContext('2d'); this.k = this.canvas.width / w; this.mesh.castShadow = false;
  }
  // where a place on the bench is on the sheet, in its own dots; null: beside it
  on(b, p) { this.mesh.updateWorldMatrix(true, false); const q = b.world3(p).applyMatrix4(back.copy(this.mesh.matrixWorld).invert()), x = (q.x / this.w + 0.5) * this.canvas.width, y = (0.5 - q.y / this.h) * this.canvas.height; return Math.abs(q.x) < this.w / 2 && Math.abs(q.y) < this.h / 2 && Math.abs(q.z) < 0.05 ? { x, y } : null; }
  // and the other way
  at(b, x, y) { this.mesh.updateWorldMatrix(true, false); return b.local3(V((x / this.canvas.width - 0.5) * this.w, (0.5 - y / this.canvas.height) * this.h, 0).applyMatrix4(this.mesh.matrixWorld)); }
  stroke(a, z, { colour = '#1c2f6b', width = 0.0011, alpha = 1, cap = 'round' } = {}) { const g = this.pen; g.globalAlpha = alpha; g.strokeStyle = colour; g.lineWidth = width * this.k; g.lineCap = cap; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(z.x + 0.01, z.y); g.stroke(); g.globalAlpha = 1; this.dirty = true; }
  wipe() { this.pen.clearRect(0, 0, this.ink.width, this.ink.height); this.dirty = true; }
}

// a sheet that can also be picked up: the Thing that carries it
export function sheet(b, at, yaw, how, more = {}) {
  const w = how.w || 0.21, h = how.h || 0.297, holder = new THREE.Object3D(), prop = new Prop(holder, [w / 2, 0.001, h / 2], { on: [w * 0.4, 0.002, h * 0.28], thumb: [-0.5, 0, 0.86], fingers: [-0.86, -0.25, -0.45], r: 0.003, along: 0.105, over: [0.6, 0.55] });
  const t = b.put(prop, at, yaw, { lift: 0.03, easy: 0, stay: true, ...more }); t.box.set(V(-w / 2, -0.002, -h / 2), V(w / 2, 0.004, h / 2));
  const p = (t.paper = new Paper(b, { ...how, w, h, at: [0, 0.0012, 0], parent: holder })); p.live = false; const { dispose } = prop; prop.dispose = () => { b.boards.delete(p); p.dispose(); dispose.call(prop); }; return t;
}

// something that marks paper while the button is down: `style` as for stroke; `run(paper, from, to)` for more
export function writes(b, thing, papers, style, run = null) {
  let was = null, on = null; Object.assign(thing, { tool: true, take: true });
  thing.keep = (to) => { to.y = (b.top || 0) + (b.cur.down && thing.held !== false ? 0.0016 : 0.014); };
  thing.moved = () => {
    const at = b.cur.down && papers().map((p) => [p, p.on(b, b.tipAt())]).find(([, q]) => q);
    if (!at) { if (on) { thing.lifted?.(on); on = null; } was = null; return; }
    const [paper, q] = at; if (on !== paper) { if (on) thing.lifted?.(on); on = paper; was = null; }
    if (was && Math.hypot(q.x - was.x, q.y - was.y) > 0.6) { if (style) paper.stroke(was, q, style); run?.(paper, was, q); if (Math.random() < 0.16) b.sound.burst(0.02, 0.02, 5200, 2600, 'highpass'); was = q; } else if (!was) { was = q; run?.(paper, q, q); }
  };
  return thing;
}
export { clamp };
