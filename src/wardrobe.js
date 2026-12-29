// Clothes for everybody. The people in the game were each photographed in one set
// of clothes. This puts others on them: it knows where on a body a sleeve ends, a
// waistband sits and a collar opens, paints new cloth there with its weave, seams,
// buttons and lettering, and keeps the folds and shading of what was photographed.
// Nothing is loaded and nobody needs a second model: an outfit is a few numbers.
import * as THREE from 'three';

const PLAIN = 0, STRIPE = 1, PIN = 2, PLAID = 3, CAMO = 4, DENIM = 5, CHECK = 6, VEST = 7, TRACK = 8, KNIT = 9;
const ZIP = 1, BUTTONS = 2, SUIT = 3, DOUBLE = 4;
const ROWS = ['INMATE', 'FULMONT CO.', 'CREW', 'GEORGIA POLYTECHNIC', 'PEACHTREE 24', 'MUDCATS 7', 'TRANSIT', 'STAFF', 'EMS', 'HARBOR U.', 'KESTREL', 'LOW TIDE', 'EST. 1836', 'ROADWORKS', 'KITCHEN', 'SPROCKET 31'];

// top, low: colour and pattern. `sleeve` and `leg` are how much of the limb is covered,
// `under` what shows past a short sleeve on someone photographed in a long one
export const CLOTHES = {
  inmate: { top: [0xd9621c, PLAIN], low: [0xd9621c, PLAIN], sleeve: 1, shut: BUTTONS, words: 0, shoes: 0xc9c6bd, coat: 1 },
  coverall: { top: [0x27405e, PLAIN], low: [0x27405e, PLAIN], sleeve: 1, shut: ZIP, words: 2, shoes: 0x2a2320, coat: 1 },
  hivis: { top: [0xc6d420, VEST], low: [0x202836, PLAIN], sleeve: 0.12, under: 0x2c3340, two: 0xd9dcde, shut: ZIP, words: 13, shoes: 0x6b4a2c, belt: 1 },
  officer: { top: [0x1c2533, PLAIN], low: [0x1c2533, PLAIN], sleeve: 1, shut: BUTTONS, words: 7, belt: 1, shoes: 0x141416 },
  scrubs: { top: [0x2d7f86, PLAIN], low: [0x2d7f86, PLAIN], sleeve: 0.45, under: 0xdadfe0, shoes: 0xd9dbdc },
  scrubsNavy: { top: [0x1f3557, PLAIN], low: [0x1f3557, PLAIN], sleeve: 0.45, under: 0xdadfe0, shoes: 0x25282c },
  chef: { top: [0xe4e2da, PLAIN], low: [0x3a3c40, CHECK], sleeve: 1, two: 0xb9bbbd, shut: DOUBLE, shoes: 0x1b1b1d, coat: 1 },
  suit: { top: [0x23262d, PIN], low: [0x23262d, PIN], sleeve: 1, two: 0x5a606c, shut: SUIT, shoes: 0x17120f, coat: 1 },
  suitGrey: { top: [0x5b5f66, PLAIN], low: [0x5b5f66, PLAIN], sleeve: 1, shut: SUIT, shoes: 0x3a2417, coat: 1 },
  flannel: { top: [0x8c2620, PLAID], low: [0x2f4766, DENIM], sleeve: 1, two: 0x1a1a1d, shut: BUTTONS, belt: 1, shoes: 0x5e3f25 },
  flannelGreen: { top: [0x2f5b43, PLAID], low: [0x3a3a3c, DENIM], sleeve: 1, two: 0xc9b98f, shut: BUTTONS, belt: 1, shoes: 0x4b3524 },
  camo: { top: [0x5d6140, CAMO], low: [0x6a5b43, PLAIN], sleeve: 1, two: 0x2e3223, shut: ZIP, belt: 1, shoes: 0x3b2d20 },
  leather: { top: [0x17171a, PLAIN], low: [0x1e222b, DENIM], sleeve: 1, gloss: 0.42, shut: ZIP, belt: 1, shoes: 0x141416, coat: 1 },
  track: { top: [0x16305c, TRACK], low: [0x16305c, TRACK], sleeve: 1, two: 0xe4e4e2, shut: ZIP, shoes: 0xdadada, coat: 1 },
  trackRed: { top: [0xa01f26, TRACK], low: [0x17181b, TRACK], sleeve: 1, two: 0xe4e4e2, shut: ZIP, shoes: 0xdadada, coat: 1 },
  hoodie: { top: [0x7b7f85, KNIT], low: [0x25272c, KNIT], sleeve: 1, words: 9, front: 1, shoes: 0xb9b9b9, coat: 1 },
  college: { top: [0x1c2f4d, KNIT], low: [0x46607f, DENIM], sleeve: 1, words: 3, front: 1, shoes: 0xc6c2b8 },
  crewneck: { top: [0x9a7b4f, KNIT], low: [0x2a3140, DENIM], sleeve: 1, words: 12, front: 1, shoes: 0x73533a },
  tee: { top: [0xe2dfd6, PLAIN], low: [0x3f5a7c, DENIM], sleeve: 0.42, words: 11, front: 1, belt: 1, shoes: 0x3c3c40 },
  teeBlack: { top: [0x1b1c1f, PLAIN], low: [0x6e6a5c, PLAIN], sleeve: 0.42, words: 10, front: 1, belt: 1, shoes: 0x1f1f22 },
  stripes: { top: [0xe0ddd2, STRIPE], low: [0x31445f, DENIM], sleeve: 0.6, two: 0x24365a, shoes: 0xd6d3ca },
  polo: { top: [0x2c6e63, PLAIN], low: [0xa8977a, PLAIN], sleeve: 0.42, belt: 1, shoes: 0x6b452b, shut: 0 },
  poloPink: { top: [0xc9808a, PLAIN], low: [0x3c4654, PLAIN], sleeve: 0.42, belt: 1, shoes: 0x5e4630 },
  oxford: { top: [0xa9bdd6, PLAIN], low: [0x8f8468, PLAIN], sleeve: 1, shut: BUTTONS, belt: 1, shoes: 0x5a3820 },
  jersey: { top: [0xb23a2a, PLAIN], low: [0x34373d, DENIM], sleeve: 0.5, words: 4, front: 2, shoes: 0xe0e0dd },
  jerseyBlue: { top: [0x1d4e89, PLAIN], low: [0x2b2d31, KNIT], sleeve: 0.5, words: 5, front: 2, shoes: 0xe0e0dd },
  gang: { top: [0x24513a, PLAID], low: [0x23252b, DENIM], sleeve: 1, two: 0x121315, shut: BUTTONS, belt: 1, shoes: 0xe6e6e2 },
  puffer: { top: [0xc2571f, STRIPE], low: [0x24272e, DENIM], sleeve: 1, two: 0xa94818, shut: ZIP, gloss: 0.5, shoes: 0x2b2b2e, coat: 1 },
};
export const CASUAL = ['flannel', 'flannelGreen', 'leather', 'track', 'trackRed', 'hoodie', 'college', 'crewneck', 'tee', 'teeBlack', 'stripes', 'polo', 'poloPink', 'oxford', 'jersey', 'jerseyBlue', 'puffer', 'camo', 'suit', 'suitGrey', 'tee', 'oxford', 'hoodie'];

