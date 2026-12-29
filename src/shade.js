// One layer of light laid over every material in the game, so nothing has to be
// told about it: haze the colour of the sky behind it, shadows from buildings too
// far off for the shadow map, the dark at the foot of a tall street, every lamp
// and headlight there is, and rain and snow on whatever faces up.
//
// three builds its shaders out of named pieces. The ones changed here are changed
// once, before anything is compiled, and what they read is one shared set of
// numbers and three pictures seen from above (field.js draws those).
//
// The light of the sky and the air, what a mirror shows of a street, the shade of
// the clouds and what a wet road shows of the last picture follow open-city-streets,
// Copyright (c) 2026 Rami Maalouf, MIT licence: see light/LICENSE.txt.
//
// Light is plain light: one is about a white wall in the sun, and light/picture.js
// makes colours of it for the screen. Lengths are metres.
import * as THREE from 'three';
import { hazeHeight, mistHeight } from './light/atmosphere.js';
import { near, nearView } from './near.js';

const N = 24;
export const AIR = new Float32Array(N * 4);
export const set = (row, x, y, z, w) => { const i = row * 4; AIR[i] = x; AIR[i + 1] = y; AIR[i + 2] = z; if (w !== undefined) AIR[i + 3] = w; };
export const put = (row, k, v) => { AIR[row * 4 + k] = v; };
// 0  way to the sun or moon        how much the lamps count
// 1  a white thing facing the sky  how wet it is
// 2  the same facing the ground    how much of the sky the clouds cover
// 3  what an upright one gets over the mean of the two    how closed the sky is
// 4  light in the shade of a street, off its walls and ground    how far one can see
// 5  snow, puddles, rain falling
// 6  time, ground height, shadow reach, 1 if the height picture is ready
// 7  lamps: corner of the near picture, one over its size, one over the far one's
// 8  heights: corner of the picture, one over its size
// 9  middle of the sun's shadow map, corner of the far lamps
// 10 a room: its corner, one over its size across and along
// 11 a room: how high, then how many points its light was measured at (0 outdoors)
// 12 a room: where its reflections were taken from, one over its usual light
// 13 what sunlit streets and walls send back, 1 when it is known where they are
// 14 what an upright white thing gets more when it faces the sun's side
// 15 to 18 the skyline, by how far round from the sun: four terms of a curve
// 19 the glow of haze round the sun, how far off it has half its strength
// 20 haze and mist to the metre, how far the clouds have come (and the map's own corner)
// 21 how high the clouds are, the bearing of the sun, how dark it is
// 22 sun on the clouds    23 light in their shade
set(6, 0, 0, 50, 0);
// until the sky sets them, a plain studio: the pages that show one thing by itself
set(1, 0.62, 0.64, 0.68, 0);
set(2, 0.26, 0.25, 0.23, 0);
set(3, 0.05, 0.05, 0.06, 0);
set(4, 0.3, 0.3, 0.31, 1e6);
set(15, 0.3, 0.31, 0.33, 0);
set(21, 1750, 1, 0, 0);

// chance, looked up rather than worked out: one number for every square of a
// 256 by 256 board, which then comes round again. A sum of sines costs several
// times what reading this does, and the ground asks for some thirty a pixel. Beside
// it lie the bodies of the clouds (light/clouds.js), for their shade on the ground.
const board = new Uint8Array(131072);
for (let i = 0, h = 9176; i < board.length; i += 2) { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; board[i] = (h ^ (h >>> 13)) & 255; }
const grain = new THREE.DataTexture(board, 256, 256, THREE.RGFormat);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.magFilter = grain.minFilter = THREE.LinearFilter;
grain.needsUpdate = true;
export function cloudShapes(bodies) {
  for (let i = 0; i < bodies.length; i++) board[i * 2 + 1] = bodies[i];
  grain.needsUpdate = true;
}

export const SHARED = {
  shGrain: { value: grain },
  air: { value: AIR },
  shadeMap: { value: null },
  glowMap: { value: null },
  glowWay: { value: null },
  // the one lamp that throws shadows, in Ultra: lantern.js
  oneMap: { value: null },
  oneWay: { value: new THREE.Matrix4() },
  one: { value: new Float32Array(16) },
  // the last picture in plain light, small and in many levels, with how far away each
  // thing in it is (light/picture.js); what brings a place onto it; and where the cars
  // near by were when it was taken
  shTurn: { value: 0 },
  // a round spot near the eye to measure from: near.js
  shNear: near, shNearView: nearView,
  // where the nearest cars stand, eight numbers each, and the nearest people
  shCars: { value: new Float32Array(64).fill(1e6) }, shFeet: { value: new Float32Array(30).fill(1e6) },
  // up to three buildings out in the open that he can walk into, and what their lamps give (prisons)
  shRoof: { value: new Float32Array(24) }, shRoofLit: { value: new THREE.Vector4() },
  lastPicture: { value: null },
  lastLens: { value: new THREE.Matrix4().multiplyScalar(0) },
  ownPlace: { value: new THREE.Vector3() },
  ownStep: { value: new THREE.Vector3() },
  carPlaces: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
  carSteps: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
};

