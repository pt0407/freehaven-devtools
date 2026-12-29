// The sun's shadow map, in two layers. A street's worth of walls, trees and
// parked cars stands still, so it is drawn once and kept; every picture starts
// from a copy of that and draws only what moves over it. The kept layer is drawn
// again when the sun has moved a hair, when the player has gone a few metres, or
// when something in it has gone, come or stirred.
//
// Sixteen bits of depth are plenty: 340 metres in steps of five millimetres, for
// half the memory to write, copy and read.
import * as THREE from 'three';

const STEP = 0.11;                      // of the map's reach: how far he goes before it follows
const TURN = Math.cos(0.2 * Math.PI / 180);
const REST = 2000;                      // milliseconds without stirring before a thing counts as standing
export const CASTERS = 2;              // a layer for shapes that are only there to throw a shadow
const p1 = new THREE.Vector3(), p2 = new THREE.Vector3();

// What a thing is drawn in when only its shadow is wanted. three has one material for
// all of them, and changes its shader over for each kind of thing it comes to, several
// times a frame, to one with a picture or without as it happens. Here every kind has
// its own, the same always, so that the ones made while the game loads are all there are.
const plainest = new Map();
const NONE = { get: () => null, set() {} }, NOUGHT = { get: () => 0, set() {} };
function cast(o) {
  const materials = [o.material].flat();
  if (materials.some((m) => m && (m.alphaTest > 0 || m.alphaToCoverage || m.displacementMap))) return undefined;
  const { side, shadowSide } = materials[0], key = `${o.isSkinnedMesh ? 's' : o.isInstancedMesh ? 'i' : o.isBatchedMesh ? 'b' : ''}${o.instanceColor || o._colorsTexture ? 'c' : ''}${shadowSide ?? side}`;
  let made = plainest.get(key);
  if (!made) {
    plainest.set(key, made = new THREE.MeshDepthMaterial());
    Object.defineProperties(made, { map: NONE, alphaMap: NONE, displacementMap: NONE, alphaTest: NOUGHT });
  }
  return made;
}

export class Shadows {
  constructor(game) {
    this.game = game;
    this.renderer = game.renderer;
    this.sun = game.sun;
    this.whole = false;                 // true draws all of it every time, as three does by itself
    this.known = new WeakMap();         // mesh -> what it was like last time
    this.frame = 0;
    this.standing = [];                 // in the kept layer
    this.moving = [];
    this.all = [];
    this.stale = true;
    this.at = new THREE.Vector3(1e9, 0, 0);
    this.way = new THREE.Vector3();
    this.drawnAt = 0;
    this.redrawn = 0;                   // how often the kept layer was drawn, for looking into it
    const map = this.renderer.shadowMap;
    this.plain = map.render;
    map.render = (lights, scene, camera) => this.#render(lights, scene, camera);
    // what three walks through in place of the scene
    const list = (children) => ({ visible: true, layers: { test: () => false }, children, traverse: (f) => game.scene.traverse(f) });
    this.stood = list(this.standing);
    this.stirred = list(this.moving);
    this.sun.shadow.camera.layers.enable(CASTERS);
    this.size(this.sun.shadow.mapSize.x);
  }

