// Things that run and fill: a stream from one thing into another, what stands in
// a cup, and the way a jug is held and tipped over it.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Stream {
  constructor(b, colour, r = 0.0035, rough = 0.15) {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.75, 1, 10, 1, true).translate(0, -0.5, 0), (this.material = new THREE.MeshStandardMaterial({ color: colour, roughness: rough })));
    this.r = r; this.mesh.visible = false; this.mesh.frustumCulled = false; b.root.add(this.mesh); this.on = 0; this.t = 0;
    this.stop = b.every((dt) => { this.t += dt; this.on -= dt; if (this.on < 0) this.mesh.visible = false; });
  }
  // runs for a moment more: called every frame while it flows
  run(from, y, k = 1) { const r = this.r * k * (1 + 0.12 * Math.sin(this.t * 47)); this.mesh.position.copy(from); this.mesh.scale.set(r, Math.max(0.002, from.y - y), r); this.mesh.visible = true; this.on = 0.04; }
}

// what stands in a cup whose inside goes from r0 at the bottom to r1 at the top
export class Fill {
  constructor(parent, r0, r1, low, high, colour = 0x2a1409, rough = 0.12) {
    Object.assign(this, { r0, r1, low, high, k: 0 });
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), (this.material = new THREE.MeshStandardMaterial({ color: colour, roughness: rough })));
    this.mesh.visible = false; this.mesh.receiveShadow = true; parent.add(this.mesh);
  }
  set(k) { this.k = k = clamp(k, 0, 1.02); const r = this.r0 + (this.r1 - this.r0) * k; this.mesh.visible = k > 0.004; this.mesh.position.y = this.low + (this.high - this.low) * k; this.mesh.scale.set(r, 1, r); }
  // where its top is on the bench
  top(b, out = V()) { this.mesh.updateWorldMatrix(true, false); return b.local3(out.setFromMatrixPosition(this.mesh.matrixWorld)); }
}

// `thing` is carried by its spout; over what `into()` answers with ({ at: the mouth
// of it, y: how high what is in it stands }) it is tipped, and `run(dt, k)` is called as long as it runs
export function pours(b, thing, { spout, tilt = 1.1, near = 0.075, high = 0.03, lift = 0.02, colour = 0xffffff, r = 0.0045, into, run, left = () => true }) {
  const stream = new Stream(b, colour, r);
  thing.stream = stream; thing.tip = spout; thing.lift = spout[1] + lift; thing.poured = 0;
  let to = null;
  thing.keep = (at) => { const t = into(); to = t && b.offLine(t.at) < near ? t : null; if (to) at.set(to.at.x + 0.004, to.at.y + high, to.at.z); };
  thing.moved = (dt) => {
    const want = to && left() ? tilt : 0;
    thing.carryRoll = (thing.carryRoll || 0) + (want - (thing.carryRoll || 0)) * (1 - Math.exp(-(want ? 6 : 12) * dt));
    const k = clamp((thing.carryRoll / tilt - 0.72) / 0.25, 0, 1);
    if (!to || k <= 0 || !left()) return;
    stream.run(b.tipAt(), to.y, 0.5 + k * 0.5); thing.poured += dt * k; run(dt, k);
    if ((thing.gurgle = (thing.gurgle || 0) - dt) < 0) { thing.gurgle = 0.08; b.sound.burst(0.014, 0.1, 1500, 700); }
  };
  thing.got ||= () => { thing.carryRoll = 0; };
  return thing;
}