// every built-in material's numbers are copied from a list: hand each copy ours
const copy = THREE.UniformsUtils.clone;
THREE.UniformsUtils.clone = (from) => {
  const to = copy(from);
  if (from.fogColor) for (const name in SHARED) to[name] = SHARED[name];
  return to;
};

export const SKY_GLSL = `
uniform highp vec4 air[${N}];
// haze throws light forwards: a bright patch around the sun in a wide, faint glow
float glowAround(float facing) {
  vec2 g = vec2(1.5776, 1.04) - vec2(1.52, 0.4) * facing;
  return dot(vec2(0.02521, 0.0191), inversesqrt(g * g * g));
}
// the sky at the skyline, that way round
vec4 edgeAt(vec3 ray) {
  float s = dot(ray.xz, air[21].yz) / max(length(ray.xz), 1e-4);
  return max(((air[18] * s + air[17]) * s + air[16]) * s + air[15], vec4(0.0));
}
vec3 skyline(vec3 ray) { vec4 e = edgeAt(ray); return e.rgb + e.a * glowAround(dot(ray, air[0].xyz)) * air[19].rgb; }
// what a white matte thing sends back from the open sky and the ground
vec3 skyAll(vec3 n) {
  return max(mix(air[2].rgb, air[1].rgb, 0.5 + 0.5 * n.y) + (1.0 - n.y * n.y) * air[3].rgb + dot(n.xz, air[21].yz) * air[14].rgb, vec3(0.0));
}
// the share of light that passes the air between two heights: haze thins out slowly,
// and mist lies on the ground, so a street closes softly and a tower stands clear of it
vec3 passes(highp float far, highp float from, highp float to) {
  const highp vec2 thin = 1.0 / vec2(${hazeHeight}.0, ${mistHeight}.0);
  highp vec2 low = exp(-max(from, 0.0) * thin), high = exp(-max(to, 0.0) * thin), span = (max(to, 0.0) - max(from, 0.0)) * thin;
  highp vec2 mean = mix((low - high) / span, 0.5 * (low + high), lessThan(abs(span), vec2(0.02)));
  return exp(-far * (vec3(5.8e-6, 13.6e-6, 33.1e-6) + dot(air[20].xy, mean)));
}`;

// a number for a square, and the same smoothed from one square to the next
export const NOISE_GLSL = `
uniform sampler2D shGrain;
float shHash(vec2 p) { return texelFetch(shGrain, ivec2(floor(p)) & 255, 0).r; }
float shNoise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return textureLod(shGrain, (i + f + 0.5) * 0.00390625, 0.0).r;
}`;

const chunk = THREE.ShaderChunk;
const swap = (name, from, to) => {
  if (!chunk[name].includes(from)) throw new Error(`three has changed: ${name}`);
  chunk[name] = chunk[name].replace(from, () => to);
};

// ---- haze ----

chunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vRay;\n uniform highp vec4 shNear;\n uniform highp mat4 shNearView;\n#endif';
// what stands in the world by its own numbers is measured from near by: near.js
swap('project_vertex', 'mvPosition = modelViewMatrix * mvPosition;', `
#ifdef USE_FOG
if ( shNear.w > 0.5 && modelMatrix == mat4( 1.0 ) ) {
	#if defined( USE_BATCHING )
		mvPosition = shNearView * vec4( mat3( batchingMatrix ) * transformed + ( batchingMatrix[ 3 ].xyz - vec3( shNear.x, 0.0, shNear.z ) ), 1.0 );
	#elif defined( USE_INSTANCING )
		mvPosition = shNearView * vec4( mat3( instanceMatrix ) * transformed + ( instanceMatrix[ 3 ].xyz - vec3( shNear.x, 0.0, shNear.z ) ), 1.0 );
	#else
		mvPosition = shNearView * vec4( transformed - vec3( shNear.x, 0.0, shNear.z ), 1.0 );
	#endif
} else
#endif
mvPosition = modelViewMatrix * mvPosition;`);
chunk.fog_vertex = '#ifdef USE_FOG\n vRay = mvPosition.xyz * mat3( viewMatrix );\n#endif';
chunk.fog_pars_fragment = `#ifdef USE_FOG
varying vec3 vRay;
${SKY_GLSL}
uniform sampler2D shadeMap;
uniform sampler2D glowMap;
uniform sampler2D glowWay;
#ifdef FOG_EXP2
uniform sampler2DShadow oneMap;
uniform mat4 oneWay;
uniform vec4 one[4];
#endif
// the light at a point in a room, on a surface looking the way n does: roomlight.js
vec3 roomLight(vec3 at, vec3 n) {
  vec2 many = air[11].zw, flat2 = clamp((at.xz - air[10].xy) * air[10].zw, 0.5 / many, 1.0 - 0.5 / many);
  float layers = air[11].y, up = clamp((at.y - air[6].y) / air[11].x * layers - 0.5, 0.0, layers - 1.0), low = floor(up), high = min(low + 1.0, layers - 1.0);
  vec3 share = n * n, got = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float side = float(k) * 2.0 + (n[k] < 0.0 ? 1.0 : 0.0), v = (side + flat2.y) / 6.0;
    vec4 c = mix(textureLod(shadeMap, vec2((low + flat2.x) / layers, v), 0.0), textureLod(shadeMap, vec2((high + flat2.x) / layers, v), 0.0), up - low);
    got += share[k] * c.rgb / max(c.a, 1e-4);
  }
  return got;
}
void hazeOver(inout vec4 c) {
  if (air[11].y > 0.5) return;
  highp float far = length(vRay);
  if (far * (3.31e-5 + air[20].x + air[20].y) < 0.004) return;     // under one part in 250: less than a screen can show
  vec3 way = vRay / far;
  highp float eye = cameraPosition.y - air[6].y;
  vec3 through = passes(far, eye, eye + vRay.y);
  vec4 edge = edgeAt(way);
  // a low sun shines over the city, and the air close to the eye lies in the shade
  vec3 added = (1.0 - through) * (edge.rgb + edge.a * glowAround(dot(way, air[0].xyz)) * far / (far + air[19].w) * air[19].rgb);
  // one sees only so far: the last part of the world melts into the sky behind it
  float last = far / air[4].w;
  #ifdef LANDMARK
    last *= 0.55;
  #endif
  if (last > 0.62) {
    float gone = smoothstep(0.62, 0.97, last);
    added = mix(added, skyline(way), gone);
    through *= 1.0 - gone;
  }
  vec3 left = c.rgb * through;
  c.rgb = left + added;
  // what is in the air is not darkened with the corners behind it
  #ifdef OPAQUE
    c.a = 1.0 - (1.0 - c.a) * dot(left, vec3(1.0)) / max(dot(c.rgb, vec3(1.0)), 1e-5);
  #endif
}
// the share of the sun that the clouds let through to a place
float shClouds(highp vec3 at) {
  if (air[2].w <= 0.0) return 1.0;
  highp vec2 p = at.xz + air[0].xz / max(air[0].y, 0.1) * (air[21].x + 200.0 - at.y) + air[20].zw;
  return 1.0 - 0.82 * smoothstep(0.0, 0.17, textureLod(shGrain, p / 9600.0, 0.0).g + 0.5 * textureLod(shGrain, p.yx * 2.1875e-5 + 0.37, 0.0).g - 1.25 + air[2].w);
}
// how much of the light from all round gets to the ground beside a car, or under it, and to somebody's feet
uniform vec4 shCars[16];
uniform vec3 shFeet[10];
uniform highp vec4 shRoof[6];
uniform vec4 shRoofLit;
// how far inside a building that stands open to the outdoors: 0 out of doors, 1 well in
float shIndoors(highp vec3 at) {
  float most = 0.0;
  for (int i = 0; i < 6; i += 2) {
    highp vec4 r = shRoof[i]; vec4 h = shRoof[i + 1];
    vec2 q = min(at.xz - r.xy, r.zw - at.xz);
    most = max(most, smoothstep(-0.05, 0.12, min(q.x, q.y)) * step(at.y, h.y) * step(h.x, at.y) * h.z * (0.8 + 0.2 * smoothstep(0.0, 3.0, min(q.x, q.y))));
  }
  return most;
}
float shUnder(vec3 at) {
  float left = 1.0;
  for (int i = 0; i < 16; i += 2) {
    vec4 c = shCars[i], s = shCars[i + 1];
    vec2 d = at.xz - c.xy;
    if (dot(d, d) > 30.0) continue;
    vec2 q = abs(vec2(d.x * c.w - d.y * c.z, d.x * c.z + d.y * c.w)) - s.xy;
    left *= 1.0 - 0.86 * (1.0 - smoothstep(-0.5, 0.8, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0))) * (1.0 - smoothstep(0.05, 0.5, abs(at.y - s.z)));
  }
  for (int i = 0; i < 10; i++) { vec3 d = at - shFeet[i]; left *= 1.0 - 0.55 * exp(-7.0 * dot(d.xz, d.xz)) * step(abs(d.y), 0.3); }
  return left;
}
// the houses across the street as paint and glass show them: storeys, windows, a different
// front every few steps. By night some of the windows are lit
vec3 shFronts(vec3 at, vec3 ray, float rough) {
  float plain = smoothstep(0.08, 0.42, rough);
  if (plain > 0.99) return air[4].rgb;
  float level = max(length(ray.xz), 0.05), round = atan(ray.x, ray.z) * 7.0 + dot(at.xz, vec2(0.11, -0.1)), front = floor(round), high = (at.y - air[6].y + ray.y / level * 20.0) / 3.5;
  float tone = 0.45 + 1.1 * fract(sin(front * 127.1) * 43758.5453), soft = 0.06 + rough;
  vec2 cell = vec2(fract(round) * 5.0, high), f = abs(fract(cell) - 0.5);
  float pane = (1.0 - smoothstep(0.27 - soft, 0.27 + soft, f.x)) * (1.0 - smoothstep(0.3 - soft, 0.3 + soft, f.y)) * step(0.0, high);
  float lit = step(0.72, fract(sin(dot(floor(cell) + front * 9.0, vec2(12.9898, 78.233))) * 43758.5453)) * air[21].w;
  return mix(air[4].rgb * tone * (1.0 - 0.6 * pane) + pane * lit * vec3(0.5, 0.36, 0.2), air[4].rgb, plain);
}
// how much of what a mirror there shows is walls, and not the sky over them. The
// picture knows how high the roofs are, not their shape, so look twice.
float shWalls(vec3 at, vec3 ray, float rough) {
  if (air[6].w < 0.5) return 0.0;
  float level = max(length(ray.xz), 0.05), rise = ray.y / level, soft = 5.0 + 22.0 * rough, low = at.y + 2.0 - air[6].y;
  vec2 way = ray.xz / level, a = (at.xz + way * 16.0 - air[8].xy) * air[8].z, b = (at.xz + way * 52.0 - air[8].xy) * air[8].z;
  vec2 rim = abs(b - 0.5);
  if (max(rim.x, rim.y) > 0.49) return 0.0;
  float near = smoothstep(-soft, soft, texture2D(shadeMap, vec2(a.x * 0.5, a.y)).b - low - rise * 16.0);
  float far = smoothstep(-soft, soft, texture2D(shadeMap, vec2(b.x * 0.5, b.y)).b - low - rise * 52.0);
  return max(near, far) * 0.92;
}
#endif`;
// a lamp in wet road or polished paint is a bright spot, not a hole burnt in the picture
const GLINT = `{
        vec3 shWas = reflectedLight.directSpecular;
        #ifdef USE_CLEARCOAT
          vec3 shCoat = clearcoatSpecularDirect;
        #endif
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        shWas = reflectedLight.directSpecular - shWas;
        reflectedLight.directSpecular -= shWas * (1.0 - 1.0 / (1.0 + max(shWas.r, max(shWas.g, shWas.b)) * 0.8));
        #ifdef USE_CLEARCOAT
          shCoat = clearcoatSpecularDirect - shCoat;
          clearcoatSpecularDirect -= shCoat * (1.0 - 1.0 / (1.0 + max(shCoat.r, max(shCoat.g, shCoat.b)) * 0.35));
        #endif
      }`;
