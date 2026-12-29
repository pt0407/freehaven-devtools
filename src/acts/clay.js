// What small things are made of: anything held, eaten, drunk from or worked
// with. Every part is a closed solid with a colour inside as well as out, so a
// bite taken out of it shows bread, meat or fruit and not a hole. All of them
// share one shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BITES = 12;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tint = new THREE.Color(), other = new THREE.Color(), p = V();

// c outside colour (or a function of the point), r roughness, m metal, g grain
// of the outside, i inside colour, h how holey the inside is (bread 1, meat 0.3)
export const LOOKS = {
  crust: { c: 0xb5742f, r: 0.5, g: 0.35, i: 0xf6d596, h: 0.55 },
  bread: { c: 0xe9cf9c, r: 0.85, g: 0.5, i: 0xf8dda2, h: 0.55 },
  sausage: { c: 0x9c3b22, r: 0.24, g: 0.18, i: 0xc9785e, h: 0.25 },
  patty: { c: 0x4d2c1b, r: 0.6, g: 1, i: 0x8a5441, h: 0.6 },
  cheese: { c: 0xf2a81d, r: 0.35, g: 0.05, i: 0xf6bb40, h: 0 },
  leaf: { c: 0x5f9a2c, r: 0.45, g: 0.4, i: 0xa8c66a, h: 0.1 },
  tomato: { c: 0xc4301c, r: 0.25, g: 0.1, i: 0xe0604a, h: 0.3 },
  mustard: { c: 0xe0a80c, r: 0.22, g: 0.05, i: 0xe0a80c, h: 0 },
  ketchup: { c: 0xa5140c, r: 0.18, g: 0.05, i: 0xa5140c, h: 0 },
  onion: { c: 0xeee6dc, r: 0.4, g: 0.1, i: 0xf6f0e6, h: 0 },
  paper: { c: 0xf1eee6, r: 0.8, g: 0.12, i: 0xf1eee6, h: 0 },
  kraft: { c: 0xa9794c, r: 0.88, g: 0.4, i: 0xa9794c, h: 0 },
  lid: { c: 0xf4f4f2, r: 0.38, g: 0, i: 0xf4f4f2, h: 0 },
  black: { c: 0x1b1b1d, r: 0.42, g: 0, i: 0x1b1b1d, h: 0 },
  steel: { c: 0xc3c6ca, r: 0.24, m: 1, g: 0.05, i: 0xc3c6ca, h: 0 },
  iron: { c: 0x2b2b2e, r: 0.42, m: 0.7, g: 0.35, i: 0x2b2b2e, h: 0 },
  china: { c: 0xf3f1ec, r: 0.18, g: 0, i: 0xf3f1ec, h: 0 },
};

// a solid has to be wound the right way out: which side is its inside decides
// what a bite shows
function outward(g) {
  const at = g.index.array, q = g.attributes.position.array;
  let six = 0;
  for (let i = 0; i < at.length; i += 3) {
    const a = at[i] * 3, b = at[i + 1] * 3, c = at[i + 2] * 3;
    six += q[a] * (q[b + 1] * q[c + 2] - q[b + 2] * q[c + 1]) - q[a + 1] * (q[b] * q[c + 2] - q[b + 2] * q[c]) + q[a + 2] * (q[b] * q[c + 1] - q[b + 1] * q[c]);
  }
  if (six >= 0) return;
  for (let i = 0; i < at.length; i += 3) { const k = at[i + 1]; at[i + 1] = at[i + 2]; at[i + 2] = k; }
  g.computeVertexNormals();
}

const geo = (g, look, more) => {
  const at = { ...look, ...more }, n = g.attributes.position.count;
  if (!g.index) { const all = new Uint32Array(n); for (let i = 0; i < n; i++) all[i] = i; g.setIndex(new THREE.BufferAttribute(all, 1)); }
  const colour = new Float32Array(n * 3), inside = new Float32Array(n * 3), surf = new Float32Array(n * 4), uv = new Float32Array(n * 2);
  const pos = g.attributes.position, uvs = g.attributes.uv;
  other.set(at.i ?? 0xffffff);
  for (let k = 0; k < n; k++) {
    if (typeof at.c === 'function') { const got = at.c(p.fromBufferAttribute(pos, k), uvs ? uvs.getX(k) : 0, uvs ? uvs.getY(k) : 0); if (got?.isColor) tint.copy(got); else tint.set(got); } else tint.set(at.c);
    tint.toArray(colour, k * 3);
    other.toArray(inside, k * 3);
    surf.set([at.r ?? 0.6, at.m || 0, at.g || 0, at.h || 0], k * 4);
    if (at.uv && uvs) { uv[k * 2] = at.uv[0] + uvs.getX(k) * at.uv[2]; uv[k * 2 + 1] = 1 - (at.uv[1] + (1 - uvs.getY(k)) * at.uv[3]); } else uv[k * 2] = uv[k * 2 + 1] = 0.002;
  }
  if (!at.open) outward(g);
  // the layer it is of a thing made in layers: it shows in a bite only there
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, band = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { band[k * 2] = at.bit ? 9 : at.layer ? min.y : -9; band[k * 2 + 1] = at.bit ? -9 : at.layer ? max.y : 9; }
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.setAttribute('inside', new THREE.BufferAttribute(inside, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 4));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('band', new THREE.BufferAttribute(band, 2));
  return g;
};

