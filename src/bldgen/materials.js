// Three materials make the city: the detailed walls and ironwork, the glass with
// a room behind every pane, and the flat stand-in for buildings far away, which
// draws the same windows in the same places.
import { WIDE } from '../scale.js';
import * as THREE from 'three';
import { rooms, plates, LOOK, TOLD } from '../glimpse/index.js';
import { materials, M, TILE } from './textures.js';
import { REACH, PANE } from './soup.js';

// cells across the map that can be swapped for detail: all of the city's ground
export const ORIGIN = Math.ceil(700 * WIDE / 64) * 64;
export const MASK = ORIGIN / 32;

export function solidMaterial(night) {
  const { paint, relief } = materials();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.paintMap = { value: paint };
    shader.uniforms.reliefMap = { value: relief };
    shader.uniforms.tile = { value: TILE };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vLayer;\nvarying vec2 vWall;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLayer = color.a * 255.0;\nvWall = uv * ${REACH.toFixed(1)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform mediump sampler2DArray paintMap;
uniform mediump sampler2DArray reliefMap;
uniform float tile[${TILE.length}];
varying float vLayer;
varying vec2 vWall;`)
      .replace('#include <map_fragment>', `int wall = int(floor(vLayer + 0.5));
vec2 at = vWall / tile[wall];
vec4 texel = texture(paintMap, vec3(at, float(wall)));
vec4 bump = texture(reliefMap, vec3(at, float(wall)));
vec3 mortar = mix(vec3(0.34, 0.31, 0.27), diffuseColor.rgb, 0.3);
diffuseColor.rgb = mix(diffuseColor.rgb * texel.rgb * 1.99, mortar, texel.a * 0.85);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bump.a;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 up = normalize(viewMatrix[1].xyz);
  if (abs(dot(normal, up)) < 0.9) {
    vec3 t = normalize(cross(up, normal));
    vec3 b = cross(normal, t);
    vec3 n = bump.rgb * 2.0 - 1.0;
    normal = normalize(t * n.x + b * n.y + normal * n.z);
  }
}`);
  };
  material.customProgramCacheKey = () => 'bld-solid';
  return material;
}

// What is seen through a pane is in glimpse/index.js.
// who has a light on: the share of homes, of offices and of shops, and a clock in
// seconds. look.js moves it with the hour, so a street goes dark window by window
export const AWAKE = { value: new THREE.Vector4(0.4, 0.8, 1, 0) };
const SHARE = [
  [0, 0.2, 0.08, 0.36], [1.5, 0.1, 0.05, 0.28], [4.5, 0.05, 0.05, 0.26], [6.2, 0.22, 0.14, 0.42], [7.5, 0.42, 0.6, 0.85], [9, 0.24, 0.95, 1], [16.5, 0.3, 0.95, 1],
  [18.5, 0.56, 0.78, 1], [20, 0.7, 0.42, 0.98], [21.5, 0.66, 0.22, 0.84], [23, 0.4, 0.12, 0.5], [24, 0.2, 0.08, 0.36],
];
export function awake(hour, time) {
  let i = 1;
  while (i < SHARE.length - 1 && SHARE[i][0] < hour) i++;
  const a = SHARE[i - 1], b = SHARE[i], k = Math.min(1, Math.max(0, (hour - a[0]) / (b[0] - a[0]))), at = (n) => a[n] + (b[n] - a[n]) * k;
  AWAKE.value.set(at(1), at(2), at(3), time % 1000);
}

export function glassMaterial(night) {
  const material = new THREE.MeshStandardMaterial({ color: 0x131c27, roughness: 0.03, metalness: 0.5, envMapIntensity: 1.1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night; shader.uniforms.awake = AWAKE;
    shader.uniforms.rooms = rooms; shader.uniforms.plates = plates;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 pane;\nattribute vec2 kind;\nvarying vec4 vPane;\nvarying vec3 vRoom;\nvarying vec2 vKind;\nvarying vec2 vAt2;\nvarying vec3 vSpot;\nvarying vec3 vFace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPane = pane * ${PANE.toFixed(1)}; vAt2 = uv * ${PANE.toFixed(1)};${TOLD}
vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
vFace = normalize(mat3(modelMatrix) * normal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float night;\nuniform vec4 awake;\nvarying vec4 vPane;\nvarying vec3 vRoom;\nvarying vec2 vKind;\nvarying vec2 vAt2;\nvarying vec3 vSpot;\nvarying vec3 vFace;\n${LOOK}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float seed = vKind.x, use = vKind.y;
  vec3 seen = roomSeen(normalize(vSpot - cameraPosition), normalize(vFace), vAt2, vPane, vKind, vRoom);
  shBehind /= max(length(vSpot - cameraPosition), 0.5);
  vec2 w = vAt2 / vPane.xy;
  // blinds pulled part of the way down, or curtains to either side
  float dress = rnd(seed + 8.0);
  float covered = 0.0;
  if (use < 0.5) {
    if (dress < 0.34) covered = step(1.0 - (0.2 + rnd(seed + 9.0) * 0.75), w.y) * (0.82 + 0.18 * step(0.35, fract(vAt2.y * 16.0)));
    else if (dress < 0.62) covered = step(min(w.x, 1.0 - w.x), 0.1 + rnd(seed + 9.0) * 0.2) * (0.8 + 0.2 * sin(w.x * 70.0));
    if (covered > 0.0) {
      shBehind = 0.0;
      vec3 cloth = mix(vec3(0.78, 0.74, 0.64), vec3(0.25 + rnd(seed + 10.0) * 0.5, 0.22 + rnd(seed + 11.0) * 0.3, 0.3), step(0.34, dress));
      seen = mix(seen, cloth * covered * 0.8, step(0.01, covered));
    }
  }
  // on until its own bedtime, or until the cleaners have gone; a shut shop leaves one light at the back
  float lot = rnd(seed + 12.0), own = rnd(seed + 13.0), on;
  vec3 bulb = vec3(1.0);
  if (use < 0.5) {
    on = smoothstep(-0.012, 0.012, awake.x - lot) * mix(0.32, 1.15, own * own);
    bulb = mix(vec3(1.12, 0.92, 0.66), vec3(0.92, 0.98, 1.1), step(0.72, rnd(seed + 14.0)));
    // the television, in the dark
    if (rnd(seed + 15.0) > 0.86 && awake.x > lot * 0.5) { float beat = floor(awake.w * 2.6 + seed); on = max(on * 0.25, 0.16 + 0.22 * rnd(beat + seed)); bulb = vec3(0.5, 0.72, 1.25); }
  } else if (use > 1.5 && use < 2.5) on = smoothstep(-0.012, 0.012, awake.y - lot) * mix(0.55, 1.1, own);
  else on = max(0.13, smoothstep(-0.02, 0.02, awake.z - lot)) * mix(0.7, 1.05, own);
  float day = 1.0 - night;
  // a stained window is its own colour
  if (use > 3.5) {
    vec2 cell = floor(vAt2 * 4.0);
    seen = 0.15 + 0.75 * vec3(rnd(cell.x + cell.y * 7.0), rnd(cell.x * 3.0 + cell.y), rnd(cell.x + cell.y * 13.0 + 2.0));
    seen *= step(0.06, fract(vAt2.x * 4.0)) * step(0.06, fract(vAt2.y * 4.0));
    on = 0.8; bulb = vec3(1.0); shBehind = 0.0;
  }
  // by day a room is far darker than the street in front of it; a shop by the glass is lit to be seen
  totalEmissiveRadiance += seen * mix(vec3(1.0), bulb, night) * (day * (use > 0.5 && use < 1.5 ? 0.4 : use > 2.5 ? 0.24 : use > 1.5 ? 0.13 : 0.13) + night * on * (use > 0.5 && use < 1.5 ? 0.62 : use > 1.5 ? 0.42 : 0.5) + night * 0.012);
  diffuseColor.rgb *= 1.0 - covered * 0.6;
}`);
  };
  material.customProgramCacheKey = () => 'bld-glass-4';
  return material;
}