// in the light, not on the finished picture. (The pages that show one thing by itself
// have colours made of it by three; the game never has.)
chunk.fog_fragment = '';
chunk.tonemapping_fragment = `#ifdef USE_FOG
 hazeOver( gl_FragColor );
#endif
${chunk.tonemapping_fragment}`;
// A thing one cannot see through keeps, in place of that, the share of its light that a
// dark corner cannot take away: light/picture.js darkens the corners by it.
chunk.opaque_fragment = `${chunk.opaque_fragment}
#if defined( USE_FOG ) && defined( OPAQUE ) && defined( STANDARD )
 gl_FragColor.a = 1.0 - clamp( dot( reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, vec3( 1.0 ) ) / max( dot( outgoingLight, vec3( 1.0 ) ), 1e-5 ), 0.0, 1.0 );
 // or, of a room painted behind a pane, how much farther off than the pane it is: it moves as that does
 if ( shBehind > 0.0 ) gl_FragColor.a = 1.0 + shBehind;
#endif`;

// ---- rain and snow on what faces up ----

chunk.lights_physical_fragment = `
float shPool = 0.0;
#ifdef USE_FOG
if (air[1].w > 0.01 || air[5].x > 0.01) {
  vec3 upN = normalize(nonPerturbedNormal * mat3(viewMatrix)), wp = cameraPosition + vRay;
  float faces = smoothstep(0.5, 0.95, upN.y), near = 1.0 - smoothstep(30.0, 90.0, length(vRay));
  float wet = air[1].w * mix(0.3, 1.0, faces);
  #ifdef USE_SKINNING
    wet *= 0.6;
  #endif
  // water fills the grain: darker, and shinier
  diffuseColor.rgb *= 1.0 - 0.46 * wet * roughnessFactor * (1.0 - metalnessFactor);
  roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.12 + roughnessFactor * 0.32), wet);
  #if !defined(USE_SKINNING) && !defined(USE_CLEARCOAT)
  if (upN.y > 0.97 && air[5].y > 0.01) {
    float low = shNoise(wp.xz * 0.21) * 0.62 + shNoise(wp.xz * 0.83 + 9.0) * 0.28 + shNoise(wp.xz * 3.7) * 0.1;
    shPool = smoothstep(1.0 - air[5].y, 1.05 - air[5].y, low);
    vec3 flatN = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
    vec2 lean = vec2(0.0);
    if (air[5].z > 0.02 && near > 0.0) {
      // rings from the drops
      for (int k = 0; k < 2; k++) {
        vec2 g = wp.xz * (2.6 + float(k) * 1.3) + float(k) * 17.0, id = floor(g), f = fract(g) - 0.5;
        float r1 = shHash(id), age = fract(air[6].x * (1.1 + r1 * 0.6) + r1 * 7.0), d = length(f);
        lean += f / max(d, 0.02) * sin((d - age * 0.5) * 40.0) * smoothstep(0.09, 0.0, abs(d - age * 0.5)) * (1.0 - age) * step(shHash(id + floor(air[6].x * (1.1 + r1 * 0.6) + r1 * 7.0)), air[5].z);
      }
    }
    normal = normalize(mix(normal, flatN, shPool * 0.94) + mat3(viewMatrix) * vec3(lean.x, 0.0, lean.y) * 0.22 * near * (0.25 + 0.75 * shPool));
    roughnessFactor = mix(roughnessFactor, 0.09, shPool);
    diffuseColor.rgb *= 1.0 - shPool * 0.45;
  }
  #endif
  if (air[5].x > 0.01) {
    float grain = shNoise(wp.xz * 1.1) * 0.45 + shNoise(wp.xz * 5.3) * 0.33 + shNoise(wp.xz * 23.0) * 0.22;
    float lies = smoothstep(0.42, 0.8, upN.y + (grain - 0.5) * 0.35) * smoothstep(0.0, 0.22, air[5].x * 1.25 - grain);
    #ifdef TARMAC
      // traffic has worn most of it to slush: some is left between, grey and broken
      if (TARMAC) lies = lies * 0.16 + 0.62 * smoothstep(0.02, 0.2, air[5].x * 0.95 - 0.42 * shNoise(wp.xz * 0.27) - 1.3 * grain + 0.12);
    #endif
    #ifdef USE_SKINNING
      lies *= 0.35;
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.84, 0.9) * (0.9 + grain * 0.12), lies);
    roughnessFactor = mix(roughnessFactor, 0.82, lies);
    metalnessFactor *= 1.0 - lies;
  }
}
#endif
${chunk.lights_physical_fragment}`;