  #layer(n) {
    const layer = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, generateMipmaps: false });
    const depth = (layer.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedShortType));
    const back = this.renderer.state.buffers.depth.getReversed();
    depth.format = THREE.DepthFormat;
    depth.compareFunction = back ? THREE.GreaterEqualCompare : THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    return layer;
  }

  size(n) {
    const { shadow } = this.sun;
    if (this.live && shadow.mapSize.x === n) return;
    for (const layer of [shadow.map, this.live, this.kept]) { layer?.depthTexture?.dispose(); layer?.dispose(); }
    shadow.mapSize.set(n, n);
    this.kept = this.#layer(n);
    this.live = shadow.map = this.#layer(n);
    shadow.camera._reversedDepth = this.renderer.state.buffers.depth.getReversed();
    shadow.camera.updateProjectionMatrix();
    this.stale = this.renderer.shadowMap.needsUpdate = true;
    this.at.x = 1e9;
  }

  // point it at him. It moves by whole dots, or every edge in it would crawl
  aim(at, light) {
    const { sun } = this, { shadow } = sun, reach = shadow.camera.right;
    if (reach === this.reach && this.way.dot(light) > TURN && this.at.distanceTo(at) < reach * STEP) return;
    const dot = reach * 2 / shadow.mapSize.x;
    this.reach = reach;
    this.at.copy(at);
    this.way.copy(light);
    p1.set(0, 1, 0).cross(light).normalize();
    p2.copy(light).cross(p1);
    const a = at.dot(p1), b = at.dot(p2);
    sun.target.position.copy(at).addScaledVector(p1, Math.round(a / dot) * dot - a).addScaledVector(p2, Math.round(b / dot) * dot - b);
    sun.position.copy(sun.target.position).addScaledVector(light, 170);
    this.stale = true;
  }

  // everything that throws a shadow, and whether it has stirred since last time
  #look(o, now) {
    if (!o.visible) return;
    if (!o.isMesh) { for (const c of o.children) this.#look(c, now); return; }
    if (!o.castShadow) { for (const c of o.children) this.#look(c, now); return; }
    this.all.push(o);
    const m = o.matrixWorld.elements;
    let h = m[12] + m[13] * 3.1 + m[14] * 7.7 + m[0] * 13.3 + m[2] * 17.9 + m[5] * 23.1 + m[6] * 29.7 + m[8] * 31.3 + o.geometry.id * 0.37;
    if (o.isInstancedMesh) h += o.count * 41.7 + o.instanceMatrix.version * 43.1;
    else if (o.isBatchedMesh) h += o.instanceCount * 41.7 + (o._matricesTexture?.version || 0) * 43.1;
    let k = this.known.get(o);
    if (!k) {
      // a car or a person new to us is taken to be on the move; anything else has always stood there
      this.known.set(o, k = { h, since: o.isSkinnedMesh || o.userData.shadow ? now : -1e9, kept: false, frame: 0, wears: null, cast: undefined });
      if (now - k.since > REST) this.fresh.push(o);
    } else if (k.h !== h) {
      k.h = h;
      k.since = now;
      if (k.kept) this.stale = true;
    } else if (k.frame !== this.frame - 1 && !k.kept && now - k.since > REST) this.fresh.push(o);     // back again after being hidden
    k.frame = this.frame;
    if (k.wears !== o.material) {
      k.wears = o.material;
      if (!o.customDepthMaterial || k.cast) k.cast = o.customDepthMaterial = cast(o);
    }
    if (!k.kept && !o.isSkinnedMesh && now - k.since > REST) this.waiting++;
  }

  #render(lights, scene, camera) {
    const map = this.renderer.shadowMap, { shadow } = this.sun;
    if (!map.enabled || (!map.autoUpdate && !map.needsUpdate) || !lights.length) return;
    if (this.whole || scene !== this.game.scene || lights.length > 1 || lights[0] !== this.sun) {
      this.stale = true;
      this.plain.call(map, lights, scene, camera);
      return;
    }
    const now = performance.now(), seen = shadow._frustum;
    this.frame++;
    this.all.length = 0;
    this.fresh = [];
    this.waiting = 0;
    for (const o of scene.children) this.#look(o, now);
    // gone from it since, or come into it
    if (!this.stale) for (const o of this.standing) if (this.known.get(o).frame !== this.frame) { this.stale = true; break; }
    if (!this.stale) for (const o of this.fresh) if (!o.frustumCulled || o.intersectsFrustum(seen)) { this.stale = true; break; }
    if (!this.stale && this.waiting > 8 && now - this.drawnAt > 3000) this.stale = true;
    if (this.stale) {
      for (const o of this.standing) this.known.get(o).kept = false;
      this.standing.length = 0;
      for (const o of this.all) {
        const k = this.known.get(o);
        if (o.isSkinnedMesh || now - k.since <= REST) continue;
        k.kept = true;
        this.standing.push(o);
      }
      shadow.map = this.kept;
      map.needsUpdate = true;
      this.plain.call(map, lights, this.stood, camera);
      this.stale = false;
      this.drawnAt = now;
      this.redrawn++;
    }
    this.moving.length = 0;
    for (const o of this.all) if (!this.known.get(o).kept) this.moving.push(o);
    // three wipes the map before it draws: it is given the kept layer instead
    const { renderer } = this, wipe = renderer.clear;
    shadow.map = this.live;
    map.needsUpdate = true;
    renderer.clear = () => this.#copy();
    try { this.plain.call(map, lights, this.stirred, camera); } finally { renderer.clear = wipe; }
    this.lantern?.draw(map, this.plain, this.all, (n) => this.#layer(n), camera);
  }

  #copy() {
    const { renderer } = this, gl = renderer.getContext(), n = this.live.width;
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, renderer.properties.get(this.kept).__webglFramebuffer);
    gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }
}