// far away: one flat wall, painted by the pixel. `mask` says which cells have
// their real buildings standing, so these can get out of the way.
// The state map's walls come packed small (`packed`): state-worker.js.
export function farMaterial(night, mask, packed = false) {
  const { paint } = materials();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  const collapse = (shader) => {
    shader.uniforms.mask = { value: mask };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute ${packed ? 'vec4' : 'vec2'} home;\nuniform mediump sampler2D mask;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
if (${packed ? 'mod(home.w, 2.0) > 0.5 && ' : ''}texelFetch(mask, ivec2(home.xy), 0).r > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.paintMap = { value: paint };
    shader.uniforms.night = night; shader.uniforms.awake = AWAKE;
    collapse(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
${packed ? 'attribute vec2 wall;' : 'attribute float layer;'}
attribute vec4 style;
attribute vec4 rise;
varying float vLayer;
varying vec2 vWall;
varying vec4 vStyle;
varying vec4 vRise;`)
      .replace('#include <begin_vertex>', packed ? `#include <begin_vertex>
vLayer = home.z; vWall = wall / 64.0; vStyle = style / 4096.0; vRise = rise / 64.0;
if (home.w > 1.5) vRise.x = -max(0.1, vRise.x);
vColor.rgb *= vColor.rgb;` : '#include <begin_vertex>\nvLayer = layer; vWall = uv; vStyle = style; vRise = rise;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform mediump sampler2DArray paintMap;
uniform vec4 awake;
uniform float night;
varying float vLayer;
varying vec2 vWall;
varying vec4 vStyle;
varying vec4 vRise;`)
      .replace('#include <map_fragment>', `int wall = int(floor(vLayer + 0.5));
const float tile[${TILE.length}] = float[](${TILE.map((v) => v.toFixed(2)).join(', ')});
vec4 texel = texture(paintMap, vec3(vWall / tile[wall], float(wall)));
diffuseColor.rgb = mix(diffuseColor.rgb * texel.rgb * 1.99, mix(vec3(0.34, 0.31, 0.27), diffuseColor.rgb, 0.3), texel.a * 0.85);
float pane = 0.0, litRoom = 0.0, shopGlow = 0.0;
// style: bay width, storey height, window width and height. rise: sill, ground
// storey, storeys above it, roofline
if (vRise.w > 0.0) {
  float u = vWall.x, y = vWall.y;
  // tall ones are mostly offices
  float lights = vRise.z > 9.5 ? mix(awake.x, awake.y, 0.65) : awake.x;
  float soft = clamp(1.0 - fwidth(u) * 1.6, 0.0, 1.0);
  // the ground floor of a building with no shops has windows too, a little taller
  bool low = y <= vRise.y && vRise.x > 0.0 && vRise.y > 2.6 && vRise.z > 0.5;
  if ((y > vRise.y || low) && vStyle.x > 0.0) {
    float f = low ? -1.0 : floor((y - vRise.y) / vStyle.y);
    float fy = low ? (y - max(0.85, vRise.x)) * vStyle.w / max(1.2, vRise.y - 0.75 - max(0.85, vRise.x)) : y - vRise.y - f * vStyle.y - abs(vRise.x);
    float bay = floor((u - 0.25) / vStyle.x);
    float bx = u - 0.25 - bay * vStyle.x - (vStyle.x - vStyle.z) * 0.5;
    if (f < vRise.z && u > 0.25 && bx > 0.0 && bx < vStyle.z) {
      if (fy > 0.0 && fy < vStyle.w) {
        float edge = step(bx, 0.07) + step(vStyle.z - 0.07, bx) + step(fy, 0.07) + step(vStyle.w - 0.07, fy) + step(abs(fy - vStyle.w * 0.5), 0.04);
        pane = 1.0 - clamp(edge, 0.0, 1.0);
        // no two windows alike: the sky in the upper glass, a blind part way down, curtains
        vec2 who = vec2(bay, f) + vec2(vStyle.x * 7.0, vRise.w);
        float lot = fract(sin(dot(who, vec2(41.3, 289.1))) * 43758.5453);
        float more = fract(lot * 91.7);
        float up = clamp(fy / vStyle.w, 0.0, 1.0);
        vec3 glassy = mix(vec3(0.03, 0.035, 0.045), vec3(0.17, 0.24, 0.34), up * up * (0.4 + 0.6 * more));
        if (lot < 0.34 && up > 1.0 - (0.25 + more * 0.55)) glassy = mix(vec3(0.46, 0.43, 0.36), vec3(0.62, 0.62, 0.6), more) * (0.9 + 0.1 * step(0.5, fract(fy * 9.0)));
        else if (lot > 0.82 && abs(bx / vStyle.z - 0.5) > 0.22 + more * 0.12) glassy = mix(vec3(0.3, 0.12, 0.1), vec3(0.45, 0.44, 0.4), more);
        diffuseColor.rgb = mix(vec3(0.5, 0.48, 0.44), mix(glassy, diffuseColor.rgb, 1.0 - soft), pane);
        litRoom = step(1.0 - lights, more) * pane * (0.45 + 0.75 * fract(more * 53.0));
        // the wall's own thickness, in shade over the top of the glass
        diffuseColor.rgb *= 1.0 - 0.6 * soft * smoothstep(vStyle.w - 0.32, vStyle.w - 0.1, fy);
      } else if ((fy > -0.12 && fy <= 0.0) || (fy >= vStyle.w && fy < vStyle.w + 0.2)) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.33), soft);
    }
    // too far to tell one window from the next: all of them together, as a tone
    float share = vStyle.z * vStyle.w / max(0.01, vStyle.x * vStyle.y);
    if (y < vRise.y + vRise.z * vStyle.y) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.075, 0.1), share * 0.85 * (1.0 - soft));
    // by night they stay points of light: windows in twos, fours and eights
    float span = exp2(ceil(max(0.0, log2(max(fwidth(u) / vStyle.x, fwidth(y) / vStyle.y) * 2.2))));
    vec2 group = floor(vec2((u - 0.25) / vStyle.x, f) / span) + vec2(vStyle.x * 7.0, vRise.w);
    float glint = fract(sin(dot(group, vec2(41.3, 289.1))) * 43758.5453);
    if (y < vRise.y + vRise.z * vStyle.y) litRoom = mix(step(1.0 - lights * 0.6, glint) * (0.25 + 0.5 * fract(glint * 37.0)) / (0.6 + 0.4 * span), litRoom, soft);
    else litRoom = 0.0;
  } else if (y < vRise.y && vRise.y > 3.0 && vStyle.x > 0.0 && vRise.x < 0.0) {
    float bx = mod(u, 4.6);
    float shop = floor(u / 4.6) + vRise.w * 3.1;
    float lot = fract(sin(shop * 127.1) * 43758.5453);
    // most boards are dark, some a quiet colour
    vec3 fascia = mix(vec3(0.055, 0.052, 0.05), 0.2 * (0.5 + 0.5 * cos(6.2832 * (lot + vec3(0.0, 0.33, 0.67)))), 0.25 + 0.5 * fract(lot * 5.0));
    if (bx > 0.3 && bx < 4.3 && y > 3.05 && y < 3.75) {
      // the name board, with lettering too small to read from here: strokes on a grid of three by five
      vec2 cell = vec2(floor(u * 5.4), 0.0), dot_ = floor(vec2(fract(u * 5.4) * 4.0, (y - 3.24) * 15.6));
      float ink = step(0.36, fract(sin(dot(vec3(cell.x, dot_), vec3(12.7, 41.3, 78.9))) * 437.5)), thin = clamp(1.0 - fwidth(u) * 14.0, 0.0, 1.0);
      float sign_ = step(dot_.x, 2.5) * step(0.0, dot_.y) * step(dot_.y, 4.5) * step(0.14, fract(sin(cell.x * 78.2 + shop) * 437.5)) * mix(0.5, ink, thin);
      float letter = sign_ * step(0.75 + lot * 0.6, bx) * step(bx, 3.9 - fract(lot * 13.0) * 0.8);
      diffuseColor.rgb = mix(fascia, vec3(0.82, 0.8, 0.72), letter * soft);
    } else if (y > 0.55 && y < 2.95 && bx > 0.35 && bx < 4.25) {
      // goods on shelves behind the glass, and the door
      float item = fract(sin(dot(vec2(floor(u * (7.0 + lot * 5.0)), floor(y * 2.6)), vec2(12.99, 78.23))) * 43758.5453);
      float shelf = fract(y * 2.6), stock = step(0.3, item) * step(0.06, shelf) * step(shelf, 0.45 + 0.4 * fract(item * 7.0)) * step(0.7, y) * step(y, 1.95);
      vec3 room = mix(vec3(0.05, 0.046, 0.042), vec3(0.15, 0.135, 0.11), smoothstep(0.6, 2.9, y)), hue = 0.5 + 0.5 * cos(6.2832 * (item * 3.0 + vec3(0.0, 0.33, 0.67)));
      vec3 goods = mix(room, mix(vec3(0.2, 0.18, 0.15), hue * 0.24, 0.35), stock * mix(0.45, 0.85, soft) * step(bx, 3.15));
      float frame = step(abs(bx - 3.2), 0.05) + step(abs(bx - 0.4), 0.05) + step(abs(bx - 4.2), 0.05) + step(abs(y - 2.45), 0.04);
      diffuseColor.rgb = mix(goods, vec3(0.2, 0.19, 0.17), min(frame, 1.0));
      pane = 0.6 * (1.0 - min(frame, 1.0));
      shopGlow = max(0.14, step(lot, awake.z));
    } else if (y <= 0.55) diffuseColor.rgb *= 0.5;
  }
  if (y > vRise.w - 0.55) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.13, 0.1), 0.75);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.88, 0.08, pane);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pane * 0.55;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += night * (litRoom * vec3(1.0, 0.62, 0.3) * 0.9 + shopGlow * vec3(0.8, 0.7, 0.5) * 0.45);`);
  };
  material.customProgramCacheKey = () => (packed ? 'bld-far-packed-2' : 'bld-far-2');
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = collapse;
  depth.customProgramCacheKey = () => (packed ? 'bld-far-depth-packed' : 'bld-far-depth');
  return { material, depth };
}