// ---- far shadows, the depth of the street, and the lamps ----

swap('lights_fragment_begin', 'IncidentLight directLight;', `IncidentLight directLight;
float shHid = 0.0, sunShade = 1.0;
vec3 shBounce = vec3(0.0), shN = vec3(0.0, 1.0, 0.0);
#ifdef USE_FOG
vec3 shAt = cameraPosition + vRay;
shN = normalize(geometryNormal * mat3(viewMatrix));
if (air[11].y > 0.5) {
  shRoom = true;
  shHere = shAt; shLow = vec3(air[10].x, air[6].y, air[10].y) - 0.02;
  shHigh = shLow + 0.04 + vec3(1.0 / air[10].z, air[11].x, 1.0 / air[10].w); shMid = air[12].xyz;
}
else sunShade = shClouds(shAt);
if (air[6].w > 0.5) {
  vec2 fuv = (shAt.xz + shN.xz * 3.4 - air[8].xy) * air[8].z, rim = abs(fuv - 0.5);
  float within = 1.0 - smoothstep(0.42, 0.495, max(rim.x, rim.y));
  if (within > 0.0) {
    vec4 f = texture2D(shadeMap, vec2(fuv.x * 0.5, fuv.y));
    // inside the shadow map's reach only what stands outside it is asked for
    float past = smoothstep(air[6].z * 0.72, air[6].z * 0.95, length(shAt.xz - air[9].xy));
    float over = mix(f.a, f.r, past) + air[6].y;
    sunShade *= mix(1.0, smoothstep(-2.0, 2.6, shAt.y - over), within);
    float climbed = clamp((shAt.y - air[6].y) / max(f.b, 5.0), 0.0, 1.0);
    shHid = 0.92 * (1.0 - f.g) * (1.0 - climbed * climbed) * within;
    // light off the sunny side of the street and the ground in front of it, on whatever looks that way
    vec4 off = texture2D(shadeMap, vec2(fuv.x * 0.5 + 0.5, fuv.y));
    shBounce = air[13].rgb * within * (off.z * (0.5 - 0.5 * shN.y) * exp2(-max(shAt.y - air[6].y, 0.0) * 0.04)
      + max(off.w * 0.3 + dot(off.xy, shN.xz), 0.0) * (1.0 - climbed * climbed));
  }
}
#endif
`);
// a face turned from the sun, or in a far building's shade, needs neither the
// shadow map nor the shine worked out: half the walls of any street
{
  const from = chunk.lights_fragment_begin.indexOf('getDirectionalLightInfo( directionalLight, directLight );');
  const call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const to = chunk.lights_fragment_begin.indexOf(call, from);
  if (from < 0 || to < 0) throw new Error('three has changed: the sun');
  const c = chunk.lights_fragment_begin, info = 'getDirectionalLightInfo( directionalLight, directLight );';
  chunk.lights_fragment_begin = `${c.slice(0, from)}${info}
		directLight.color *= sunShade;
		if ( sunShade > 0.002 && max( dot( geometryNormal, directLight.direction ), dot( geometryClearcoatNormal, directLight.direction ) ) > 0.0 ) {
${c.slice(from + info.length, to)}${call}
		}${c.slice(to + call.length)}`;
}

