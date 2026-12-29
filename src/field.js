// Two pictures of the city from straight above, kept up to date a little every
// frame, that shade.js lights everything by. One is how high things stand, worked
// into how high the shade reaches and how much sky can be seen. The other is where
// the light falls from every lamp, shop, headlight and flash, near and far.
import * as THREE from 'three';
import { AIR, SHARED, NOISE_GLSL, set, put } from './shade.js';

const quad = new THREE.Mesh(new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), null);
quad.frustumCulled = false;
const flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mid = new THREE.Vector3();

// ---- heights ----

const SPAN = 1536, PIXELS = 512, STRIPS = 16, DEEP = 100;     // stored this far above where it is, so nothing is below nought

const TALL = new THREE.ShaderMaterial({
  uniforms: { base: { value: 0 } },
  vertexShader: `#include <common>
#include <batching_pars_vertex>
varying float vHigh;
void main() {
  #include <batching_vertex>
  #include <begin_vertex>
  vec4 at = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    at = batchingMatrix * at;
  #endif
  #ifdef USE_INSTANCING
    at = instanceMatrix * at;
  #endif
  at = modelMatrix * at;
  vHigh = at.y;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
  fragmentShader: `varying float vHigh; uniform float base;
void main() { gl_FragColor = vec4(max(vHigh - base + ${DEEP.toFixed(1)}, 0.0), 0.0, 0.0, 1.0); }`,
  side: THREE.DoubleSide, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
});

const REACHES = new THREE.ShaderMaterial({
  uniforms: { high: { value: null }, sun: { value: new THREE.Vector3(0, 1, 0) }, reach: { value: 50 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vAt; uniform sampler2D high; uniform vec3 sun; uniform float reach;
float h(vec2 p) { return texture2D(high, p).r - ${DEEP.toFixed(1)}; }
void main() {
  float own = h(vAt), all = -90.0, far = -90.0;
  vec2 way = sun.xz / max(length(sun.xz), 0.001);
  float climb = max(sun.y, 0.02) / max(length(sun.xz), 0.05);
  float t = 4.5;
  for (int i = 0; i < 62; i++) {
    vec2 p = vAt + way * t / ${SPAN.toFixed(1)};
    if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) break;
    float top = h(p) - t * climb;
    all = max(all, top);
    if (t > reach) far = max(far, top);
    t += i < 34 ? 4.2 : 4.2 + float(i - 33) * 1.4;
  }
  float open = 0.0, tops = 0.0, weight = 0.001;
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.37) * 0.7853982, best = 0.0, at = own;
    vec2 d = vec2(cos(a), sin(a)) / ${SPAN.toFixed(1)};
    for (int k = 0; k < 7; k++) {
      float r = k == 0 ? 6.0 : k == 1 ? 12.0 : k == 2 ? 20.0 : k == 3 ? 32.0 : k == 4 ? 52.0 : k == 5 ? 85.0 : 140.0;
      float top = h(vAt + d * r), slope = (top - own) / r;
      if (slope > best) { best = slope; at = top; }
    }
    float seen = 1.0 / (1.0 + best * best);         // the square of the cosine of the skyline
    open += seen;
    tops += at * (1.0 - seen);
    weight += 1.0 - seen;
  }
  gl_FragColor = vec4(all, open / 8.0, tops / weight, far);
}`,
  depthTest: false, depthWrite: false,
});