// every word there is to be read on anybody, on one small sheet
let sheet = null;
function words() {
  if (sheet) return sheet;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512; c.height = 1024;
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ROWS.forEach((w, i) => { g.font = '800 52px "Arial Narrow", Impact, Arial, sans-serif'; g.fillText(w, 256, i * 64 + 34, 480); });
  sheet = new THREE.CanvasTexture(c);
  sheet.anisotropy = 4;
  return sheet;
}

// how each was photographed: in a robe that nothing else would fit, in something that
// stops above the ankle (how high, metres), or with their arms bare
const ROBED = new Set(['male_adult_15', 'male_adult_19', 'male_adult_21', 'female_adult_06', 'female_adult_10', 'female_adult_16']);
const HEM = { male_adult_01: 0.45, female_adult_11: 0.6, female_adult_02: 0.49, female_party_02: 0.7, female_party_01: 0.74, female_adult_12: 0.47, female_adult_15: 0.37 };
const BARE = new Set(['male_adult_01', 'male_adult_11', 'male_adult_16', 'female_adult_01', 'female_adult_03', 'female_adult_08', 'female_adult_13', 'female_adult_17', 'female_party_01', 'female_party_02']);
// nobody is let out of a cell in shorts or a skirt
export const fits = (name) => !ROBED.has(name) && !HEM[name];