// the same five soft samples, their places worked out once and only turned; the
// outer three settle it wherever they agree, which is nearly everywhere
{
  const c = chunk.shadowmap_pars_fragment, from = c.indexOf('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;'), last = ') * 0.2;', to = c.indexOf(last, from);
  if (from < 0 || to < 0) throw new Error('three has changed: shadows');
  const spots = [0, 1, 2, 3, 4].map((i) => { const r = Math.sqrt((i + 0.5) / 5), a = i * 2.399963229728653; return `vec2( ${(Math.cos(a) * r).toFixed(6)}, ${(Math.sin(a) * r).toFixed(6)} )`; });
  const tap = (i) => `texture( shadowMap, vec3( shadowCoord.xy + turned * ${spots[i]}, shadowCoord.z ) )`;
  chunk.shadowmap_pars_fragment = `${c.slice(0, from)}float phi = shDither() * PI2;
				vec2 way = vec2( cos( phi ), sin( phi ) );
				mat2 turned = mat2( way.x * radius.x, way.y * radius.y, - way.y * radius.x, way.x * radius.y );
				shadow = ${tap(2)} + ${tap(3)} + ${tap(4)};
				if ( shadow > 0.001 && shadow < 2.999 ) shadow = ( shadow + ${tap(0)} + ${tap(1)} ) * 0.2;
				else shadow *= 0.333333;${c.slice(to + last.length)}`;
}
swap('lights_fragment_begin', '#if ( NUM_RECT_AREA_LIGHTS > 0 )', `
#if defined( USE_FOG ) && defined( RE_Direct )
if (air[0].w > 0.004) {
  vec2 guv = (shAt.xz - air[7].xy) * air[7].z, rim = abs(guv - 0.5);
  float edge = max(rim.x, rim.y), part = 0.0;
  if (edge > 0.47) {
    guv = (shAt.xz - air[9].zw) * air[7].w;
    rim = abs(guv - 0.5);
    edge = max(rim.x, rim.y);
    part = 0.5;
  }
  if (edge < 0.495) {
    guv.x = guv.x * 0.5 + part;
    vec4 way = texture2D(glowWay, guv);
    if (way.w > 0.0005) {
      // what comes from many lamps at once is taken as coming from between them
      vec3 to = vec3(way.x, way.z, way.y) / way.w;
      float flat2 = dot(to.xz, to.xz), was = flat2 + to.y * to.y;
      to.y -= shAt.y - air[6].y;
      float nearer = min(was / (flat2 + to.y * to.y + 0.4), 5.0);
      // a street lamp's hood keeps its light off what is level with it
      float hood = way.z > way.w * 3.0 ? smoothstep(0.04, 0.42, to.y / sqrt(flat2 + to.y * to.y + 0.01)) : smoothstep(-1.1, 0.5, to.y);
      // (a headlight is so low that the road would hardly catch it)
      directLight.direction = normalize(mat3(viewMatrix) * vec3(to.x, to.y + (way.z < way.w * 1.3 ? 0.26 * sqrt(flat2) : 0.0), to.z));
      vec3 lamp = texture2D(glowMap, guv).rgb;
      // a street full of headlights dazzles, it does not turn white
      lamp /= 1.0 + 0.4 * max(lamp.r, max(lamp.g, lamp.b));
      // and the lit road lights what is over and beside it
      shBounce += lamp * air[0].w * (0.11 - 0.085 * (geometryNormal * mat3(viewMatrix)).y);
      directLight.color = lamp * nearer * hood * air[0].w * (1.0 - smoothstep(0.46, 0.495, edge) * step(0.25, part));
      directLight.visible = true;
      ${GLINT}
    }
  }
}
#ifdef FOG_EXP2
// the one that throws shadows (lantern.js): shaped as the rest are, or it would show
if (one[3].x > 0.5) {
  vec3 to = one[0].xyz - shAt;
  float off2 = dot(to.xz, to.xz), k1 = off2 / (one[0].w * one[0].w);
  if (k1 < 1.0) {
    float e = (1.0 - k1) * (1.0 - k1), lift = 0.0;
    if (one[1].w > 0.5) {
      float ahead = -dot(to.xz, one[1].xz), aside = dot(to.xz, vec2(-one[1].z, one[1].x)), spread = 0.6 + max(ahead, 0.0) * 0.2;
      vec2 two = vec2(aside - 0.6, aside + 0.6) / spread;
      two = exp(-two * two);
      // low beams stop short at the height they are set to
      e *= smoothstep(-0.3, 2.6, ahead) * (two.x + two.y) * 0.62 * (0.35 + 1.0 / (1.0 + ahead * ahead * 0.012)) * (1.0 - 0.86 * smoothstep(0.0, 0.25 + ahead * 0.02, -to.y - ahead * 0.012));
      lift = 0.26 * sqrt(off2);
    } else {
      float high2 = one[2].w * one[2].w, q = high2 / (off2 + high2);
      e *= (0.25 * q + 0.75 * pow(q, 0.55)) * min((off2 + high2) / (off2 + to.y * to.y + 0.4), 5.0) * smoothstep(0.04, 0.42, to.y / sqrt(off2 + to.y * to.y + 0.01));
    }
    vec3 lamp = one[2].rgb * e;
    float most = max(lamp.r, max(lamp.g, lamp.b));
    if (most > 0.003) {
      lamp /= 1.0 + 0.4 * most;
      vec3 oneN = normalize(geometryNormal * mat3(viewMatrix));
      vec4 at1 = oneWay * vec4(shAt + oneN * (0.03 + 0.004 * sqrt(off2)), 1.0);
      at1.xyz /= at1.w;
      if (at1.w > 0.0 && all(greaterThan(at1.xyz, vec3(0.0))) && all(lessThan(at1.xyz, vec3(1.0)))) {
        float phi1 = shDither() * 6.2831853;
        vec2 t1 = vec2(cos(phi1), sin(phi1)) * (0.0011 + 0.0011 * k1), t2 = vec2(-t1.y, t1.x) * 0.55;
        lamp *= (texture(oneMap, vec3(at1.xy + t1, at1.z)) + texture(oneMap, vec3(at1.xy - t1, at1.z)) + texture(oneMap, vec3(at1.xy + t2, at1.z)) + texture(oneMap, vec3(at1.xy - t2, at1.z))) * 0.25;
      }
      directLight.direction = normalize(mat3(viewMatrix) * vec3(to.x, to.y + lift, to.z));
      directLight.color = lamp;
      directLight.visible = true;
      ${GLINT}
      shBounce += lamp * (0.11 - 0.085 * oneN.y);
    }
  }
}
#endif
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 )`);

