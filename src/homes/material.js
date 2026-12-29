// The two materials every generated building shares: walls and everything solid,
// and glass with a room behind it. One draw each, however many buildings: what
// makes one house blue and the next one white is a row in a small table.
import * as THREE from 'three';
import { solidMaterial, glassMaterial, AWAKE } from '../bldgen/materials.js';

export const MOST = 6000;                // buildings and parts drawn at once
export const dyes = new THREE.DataTexture(new Uint8Array(4 * MOST * 4).fill(255), 4, MOST);
dyes.colorSpace = THREE.SRGBColorSpace;
dyes.needsUpdate = true;

export function dye(i, { wall, roof, accent }, lot) {
  const d = dyes.image.data, o = i * 16;
  d.set([...wall, 255, ...roof, 255, ...accent, 255, lot * 255, (lot * 7919 % 1) * 255, 0, 255], o);
  dyes.needsUpdate = true;
}

export function homeMaterial(night) {
  const m = solidMaterial(night), base = m.onBeforeCompile;
  m.onBeforeCompile = (shader) => {
    base(shader);
    shader.uniforms.dyes = { value: dyes };
    shader.uniforms.night = night; shader.uniforms.awake = AWAKE;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D dyes;\nattribute vec4 bake;\nvarying vec4 vBake;\nvarying vec3 vDye;\nvarying float vRole;\nvarying vec3 vSpot2;')
      .replace('vLayer = color.a * 255.0;', `float told = floor(color.a * 255.0 + 0.5);
vBake = bake; vRole = floor(told / 32.0); vLayer = told - vRole * 32.0; vDye = vec3(1.0); vSpot2 = position;
#ifdef USE_BATCHING
{
  int me = int(getIndirectIndex(gl_DrawID));
  if (vRole > 0.5 && vRole < 3.5) vDye = texelFetch(dyes, ivec2(int(vRole) - 1, me), 0).rgb;
  vSpot2 += texelFetch(dyes, ivec2(3, me), 0).rgb * 91.0;
}
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float night;\nuniform vec4 awake;\nvarying vec4 vBake;\nvarying vec3 vDye;\nvarying float vRole;\nvarying vec3 vSpot2;\nfloat vMuck;')
      .replace('int wall = int(', 'diffuseColor.rgb *= vDye;\nint wall = int(')
      // rain runs down it and dirt gathers low, in corners and under ledges; edges wear pale
      .replace('vec3 mortar = ', `float streak = texture(paintMap, vec3(vWall.x * 0.37 + vSpot2.x * 0.11, vWall.y * 0.07 + vSpot2.z * 0.13, 5.0)).g * 1.99;
vMuck = vRole > 3.5 ? 0.0 : clamp((vBake.b * 1.5 + 0.12) * smoothstep(0.86, 1.1, streak), 0.0, 1.0);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.46, 0.39), vMuck * 0.75) * (vRole > 3.5 ? 1.0 : 0.94 + 0.12 * clamp((streak - 0.85) * 3.3, 0.0, 1.0));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.015, vBake.g * smoothstep(0.92, 1.08, streak) * 0.6);
vec3 mortar = `)
      .replace('float roughnessFactor = bump.a;', 'float roughnessFactor = vRole > 4.5 ? 0.12 : mix(bump.a, min(1.0, bump.a + 0.25), vMuck) * (1.0 - 0.45 * vBake.a);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vBake.a * (1.0 - vMuck * 0.6);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vRole > 4.5) {
  // a window too far off for its room to be drawn: lit in some houses, dark in others
  vec3 cell = floor(vSpot2 / vec3(2.1, 2.7, 2.1) + 0.31);
  float lot = fract(sin(dot(cell, vec3(41.3, 289.1, 97.7))) * 43758.5453), on = step(lot, awake.x) * (0.4 + 0.7 * fract(lot * 57.0));
  totalEmissiveRadiance += night * on * vec3(1.0, 0.6, 0.28);
}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ float ao = vBake.r; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(0.62, 1.0, ao); }
if (vRole > 3.5 && vRole < 4.5) {
  // indoors the sky does not reach every corner, and the lamps are lit after dark
  reflectedLight.indirectDiffuse *= 0.55;
  reflectedLight.indirectSpecular *= 0.3;
  reflectedLight.indirectDiffuse += diffuseColor.rgb * (vec3(0.16, 0.14, 0.11) + night * vec3(0.17, 0.115, 0.065));
}`);
  };
  m.customProgramCacheKey = () => 'home-solid-2';
  return m;
}

export function paneMaterial(night) {
  const m = glassMaterial(night), base = m.onBeforeCompile;
  m.onBeforeCompile = (shader) => {
    base(shader);
    shader.uniforms.dyes = { value: dyes };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D dyes;')
      .replace('vSpot = (modelMatrix * vec4(position, 1.0)).xyz;\nvFace = normalize(mat3(modelMatrix) * normal);', `#ifdef USE_BATCHING
mat4 stood = modelMatrix * batchingMatrix;
#else
mat4 stood = modelMatrix;
#endif
vSpot = (stood * vec4(position, 1.0)).xyz;
vFace = normalize(mat3(stood) * normal);
#ifdef USE_BATCHING
vKind.x += floor(getIndirectIndex(gl_DrawID) * 37.0);
#endif`);
  };
  m.customProgramCacheKey = () => 'home-glass-2';
  return m;
}

// a pane with a real room behind it
export const clearMaterial = () => new THREE.MeshStandardMaterial({ color: 0x9fb4bd, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 1.6 });
