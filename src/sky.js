// The sky, and all the light that comes from it, worked out from where the sun stands
// and what the weather holds back: light/atmosphere.js has the air itself. One dome
// paints it, the clouds come off a round map of them (light/clouds.js), and a small
// picture of it all is what everything mirrors.
//
// How the numbers are made and how the dome is painted follow open-city-streets,
// Copyright (c) 2026 Rami Maalouf, MIT licence: see light/LICENSE.txt.
import * as THREE from 'three';
import { AIR, NOISE_GLSL, SHARED, SKY_GLSL, cloudShapes, put, set } from './shade.js';
import { atmosphere, columns, gather, mistHeight, rows } from './light/atmosphere.js';
import { CloudMap, cloudPattern, skyMap } from './light/clouds.js';

const RAD = Math.PI / 180, LATITUDE = 40.7 * RAD, SEASON = 9 * RAD;   // late April
const { abs, exp, floor, max, min, sqrt, PI } = Math, mix = (a, b, k) => a + (b - a) * k;

// where the sun is at that hour, over New York: x east, z south
export function sunAt(hour, out) {
  const turn = (hour - 12.4) * 15 * RAD;
  const up = Math.sin(LATITUDE) * Math.sin(SEASON) + Math.cos(LATITUDE) * Math.cos(SEASON) * Math.cos(turn);
  const east = -Math.cos(SEASON) * Math.sin(turn);
  const south = Math.sin(LATITUDE) * Math.cos(SEASON) * Math.cos(turn) - Math.cos(LATITUDE) * Math.sin(SEASON);
  return out.set(east, up, south).normalize();
}

// what the clouds and the dome are lit by, under the names they were written with
const NAMES = `
${SKY_GLSL}
uniform highp sampler2D cloudShape;
#define sun air[0].xyz
#define cloudAmount air[2].w
#define overcast air[3].w
#define cloudHigh air[21].x
#define lamplight air[21].w
#define cloudSun air[22].rgb
#define cloudShade air[23].rgb
float cloudGathered(highp vec2 p) { return 0.5 * textureLod(cloudShape, p.yx * 2.1875e-5 + 0.37, 0.0).r - 1.25 + cloudAmount; }`;

