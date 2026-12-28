// The two materials every made model shares: one for what is solid, one for
// leaves. One draw each, however many models there are.
// Never `flat` here: on Metal the driver then rewrites the index list for every
// model drawn, a third of a millisecond each.
import * as THREE from 'three';
import { once } from '../pace.js';
import { REACH, SKIN, SPRAY } from './form.js';
import { WIND } from '../giga/trees.js';

export function skins({ solid, sprays }) {
  const array = (data, side, layers, srgb) => { const t = new THREE.DataArrayTexture(data, side, side, layers); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return once(t); };
  return { paint: array(solid.paint, solid.side, solid.layers), relief: array(solid.relief, solid.side, solid.layers), tile: solid.tile, leaves: array(sprays.data, sprays.side, sprays.layers) };
}

export function hardMaterial(set, night) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1 });
  m.defines.USE_COLOR_ALPHA = '';      // four numbers to a colour, even before the first model is in the batch
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { paintMap: { value: set.paint }, reliefMap: { value: set.relief }, tile: { value: set.tile }, night });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bake;\nvarying vec4 vBake;\nvarying float vSkin;\nvarying vec2 vWall;\nvarying vec3 vSpot2;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSkin = floor(color.a * 255.0 + 0.5); vWall = uv * ${REACH.toFixed(1)}; vBake = bake; vSpot2 = position;
#ifdef USE_BATCHING
vSpot2 += fract(batchingMatrix[3].xyz * 0.137) * 40.0;
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform mediump sampler2DArray paintMap;
uniform mediump sampler2DArray reliefMap;
uniform float tile[${set.tile.length}];
uniform float night;
varying vec4 vBake;
varying float vSkin;
varying vec2 vWall;
varying vec3 vSpot2;
vec4 bump; float vMuck;`)
      .replace('#include <map_fragment>', `int skin = int(vSkin + 0.5);
vec2 at = vWall / tile[skin];
vec4 texel = texture(paintMap, vec3(at, float(skin)));
bump = texture(reliefMap, vec3(at, float(skin)));
float metal = vBake.a;
// weather: dirt in the corners and low down, paint worn off the edges, rust where metal has been wet
vec3 q = abs(vSpot2) * 0.6;
float patchy = texture(paintMap, vec3(vSpot2.xz * 0.31 + vSpot2.y * 0.17, ${SKIN.CONCRETE}.0)).g * 1.99, fine = texture(paintMap, vec3(vWall * 1.7 + vSpot2.y * 0.3, ${SKIN.MOSS}.0)).g * 1.99;
vMuck = clamp((vBake.b * 1.35 + 0.06) * smoothstep(0.82, 1.12, patchy * 0.6 + fine * 0.42), 0.0, 1.0);
vec3 own = diffuseColor.rgb, mortar = mix(vec3(0.3, 0.27, 0.23), own, 0.25);
diffuseColor.rgb = mix(own * texel.rgb * 1.99, mortar, texel.a * 0.85);
diffuseColor.rgb *= 0.92 + 0.16 * clamp((patchy - 0.84) * 3.2, 0.0, 1.0);
float wear = vBake.g * smoothstep(0.86, 1.1, fine) * 0.75;
diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 1.5 + 0.03, vec3(0.5, 0.49, 0.47), metal), wear);
vec3 dirt = mix(vec3(0.1, 0.082, 0.06), vec3(0.17, 0.066, 0.026), metal);
diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb, vec3(0.4)) * 0.45 + dirt * 0.55, vMuck * 0.7);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(bump.a, 0.92, vMuck * 0.8);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal * (1.0 - vMuck);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // bumps follow the direction the picture runs in
  vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 u1 = dFdx(vWall), u2 = dFdy(vWall);
  vec3 a = cross(p2, normal), b = cross(normal, p1), t = a * u1.x + b * u2.x, w = a * u1.y + b * u2.y;
  float big = max(dot(t, t), dot(w, w));
  if (big > 0.0) { float s = inversesqrt(big); vec3 n = bump.rgb * 2.0 - 1.0; normal = normalize(t * s * n.x + w * s * n.y + normal * n.z); }
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (skin == ${SKIN.GLOW}) totalEmissiveRadiance += vColor.rgb * (0.12 + night * 5.0);
// a swimming pool is lit from under the water
if (skin == ${SKIN.WATER}) totalEmissiveRadiance += vColor.rgb * night * 0.85 * smoothstep(0.3, 0.5, vColor.b);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ float ao = vBake.r; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(0.6, 1.0, ao); reflectedLight.directSpecular *= ao; }`);
  };
  m.customProgramCacheKey = () => 'forge-hard';
  return m;
}

export function leafMaterial(set) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.68, alphaTest: 0.38 });
  m.defines.USE_COLOR_ALPHA = '';      // four numbers to a colour, even before the first model is in the batch
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { leafMap: { value: set.leaves }, wind: WIND });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bake;\nuniform float wind;\nvarying vec4 vBake;\nvarying float vSkin;\nvarying vec2 vLeaf;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSkin = floor(color.a * 255.0 + 0.5); vLeaf = uv * 2.0; vBake = bake;
#ifdef USE_BATCHING
{ float w = wind + batchingMatrix[3].x * 0.21 + batchingMatrix[3].z * 0.17, s = bake.g;
transformed.x += (sin(w * 1.3 + position.x * 1.7) + 0.5 * sin(w * 3.1 + position.z * 4.1)) * s * 0.07;
transformed.z += cos(w * 1.1 + position.z * 1.9) * s * 0.05; transformed.y += sin(w * 4.3 + position.x * 5.0) * s * 0.012; }
#endif`);
    const see = `vec4 leafTexel = texture(leafMap, vec3(vLeaf, vSkin));
{ vec2 q = vLeaf * 512.0; float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); if (vSkin > ${(SPRAY.MESH - 0.5).toFixed(1)} && vSkin < ${SPRAY.MESH}.5) { float speck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); leafTexel.a = mix(leafTexel.a, step(0.72, speck), smoothstep(1.4, 2.6, lod)); } else leafTexel.a *= 1.0 + lod * 0.26; }`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray leafMap;\nvarying vec4 vBake;\nvarying float vSkin;\nvarying vec2 vLeaf;')
      .replace('#include <map_fragment>', `${see}\ndiffuseColor.rgb *= leafTexel.rgb * 1.99;\ndiffuseColor.a = leafTexel.a;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ float through = max(0.0, dot(-normalize(vViewPosition), directionalLights[0].direction)); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 1.0, 0.5) * directionalLights[0].color * (0.03 + 0.11 * through * through) * vBake.r; }
#endif`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float ao = vBake.r; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(0.45, 1.0, ao); reflectedLight.directSpecular *= ao * 0.6; }');
  };
  m.customProgramCacheKey = () => 'forge-leaf';
  return m;
}

// leaves cast a shadow with the gaps in it
export function leafShadow(set) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.alphaTest = 0.4;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.leafMap = { value: set.leaves };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color;\nvarying float vSkin;\nvarying vec2 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = floor(color.a * 255.0 + 0.5); vLeaf = uv * 2.0;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray leafMap;\nvarying float vSkin;\nvarying vec2 vLeaf;').replace('#include <map_fragment>', 'diffuseColor.a = texture(leafMap, vec3(vLeaf, vSkin)).a;');
  };
  m.customProgramCacheKey = () => 'forge-leaf-shadow';
  return m;
}