const BODY = /body$/;
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// where the back of a hand is: on the photograph, and how high it hangs
const hands = new WeakMap();
function hand(geometry, map) {
  if (hands.has(geometry)) return hands.get(geometry);
  const { position: p, normal: n, uv } = geometry.attributes, far = geometry.boundingBox.max.x, at = new THREE.Vector4(0.5, 0.5, 1.35, 0), spot = new THREE.Vector2();
  let best = -9, high = 0, count = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / far;
    if (x < 0.925 || x > 0.985) continue;
    high += p.getY(i); count++;
    const up = n.getY(i) * 0.7 + n.getX(i) * 0.7 - Math.abs(x - 0.955) * 4;     // past any cuff
    if (up > best) { best = up; spot.set(uv.getX(i), uv.getY(i)); }
  }
  if (map.matrixAutoUpdate) map.updateMatrix();
  spot.applyMatrix3(map.matrix);
  if (count) at.set(spot.x, spot.y, high / count, 0);
  hands.set(geometry, at);
  return at;
}

function tailor(m, box) {
  const how = { wHand: { value: new THREE.Vector4() }, wTop: { value: new THREE.Vector4() }, wLow: { value: new THREE.Vector4() }, wTwo: { value: new THREE.Vector4() }, wUnder: { value: new THREE.Vector4() }, wShoes: { value: new THREE.Vector4() }, wCut: { value: new THREE.Vector4() }, wMore: { value: new THREE.Vector4() }, wBody: { value: new THREE.Vector4(box.max.y, box.max.x, 0, 0) }, wWords: { value: words() } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, how);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWear; varying vec3 vWearN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = position; vWearN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWear; varying vec3 vWearN;
uniform vec4 wTop, wLow, wTwo, wUnder, wShoes, wCut, wMore, wBody, wHand; uniform sampler2D wWords;
float wearRough = -1.0;
float wHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float wLine(float at, float half_) { float w = fwidth(at) + 1e-5; return 1.0 - smoothstep(half_ - w * 0.5, half_ + w, abs(at)); }
float wBand(float at, float share) { float w = fwidth(at) * 1.2 + 1e-4, f = abs(fract(at) - 0.5) * 2.0; return mix(smoothstep(1.0 - share - w, 1.0 - share + w, f), share, smoothstep(0.5, 1.4, w)); }
vec3 wCloth(vec3 base, float kind, vec3 q, vec2 flat_, float front) {
  if (kind < 0.5) return base;
  if (kind < 1.5) return mix(base, wTwo.rgb, wBand(flat_.y * 13.0, 0.42));
  if (kind < 2.5) return mix(base, wTwo.rgb, 0.45 * wBand(flat_.x * 44.0, 0.1));
  if (kind < 3.5) { float a = wBand(flat_.y * 9.0, 0.45), b = wBand(flat_.x * 9.0, 0.45), c = wBand(flat_.y * 9.0 + 0.5, 0.07) + wBand(flat_.x * 9.0 + 0.5, 0.07); return mix(base * (1.0 - 0.0), wTwo.rgb, 0.5 * a + 0.42 * b) + 0.09 * min(c, 1.0); }
  if (kind < 4.5) { float n = wNoise(flat_ * 9.0 + q.z * 8.0) * 0.65 + wNoise(flat_ * 23.0) * 0.35; vec3 c = n > 0.56 ? wTwo.rgb : n > 0.42 ? base : base * vec3(1.55, 1.4, 1.2); return n < 0.27 ? wTwo.rgb * 1.7 : c; }
  if (kind < 5.5) { float worn = smoothstep(0.55, 0.72, q.y) * (1.0 - smoothstep(0.76, 0.9, q.y)) * front; return base * (0.9 + 0.55 * worn + 0.18 * (wNoise(q.xy * vec2(420.0, 120.0)) - 0.5)); }
  if (kind < 6.5) return mix(base, vec3(0.62), 0.5 * (wBand(flat_.y * 55.0, 0.5) + wBand(flat_.x * 55.0, 0.5)));
  if (kind < 7.5) { float y = q.y / wBody.x, band = max(max(wLine(y - 0.69, 0.016), wLine(y - 0.785, 0.016)), wLine(abs(q.x) - 0.105, 0.024) * step(0.785, y)); return mix(base, wTwo.rgb, band * step(abs(q.x), 0.2)); }
  if (kind < 8.5) { float side = abs(q.z - 0.012), out_ = q.y < wBody.x * 0.62 ? 1.0 : 0.0; float s = out_ > 0.5 ? (abs(vWearN.x) > 0.8 && vWearN.x * q.x > 0.0 ? 1.0 : 0.0) : (vWearN.y > 0.5 && abs(q.x) > 0.16 ? 1.0 : 0.0); return mix(base, wTwo.rgb, s * wBand(side * 34.0 + 0.5, 0.5) * step(side, 0.044)); }
  return base * (0.93 + 0.14 * wBand(flat_.x * 240.0, 0.5));
}`)
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
{
  vec4 seenT = texture2D(map, vMapUv);
  vec3 soft = textureLod(map, vMapUv, 4.0).rgb, W3 = vec3(0.3, 0.55, 0.15), g3 = pow(seenT.rgb, vec3(0.4545));
  float fold = clamp(mix(1.0, (dot(seenT.rgb, W3) + 0.014) / (dot(soft, W3) + 0.014), 0.7), 0.45, 1.6);
  vec3 q = vWear; float tall = wBody.x, ax = abs(q.x), wrist = wBody.y * 0.868, waist = tall * 0.625, front = step(0.0, vWearN.z);
  float skin = smoothstep(0.07, 0.14, g3.r - g3.b) * step(g3.g, g3.r) * step(g3.b, g3.g + 0.02) * smoothstep(0.2, 0.32, g3.r);
  // some were photographed with their arms straight out, some with them hanging
  float reach = clamp((ax - 0.19) / max(wBody.y * 0.93 - 0.19, 0.05), 0.0, 1.0);
  bool arm = ax > 0.19 && q.y > min(tall * 0.74, mix(tall * 0.91, wHand.z, reach) - 0.1), low = !arm && q.y < waist;
  // the neck, and the open collar under it
  float hole = tall - 0.092 - 0.05 * front * smoothstep(0.1, 0.0, ax);
  bool neck = !arm && ax < 0.115 && q.y > hole;
  float along = arm ? (ax - 0.19) / (wrist - 0.19) : 0.0;
  // the collar and cuffs of the player's own red jacket: redder than any skin
  bool dyed = wMore.z > 0.5 && g3.g < g3.r * 0.62 && ((neck && q.y < tall - 0.012) || (arm && ax >= wrist && ax < wrist + 0.05));
  if ((ax < wrist && !neck && (arm || q.y > wBody.z)) || dyed) {
    vec2 flat_ = arm ? vec2(q.z, ax) : vec2(q.x, q.y);
    vec3 c; float rough = wMore.x;
    if (q.y < 0.088) { c = wShoes.rgb * mix(1.0, 0.35, step(q.y, 0.022)); rough = 0.6; }
    else if (low) {
      c = wCloth(wLow.rgb, wLow.a, q, flat_, front); rough = 0.88;
      // the seam down the outside, the fly, the hem, the pockets
      float dark = 0.35 * wLine(q.z - 0.01, 0.0016) * step(0.5, abs(vWearN.x)) + 0.4 * wLine(q.x, 0.0018) * front * step(waist - 0.17, q.y) + 0.25 * wLine(q.y - 0.125, 0.0016)
        + 0.4 * wLine((q.y - (waist - 0.06)) + (ax - 0.13) * 1.1, 0.002) * front * step(0.08, ax);
      c *= 1.0 - clamp(dark, 0.0, 0.6);
    } else {
      bool past = arm && along > wCut.x;
      if (past && wBody.w > 0.5 && skin > 0.3) c = vec3(-1.0);
      else {
        // a bare arm, the colour of the back of his own hand
        bool bare = past && wMore.w > 0.5;
        if (bare) fold = mix(1.0, fold, 0.25);
        c = bare ? textureLod(map, wHand.xy, 2.0).rgb : past ? wUnder.rgb : wCloth(wTop.rgb, wTop.a, q, flat_, front);
        if (past) rough = bare ? 0.55 : 0.9;
        float dark = arm ? 0.35 * wLine(along - wCut.x, 0.006) + 0.3 * wLine(along - 0.955, 0.004) : 0.0;
        if (!arm && front > 0.5) {
          float shut = wCut.y, y = q.y - waist;
          if (shut > 0.5 && shut < 1.5) { float z = wLine(q.x, 0.0042); c = mix(c, vec3(0.16) + 0.25 * wBand(q.y * 190.0, 0.5), z * 0.85); dark += 0.3 * wLine(ax - 0.013, 0.0012); }
          else if (shut > 1.5 && shut < 2.5) { dark += 0.3 * wLine(ax - 0.016, 0.0012); float b = length(vec2(q.x, (fract(y * 10.5) - 0.5) / 10.5)); c = mix(c, vec3(0.62, 0.6, 0.55) * 0.7, 1.0 - smoothstep(0.0045, 0.0062, b)); }
          else if (shut > 2.5 && shut < 3.5) {
            // a jacket open on a white shirt and a tie
            float vee = clamp((q.y - tall * 0.735) / (tall * 0.21), 0.0, 1.0) * 0.082, in_ = step(ax, vee) * step(tall * 0.735, q.y);
            float lapel = step(ax, vee + 0.045 * smoothstep(0.0, 0.4, vee * 12.0)) * (1.0 - in_) * step(tall * 0.735, q.y);
            c = mix(c, vec3(0.72, 0.73, 0.75), in_); c = mix(c, wUnder.rgb, in_ * step(ax, 0.017 + 0.012 * (1.0 - clamp((q.y - tall * 0.735) / 0.25, 0.0, 1.0))));
            c *= 1.0 - 0.18 * lapel; dark += 0.5 * wLine(q.x, 0.0016) * step(q.y, tall * 0.735);
            float b = min(length(vec2(q.x - 0.014, q.y - tall * 0.72)), length(vec2(q.x - 0.014, q.y - tall * 0.662))); c = mix(c, vec3(0.02), 1.0 - smoothstep(0.006, 0.008, b));
          } else if (shut > 3.5) { float b = length(vec2(ax - 0.055, (fract(y * 9.0) - 0.5) / 9.0)); c = mix(c, vec3(0.75), 1.0 - smoothstep(0.006, 0.008, b)); dark += 0.3 * wLine(q.x - 0.075, 0.0014); }
          if (shut > 0.5 && shut < 2.5) { vec2 p = vec2(ax - 0.088, q.y - tall * 0.8), o = abs(p) - vec2(0.045, 0.05); float r = max(o.x, o.y); dark += 0.32 * wLine(r, 0.0014) + 0.25 * wLine(p.y - 0.032, 0.0014) * step(o.x, 0.0); }
        }
        // the shoulder seam and the hem
        if (!arm) dark += 0.25 * wLine(ax - 0.172, 0.0016) + 0.4 * wLine(q.y - waist - 0.004, 0.003);
        c *= 1.0 - clamp(dark, 0.0, 0.65);
        // lettering: across the back, or the chest
        if (!arm && wCut.z > -0.5 && ax < 0.15 && (wCut.w > 0.5) == (front > 0.5)) {
          float hi = wCut.w > 1.5 ? 0.066 : 0.034, mid = tall * (wCut.w > 0.5 ? 0.79 : 0.82), v = (q.y - mid) / (hi * 2.0) + 0.5;
          if (v > 0.02 && v < 0.98) { float ink = texture2D(wWords, vec2(0.5 + (front > 0.5 ? 1.0 : -1.0) * q.x / 0.31, 1.0 - (wCut.z + 1.0 - v) / 16.0)).r; float pale = dot(c, W3); c = mix(c, pale > 0.24 ? vec3(0.03) : vec3(0.78), ink * 0.86); }
        }
      }
      if (wMore.y > 0.5 && !arm && abs(q.y - waist - 0.012) < 0.02) { c = vec3(0.045, 0.026, 0.016); rough = 0.45; if (ax < 0.024 && front > 0.5) { c = vec3(0.42, 0.4, 0.36); rough = 0.3; } }
    }
    if (c.r >= 0.0) { diffuseColor.rgb = c * fold; wearRough = rough; } else diffuseColor *= seenT;
  } else diffuseColor *= seenT;
}
#endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (wearRough > 0.0) roughnessFactor = wearRough;');
  };
  m.customProgramCacheKey = () => 'wardrobe';
  return how;
}

// puts an outfit on somebody. False if there is nothing on them to change
export function dress(person, name, own = {}) {
  const o = { ...CLOTHES[name], ...own };
  if (!CLOTHES[name] || ROBED.has(person.name)) return false;
  let done = false;
  for (const mesh of person.meshes) {
    const list = [mesh.material].flat(), k = list.findIndex((m) => BODY.test(m.name) && m.map);
    if (k < 0) continue;
    let m = list[k];
    if (!m.userData.worn) {
      const was = m;
      m = was.clone();
      mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox();
      m.userData.worn = { how: tailor(m, mesh.geometry.boundingBox), was };
      m.userData.worn.how.wHand.value.copy(hand(mesh.geometry, m.map));
      if (Array.isArray(mesh.material)) { mesh.material = mesh.material.slice(); mesh.material[k] = m; } else mesh.material = m;
    }
    const { how } = m.userData.worn, two = o.two ?? 0x8a8d92;
    how.wTop.value.set(...lin(o.top[0]), o.top[1]);
    how.wLow.value.set(...lin(o.low[0]), o.low[1]);
    how.wTwo.value.set(...lin(two), 0);
    how.wUnder.value.set(...lin(o.under ?? (o.shut === SUIT ? 0x5c1f26 : 0xd4d2ca)), 0);
    how.wShoes.value.set(...lin(o.shoes ?? 0x2a2a2c), 0);
    how.wCut.value.set(o.sleeve ?? 1.2, o.shut || 0, o.words ?? -1, o.front || 0);
    how.wMore.value.set(o.gloss ?? 0.9, o.belt || 0, o.all ? 1 : 0, o.under == null ? 1 : 0);
    how.wBody.value.z = HEM[person.name] || 0;
    how.wBody.value.w = BARE.has(person.name) ? 1 : 0;
    done = true;
  }
  person.outfit = done ? name : null;
  return done;
}

// back into what they came in
export function undress(person) {
  for (const mesh of person.meshes) {
    const list = [mesh.material].flat(), k = list.findIndex((m) => m.userData.worn);
    if (k < 0) continue;
    const m = list[k];
    if (Array.isArray(mesh.material)) { mesh.material = mesh.material.slice(); mesh.material[k] = m.userData.worn.was; } else mesh.material = m.userData.worn.was;
    m.dispose();
  }
  person.outfit = null;
}

// someone in the street: most of them in something other than what they were photographed in
export function casual(person) {
  if (Math.random() < 0.3 || ROBED.has(person.name)) return;
  const name = CASUAL[Math.floor(Math.random() * CASUAL.length)], o = CLOTHES[name], shift = new THREE.Color(o.top[0]), hsl = {};
  shift.getHSL(hsl);
  // the same cut in another colour, as often as not
  if (hsl.s > 0.2 && name !== 'camo' && Math.random() < 0.55) shift.setHSL(Math.random(), hsl.s * (0.45 + Math.random() * 0.5), hsl.l * (0.8 + Math.random() * 0.45));
  dress(person, name, { top: [shift.getHex(), o.top[1]] });
}