export class Clay {
  constructor() { this.parts = []; }

  add(g, look, at = null, turn = null, more = null) {
    if (turn) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
    if (at) g.translate(...at);
    this.parts.push(geo(g, look, more));
    return this;
  }

  box(w, h, d, look, at, turn, round = 0.12, more) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * round), look, at, turn, more); }
  ball(r, look, at, scale = [1, 1, 1], more, n = 18) { return this.add(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(...scale), look, at, null, more); }
  rod(r0, r1, h, look, at, turn, more, n = 24) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n, 1), look, at, turn, more); }
  // a profile of [radius, height] spun about the upright
  spin(profile, look, at, turn, more, n = 36) { return this.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(Math.max(x, 1e-5), y)), n), look, at, turn, more); }
  tube(points, r, look, more, sides = 9, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => V(...q)), closed);
    this.add(new THREE.TubeGeometry(curve, points.length * 5, r, sides, closed), look, null, null, more);
    // rounded off at either end
    if (!closed) for (const q of [points[0], points[points.length - 1]]) this.ball(r * 1.02, look, q, [1, 1, 1], more, sides + 2);
    return this;
  }

  // a sheet closed round on itself: at(u, v) for u along and v round, both 0 to 1
  skin(nu, nv, at, look, more) {
    const pos = [], uv = [], index = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { pos.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * nv + j, b = i * nv + (j + 1) % nv, c = a + nv, d = b + nv;
      index.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return this.add(g, look, null, null, more);
  }

  // printing laid on a wall: a piece of a cone between two heights
  label(uv, r0, r1, y0, y1, middle, wide, more) {
    const n = Math.max(14, Math.round(wide * 7)), pos = [], uvs = [], index = [];
    for (let i = 0; i <= n; i++) for (const k of [0, 1]) {
      const a = middle + (i / n - 0.5) * wide, r = k ? r1 : r0;
      pos.push(Math.sin(a) * r, k ? y1 : y0, Math.cos(a) * r);
      uvs.push(i / n, k);
    }
    for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    return this.sheet(pos, uvs, index, uv, more);
  }

  sheet(pos, uvs, index, uv, more) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return this.add(g, { c: 0xffffff, r: 0.6, i: 0xffffff }, null, null, { uv, open: true, ...more });
  }

  build() {
    const made = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts = [];
    made.computeBoundingSphere();
    return made;
  }
}

// ---- the shader ----

let sheet = null;
export const setSheet = (texture) => { sheet = texture; };

const NOISE = `
float cHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float cNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cHash(i), cHash(i + vec3(1, 0, 0)), f.x), mix(cHash(i + vec3(0, 1, 0)), cHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(cHash(i + vec3(0, 0, 1)), cHash(i + vec3(1, 0, 1)), f.x), mix(cHash(i + vec3(0, 1, 1)), cHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float cTeeth(vec3 p) { return 0.0009 * (sin(p.x * 760.0) + sin(p.y * 690.0 + 1.0) + sin(p.z * 730.0 + 2.0)); }
`;