const DOME = {
  vertexShader: `varying highp vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 1000.0, 1.0);
#ifdef USE_REVERSED_DEPTH_BUFFER
  gl_Position.z = 0.0;
#else
  gl_Position.z = gl_Position.w;
#endif
}`,
  fragmentShader: `varying highp vec3 vWay;
uniform highp sampler2D skyTable;
uniform sampler2D cloudMap;
uniform highp vec2 cloudMoved, cloudEye;
uniform vec3 sunlight, moonWay;
uniform float phase, discs, flash, ground, moonlight;
${NAMES}
${NOISE_GLSL}
${skyMap}
// the table through a soft filter: straight lines between its points would show as rings
vec4 softTable(vec2 at) {
  vec2 size = vec2(${columns}.0, ${rows}.0), p = at * size - 0.5, i = floor(p), f = p - i, g = 1.0 - f;
  vec2 a = g * g * g / 6.0, d = f * f * f / 6.0, b = 2.0 / 3.0 - f * f * (1.0 - 0.5 * f), c = 1.0 - a - b - d;
  vec2 low = a + b, high = c + d, m = (i - 0.5 + b / low) / size, n = (i + 1.5 + d / high) / size;
  return low.y * (low.x * textureLod(skyTable, m, 0.0) + high.x * textureLod(skyTable, vec2(n.x, m.y), 0.0))
    + high.y * (low.x * textureLod(skyTable, vec2(m.x, n.y), 0.0) + high.x * textureLod(skyTable, n, 0.0));
}
// one star in a few cells of a cube around the eye, most of them faint
vec3 starsAlong(vec3 ray) {
  vec3 a = abs(ray);
  float most = max(a.x, max(a.y, a.z));
  int side = a.x == most ? 0 : a.y == most ? 1 : 2;
  vec2 q = (side == 0 ? ray.yz : side == 1 ? ray.xz : ray.xy) * 40.0 / most, cell = floor(q);
  float face = float(side) + (ray[side] < 0.0 ? 3.0 : 0.0);
  vec3 dice = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9))) + 7.7 * face) * 43758.547);
  if (dice.x > 0.11) return vec3(0.0);
  // measured across the sky and not across the cube, so that every star is round
  vec3 p = vec3((cell + 0.2 + 0.6 * dice.yz) / 40.0, sign(ray[side])), star = side == 0 ? p.zxy : side == 1 ? p.xzy : p;
  float size = max(0.0009, 1.1 * length(fwidth(ray)));
  return (0.02 + 0.9 * pow(dice.x * 9.0, 9.0)) * (1.0 - smoothstep(0.0, size, distance(ray, normalize(star)))) * mix(vec3(1.0, 0.82, 0.66), vec3(0.75, 0.87, 1.0), dice.y);
}
highp float heightAlong(highp float rise, highp float up) { return 2.0 * up / (rise + sqrt(rise * rise + up * 3.14e-7)); }
void main() {
  highp vec3 ray = normalize(vWay);
  float side = dot(ray.xz, air[21].yz) / max(length(ray.xz), 1e-4), facing = dot(ray, sun);
  vec4 s = softTable((vec2(0.5 - 0.5 * side, sqrt(max(ray.y, 0.0))) * vec2(${columns - 1}.0, ${rows - 1}.0) + 0.5) / vec2(${columns}.0, ${rows}.0));
  vec3 sky = s.rgb + s.a * glowAround(facing) * air[19].rgb;
  highp float high = max(cameraPosition.y - ground, 2.0);
  if (ray.y > 0.0) {
    highp vec2 above = cloudEye + ray.xz * heightAlong(ray.y, 9000.0);
    vec4 wide = textureLod(cloudShape, above / 90000.0, 0.0);
    // thin streaks of ice in a part of the sky, far above the other clouds and bent by the wind
    float ice = smoothstep(0.45, 1.0, textureLod(cloudShape, above / 33000.0 + 0.035 * wide.rg, 0.0).a);
    ice *= smoothstep(0.4, 0.7, wide.g) * smoothstep(0.02, 0.2, ray.y) * (1.0 - overcast);
    sky += ice * (cloudSun * (0.035 + 0.3 * pow(max(0.0, facing), 8.0)) + 0.06 * cloudShade);
    // a closed sky still shows its layers
    if (overcast > 0.0) {
      highp vec2 near = cloudEye + ray.xz * heightAlong(ray.y, 2400.0);
      sky *= 1.0 + overcast * ((textureLod(cloudShape, near / 14000.0, 1.0).r + 0.6 * textureLod(cloudShape, near / 31000.0, 0.0).r) * 0.62 - 0.36);
      sky += flash * overcast * (0.4 + textureLod(cloudShape, near / 9000.0, 1.0).r);
    }
    float dark = clamp(lamplight * 2.0 - 1.0, 0.0, 1.0) * (1.0 - overcast);
    if (dark > 0.0 && discs > 0.0) {
      sky += starsAlong(ray) * dark * smoothstep(0.05, 0.5, ray.y);
      // the moon, as much of it as is lit tonight
      float m = dot(ray, moonWay);
      if (m > 0.99985) {
        vec3 aside = normalize(cross(moonWay, vec3(0.0, 1.0, 0.0))), over = cross(aside, moonWay);
        vec2 q = vec2(dot(ray, aside), dot(ray, over)) / 0.0095;
        float r2 = dot(q, q);
        if (r2 < 1.0) {
          vec3 n = vec3(q, sqrt(1.0 - r2));
          float day = smoothstep(-0.05, 0.12, dot(n, vec3(sin(phase), 0.0, -cos(phase))));
          float seas = 0.72 + 0.28 * smoothstep(0.35, 0.62, shNoise(q * 2.3 + 4.0) * 0.7 + shNoise(q * 6.0) * 0.3);
          sky = mix(sky, vec3(1.0, 0.95, 0.86) * 5.0 * seas, day * smoothstep(1.0, 0.86, r2) * dark);
        }
      }
      sky += vec3(0.10, 0.12, 0.17) * moonlight * (pow(max(m, 0.0), 260.0) + 0.3 * pow(max(m, 0.0), 24.0));
    }
    // the sun itself
    sky += min(sunlight * 300.0, vec3(300.0)) * discs * (1.0 - smoothstep(0.0044, 0.0052, distance(ray, sun))) * (1.0 - overcast);
    // from a street the foot of the sky lies behind the mist
    float mist = exp(-air[20].y * ${mistHeight}.0 * exp(-high / ${mistHeight}.0) / max(ray.y, 0.001));
    if (mist < 0.98) sky = mix(skyline(ray), sky, mist);
    // the heaped clouds, moved on by as much as the wind and the eye have since they were painted
    if (cloudAmount > 0.0 && overcast < 0.9) {
      highp float up = max(cloudHigh + 300.0 - high, 300.0);
      vec4 cloud = textureLod(cloudMap, mapSpot(normalize(vec3(ray.xz * up / max(ray.y, 0.004) + cloudMoved, up))), 0.0);
      cloud.rgb /= max(1.0 - max(cloud.r, max(cloud.g, cloud.b)), 0.004);
      cloud *= 1.0 - smoothstep(0.4, 0.9, overcast);
      sky = sky * (1.0 - cloud.a) + cloud.rgb;
    }
  } else sky = mix(sky, air[2].rgb * vec3(0.9, 0.96, 0.92), passes(min(high / max(-ray.y, 1e-4), 60000.0), high, 0.0));     // what lies beyond the last piece of land
  gl_FragColor = vec4(sky, 1.0);
}`,
};

