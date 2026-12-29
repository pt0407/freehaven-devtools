// Light seen in the air, in Ultra: cones under the street lamps, the beams of
// headlights, shafts of sun between the buildings. A third-size picture asks along
// every line of sight what light is passing through it: from the nearest dozen
// lamps, each worked out from its own shape, and from the sun by its shadow map.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SHARED } from './shade.js';
import { BRIGHT } from './field.js';

const MOST = 14;                         // lamps worked out at once: the nearest

const MARCH = new THREE.ShaderMaterial({
  uniforms: {
    oneMap: SHARED.oneMap, oneWay: SHARED.oneWay, tDepth: { value: null }, sunMap: { value: null }, sunWay: { value: new THREE.Matrix4() },
    lamp: { value: new Float32Array(MOST * 12) }, many: { value: 0 },
    back: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, sunColour: { value: new THREE.Vector3() }, thick: { value: 0.01 }, reach: { value: 80 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vUv;
uniform sampler2D tDepth; uniform sampler2DShadow sunMap, oneMap;
uniform mat4 sunWay, back, oneWay; uniform vec4 lamp[${MOST * 3}]; uniform int many; uniform vec3 eye, sunColour; uniform float thick, reach;
float through(sampler2DShadow map, mat4 to, vec3 p, float out_) {
  vec4 s = to * vec4(p, 1.0);
  s.xyz /= s.w;
  return s.w > 0.0 && all(greaterThan(s.xyz, vec3(0.0))) && all(lessThan(s.xyz, vec3(1.0))) ? texture(map, s.xyz) : out_;
}
void main() {
  float deep = texture2D(tDepth, vUv).r;
  vec4 far = back * vec4(vUv * 2.0 - 1.0, max(deep, 1e-6), 1.0);
  vec3 ray = far.xyz / far.w - eye;
  float len = length(ray);
  vec3 way = ray / len, sum = vec3(0.0);
  // sixteen starts, a different one for each dot of a four by four square: averaged out again below
  ivec2 q = ivec2(gl_FragCoord.xy) & 3;
  int b = ((q.x ^ q.y) & 1) << 3 | (q.y & 1) << 2 | ((q.x ^ q.y) & 2) | (q.y & 2) >> 1;
  float start = (float(b) + 0.5) / 16.0;
  // each lamp by itself. Steps are even in angle as the lamp sees them, so that they
  // crowd where the light is strongest and a few are enough
  for (int i = 0; i < many; i++) {
    vec4 at = lamp[i * 3], tint = lamp[i * 3 + 1], aim = lamp[i * 3 + 2];
    vec3 to = at.xyz - eye;
    float mid = dot(to, way), off = sqrt(max(dot(to, to) - mid * mid, 0.03));
    float a0 = atan(-mid / off), a1 = atan((min(len, mid + 60.0) - mid) / off), wide = a1 - a0;
    if (wide * tint.r < 0.05 * off) continue;                // too little to see
    bool dark = tint.w > 0.0;
    int n = dark ? 8 : 4;
    float got = 0.0;
    for (int k = 0; k < n; k++) {
      float t = mid + off * tan(a0 + wide * (float(k) + start) / float(n));
      vec3 v = eye + way * t - at.xyz;
      float r = length(v), m;
      // a cone under a street lamp's hood; a flat beam along the road from a car
      if (at.w < 0.5) m = smoothstep(0.42, 0.86, -v.y / r);
      else m = smoothstep(0.85, 0.985, dot(v.xz, aim.xy) / r) * (1.0 - smoothstep(-0.01, 0.075, v.y / r));
      if (dark && m > 0.01) m *= mix(1.0, through(oneMap, oneWay, at.xyz + v, 1.0), tint.w);
      got += m * exp(-t * 0.012);
    }
    sum += tint.rgb * got * wide / (off * float(n));
  }
  // the sun, or the moon, wherever nothing stands in its way
  if (max(sunColour.r, sunColour.g) > 0.0001) {
    float most = min(len, reach), was = 0.0, lit = 0.0;
    for (int i = 0; i < 12; i++) {
      float t = (float(i) + start) / 12.0, at = most * t * t;
      lit += through(sunMap, sunWay, eye + way * at, 0.0) * max(at - was, 0.0);
      was = at;
    }
    sum += sunColour * lit;
  }
  // a street full of lamps hangs in the air, it does not hide what is behind them
  sum *= thick;
  gl_FragColor = vec4(sum / (1.0 + max(sum.r, max(sum.g, sum.b)) * 1.6), 1.0);
}`,
  depthTest: false, depthWrite: false,
});

const LAY = new THREE.ShaderMaterial({
  uniforms: { map: { value: null }, size: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  // a soft square that always takes in all sixteen starts alike: five by five dots
  // in nine reads, the outer ones shared out by where this one lies between them
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec2 size;
void main() {
  vec2 p = vUv * size, i = floor(p), f = p - i;
  vec2 u0 = (i - 1.5 + 1.0 / (2.0 - f)) / size, u1 = (i + 0.5) / size, u2 = (i + 1.5 + f / (1.0 + f)) / size, w0 = 2.0 - f, w2 = 1.0 + f;
  vec3 c = texture2D(map, u1).rgb;
  c += (texture2D(map, vec2(u0.x, u1.y)).rgb * w0.x + texture2D(map, vec2(u2.x, u1.y)).rgb * w2.x + texture2D(map, vec2(u1.x, u0.y)).rgb * w0.y + texture2D(map, vec2(u1.x, u2.y)).rgb * w2.y);
  c += (texture2D(map, u0).rgb * w0.x + texture2D(map, vec2(u2.x, u0.y)).rgb * w2.x) * w0.y + (texture2D(map, vec2(u0.x, u2.y)).rgb * w0.x + texture2D(map, u2).rgb * w2.x) * w2.y;
  gl_FragColor = vec4(c / 16.0, 1.0);
}`,
  depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});

const REACH = 95;
const nearest = [];

const ahead = new THREE.Vector3();

export class Beams {
  constructor(game) {
    this.game = game;
    this.much = 1;
    this.quad = new FullScreenQuad();
    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    LAY.uniforms.map.value = this.target.texture;
  }

  setSize(w, h) {
    this.target.setSize(Math.ceil(w / 3), Math.ceil(h / 3));
    LAY.uniforms.size.value.set(this.target.width, this.target.height);
  }

  // the lamps and headlights nearest to the eye, the last of them faded so that
  // none is seen to come or go
  #choose(eye, look, night) {
    const { fleet, player } = this.game, { lantern, lamps } = this.game.look, u = MARCH.uniforms, out = u.lamp.value;
    nearest.length = 0;
    u.many.value = 0;
    if (night < 0.03) return;
    const see = (x, y, z, item) => {
      const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz);
      // behind him it can only reach what is in front if it is close
      if (d < REACH && dx * look.x + dz * look.z > -14) nearest.push([d, x, y, z, item]);
    };
    for (const l of lamps.around(eye.x, eye.z, REACH)) if (l.on && l.flare && l.radius > 26) see(l.x, l.y, l.z, l);
    for (const car of fleet.cars) {
      if (car.type === 'wreck' || car.type === 'parked' || (car === player.car && car.dark) || car.beam === 0) continue;
      see(car.pos.x + Math.sin(car.yaw) * car.halfL, car.pos.y + 0.7, car.pos.z + Math.cos(car.yaw) * car.halfL, car);
    }
    nearest.sort((a, b) => a[0] - b[0]);
    const n = Math.min(MOST, nearest.length), last = nearest.length > MOST ? Math.min(REACH, nearest[MOST][0]) : REACH;
    for (let i = 0; i < n; i++) {
      const [d, x, y, z, o] = nearest[i], k = night * Math.min(1, Math.max(0, (last - d) / (last * 0.3))), j = i * 12;
      const own = o === lantern.lamp || o === lantern.car ? lantern.share : 0;
      out[j] = x; out[j + 1] = y; out[j + 2] = z; out[j + 7] = own;
      if (!o.pos) { out[j + 3] = 0; out[j + 4] = o.r * k * BRIGHT; out[j + 5] = o.g * k * BRIGHT; out[j + 6] = o.b * k * BRIGHT; }
      else { out[j + 3] = 1; out[j + 4] = 9 * k; out[j + 5] = 8.7 * k; out[j + 6] = 7.8 * k; out[j + 8] = Math.sin(o.yaw); out[j + 9] = Math.cos(o.yaw); }
    }
    u.many.value = n;
  }

  // over the light of the scene in `drawn`, as far as `depth` says each thing is
  lay(drawn, depth) {
    const { game } = this, { renderer, camera, sun, look, weather } = game, u = MARCH.uniforms;
    if (look.inside) return;
    const rain = weather?.now.rain || 0, { haze } = look, night = look.night;
    // the sun's shafts show when one looks toward it, and most when it is low
    const facing = Math.max(0, camera.getWorldDirection(ahead).dot(look.light)), low = 1 - Math.min(1, look.light.y / 0.75);
    const shafts = (look.moonlit > 0 ? 0.004 : (0.05 + 0.9 * facing ** 3) * (0.25 + 0.75 * low) * 0.05) * (1 + haze * 2);
    u.eye.value.setFromMatrixPosition(camera.matrixWorld);
    this.#choose(u.eye.value, ahead, night);
    u.sunColour.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity * shafts);
    if (!u.many.value && sun.intensity * shafts < 0.001) return;
    u.thick.value = this.much * 0.006 * (1 + rain * 1.1 + haze * 4);
    u.tDepth.value = depth;
    u.sunMap.value = sun.shadow.map?.depthTexture;
    u.sunWay.value.copy(sun.shadow.matrix);
    u.back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    this.quad.material = MARCH;
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);
    this.quad.material = LAY;
    renderer.setRenderTarget(drawn);
    this.quad.render(renderer);
    renderer.autoClear = clear;
  }

  dispose() { this.target.dispose(); this.quad.dispose(); }
}