// What the sun lights is a lamp in its own right. For every spot: how much of the
// ground about it lies in the sun, and which walls that face it do. Kept beside the
// other in one picture: on the left that one, as it was, and this on the right.
const BOUNCE = new THREE.ShaderMaterial({
  uniforms: { high: { value: null }, reaches: { value: null }, sun: { value: new THREE.Vector3(0, 1, 0) } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vAt; uniform sampler2D high, reaches; uniform vec3 sun;
float h(vec2 p) { return texture2D(high, p).r - ${DEEP.toFixed(1)}; }
void main() {
  if (vAt.x < 0.5) { gl_FragColor = texture2D(reaches, vec2(vAt.x * 2.0, vAt.y)); return; }
  vec2 at = vec2(vAt.x * 2.0 - 1.0, vAt.y);
  float own = h(at), here = texture2D(reaches, at).r, floors = 0.0, share = 0.0, walls = 0.0;
  vec2 way = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.21) * 0.7853982, before = here;
    vec2 d = vec2(cos(a), sin(a));
    for (int k = 0; k < 5; k++) {
      float r = k == 0 ? 5.0 : k == 1 ? 11.0 : k == 2 ? 20.0 : k == 3 ? 34.0 : 56.0, w = k == 0 ? 1.0 : k == 1 ? 1.0 : k == 2 ? 0.8 : k == 3 ? 0.5 : 0.25;
      vec2 p = at + d * r / ${SPAN.toFixed(1)};
      float top = h(p), shade = texture2D(reaches, p).r, rise = top - own;
      if (rise > 3.0) {
        // a wall: how squarely the sun meets it, how far down it that reaches, how much of the view it is
        float lit = max(-dot(d, sun.xz), 0.0) * clamp((top - max(before, own)) / rise, 0.0, 1.0) * rise * rise / (rise * rise + r * r * 0.5);
        walls += lit;
        way += d * lit;
        break;
      }
      floors += smoothstep(-2.0, 2.6, top - shade) * w;
      share += w;
      before = shade;
    }
  }
  gl_FragColor = vec4(way / 3.4, share > 0.0 ? floors / share * sun.y * min(share / 14.0, 1.0) : 0.0, walls / 8.0);
}`,
  depthTest: false, depthWrite: false,
});
const AGAIN = 8;                        // the strips it is drawn in

export class Heights {
  constructor(game) {
    this.game = game;
    const target = (format) => new THREE.WebGLRenderTarget(PIXELS, PIXELS, { type: THREE.HalfFloatType, format, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.high = target(THREE.RedFormat);
    this.reaches = target(THREE.RGBAFormat);
    this.sides = [0, 1].map(() => { const t = target(THREE.RGBAFormat); t.setSize(PIXELS * 2, PIXELS); return t; });
    this.eye = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 3000);
    this.eye.up.set(0, 0, 1);
    this.strip = STRIPS + AGAIN;
    this.at = new THREE.Vector3(1e9, 0, 0);
    this.age = 1e9;
    this.base = 0;
    // what is drawn is lent to it, and stays where it is in the game's own scene
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.scene.overrideMaterial = TALL;
    this.list = null;
  }

  // Every way a thing can be drawn into the picture of heights, once, so that none
  // of them is compiled in the middle of a drive. `extra` is a group in the scene.
  warm(at, extra) {
    const g = new THREE.PlaneGeometry(0.01, 0.01), kinds = [new THREE.Mesh(g, TALL)], bare = new THREE.BufferGeometry(), white = new THREE.Color(1, 1, 1), m = new THREE.Matrix4();
    bare.setAttribute('position', g.attributes.position);
    kinds.push(new THREE.Mesh(bare, TALL));
    for (const dyed of [false, true]) {
      const many = new THREE.InstancedMesh(g, TALL, 1), batch = new THREE.BatchedMesh(1, 4, 6, TALL);
      many.setMatrixAt(0, m);
      batch.addInstance(batch.addGeometry(g));
      batch.perObjectFrustumCulled = false;
      if (dyed) { many.setColorAt(0, white); batch.setColorAt(0, white); }
      kinds.push(many, batch);
    }
    for (const o of kinds) { o.frustumCulled = false; extra.add(o); }
    this.#begin(at, extra);
    while (!this.#part(Infinity));
    extra.remove(...kinds);
    for (const o of kinds) o.dispose?.();
    this.age = 1e9;
  }

  // everything that is a building or ground, from above: what there is to draw
  #begin(at, extra) {
    const { scene, world, boroughs, landmarks, state } = this.game;
    const cell = SPAN / PIXELS, half = SPAN / 2;
    this.at.set(Math.round(at.x / cell) * cell, 0, Math.round(at.z / cell) * cell);
    this.base = world.heightAt(at.x, at.z);
    this.eye.position.set(this.at.x, 1500, this.at.z);
    this.eye.lookAt(this.at.x, 0, this.at.z);
    this.eye.updateMatrixWorld();
    this.age = 0;
    this.list = [];
    const add = (o) => {
      if (!o.isMesh) return;
      o.updateWorldMatrix(true, false);
      const ball = o.geometry.boundingSphere;
      if (ball && o.frustumCulled && !o.isBatchedMesh && !o.isInstancedMesh) {
        mid.copy(ball.center).applyMatrix4(o.matrixWorld);
        const r = ball.radius * o.matrixWorld.getMaxScaleOnAxis() + half;
        if (Math.abs(mid.x - this.at.x) > r || Math.abs(mid.z - this.at.z) > r) return;
      }
      this.list.push(o);
    };
    const roots = [world.buildings.group, world.venues?.group, boroughs?.group, landmarks?.group, this.game.sights?.group, extra];
    for (const tile of state?.tiles?.values() || []) roots.push(...tile.meshes);
    for (const root of roots) if (root?.visible && (root.parent === scene || root.parent?.visible)) root.traverseVisible(add);
    this.fresh = true;
  }

  // Draws the next of it, about `most` triangles: all of it at once is a picture as
  // heavy as the one on the screen, and would be felt every forty metres. True when
  // there is no more. The highest is kept wherever two overlap, so the order is nothing.
  #part(most) {
    const { renderer, scene } = this.game, now = this.scene.children;
    now.length = 0;
    while (this.list.length && most > 0) {
      const o = this.list.pop();
      let top = o;
      while (top.parent) top = top.parent;
      if (top !== scene) continue;          // taken down since
      now.push(o);
      const g = o.geometry, n = Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position?.count ?? 0);
      most -= n / 3 * (o.isInstancedMesh ? o.count : 1) + 2000;
    }
    const was = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate, renderer.autoClear];
    const colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    TALL.uniforms.base.value = this.base;
    renderer.setRenderTarget(this.high);
    renderer.autoClear = this.fresh;
    this.fresh = false;
    renderer.setClearColor(0x000000, 0);
    renderer.render(this.scene, this.eye);
    renderer.setClearColor(colour, alpha);
    [, renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate, renderer.autoClear] = was;
    renderer.setRenderTarget(was[0]);
    now.length = 0;
    if (this.list.length) return false;
    this.list = null;
    return true;
  }

  // one strip a frame; the finished picture then takes the old one's place
  update(dt, at, sun, reach) {
    const { renderer } = this.game;
    this.age += dt;
    if (this.strip >= STRIPS + AGAIN) {
      if (!this.list && (Math.hypot(at.x - this.at.x, at.z - this.at.z) > 40 || this.age > 5)) this.#begin(at);
      if (this.list && !this.#part(this.ready ? 200000 : Infinity)) return;
      this.strip = 0;
      this.next = { sun: sun.clone(), x: this.at.x - SPAN / 2, z: this.at.z - SPAN / 2, base: this.base };
    }
    const first = !this.ready;
    do {
      const second = this.strip >= STRIPS, kind = second ? BOUNCE : REACHES, u = kind.uniforms, onto = second ? this.sides[1] : this.reaches;
      u.high.value = this.high.texture;
      u.sun.value.copy(this.next.sun);
      if (second) u.reaches.value = this.reaches.texture; else u.reach.value = reach * 0.8;
      const rows = PIXELS / (second ? AGAIN : STRIPS), n = second ? this.strip - STRIPS : this.strip;
      onto.scissorTest = true;
      onto.scissor.set(0, n * rows, onto.width, rows);
      quad.material = kind;
      pass(renderer, onto, quad);
      this.strip++;
    } while (first && this.strip < STRIPS + AGAIN);
    if (this.strip < STRIPS + AGAIN) return;
    this.sides.reverse();
    SHARED.shadeMap.value = this.sides[0].texture;
    set(8, this.next.x, this.next.z, 1 / SPAN);
    put(6, 1, this.next.base);
    put(6, 3, 1);
    this.ready = true;
  }

  // indoors there is none of this
  off() { put(6, 3, 0); this.ready = false; this.strip = STRIPS + AGAIN; this.list = null; }
}

function pass(renderer, target, mesh) {
  const was = [renderer.getRenderTarget(), renderer.autoClear, renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate];
  renderer.autoClear = renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
  renderer.setRenderTarget(target);
  renderer.render(mesh, flatEye);
  renderer.setRenderTarget(was[0]);
  [, renderer.autoClear, renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate] = was;
}

// ---- lamps ----

export const BRIGHT = 2.5;               // what the street lamps give, over what they look like
const CLOSE = 224, WIDEST = 1500, SIDE = 512, MOST = 900, CELL = 64;

const SPLAT = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: { from: { value: new THREE.Vector2() }, over: { value: 1 }, part: { value: 0 } },
  vertexShader: `in vec4 place; in vec4 tint; in vec4 aim;
uniform vec2 from; uniform float over, part;
out vec2 vOff; flat out vec4 vTint; flat out vec4 vAim; flat out vec2 vLamp;
void main() {
  // a beam's light all falls ahead of it
  vec2 mid = aim.z > 0.0 ? aim.xy * place.w * 0.5 : vec2(0.0);
  float half_ = aim.z > 0.0 ? place.w * 0.62 : place.w;
  vOff = mid + position.xy * half_;
  vTint = tint; vAim = aim; vLamp = place.yw;
  vec2 at = (place.xz + vOff - from) * over;
  gl_Position = vec4((at.x * 0.5 + part) * 2.0 - 1.0, at.y * 2.0 - 1.0, 0.0, 1.0);
  gl_ClipDistance_dummy;
}`.replace('  gl_ClipDistance_dummy;\n', ''),
  fragmentShader: `in vec2 vOff; flat in vec4 vTint; flat in vec4 vAim; flat in vec2 vLamp;
layout(location = 0) out vec4 light; layout(location = 1) out vec4 way;
void main() {
  float r2 = dot(vOff, vOff), k = r2 / (vLamp.y * vLamp.y);
  if (k >= 1.0) discard;
  float window = (1.0 - k) * (1.0 - k), high = max(vLamp.x, 0.6);
  float e = window * high * high / (r2 + high * high);
  // a street lamp is shaped to throw its light along the road, not at its own foot
  if (vLamp.y > 26.0) e = window * (0.25 * e + 0.75 * pow(high * high / (r2 + high * high), 0.55));
  if (vAim.z > 0.0) {
    float ahead = dot(vOff, vAim.xy), aside = abs(dot(vOff, vec2(-vAim.y, vAim.x)));
    // low beams: bright and wide a few metres on, thinning into the distance
    float spread = 0.9 + ahead * vAim.z;
    e = window * smoothstep(-0.3, 2.6, ahead) * exp(-aside * aside / (spread * spread)) * (0.35 + 1.0 / (1.0 + ahead * ahead * 0.012));
  }
  light = vec4(vTint.rgb * e, e);
  float weight = e * max(vTint.r, max(vTint.g, vTint.b));
  way = vec4(-vOff * weight, vLamp.x * weight, weight);
}`,
  depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
});

// soft bright spots where the lamps themselves are, seen from anywhere
const FLARE = new THREE.ShaderMaterial({
  uniforms: { strength: { value: 1 }, haze: { value: 0 } },
  vertexShader: `attribute vec4 place; attribute vec4 tint; attribute vec4 aim; uniform float strength, haze; varying vec2 vAt; varying vec3 vTint;
void main() {
  vAt = position.xy;
  vec4 v = viewMatrix * vec4(place.xyz, 1.0);
  float d = max(-v.z, 0.1), facing = 1.0;
  if (aim.z != 0.0) { vec3 to = normalize(cameraPosition - place.xyz); facing = smoothstep(0.15, 0.95, dot(to.xz, aim.xy)); facing *= facing; }
  // no smaller than a couple of pixels, however far
  float size = (place.w * (1.0 + haze * 2.6) + d * 0.0032) * (0.4 + 0.6 * facing);
  vTint = tint.rgb * strength * facing * smoothstep(1.2, 5.0, d) * exp(-d * (0.0006 + haze * 0.012)) * min(1.0, place.w / (d * 0.0045));
  v.xy += position.xy * size;
  v.z += 0.25;
  gl_Position = projectionMatrix * v;
}`,
  fragmentShader: `varying vec2 vAt; varying vec3 vTint; uniform float haze;
void main() {
  float r = length(vAt);
  if (r >= 1.0 || max(vTint.r, max(vTint.g, vTint.b)) < 0.002) discard;
  float soft = (1.0 - r) * (1.0 - r);
  gl_FragColor = vec4(vTint * (soft * soft * 0.55 + soft * soft * soft * soft * 1.3 + haze * soft * 0.25), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

// what a wet street does with a lamp: a long broken smear, lying on the ground
// between it and whoever is looking
const STREAK = new THREE.ShaderMaterial({
  uniforms: { shGrain: SHARED.shGrain, strength: { value: 0 }, time: { value: 0 } },
  vertexShader: `attribute vec4 place; attribute vec4 tint; attribute vec4 aim; uniform float strength; varying vec2 vAt; varying vec2 vOn; varying vec3 vTint;
void main() {
  float ground = place.y - aim.w, up = max(cameraPosition.y - ground, 0.3);
  vec2 to = place.xz - cameraPosition.xz;
  float d = length(to), hit = d * up / (up + aim.w), facing = 1.0;
  vec2 way = to / max(d, 0.01);
  if (aim.z != 0.0) { facing = smoothstep(0.1, 0.9, dot(-way, aim.xy)); facing *= facing; }
  // the rougher the ground, the further it is dragged toward the eye
  float from = hit * 0.36, end = min(d * 0.985, hit * 1.75), wide = tint.w * (0.4 + 0.6 * hit / max(d, 0.1)) + hit * 0.007;
  vec2 p = cameraPosition.xz + way * mix(from, end, position.y * 0.5 + 0.5) + vec2(-way.y, way.x) * position.x * wide;
  vAt = position.xy; vOn = p;
  float low = 1.0 - up / sqrt(up * up + hit * hit);
  if (aim.z > 0.0) facing *= 0.4;
  vTint = tint.rgb * strength * facing * (0.12 + 0.88 * low * low) * smoothstep(1.5, 6.0, d) * smoothstep(130.0, 70.0, d) * step(0.02, tint.w) * step(up, 25.0);
  gl_Position = max(vTint.r, max(vTint.g, vTint.b)) < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p.x, ground + 0.045 + length(p - cameraPosition.xz) * 0.0012, p.y, 1.0);
}`,
  fragmentShader: `varying vec2 vAt; varying vec2 vOn; varying vec3 vTint; uniform float time;
${NOISE_GLSL}
void main() {
  float across = exp(-vAt.x * vAt.x * 5.0) - 0.0067, along = smoothstep(-1.0, 0.0, vAt.y) * smoothstep(1.0, -0.2, vAt.y);
  // broken up by the stones in the tarmac, whole where water stands
  float grain = shNoise(vOn * 9.0) * 0.55 + shNoise(vOn * 31.0) * 0.45, water = smoothstep(0.35, 0.75, shNoise(vOn * 0.6));
  gl_FragColor = vec4(vTint * across * along * mix(grain * grain * 1.7, 0.9, water * 0.6), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

function sprites(material, most) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const lists = ['place', 'tint', 'aim'].map((name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  });
  g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return { mesh, lists, n: 0, most };
}

function write(batch, x, y, z, w, r, g, b, ax = 0, az = 0, spread = 0, high = 1, wide = 0) {
  if (batch.n >= batch.most) return;
  const i = batch.n++ * 4, [place, tint, aim] = batch.lists;
  place.array[i] = x; place.array[i + 1] = y; place.array[i + 2] = z; place.array[i + 3] = w;
  tint.array[i] = r; tint.array[i + 1] = g; tint.array[i + 2] = b; tint.array[i + 3] = wide;
  aim.array[i] = ax; aim.array[i + 1] = az; aim.array[i + 2] = spread; aim.array[i + 3] = high;
}

function send(batch) {
  batch.mesh.geometry.instanceCount = batch.n;
  for (const a of batch.lists) { a.clearUpdateRanges(); a.addUpdateRange(0, batch.n * 4); a.needsUpdate = true; }
}

export class Lamps {
  constructor(game) {
    this.game = game;
    this.cells = new Map();        // 64 m square -> what stands there and shines
    this.tags = new Map();
    this.moving = [];              // this frame's: headlights, sirens, flashes
    this.target = new THREE.WebGLRenderTarget(SIDE * 2, SIDE, { count: 2, type: THREE.HalfFloatType, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.near = sprites(SPLAT, MOST);
    this.far = sprites(SPLAT, 3000);
    this.flares = sprites(FLARE, 1600);
    this.flares.mesh.renderOrder = 12;
    this.flares.mesh.layers.enable(1);         // and in the puddles
    game.scene.add(this.flares.mesh);
    // the same spots again, smeared on the wet
    this.streaks = new THREE.Mesh(this.flares.mesh.geometry, STREAK);
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 4;
    game.scene.add(this.streaks);
    this.farAt = new THREE.Vector3(1e9, 0, 0);
    this.age = 1e9;
    this.stirred = false;
    this.dark = false;
    this.base = 0;
    this.level = 0;
    SHARED.glowMap.value = this.target.textures[0];
    SHARED.glowWay.value = this.target.textures[1];
  }

  // a lamp that stays put. `flare` is how big its bright spot looks, 0 for none
  add(tag, x, y, z, radius, colour, flare = 0, aim = null, high = 6.4, wide = flare * 0.7) {
    const k = `${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    if (!this.cells.has(k)) this.cells.set(k, []);
    const lamp = { x, y, z, radius, r: colour[0], g: colour[1], b: colour[2], flare, aim, high, wide, k, on: true };
    this.cells.get(k).push(lamp);
    if (!this.tags.has(tag)) this.tags.set(tag, []);
    this.tags.get(tag).push(lamp);
    this.stirred = true;
    return lamp;
  }

  drop(tag) {
    const gone = new Set(this.tags.get(tag));
    if (!gone.size) return;
    this.tags.delete(tag);
    for (const k of new Set([...gone].map((l) => l.k))) {
      const left = this.cells.get(k).filter((l) => !gone.has(l));
      if (left.length) this.cells.set(k, left); else this.cells.delete(k);
    }
    this.stirred = true;
  }

  // for this frame only. `day` ones show in sunlight too (a siren, a blast)
  flash(x, y, z, radius, r, g, b, flare = 0, ax = 0, az = 0, spread = 0, high = 0.75) {
    this.moving.push([x, y, z, radius, r, g, b, flare, ax, az, spread, high]);
  }

  * around(x, z, reach) {
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) {
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) {
        const list = this.cells.get(`${i}|${j}`);
        if (list) yield* list;
      }
    }
  }

  // night: 0 to 1. `steady` false leaves out all but this frame's own
  update(dt, at, camera, night, base, steady = true) {
    const { renderer } = this.game;
    const list = this.moving, some = list.length > 0;
    this.moving = [];
    const level = Math.max(night, some ? 1 : 0);
    put(0, 3, level);
    this.flares.mesh.visible = level > 0;
    const wet = steady ? AIR[7] : 0;
    this.streaks.visible = level > 0 && wet > 0.05;
    STREAK.uniforms.strength.value = wet * wet * (this.game.look?.ultra ? 0.45 : 1.1);      // (Ultra has real reflections as well)
    FLARE.uniforms.haze.value = steady ? this.game.look?.haze || 0 : 0;
    if (!level) { this.near.n = 0; return; }
    const u = SPLAT.uniforms, k = steady ? night : 0;

    // the far picture is only taken again when he has gone some way
    this.age += dt;
    const lost = Math.hypot(at.x - this.farAt.x, at.z - this.farAt.z);
    const again = lost > 90 || (this.stirred && this.age > 1.5) || Math.abs(base - this.base) > 6 || Math.abs(k - this.lit) > 0.06 || this.lit == null;
    if (again) {
      this.farAt.copy(at); this.age = 0; this.stirred = false; this.base = base; this.lit = k;
      this.far.n = 0;
      if (k > 0) for (const l of this.around(at.x, at.z, WIDEST / 2)) if (l.on) { const q = k * (l.radius > 26 ? BRIGHT : 1); write(this.far, l.x, l.y - base, l.z, l.radius, l.r * q, l.g * q, l.b * q, l.aim?.[0], l.aim?.[1], l.aim?.[2]); }
      send(this.far);
      const x0 = at.x - WIDEST / 2, z0 = at.z - WIDEST / 2;
      u.from.value.set(x0, z0); u.over.value = 1 / WIDEST; u.part.value = 0.5;
      this.#draw(this.far, SIDE);
      set(9, camera.position.x, camera.position.z, x0, z0);
      put(7, 3, 1 / WIDEST);
    }

    // the near one, most of it ahead of him, every frame
    const look = camera.getWorldDirection(this.look ||= new THREE.Vector3()), flat = Math.hypot(look.x, look.z) || 1;
    const step = CLOSE / SIDE * 4;
    const x0 = Math.round((at.x + look.x / flat * CLOSE * 0.26 - CLOSE / 2) / step) * step, z0 = Math.round((at.z + look.z / flat * CLOSE * 0.26 - CLOSE / 2) / step) * step;
    this.near.n = this.flares.n = 0;
    if (k > 0) {
      const mx = x0 + CLOSE / 2, mz = z0 + CLOSE / 2;
      for (const l of this.around(mx, mz, CLOSE / 2 + 16)) if (l.on) { const q = k * (1 - (l.aside || 0)) * (l.radius > 26 ? BRIGHT : 1); write(this.near, l.x, l.y - this.base, l.z, l.radius, l.r * q, l.g * q, l.b * q, l.aim?.[0], l.aim?.[1], l.aim?.[2]); }
      for (const l of this.around(at.x, at.z, 420)) {
        if (!(l.flare || (wet > 0.05 && l.wide)) || !l.on || (l.x - camera.position.x) * look.x + (l.z - camera.position.z) * look.z < -4) continue;
        write(this.flares, l.x, l.y, l.z, l.flare, l.r * k * 0.5, l.g * k * 0.5, l.b * k * 0.5, 0, 0, 0, l.high, l.wide);
      }
    }
    for (const [x, y, z, radius, r, g, b, flare, ax, az, spread, high] of list) {
      if (radius) write(this.near, x, y - this.base, z, radius, r, g, b, ax, az, spread);
      if (flare) write(this.flares, x, y, z, flare, r * 0.5, g * 0.5, b * 0.5, ax, az, spread, high, flare * (spread > 0 ? 0.42 : 0.8));
    }
    send(this.near);
    send(this.flares);
    u.from.value.set(x0, z0); u.over.value = 1 / CLOSE; u.part.value = 0;
    this.#draw(this.near, 0);
    set(7, x0, z0, 1 / CLOSE);
  }

  // one half of the picture, wiped and drawn afresh
  #draw(batch, left) {
    const { renderer } = this.game, t = this.target;
    t.viewport.set(0, 0, SIDE * 2, SIDE);
    t.scissorTest = true;
    t.scissor.set(left, 0, SIDE, SIDE);
    const was = renderer.getRenderTarget(), colour = renderer.getClearColor(this.kept ||= new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(t);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    renderer.setClearColor(colour, alpha);
    renderer.setRenderTarget(was);
    pass(renderer, t, batch.mesh);
  }
}