export function clay(tall = 1, solid = null) {
  const bites = Array.from({ length: BITES }, () => new THREE.Vector4());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, map: sheet, roughness: 1, metalness: 0 });
  const count = { value: 0 };
  // under 1 a bite is taller than it is wide: it goes through all the layers
  material.userData = { bites, count, tall };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBites = { value: bites };
    shader.uniforms.uBitten = count;
    // roughly where the thing is: a bite shows nothing in the air beside it
    shader.uniforms.uSolidA = { value: solid ? new THREE.Vector4(...solid[0], solid[2]) : new THREE.Vector4(0, 0, 0, 0) };
    shader.uniforms.uSolidB = { value: new THREE.Vector3(...(solid ? solid[1] : [0, 1, 0])) };
    shader.uniforms.uTall = { value: new THREE.Vector3(1, tall, 1) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 inside;\nattribute vec4 surf;\nattribute vec2 band;\nvarying vec2 vBand;\nvarying vec3 vInside;\nvarying vec4 vSurf;\nvarying vec3 vMade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInside = inside; vSurf = surf; vBand = band; vMade = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vInside; varying vec4 vSurf; varying vec3 vMade; varying vec2 vBand;
uniform vec3 uTall; uniform vec4 uSolidA; uniform vec3 uSolidB;
uniform vec4 uBites[${BITES}]; uniform int uBitten;
uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform mat3 normalMatrix;
${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 cAt = vMade, cWay = vec3(0.0); bool cFlesh = false;
  #ifdef USE_REVERSED_DEPTH_BUFFER
  gl_FragDepth = gl_FragCoord.z;
  #else
  gl_FragDepth = gl_FragCoord.z;
  #endif
  if (uBitten > 0) {
    if (gl_FrontFacing) {
      for (int k = 0; k < uBitten; k++) if (length((vMade - uBites[k].xyz) * uTall) < uBites[k].w + cTeeth(vMade)) discard;
    } else {
      // seen through the bite: where the line of sight comes out of what was bitten away
      mat3 back = transpose(mat3(modelViewMatrix));
      float size = dot(back[0], back[0]);
      vec3 eye = -(back * modelViewMatrix[3].xyz) / dot(modelViewMatrix[0].xyz, modelViewMatrix[0].xyz);
      vec3 dir = normalize(vMade - eye); float far = distance(vMade, eye), best = 1e9; vec3 middle = vec3(0.0);
      for (int k = 0; k < uBitten; k++) {
        vec3 m = (eye - uBites[k].xyz) * uTall, w = dir * uTall; float a = dot(w, w), b = dot(m, w), c = dot(m, m) - uBites[k].w * uBites[k].w, d = b * b - a * c;
        if (d <= 0.0) continue;
        float t = (-b + sqrt(d)) / a; if (t < 0.0 || t > best || t > far) continue;
        vec3 at = eye + dir * t; bool open = false;
        for (int j = 0; j < uBitten; j++) if (j != k && length((at - uBites[j].xyz) * uTall) < uBites[j].w - 0.0002) open = true;
        if (!open) { best = t; middle = uBites[k].xyz; }
      }
      if (best > 1e8) discard;
      cAt = eye + dir * best; cWay = normalize((middle - cAt) * uTall * uTall); cFlesh = true;
      if (cAt.y < vBand.x - 0.0004 || cAt.y > vBand.y + 0.0004) discard;
      if (uSolidA.w > 0.0) { vec3 line = uSolidB - uSolidA.xyz, off = cAt - uSolidA.xyz; if (length(off - line * clamp(dot(off, line) / dot(line, line), 0.0, 1.0)) > uSolidA.w) discard; }
      // meat over the bread it lies in
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(cAt - dir * (1.0 - vSurf.w) * 0.0006, 1.0);
      #ifdef USE_REVERSED_DEPTH_BUFFER
      gl_FragDepth = clip.z / clip.w;
      #else
      gl_FragDepth = 0.5 * clip.z / clip.w + 0.5;
      #endif
    }
  }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float cFine = cNoise(cAt * 1400.0), cWide = cNoise(cAt * 260.0);
  if (cFlesh) {
    float hole = smoothstep(0.62, 0.8, cNoise(cAt * 620.0)) * vSurf.w;
    diffuseColor.rgb = vInside * (0.86 + 0.2 * cWide) * (1.0 - 0.38 * hole) * (0.93 + 0.14 * cFine);
  } else diffuseColor.rgb *= 1.0 + vSurf.z * ((cWide - 0.5) * 0.55 + (cFine - 0.5) * 0.4);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cFlesh ? 0.72 : clamp(vSurf.x + (cFine - 0.5) * 0.3 * vSurf.z, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cFlesh ? 0.0 : vSurf.y;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  if (cFlesh) normal = normalize(normalMatrix * cWay);
  {
    float rough = cFlesh ? 0.35 + vSurf.w * 0.5 : vSurf.z;
    vec3 at = cAt * 900.0; float e = 0.35, n0 = cNoise(at);
    vec3 slope = vec3(cNoise(at + vec3(e, 0, 0)) - n0, cNoise(at + vec3(0, e, 0)) - n0, cNoise(at + vec3(0, 0, e)) - n0) / e;
    normal = normalize(normal - normalMatrix * slope * rough * 0.42);
  }`);
  };
  material.customProgramCacheKey = () => 'clay';
  return material;
}
