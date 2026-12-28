// The one material every landmark is made of. What a face is comes with each of
// its corners (kit.js), and the pattern is worked out here from metres along and
// up it: the city's own brick and stone, glass that reflects pane by pane, panels
// with joints, mown turf, seats, painted bays. Nothing repeats in a way that shows.
import * as THREE from 'three';
import { materials, TILE } from '../bldgen/textures.js';
import { K } from './kit.js';

export const CLOCK = { value: 0 };           // seconds, for water and screens
export const FLOOD = { value: 1 };           // how far the floodlights of the sports grounds are up

export function sightMaterial(night) {
  const { paint, relief } = materials();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { paintMap: { value: paint }, reliefMap: { value: relief }, tile: { value: TILE }, night, clock: CLOCK, flood: FLOOD });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 face;\nattribute vec4 more;\nvarying vec2 vFace;\nvarying float vKind;\nvarying vec3 vMore;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = color.rgb * color.rgb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face; vKind = floor(color.a * 255.0 + 0.5); vMore = more.xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform mediump sampler2DArray paintMap;
uniform mediump sampler2DArray reliefMap;
uniform float tile[${TILE.length}];
uniform float night, clock, flood;
varying vec2 vFace;
varying float vKind;
varying vec3 vMore;
float rough_ = 0.85, metal_ = 0.0, grit = 0.0, gritScale = 1.0, waves = 0.0, tilt = 0.0;
int gritLayer = 5;
vec3 glow_ = vec3(0.0);
vec2 paneAt = vec2(0.0);
float dice(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + 1.0), f.x), f.y); }
// a line \`w\` wide every \`gap\`, that fades to its average when it is finer than a pixel
float rule(float x, float gap, float w) { float d = abs(fract(x / gap + 0.5) - 0.5) * gap, f = fwidth(x); return clamp((w * 0.5 + f * 0.5 - d) / max(f, 1e-4), 0.0, 1.0) * min(1.0, w / max(f, w)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
int what = int(vKind + 0.5);
float lift = vMore.y;
vec2 F = vFace;
float reach = max(fwidth(F.x), fwidth(F.y)), fine = clamp(1.35 - reach * 1.1, 0.0, 1.0), close = clamp(1.3 - reach * 12.0, 0.0, 1.0);
vec3 C = diffuseColor.rgb;
// a ground is lit after dark, and indoors at any hour
float lamps = flood * max(night, (1.0 - vMore.x) * 0.55);
float blot = cloud(F * 0.21) * 0.6 + cloud(F * 0.9 + 7.0) * 0.4;
if (what < 19) {
  vec4 t = texture(paintMap, vec3(F / tile[what], float(what)));
  C = mix(C * t.rgb * 1.99, mix(vec3(0.34, 0.31, 0.27), C, 0.3), t.a * 0.85) * (0.9 + 0.2 * blot);
  float streak = cloud(vec2(F.x * 1.3, F.y * 0.09)); C *= 1.0 - 0.22 * smoothstep(0.62, 0.95, streak);
  grit = 1.0; gritLayer = what; gritScale = tile[what]; rough_ = -1.0;
} else if (what == ${K.GLASS}) {
  // panes a metre and a half wide, a storey high, a dark band where the floor is
  vec2 p = F / vec2(1.5, 4.1); paneAt = floor(p); vec2 f = fract(p);
  float bar = max(rule(F.x, 1.5, 0.07), rule(F.y, 4.1, 0.1)), slab = step(f.y, 0.2) * fine;
  float r = dice(paneAt);
  C = mix(C * (0.8 + 0.4 * r), C * 0.45, slab * 0.6);
  float lit = step(0.9, vMore.x) * step(0.6, dice(floor(p * vec2(0.34, 1.0)) + 3.0)) * (1.0 - slab) * (0.55 + 0.45 * r);
  // a hall has all its lights on, seen a little different through every pane
  float hall = step(0.7, lift) * step(0.9, vMore.x);
  lit = mix(lit, (0.13 + 0.13 * r + 0.3 * smoothstep(0.5, 0.97, f.y)) * (1.0 - 0.7 * slab), hall);
  glow_ += mix(vec3(1.0, 0.74, 0.44), vec3(1.0, 0.66, 0.34), hall) * mix(mix(0.18, 0.24, hall) * step(0.9, vMore.x), lit, fine) * night * 0.85 * (1.0 - bar);
  // from indoors it is the day itself that shows in it
  glow_ += vec3(0.5, 0.62, 0.74) * (0.75 + 0.25 * f.y) * (1.0 - step(0.9, vMore.x)) * (1.0 - night) * 0.8 * (1.0 - bar);
  // blinds and ceilings show faintly behind it by day
  C += vec3(0.05, 0.052, 0.05) * step(0.72, f.y) * step(0.45, r) * close;
  C = mix(C, vec3(0.16, 0.165, 0.17), bar * 0.8);
  rough_ = mix(0.05, 0.4, bar); metal_ = 0.82 * (1.0 - bar * 0.6); tilt = 0.013 * (1.0 - bar);
} else if (what == ${K.PANEL} || what == ${K.METAL}) {
  float joint = what == ${K.PANEL} ? max(rule(F.x, 3.0, 0.035), rule(F.y, 1.5, 0.035)) : 0.0;
  paneAt = floor(F / vec2(3.0, 1.5));
  if (what == ${K.PANEL}) C *= mix(1.0, 0.94 + 0.12 * dice(paneAt), fine);
  C *= 1.0 - 0.55 * joint; C *= 0.95 + 0.1 * blot;
  C *= 1.0 - 0.12 * smoothstep(0.7, 1.0, cloud(vec2(F.x * 1.7, F.y * 0.12)));
  rough_ = 0.38 + 0.2 * blot; metal_ = what == ${K.PANEL} ? 0.5 : 0.25; tilt = what == ${K.PANEL} ? 0.006 : 0.0;
} else if (what == ${K.LAMP}) {
  glow_ += C * (0.18 + 2.1 * night); rough_ = 0.5;
} else if (what == ${K.SEATS}) {
  // one seat every 52 centimetres, its back curved, a number on it
  float s = F.x / 0.52, i = floor(s), f = abs(fract(s) - 0.5) * 2.0; float gap = smoothstep(0.84, 0.92, f) * clamp(1.4 - fwidth(s) * 2.0, 0.0, 1.0);
  C *= 0.86 + 0.28 * dice(vec2(i, floor(F.y / 0.9))) * close + 0.14 * (1.0 - close); C *= 1.0 - f * f * 0.22; C = mix(C, vec3(0.02), gap * 0.9);
  rough_ = 0.42; glow_ += C * lamps * 0.5;
} else if (what == ${K.STANDS}) {
  // a whole bank of seats from far off
  float row = rule(F.y, 0.92, 0.34), aisle = rule(F.x, 11.0, 1.1); C = mix(C, vec3(0.3, 0.3, 0.29), max(row * 0.55, aisle)); C *= 0.9 + 0.2 * dice(floor(F / vec2(0.52, 0.92))) * fine;
  glow_ += C * lamps * 0.5;
} else if (what == ${K.TURF}) {
  float band = step(0.5, fract(F.x / 9.144)); C *= mix(0.86, 1.1, band) * (0.86 + 0.28 * cloud(F * 1.7)); C *= 1.0 + close * 0.5 * (dice(floor(F * 42.0)) - 0.5);
  grit = 1.2 * close; rough_ = 0.95; glow_ += C * lamps * 0.75;
} else if (what == ${K.LAWN}) {
  float a = cloud(F * 0.13), b = cloud(F * 1.1 + 3.0); C *= 0.72 + 0.36 * a + 0.24 * b; C = mix(C, C * vec3(1.35, 1.16, 0.72), smoothstep(0.55, 0.9, cloud(F * 0.06 + 11.0)) * 0.5); C *= 1.0 + close * 0.7 * (dice(floor(F * 38.0)) - 0.5);
  grit = 1.6 * close; rough_ = 0.98;
} else if (what == ${K.ASPHALT} || what == ${K.PARKING} || what == ${K.LANE}) {
  float stain = cloud(F * 0.35), dark = smoothstep(0.62, 0.9, cloud(F * 0.8 + 21.0));
  C *= 0.8 + 0.34 * stain - 0.16 * dark; C *= 1.0 + close * 0.35 * (dice(floor(F * 90.0)) - 0.5);
  // tar poured along old cracks
  float crack = abs(cloud(F * 0.17 + 5.0) - 0.5); C *= 1.0 - 0.4 * smoothstep(0.012, 0.002, crack) * clamp(1.5 - reach * 5.0, 0.0, 1.0);
  if (what == ${K.PARKING}) { float q = max(rule(F.x, 2.7, 0.11), 0.0); C = mix(C, vec3(0.62, 0.62, 0.58) * (0.8 + 0.3 * cloud(F * 4.0)), q * 0.85); vec2 o = vec2(fract(F.x / 2.7) - 0.5, F.y / 5.1 - 0.5) * vec2(2.7, 5.1); C *= 1.0 - 0.4 * smoothstep(0.7, 0.1, length(o + vec2(dice(floor(F.xx / 2.7)) - 0.5, 0.6))) * dice(vec2(floor(F.x / 2.7), 2.0)); }
  if (what == ${K.LANE}) { float j = max(rule(F.x, 7.6, 0.06), rule(F.y, 7.6, 0.06)); C *= 1.0 - 0.45 * j; C *= 1.0 - 0.45 * smoothstep(9.0, 2.0, abs(F.y)) * cloud(vec2(F.x * 0.02, F.y * 1.4)); }
  grit = 1.0; gritLayer = 7; gritScale = 3.0; rough_ = 0.94;
} else if (what == ${K.CONCRETE}) {
  float j = max(rule(F.x, 2.4, 0.025), rule(F.y, 1.2, 0.025)); vec2 h = abs(fract(F / vec2(1.2, 0.6)) - 0.5) * vec2(1.2, 0.6);
  C *= 0.86 + 0.24 * blot; C *= 1.0 - 0.35 * j; C *= 1.0 - 0.5 * smoothstep(0.03, 0.018, length(h)) * close; C *= 1.0 - 0.28 * smoothstep(0.55, 0.95, cloud(vec2(F.x * 1.1, F.y * 0.07 + 3.0)));
  grit = 0.7; rough_ = 0.88;
} else if (what == ${K.GOLD}) {
  // leaf laid in sheets over ribs
  C *= 0.86 + 0.28 * dice(floor(F * vec2(1.6, 1.3))) * fine; rough_ = 0.3 + 0.12 * blot; metal_ = 1.0; tilt = 0.03; paneAt = floor(F * vec2(1.6, 1.3)); glow_ += C * vec3(1.0, 0.8, 0.5) * night * 0.55;
} else if (what == ${K.WATER}) {
  C *= 0.9 + 0.2 * cloud(F * 0.2); rough_ = 0.06; metal_ = 0.15; waves = 1.0; glow_ += C * night * lift * 1.6;
} else if (what == ${K.FOIL}) {
  // pillows of clear film between cables, bright from inside after dark
  float x = fract(F.x / 4.2), puff = sin(x * 3.14159); float seam = rule(F.x, 4.2, 0.22); C *= 0.72 + 0.3 * puff; C = mix(C, vec3(0.33, 0.35, 0.37), seam * 0.8);
  rough_ = 0.22; metal_ = 0.25; glow_ += C * (night * flood * (0.35 + 0.4 * puff) + 0.05); tilt = 0.0;
} else if (what == ${K.WINDOWS} || what == ${K.TALLWIN}) {
  // punched windows with frames, a sill and a lintel
  bool brick = what == ${K.WINDOWS}; vec2 bay = brick ? vec2(3.1, 3.9) : vec2(3.6, 5.6), size = brick ? vec2(1.35, 2.15) : vec2(1.7, 3.9), p = F / bay, i = floor(p), f = (fract(p) - vec2(0.5, 0.52)) * bay;
  int wallOf = brick ? 0 : 2; vec4 t = texture(paintMap, vec3(F / tile[wallOf], float(wallOf))); vec3 wall = mix(C * t.rgb * 1.99, mix(vec3(0.34, 0.31, 0.27), C, 0.3), t.a * 0.85) * (0.9 + 0.2 * blot);
  vec2 d = abs(f) - size * 0.5; float into = max(d.x, d.y), e = max(fwidth(into), 0.004), open = smoothstep(e, -e, into) * step(1.0, i.y * 0.0 + 1.0), frame = open * max(smoothstep(-0.12, -0.08, into), max(rule(f.x, 0.68, 0.05), rule(f.y - 0.1, 1.08, 0.05)));
  float trim = smoothstep(0.24, 0.2, into) * step(0.0, abs(f.y) - size.y * 0.5) * step(abs(f.x), size.x * 0.5 + 0.18); wall = mix(wall, vec3(0.6, 0.57, 0.5), trim * 0.85);
  float r = dice(i); vec3 pane = mix(vec3(0.02, 0.026, 0.034), vec3(0.42, 0.4, 0.35), step(0.62, r) * step(size.y * (0.5 - r * 0.6), f.y));
  vec3 near_ = mix(wall, mix(pane, vec3(0.62, 0.6, 0.55), frame), open); float share = size.x * size.y / (bay.x * bay.y); C = mix(mix(wall, vec3(0.05), share * 0.8), near_, fine);
  // the wall's thickness in shade over the glass
  C *= 1.0 - 0.55 * open * smoothstep(size.y * 0.5 - 0.3, size.y * 0.5 - 0.02, f.y) * fine;
  float on = step(0.58, dice(i + 9.0)); glow_ += vec3(1.0, 0.7, 0.38) * night * on * mix(share, open * (1.0 - frame), fine) * 0.8;
  grit = 1.0 - open; gritLayer = wallOf; gritScale = tile[wallOf]; rough_ = mix(0.86, 0.07, open * (1.0 - frame)); metal_ = 0.35 * open * (1.0 - frame); tilt = 0.012 * open; paneAt = i;
} else if (what == ${K.SCREEN}) {
  // a wall of lights: washes of the home colours crossing it, seen dot by dot from close
  float s = F.x * 0.045 - clock * 0.12; vec3 a = C, b = mix(C, vec3(1.0), 0.75); vec3 v = mix(a, b, smoothstep(0.42, 0.5, fract(s + F.y * 0.03)) * smoothstep(0.62, 0.54, fract(s + F.y * 0.03))); v = mix(v, vec3(0.02), 0.65 * smoothstep(0.7, 0.75, fract(s * 0.5)));
  vec2 dots = abs(fract(F * 14.0) - 0.5); v *= mix(1.0, smoothstep(0.5, 0.2, max(dots.x, dots.y)) * 1.5, close); C = vec3(0.012); glow_ += v * (0.6 + 0.5 * night); rough_ = 0.4;
} else if (what == ${K.PAVERS}) {
  vec4 t = texture(paintMap, vec3(F / 1.8, 0.0)); vec2 big = floor(F / 3.6); C = mix(C * t.rgb * 1.99, C * 0.55, t.a * 0.6) * (0.86 + 0.22 * dice(big) * fine + 0.14 * blot); C *= 1.0 - 0.3 * smoothstep(0.7, 0.95, cloud(F * 0.6 + 31.0)); grit = 0.8; gritLayer = 0; gritScale = 1.8; rough_ = 0.85;
} else if (what == ${K.COURT}) {
  vec4 t = texture(paintMap, vec3(F / tile[18], 18.0)); C *= t.rgb * 1.9; rough_ = 0.16; glow_ += C * lamps * 0.6;
} else if (what == ${K.CLAY2}) {
  C *= 0.86 + 0.2 * cloud(F * 0.7) + 0.1 * cloud(vec2(F.x * 9.0, F.y * 0.6)); grit = 1.0 * close; rough_ = 0.97; glow_ += C * lamps * 0.7;
} else {
  C *= 0.92 + 0.16 * blot; rough_ = 0.7;
}
glow_ += C * vec3(1.0, 0.86, 0.64) * lift * night * (what == ${K.WATER} || what == ${K.GLASS} ? 0.0 : 0.8);
// indoors somebody has the lights on
if (what != ${K.GLASS} && what != ${K.LAMP} && what != ${K.SCREEN}) glow_ += C * vec3(1.0, 0.94, 0.84) * (1.0 - vMore.x) * 0.36;
diffuseColor.rgb = C;`)
      .replace('#include <roughnessmap_fragment>', `vec4 gritty = vec4(0.5, 0.5, 1.0, 0.85);
if (grit > 0.0) gritty = texture(reliefMap, vec3(F / gritScale, float(gritLayer)));
float roughnessFactor = rough_ < 0.0 ? gritty.a : rough_;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal_;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 n2 = (gritty.rg * 2.0 - 1.0) * grit * step(0.001, grit);
  if (tilt > 0.0) n2 += (vec2(dice(paneAt + 5.0), dice(paneAt + 9.0)) - 0.5) * tilt * fine;
  if (waves > 0.0) { vec2 w = F * 0.9; float e = 0.15; float h0 = cloud(w + clock * 0.35) + 0.5 * cloud(w * 2.7 - clock * 0.5), hx = cloud(w + vec2(e, 0.0) + clock * 0.35) + 0.5 * cloud((w + vec2(e, 0.0)) * 2.7 - clock * 0.5), hy = cloud(w + vec2(0.0, e) + clock * 0.35) + 0.5 * cloud((w + vec2(0.0, e)) * 2.7 - clock * 0.5); n2 += vec2(h0 - hx, h0 - hy) * 0.42 * clamp(1.2 - reach * 1.5, 0.05, 1.0); }
  if (dot(n2, n2) > 0.0) {
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(F), s1 = dFdy(F); float det = s0.x * s1.y - s1.x * s0.y;
    if (abs(det) > 1e-12) { vec3 t = normalize((q0 * s1.y - q1 * s0.y) * sign(det)), b = normalize((q1 * s0.x - q0 * s1.x) * sign(det)); normal = normalize(normal * max(0.2, gritty.b * 2.0 - 1.0) + t * n2.x + b * n2.y); }
  }
}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow_;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n// farther off than shadows reach, a floor with a roof over it would lie in the sun\nif (vMore.z > 0.5) { float roofed = 1.0 - smoothstep(38.0, 62.0, length(vViewPosition)); reflectedLight.directDiffuse *= roofed; reflectedLight.directSpecular *= roofed; reflectedLight.indirectDiffuse *= vec3(1.16, 1.0, 0.82); }\nreflectedLight.indirectDiffuse *= vMore.x; reflectedLight.indirectSpecular *= vMore.x * vMore.x;');
  };
  m.customProgramCacheKey = () => 'sights';
  return m;
}