// a room lit by its own probes (indoor.js) is not lit again by the picture round it
swap('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', `
#ifndef USE_FOG
#if NUM_LIGHT_PROBE_GRIDS > 0
  if ( probeGrid < 0 )
#endif
iblIrradiance += getIBLIrradiance( geometryNormal );
#endif`);
// A mirror in the street shows the sky, or the walls that stand in the way; what is as
// dull as brick only all of it at once, which is known without looking.
swap('lights_fragment_maps', 'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `vec3 iblRadiance;
		#ifdef USE_FOG
		if ( ! shRoom ) {
			float shRough = material.roughness;
			vec3 shWay = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( shRough ) ) ) * mat3( viewMatrix );
			if ( shRough >= 0.7 ) iblRadiance = mix( skyAll( shWay ), air[4].rgb, shHid );
			else {
				iblRadiance = mix( getIBLRadiance( geometryViewDir, geometryNormal, shRough ), skyAll( shWay ), smoothstep( 0.55, 0.7, shRough ) );
				iblRadiance = mix( iblRadiance, shFronts( shAt, shWay, shRough ), shRough < 0.6 ? shWalls( shAt + shN * vec3( 5.0, 0.0, 5.0 ), shWay, shRough ) : shHid );
			}
			iblRadiance *= 1.0 - 0.6 * pow4( shRough );
		} else
		#endif
		iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );`);
swap('lights_fragment_maps', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', `clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
		#ifdef USE_FOG
		if ( ! shRoom ) {
			vec3 shWay = reflect( - geometryViewDir, geometryClearcoatNormal ) * mat3( viewMatrix );
			clearcoatRadiance = mix( clearcoatRadiance, shFronts( shAt, shWay, material.clearcoatRoughness ), shWalls( shAt + shN * vec3( 5.0, 0.0, 5.0 ), shWay, material.clearcoatRoughness ) );
		}
		#endif`);
