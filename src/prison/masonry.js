// Painted blockwork: courses of block with their joints, the paint worn and
// scuffed towards the floor. Worked out from where a wall is, so nothing of it
// has to be unwrapped, and let go before it is finer than the picture can show.
import * as THREE from 'three';

let made = null;
export function masonry() {
  if (made) return made;
  const m = made = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWall; varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = position; vFace = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWall; varying vec3 vFace;
float mzHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float mzNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mzHash(i), mzHash(i + vec2(1.0, 0.0)), f.x), mix(mzHash(i + vec2(0.0, 1.0)), mzHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float mzBump = 0.0, mzGloss = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 side = abs(vFace);
if (side.y < 0.5) {
  // small numbers only: the rooms stand nine kilometres out
  vec2 q = vec2(side.x > side.z ? fract(vWall.z / 64.0) * 64.0 : fract(vWall.x / 64.0) * 64.0, vWall.y);
  float row = floor(q.y / 0.203), shift = mod(row, 2.0) * 0.203;
  vec2 cell = vec2((q.x + shift) / 0.406, q.y / 0.203), f = fract(cell), away = min(f, 1.0 - f) * vec2(0.406, 0.203);
  float near = min(away.x, away.y), wide = max(fwidth(q.x), fwidth(q.y));
  float fine = clamp(1.25 - wide * 55.0, 0.0, 1.0), joint = (1.0 - smoothstep(0.004, 0.0105 + wide, near)) * fine;
  float own = mzHash(floor(cell) + 7.0), grit = mzNoise(q * 210.0) * fine, blot = mzNoise(q * 1.7) * 0.6 + mzNoise(q * 6.0) * 0.4;
  float low = 1.0 - smoothstep(0.0, 0.55, q.y);
  float scuff = smoothstep(0.62, 0.8, mzNoise(q * vec2(3.0, 9.0) + 31.0)) * low;
  diffuseColor.rgb *= (0.93 + 0.07 * own * fine) * (0.90 + 0.14 * blot) * (1.0 - 0.20 * joint) * (1.0 - 0.28 * low * blot) * (1.0 - 0.3 * scuff);
  mzBump = (-joint * 0.0022 + grit * 0.00028);
  mzGloss = 0.16 * blot + 0.2 * joint + 0.15 * low;
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + mzGloss - 0.1, 0.1, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (mzBump != 0.0) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
  float det = dot(px, r1);
  vec3 lean = sign(det) * (dFdx(mzBump) * r1 + dFdy(mzBump) * r2);
  normal = normalize(abs(det) * normal - lean);
}`);
  };
  m.customProgramCacheKey = () => 'masonry';
  return m;
}