// A day outside is a hundred thousand times brighter than a night, and the eye follows
// most of that. This is how much brighter than at noon everything counts, so that all
// light stays near one: at noon a white wall in the sun sends back 2.1.
const WALL = 2.1, BRIGHTEST = 2150, CLEAN = 0.5e-4, MIST = 2.5e-4, FAIR = 0.5;
const STEP = 1.5 * RAD, LEAST = [8e-4, 5e-4, 8e-4, 0.004, 0.01, 0.01, 0.01];
const weight = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// the skyline as a curve of four terms in how far round from the sun: least squares, worked out once
const curve = (() => {
  const xs = Array.from({ length: columns }, (_, i) => 1 - 2 * i / (columns - 1)), m = Array.from({ length: 4 }, (_, a) => [...Array.from({ length: 4 }, (_, b) => xs.reduce((n, x) => n + x ** (a + b), 0)), ...xs.map((x) => x ** a)]);
  for (let a = 0; a < 4; a++) {
    const by = m[a][a];
    m[a] = m[a].map((v) => v / by);
    for (let b = 0; b < 4; b++) if (b !== a) { const k = m[b][a]; m[b] = m[b].map((v, i) => v - k * m[a][i]); }
  }
  return m.map((r) => r.slice(4));
})();

export class Sky {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.values = new Float32Array(columns * rows * 4);
    const halves = (this.halves = new Uint16Array(this.values.length));
    const table = (this.table = new THREE.DataTexture(halves, columns, rows, THREE.RGBAFormat, THREE.HalfFloatType));
    table.magFilter = table.minFilter = THREE.LinearFilter;
    this.air = atmosphere(CLEAN);
    this.kept = new Map();                 // a table for every step of the sun's height
    this.high = 0;
    this.last = [9, 9, 9, 9, 9, 9];
    this.sunlight = new THREE.Color();     // what a white wall facing the sun sends back
    this.wind = new THREE.Vector2(6600, 900);
    this.stale = true;
    this.painted = new THREE.Vector3(0, -9, 0);
    // (load() paints the pattern)
    const shape = (this.shape = { value: null });
    this.clouds = new CloudMap(renderer, NAMES, { air: { value: AIR }, cloudShape: shape });
    const u = (this.uniforms = {
      air: { value: AIR }, shGrain: SHARED.shGrain, skyTable: { value: table }, cloudShape: shape, ...this.clouds.look, cloudEye: { value: new THREE.Vector2() },
      sunlight: { value: this.sunlight }, moonWay: { value: new THREE.Vector3(0, 1, 0) }, phase: { value: 2 }, moonlight: { value: 0 }, discs: { value: 1 }, flash: { value: 0 }, ground: { value: 0 },
    });
    const make = (extra) => new THREE.ShaderMaterial({ ...DOME, uniforms: { ...u, ...extra }, side: THREE.BackSide, depthWrite: false, fog: false, depthTest: false });
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), make());
    this.dome.frustumCulled = false;
    // first, not last: the chip works out for itself what is hidden before it paints
    // anything, and a last thing drawn over the whole screen spoils that
    this.dome.renderOrder = -1000;
    this.dome.layers.enable(1);        // and in the puddles
    scene.add(this.dome);

    // the picture that is reflected: no sun or moon in it, as they light things themselves
    this.small = new THREE.Scene();
    const inside = new THREE.Mesh(this.dome.geometry, make({ discs: { value: 0 } }));
    inside.frustumCulled = false;
    this.small.add(inside);
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.eye = new THREE.CubeCamera(0.1, 2000, this.cube);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.env = null;
    this.seen = new Float32Array(9);
    this.wait = 0;
  }

  load() {
    const bodies = new Uint8Array(65536);
    this.shape.value = cloudPattern(this.renderer, bodies);
    cloudShapes(bodies);
  }

  // The clear sky depends on the height of the sun alone, and a table of it takes some
  // milliseconds. One is kept for every step and two are blended round the sun; the next
  // grows by a few rows in each picture.
  #grow(k, more = rows) {
    let sky = this.kept.get(k);
    if (!sky) this.kept.set(k, (sky = { table: new Float32Array(this.values.length), done: 0 }));
    if (sky.done < rows) this.air.dome(Math.sin(k * STEP), 2, sky.table, sky.done, (sky.done = min(rows, sky.done + more)));
    return sky.table;
  }

  #clear(high) {
    const { values } = this, at = Math.asin(max(-0.35, high)) / STEP, k = floor(at + 1e-6), t = max(0, at - k), a = this.#grow(k);
    if (t < 1e-3) values.set(a);
    else { const b = this.#grow(k + 1); for (let i = 0; i < values.length; i++) values[i] = a[i] + (b[i] - a[i]) * t; }
    this.high = at;
  }

  // everything there is to know of the light of the sky, for a sun over there and that weather
  light(way, { cover = 0, rain = 0, snow = 0, fog = 1 }) {
    rain = min(1, rain);
    const { last, values, halves } = this, { x, y: high, z } = way, next = [x, high, z, cover, rain, snow, fog];
    const same = !next.some((v, i) => abs(v - last[i]) > LEAST[i] || (v !== last[i] && v % 1 === 0));
    if (same) {
      const at = Math.asin(max(-0.35, high)) / STEP;
      if (at !== this.high) this.#grow(floor(at) + (at > this.high ? 2 : -1), 2);
      return;
    }
    this.last = next;
    this.#clear(high);
    // after sunset an eye sees less red in the weak light
    const dusk = min(1, max(0, (0.05 - high) / 0.09));
    for (let k = 0; k < values.length; k += 4) { values[k] *= 1 - 0.6 * dusk; values[k + 1] *= 1 - 0.18 * dusk; }
    const sun = [...this.air.sunAt(2, high)], aloft = [...this.air.sunAt(1800, high)];
    // the haze around the sun has the colour of the sun behind it
    const tint = aloft.map((c) => c / max(aloft[1], 1e-6)), open = gather(values, high, tint);

    // clouds let a part of all that light through, and it comes from everywhere alike
    const through = mix(0.3, 0.2, rain) * mix(1, 1.6, snow);
    const grey = [0.95, 0.985, 1.05].map((c, i) => c * through * (open.up[i] * 0.6 + weight(open.up) * 0.4 + (weight(sun) * max(0, high)) / PI));
    const clear = 1 - cover, direct = clear ** 3;
    for (let j = 0; j < rows; j++) {
      const rise = (j / (rows - 1)) ** 2;
      for (let i = 0; i < columns; i++) {
        const k = (j * columns + i) * 4;
        for (let c = 0; c < 3; c++) values[k + c] = values[k + c] * clear + (grey[c] * cover * 9 * (1 + 2 * rise)) / 21;
        values[k + 3] *= direct;
      }
    }
    const up = open.up.map((c, i) => c * clear + grey[i] * cover);
    const near = open.near.map((c, i) => c * clear + grey[i] * cover * 0.396), far = open.far.map((c, i) => c * clear + grey[i] * cover * 0.396);
    const beam = sun.map((c) => (c * direct) / PI);

    // the eye follows the light of the hour, but not all the way
    const flat = sqrt(max(0, 1 - high * high)), level = PI * (weight(up) + 0.5 * weight(beam) * (max(0, high) + (high > 0 ? flat : 0)));
    // a dull day looks duller than the numbers of a camera
    const key = min(BRIGHTEST, (0.65 / level) ** 0.85 * mix(1, mix(0.84, 0.7, rain), cover)), scale = WALL * PI * key * (1 - 0.5 * dusk);
    // lamps gain on the day as fast as the eye opens
    const night = sqrt(key / BRIGHTEST);

    // the lamps of the city light the air above it, and the clouds more
    const glow = [1, 0.8, 0.62].map((c) => c * 0.032 * night * night * mix(1, 1.8, cover)), half = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < values.length; k += 4) {
      const low = exp(-5 * (floor(k / 4 / columns) / (rows - 1)) ** 2);
      for (let c = 0; c < 3; c++) halves[k + c] = half(values[k + c] = min(60000, values[k + c] * scale + glow[c] * low + [0.008, 0.014, 0.034][c] * night * night));
      halves[k + 3] = half(values[k + 3] = min(60000, values[k + 3] * scale));
    }
    this.table.needsUpdate = true;
    // the skyline by itself, as a curve
    for (let n = 0; n < 4; n++) set(15 + n, ...[0, 1, 2, 3].map((c) => curve[n].reduce((sum, w, i) => sum + w * values[i * 4 + c], 0)));

    const above = up.map((c, i) => c * scale + [0.05, 0.058, 0.082][i] * night * night), dark = min(1, max(0, (0.12 - high) / 0.1));
    // at night the pavement under the lamps lights the walls and the trees from below
    const lamps = [0.066, 0.05, 0.034].map((c) => c * night * dark);
    const lit = beam.map((c, i) => c * scale * max(0, high) + above[i]);
    const earth = mix(0.17, 0.62, snow), below = lit.map((c, i) => c * earth * [1.03, 1, 0.94][i] + 0.8 * lamps[i]);
    // walls send back about a third of what they get. only their tops stand in the sun, so the light down
    // in a street is nearly neutral. a low sun meets them squarely, and for an hour the golden walls light it.
    // (what comes off the sunlit ones is known place by place: field.js. This is the rest)
    const reached = 0.6 * (0.18 + 0.14 * exp(-(((high - 0.16) / 0.1) ** 2))) * min(1, max(0, high) * 4), three = (f) => [0, 1, 2].map(f);
    set(1, ...above);
    set(2, ...below);
    set(3, ...three((c) => ((near[c] + far[c] - up[c]) / 2) * scale));
    set(14, ...three((c) => ((near[c] - far[c]) / 2) * scale));
    set(4, ...three((c) => 0.36 * [1.01, 1, 0.98][c] * (0.62 * above[c] + 0.4 * below[c] + reached * beam[c] * scale) + 0.6 * lamps[c]));
    set(22, ...three((c) => (aloft[c] / PI) * scale * direct));
    set(23, ...three((c) => (0.75 * up[c] + 0.12 * beam[c] * max(0, high)) * scale + 0.6 * glow[c]));
    // mornings and evenings are misty
    const damp = 1 + 0.7 * exp(-(((high - 0.04) / 0.15) ** 2)), thick = max(0, 1 / fog - 5.6) * 6e-4;
    set(19, 0.62 * tint[0], 0.62 * tint[1], 0.62 * tint[2], 900 * min(1, max(0, (0.42 - high) / 0.25)));
    put(20, 0, mix(CLEAN, mix(mix(1.6e-4, 6e-4, rain), 1.2e-3, snow), cover) + thick * 0.2);
    put(20, 1, mix(MIST * damp, mix(mix(3e-4, 5e-4, rain), 7e-4, snow), cover) + thick);
    put(2, 3, FAIR * clear + 0.9 * (cover > 0.4 ? cover : 0));
    put(3, 3, cover);
    const wide = Math.hypot(x, z) || 1;
    set(0, x, high, z);
    put(21, 1, x / wide);
    put(21, 2, z / wide);
    put(21, 3, night * dark);
    this.sunlight.setRGB(...beam.map((c) => c * scale));
    this.night = night;
    this.zenith = [0, 1, 2].map((c) => values[((rows - 1) * columns + columns / 2) * 4 + c]);
    this.skyline = [0, 1, 2].map((c) => (values[c] + values[(columns >> 1) * 4 + c] + values[(columns - 1) * 4 + c]) / 3);
    this.lowered = max(abs(this.painted.y - high), abs(this.painted.x - cover)) > 0.06;
  }

  // `at` is where he is, `fx, fz` the map's own corner in the country's metres
  update(dt, at, fx, fz, floor0) {
    const { wind, uniforms: u } = this;
    wind.x += dt * 9;
    wind.y += dt * 4;
    put(20, 2, wind.x + fx);
    put(20, 3, wind.y + fz);
    u.ground.value = floor0;
    const x = at.x + fx + wind.x, z = at.z + fz + wind.y, gone = Math.hypot(x - u.cloudEye.value.x, z - u.cloudEye.value.y) > 1500;
    u.cloudEye.value.set(x, z);
    // another hour or another sky altogether: all of it at once
    const all = this.stale || this.lowered || gone;
    if (all) { this.painted.set(this.last[3], this.last[1], 0); this.stale = this.lowered = false; }
    else if (this.clouds.tile === 0) this.painted.set(this.last[3], this.last[1], 0);
    if (this.last[3] < 0.9) this.clouds.update(x, z, all);
  }

  // take the small picture again if the light has moved on enough to notice
  reflect(dt, force = false) {
    this.wait -= dt;
    if (this.wait > 0 && !force) return;
    const u = this.uniforms, now = this.seen, was = [...now];
    now.set([AIR[4], AIR[5], AIR[6], AIR[60], AIR[61], AIR[15], AIR[88], AIR[0] * 0.4, AIR[2] * 0.4]);
    let moved = 0;
    for (let i = 0; i < now.length; i++) moved = max(moved, abs(now[i] - was[i]) / (0.02 + abs(now[i]) + abs(was[i])));
    if (moved < 0.045 && !force && this.env) { now.set(was); return; }
    this.wait = 1.5;
    const { renderer } = this, shadows = renderer.shadowMap.autoUpdate, flash = u.flash.value;
    renderer.shadowMap.autoUpdate = false;
    u.flash.value = 0;
    this.eye.position.set(0, u.ground.value + 2, 0);
    this.eye.update(renderer, this.small);
    this.env = this.pmrem.fromCubemap(this.cube.texture, this.env);
    u.flash.value = flash;
    renderer.shadowMap.autoUpdate = shadows;
    this.scene.environment = this.env.texture;
  }
}