chunk.lights_fragment_maps += `
#ifdef USE_FOG
  if (air[11].y > 0.5) {
    #if defined( RE_IndirectDiffuse )
      vec3 there = roomLight(shAt + shN * 0.16, shN);
      iblIrradiance = there;
      irradiance = vec3(0.0);
      // nothing under a table mirrors the lamps as if it stood in the open
      #if defined( RE_IndirectSpecular )
        float seen = clamp(dot(there, vec3(0.333)) * air[12].w, 0.12, 1.25);
        radiance *= seen;
        clearcoatRadiance *= seen;
      #endif
    #endif
  }
  #if defined( RE_IndirectDiffuse )
  else {
    // the walls of a street stand beside it, not over it: the ground still faces a strip of sky
    iblIrradiance = PI * mix(skyAll(shN), air[4].rgb, shHid * (1.0 - 0.4 * max(shN.y, 0.0)));
    irradiance = shBounce;
    // under a roof out here, as in the prisons: what comes in at the doors, and the lamps
    if (shRoofLit.w > 0.5) {
      float inside = shIndoors(shAt + shN * 0.08);
      if (inside > 0.0) {
        iblIrradiance = mix(iblIrradiance, iblIrradiance * 0.07 + PI * shRoofLit.rgb * (0.74 + 0.26 * shN.y), inside);
        irradiance *= 1.0 - 0.93 * inside;
        #if defined( RE_IndirectSpecular )
          radiance = mix(radiance, radiance * 0.06 + shRoofLit.rgb * 0.8, inside);
          clearcoatRadiance = mix(clearcoatRadiance, clearcoatRadiance * 0.06 + shRoofLit.rgb * 0.8, inside);
        #endif
      }
    }
    if (shN.y > 0.4 && dot(vRay, vRay) < 2500.0) { float under = shUnder(shAt); iblIrradiance *= under; irradiance *= under; }
  }
  #endif
#endif`;

// ---- in a room ----

// a mirror on the floor shows the lamp that is really over it: the way it looks
// is bent to where it meets the wall, seen from where the picture was taken
chunk.common += `
${NOISE_GLSL}
uniform highp float shTurn;
// evenly spread noise, different in every picture: they add up, and it averages out
#define shDither() fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * shTurn, vec2(0.06711056, 0.00583715))))
bool shRoom = false;
#define SH_BEHIND
float shBehind = 0.0;
vec3 shHere, shLow, shHigh, shMid;
vec3 shBoxed(vec3 v) {
  vec3 a = (shHigh - shHere) / v, b = (shLow - shHere) / v, far = max(a, b);
  return shHere + v * max(min(far.x, min(far.y, far.z)), 0.0) - shMid;
}`;
swap('envmap_physical_pars_fragment', 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );',
  'if ( shRoom ) reflectVec = shBoxed( reflectVec );\n\t\t\tvec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );');
