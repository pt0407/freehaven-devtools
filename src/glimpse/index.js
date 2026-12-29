// What is behind a window: a furnished room, from pictures of rooms we built and
// lit ourselves (studio.js). Each picture knows how deep every point of it lies,
// so a line of sight is followed in from the glass until it meets something, and
// the room turns as he walks past. All of them are one texture, so a street of
// shops is still one draw.
import * as THREE from 'three';
import { NAMES, FROM, MANY, DEEP } from './list.js';

export const WIDE = 512, HIGH = 320, ACROSS = 8;
const blank = new THREE.DataArrayTexture(new Uint8Array([70, 62, 54, 255]), 1, 1, 1); blank.needsUpdate = true;
export const rooms = { value: blank }, plates = { value: blank };      // shared by every glass there is: the rooms, and what is behind their furniture

async function sheet(base, names, W, H) {
  const open = async (n) => { const got = await fetch(`${base}/${n}.webp`); if (!got.ok) throw new Error(`${got.status} ${n}`); return createImageBitmap(await got.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const [seen, deep] = await Promise.all(names.map(open)), n = NAMES.length, all = new Uint8Array(W * H * 4 * n);
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) {
    const sx = (i % ACROSS) * W, sy = Math.floor(i / ACROSS) * H;
    x.drawImage(seen, sx, sy, W, H, 0, 0, W, H); const a = x.getImageData(0, 0, W, H).data;
    x.drawImage(deep, sx, sy, W, H, 0, 0, W, H); const b = x.getImageData(0, 0, W, H).data;
    for (let j = 0; j < H; j++) { let o = ((i + 1) * H - 1 - j) * W * 4, p = j * W * 4; for (let k = 0; k < W; k++, o += 4, p += 4) { all[o] = a[p]; all[o + 1] = a[p + 1]; all[o + 2] = a[p + 2]; all[o + 3] = b[p]; } }
    if (i % 8 === 7) await new Promise((r) => setTimeout(r));
  }
  seen.close(); deep.close();
  const t = new THREE.DataArrayTexture(all, W, H, n); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export async function loadRooms(base = '/assets/textures/facades/rooms') {
  [rooms.value, plates.value] = await Promise.all([sheet(base, ['seen', 'deep'], WIDE, HIGH), sheet(base, ['seen2', 'deep2'], WIDE / 2, HIGH / 2)]);
  return [rooms.value, plates.value];
}

// A pane says which room it looks into by two numbers (see bldgen/soup.js):
//   x: its lot number, and how wide the room is      y: use, layer and where in the room it is
// with no layer, a room is chosen by lot number for what the building is.
export const TOLD = `
vKind = vec2(mod(kind.x, 1024.0), mod(kind.y, 8.0));
{ float rest = floor(kind.y / 8.0), layer = mod(rest, 64.0); vRoom = vec3(layer > 62.5 ? -1.0 : layer, floor(rest / 64.0) / 127.0, 1.5 + floor(kind.x / 1024.0) * 0.14); }`;

const pick = (use, seed) => `floor(${FROM[use].toFixed(1)} + rnd(${seed}) * ${(MANY[use] - (use ? 0 : 1) - 0.01).toFixed(2)})`;
export const LOOK = `
// how far behind the pane it is: for the game's lighting (shade.js), and for nobody without it
#ifndef SH_BEHIND
float shBehind = 0.0;
#endif
uniform highp sampler2DArray rooms, plates;
// how far in behind what the picture shows of it a thing goes on: the last bit of its depth
float thick(vec2 at, int layer) { int d = int(texelFetch(rooms, ivec3(min(at * vec2(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)}), vec2(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)}) - 1.0), layer), 0).w * 255.0 + 0.5); return (d & 1) == 1 ? 0.85 : 0.2; }
float rnd(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
// the colour seen through a pane: \`at\` metres across and up it
vec3 roomSeen(vec3 ray, vec3 n, vec2 at, vec4 pane, vec2 kind, vec3 told) {
  float seed = floor(kind.x + 0.5), use = floor(kind.y + 0.5), layer = floor(told.x + 0.5), wide = told.z, from = told.y, flip = 0.0;
  float deep = use < 0.5 ? ${DEEP[3].toFixed(1)} : use < 1.5 ? ${DEEP[0].toFixed(1)} : use < 2.5 ? ${DEEP[2].toFixed(1)} : ${DEEP[1].toFixed(1)};
  if (told.x < -0.5) {
    if (use < 0.5) { layer = ${pick(3, 'seed + 20.0')}; wide = max(4.4, pane.x + 0.6); }
    else if (use < 1.5) { layer = ${pick(0, 'seed + 20.0')}; wide = max(5.2, pane.x + 0.4); }
    else if (use < 2.5) { layer = ${pick(2, 'seed + 20.0')}; wide = max(8.0, pane.x + 0.4); }
    else { layer = ${pick(1, 'seed + 20.0')}; wide = max(9.0, pane.x); }
    from = use > 2.5 ? 0.5 - pane.x * 0.5 / wide : rnd(seed + 1.0) * (1.0 - pane.x / wide);
  }
  if (use < 0.5) flip = step(0.5, rnd(seed + 21.0));
  vec3 t = vec3(n.z, 0.0, -n.x), d = vec3(dot(ray, t), ray.y, max(0.03, -dot(ray, n)));
  vec2 p = vec2(from + at.x / wide, (pane.z + at.y) / pane.w), m = d.xy / d.z * deep / vec2(wide, pane.w);
  if (flip > 0.5) { p.x = 1.0 - p.x; m.x = -m.x; }
  p = clamp(p, 0.002, 0.998);
  // where the bare room would stop it, as a share of the depth
  vec2 out2 = (step(vec2(0.0), m) - p) / (sign(m) * max(abs(m), vec2(1e-4)));
  float z = min(1.0, min(out2.x, out2.y));
  // across the picture the way in is a straight line: from the glass, a = 0, to there
  float last = 2.0 - 2.0 / (1.0 + z);
  vec2 size = fwidth(p) * vec2(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)}) * 0.7;
  float lod = clamp(log2(max(max(size.x, size.y), 1e-4)), 0.0, 6.0);
  #define PLACE(a) (0.5 + (p - 0.5 - m) * (1.0 - 0.5 * (a)) + m)
  #define METRES(a) (deep * (a) / (2.0 - (a)))
  vec3 c; float hit = last;
  if (lod > 2.6) c = textureLod(rooms, vec3(PLACE(last), layer), lod).rgb;
  else {
    // A thing is taken to be a hand's length thick: a sight line that passes
    // farther behind it than that goes on, into the picture without it. Depths are
    // read as they are, never blended across an outline.
    int lv = int(lod), l2 = max(0, lv - 1), who = int(layer); vec2 big = vec2(textureSize(rooms, lv).xy), small = vec2(textureSize(plates, l2).xy);
    #define DEEP(a) texelFetch(rooms, ivec3(min(PLACE(a) * big, big - 1.0), who), lv).w
    #define UNDER(a) texelFetch(plates, ivec3(min(PLACE(a) * small, small - 1.0), who), l2).w
    // a step goes no farther across the picture than the arm of a chair is wide
    vec2 over = abs(p - 0.5 - m) * 0.5 * last; float across = max(over.x, over.y), steps = lod < 1.0 ? clamp(ceil(across * 70.0), 10.0, 44.0) : clamp(ceil(across * 26.0), 6.0, 14.0), was = 0.0; hit = -1.0;
    for (float i = 1.0; i <= steps; i += 1.0) {
      float a = last * i / steps, s = DEEP(a);
      if (s > a) { was = a; continue; }
      if (was < 0.0) continue;        // still behind it
      float lo = was, hi = a; was = -1.0;
      for (int k = 0; k < 5; k++) { float q = 0.5 * (lo + hi); if (DEEP(q) <= q) hi = q; else lo = q; }
      if (METRES(hi) - METRES(DEEP(hi)) < thick(vec2(PLACE(hi)), who)) { hit = hi; break; }
    }
    if (hit < 0.0 && METRES(last) - METRES(DEEP(last)) < 0.24) hit = last;
    if (hit >= 0.0) c = textureLod(rooms, vec3(PLACE(hit), layer), lod).rgb;
    else {
      hit = last; was = 0.0;
      for (float i = 1.0; i <= 10.0; i += 1.0) {
        float a = last * i * 0.1, s = UNDER(a);
        if (s > a) { was = a; continue; }
        float lo = was, hi = a; for (int k = 0; k < 4; k++) { float q = 0.5 * (lo + hi); if (UNDER(q) <= q) hi = q; else lo = q; }
        if (METRES(hi) - METRES(UNDER(hi)) < 0.8) { hit = hi; break; }
      }
      c = textureLod(plates, vec3(PLACE(hit), layer), max(0.0, lod - 1.0)).rgb;
    }
  }
  shBehind = METRES(hit) / d.z;
  // no two flats papered quite alike
  if (use < 0.5) c *= 0.82 + 0.36 * vec3(rnd(seed + 22.0), rnd(seed + 23.0), rnd(seed + 24.0));
  return c;
}`;
