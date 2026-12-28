// Keeps frames even. Work that can wait (building what is coming up, dressing a
// passer-by, inking the map) asks here how long it may take: what this frame has
// left of its share, more when the machine is ahead and a sliver when it is not.
// Big jobs are generators, taken a step at a time.
import { Box3, Sphere, Vector3 } from 'three';

export class Pace {
  constructor() {
    this.target = 1000 / 120;
    this.start = 0;
    this.used = 0;             // spent by jobs so far this frame
    this.usual = 3;            // what a frame costs without them, smoothed
    this.late = 0;             // how far behind the screen the last frames were
    this.jobs = [];            // { name, work, urgent }
    this.worst = new Map();    // name -> longest single step, for looking into stutters
  }

  // `gap` is the time since the frame before, in milliseconds
  begin(ultra, gap = 0) {
    this.target = 1000 / (ultra ? 60 : 120);
    this.start = performance.now();
    this.used = 0;
    this.late += (Math.max(0, Math.min(3, gap / this.target - 1)) - this.late) * 0.1;
  }

  end() {
    const own = performance.now() - this.start - this.used;
    this.usual += (Math.min(own, 30) - this.usual) * 0.1;
  }

  // milliseconds a job may take now
  left(most = 4) {
    const room = this.target * 0.7 - this.usual - this.used;
    return Math.max(0.5, Math.min(most, this.late > 0.35 ? room * 0.5 : room));
  }

  // runs `work` and remembers how long it took
  timed(name, work) {
    const t = performance.now(), out = work(), took = performance.now() - t;
    this.used += took;
    if (took > (this.worst.get(name) || 0)) this.worst.set(name, took);
    return out;
  }

  // one step of a job whose steps say what they were: true once it is done
  step(name, work) {
    const t = performance.now(), { value, done } = work.next(), took = performance.now() - t, what = `${name}:${value || 'end'}`;
    this.used += took;
    if (took > (this.worst.get(what) || 0)) this.worst.set(what, took);
    return done;
  }

  // one at a time, first come first served; a second under the same name replaces it
  queue(name, work) {
    const i = this.jobs.findIndex((j) => j.name === name);
    if (i >= 0) this.jobs[i].work = work;
    else this.jobs.push({ name, work });
  }

  busy(name) { return this.jobs.some((j) => j.name === name); }

  run() {
    const until = performance.now() + this.left(2.5);
    while (this.jobs.length && performance.now() < until) {
      const job = this.jobs[0];
      if (this.timed(job.name, () => job.work.next().done)) this.jobs.splice(this.jobs.indexOf(job), 1);
    }
  }
}

export const pace = new Pace();

// a job done in steps, done all at once
export function through(work) { let step; do step = work.next(); while (!step.done); return step.value; }

// a mesh that will never change again: once it is on the graphics chip, let go
// of the copy in memory
function letGo() { this.kind = this.array.constructor; this.array = null; }        // (what sort it was: rehearse.js)
export function settled(geometry) {
  for (const a of Object.values(geometry.attributes)) a.onUpload(letGo);
  geometry.index?.onUpload(letGo);
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  return geometry;
}
// one that holds many, once the last has gone in: how big each is, which is what
// the unseen are left out by, is worked out while the shapes are still here
// here, unless `sizes` has it from a worker: [least x, y, z, most x, y, z, how far out]
export function settledBatch(batch, many, sizes = null) {
  const box = new Box3(), ball = new Sphere();
  sizes?.forEach((b, id) => {
    const info = batch._geometryInfo[id];
    info.boundingBox = new Box3(new Vector3(b[0], b[1], b[2]), new Vector3(b[3], b[4], b[5]));
    info.boundingSphere = new Sphere(info.boundingBox.getCenter(new Vector3()), b[6]);
  });
  for (let id = 0; id < many; id++) { batch.getBoundingBoxAt(id, box); batch.getBoundingSphereAt(id, ball); }
  for (const a of Object.values(batch.geometry.attributes)) a.onUpload(letGo);
  // three.js still asks how wide an index is
  batch.geometry.index.onUpload(function () { this.array = { BYTES_PER_ELEMENT: this.array.BYTES_PER_ELEMENT }; });
  return batch;
}

// The same for a picture that will never change again. Without this every one is
// held twice, by the graphics chip and by the page: 700 MB of it, on an 8 GB Mac.
// What is left behind is its size. `alike`: all that share this picture use it
// the same way, so the chip is sent it once for all of them.
const senders = new WeakMap();    // a picture -> how many textures have still to send it
function forget(t) {
  const d = t.source.data;
  if (t.isCompressedTexture) { t.mipmaps = t.mipmaps.map(({ width, height }) => ({ width, height, data: null })); return; }
  if (!d || Array.isArray(d)) return;
  t.source.data = { width: d.width, height: d.height, depth: d.depth || 1, data: null };
  // a clone asks for its picture to be sent again: the chip has it, and there is nothing to send
  Object.defineProperty(t.source, 'needsUpdate', { set() {} });
  if (d.close) d.close();
  else if (d.getContext) d.width = d.height = 0;
}
export function once(t, alike = false) {
  if (!t || t.onUpdate) return t;
  const s = t.source;
  senders.set(s, (senders.get(s) || 0) + 1);
  t.onUpdate = () => {
    t.onUpdate = null;
    const left = senders.get(s) - 1;
    senders.set(s, left);
    if (alike || !left || t.isCompressedTexture) forget(t);
  };
  return t;
}
// every picture a model wears
export function onceAll(root) {
  root.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture) once(v); });
  return root;
}
