// The building materials, drawn here so no photo is stretched over a wall: brick,
// stone, paint, timber and tar, each with its relief. One texture
// array holds them all, so a block of the city is one draw.
import * as THREE from 'three';
import { once } from '../pace.js';
import { rng } from '../util.js';

export const SIDE = 512;
export { M } from './layers.js';
// metres one tile covers
export const TILE = [1.8, 1.8, 2.4, 2.4, 1, 1, 1.2, 3, 0.8, 1.8, 1.2, 1.5, 1.2, 1.2, 1.2, 1.8, 1.44, 1.2, 1.8];
// background and lettering
const PAINTS = [['#7a1f1f', '#f4e9d2'], ['#123b2c', '#e8d9a0'], ['#111111', '#ffcf3f'], ['#1d3461', '#ffffff'], ['#e9e3d5', '#222222'],
  ['#5a2a57', '#f7e7ff'], ['#0d4f5c', '#f2efe6'], ['#c4461f', '#fff6e8'], ['#f2c230', '#1c1c1c'], ['#2b2b2e', '#d9b45a']];
const FACES = ['800 40px "Arial Narrow", Arial, sans-serif', '700 36px Georgia, serif', 'italic 700 38px Georgia, serif',
  '900 36px Impact, "Arial Black", sans-serif', '600 34px "Courier New", monospace', '700 36px "Trebuchet MS", sans-serif'];

const hash = (x, y, s) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
// smooth noise that tiles every `p` cells
function noise(x, y, p, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const a = hash(x0 % p, y0 % p, s), b = hash((x0 + 1) % p, y0 % p, s), c = hash(x0 % p, (y0 + 1) % p, s), d = hash((x0 + 1) % p, (y0 + 1) % p, s);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const grain = (x, y, s) => noise(x / 64, y / 64, 8, s) * 0.5 + noise(x / 16, y / 16, 32, s + 1) * 0.3 + noise(x / 4, y / 4, 128, s + 2) * 0.2;

// bricks in running bond: 8 long and 24 courses to the tile
function brick(x, y, spread, burnt) {
  const course = SIDE / 24, long = SIDE / 8;
  const row = Math.floor(y / course), shift = (row % 2) * long / 2;
  const col = Math.floor((x + shift) / long) % 8;
  const ix = (x + shift) % long, iy = y % course;
  const joint = ix < 3 || iy < 3;
  const edge = Math.min(ix - 3, long - ix, iy - 3, course - iy);
  const one = hash(col, row, 3);
  let shade = 1 - spread / 2 + one * spread + (grain(x, y, 5) - 0.5) * 0.22;
  if (burnt && hash(col, row, 9) < 0.09) shade *= 0.62;
  const warm = (hash(col, row, 4) - 0.5) * spread * 0.35;
  if (joint) return [1, 1, 1, 1, 0.15 + grain(x, y, 6) * 0.2, 0.95];
  return [shade * (1 + warm), shade, shade * (1 - warm), 0, 0.75 + Math.min(1, edge / 2) * 0.25 + (grain(x, y, 7) - 0.5) * 0.18, 0.86];
}

// cut stone: `wide` by `high` pixels, with a groove of `gap`
function block(x, y, wide, high, gap, s, deep) {
  const row = Math.floor(y / high), shift = (row % 2) * wide / 2;
  const col = Math.floor((x + shift) / wide) % Math.round(SIDE / wide);
  const ix = (x + shift) % wide, iy = y % high;
  const edge = Math.min(ix, wide - ix, iy, high - iy);
  const groove = edge < gap;
  const shade = 0.93 + hash(col, row, s) * 0.14 + (grain(x, y, s + 3) - 0.5) * 0.3 - (groove ? deep : 0);
  return [shade, shade, shade, 0, groove ? edge / gap * 0.4 : 0.9 + grain(x, y, s + 8) * 0.1, 0.82];
}

const PATTERNS = [
  (x, y) => brick(x, y, 0.42, true),
  (x, y) => { const b = brick(x, y, 0.1, false); const s = 0.97 + (grain(x, y, 11) - 0.5) * 0.14; return [s, s, s, 0, b[4] * 0.6 + 0.4, 0.62]; },
  (x, y) => block(x, y, SIDE / 2, SIDE / 6, 3, 13, 0.3),
  (x, y) => block(x, y, SIDE / 2, SIDE / 6, 9, 17, 0.45),
  (x, y) => { const s = 1 + (grain(x, y, 19) - 0.5) * 0.14; return [s, s, s, 0, 0.5 + grain(x, y, 20) * 0.08, 0.5]; },
  (x, y) => { const s = 0.96 + (grain(x, y, 23) - 0.5) * 0.3 + (hash(x, y, 24) - 0.5) * 0.14; return [s, s, s, 0, 0.5 + hash(x, y, 25) * 0.25, 0.85]; },
  (x, y) => {
    const stave = SIDE / 8, i = Math.floor(x / stave), ix = x % stave;
    const s = 0.82 + hash(i, 0, 27) * 0.3 + (noise(x / 3, y / 90, 170, 28) - 0.5) * 0.5;
    return [s * 1.04, s, s * 0.93, 0, ix < 3 ? 0 : 0.8 + noise(x / 3, y / 90, 170, 29) * 0.2, 0.75];
  },
  (x, y) => { const s = 0.7 + hash(x, y, 31) * 0.5 + (grain(x, y, 32) - 0.5) * 0.7; return [s, s, s, 0, hash(x, y, 33), 0.97]; },
  (x, y) => {
    const rib = (y % 64) / 64, wave = Math.sin(rib * Math.PI);
    const s = 0.7 + wave * 0.45 + (grain(x, y, 35) - 0.5) * 0.25;
    return [s, s, s, 0, wave, 0.45];
  },
  (x, y) => brick(x, y, 0.09, false),
  // clapboard: ten boards, each lapping the one below, so its top edge is in shade
  (x, y) => {
    const high = SIDE / 10, i = Math.floor(y / high), up = (y % high) / high, joint = Math.abs(((x + hash(i, 1, 41) * SIDE) % SIDE) - 4) < 1.2;
    const wood = (noise(x / 40, y / 2.2, 64, 42) - 0.5) * 0.09, s = (0.97 + hash(i, 0, 43) * 0.06 + wood) * (up > 0.86 ? 0.5 : up < 0.06 ? 1.08 : 1) * (joint ? 0.7 : 1);
    return [s, s, s, 0, up > 0.9 ? 0 : 1 - up * 0.6, 0.62];
  },
  // asphalt shingles: ten courses, tabs cut at random, all of them gritty
  (x, y) => {
    const high = SIDE / 10, i = Math.floor(y / high), up = (y % high) / high, wide = SIDE / 6, u = x + hash(i, 2, 44) * wide, j = Math.floor(u / wide) % 6, ix = u % wide;
    const thick = hash(i * 7 + j, 3, 45) > 0.5, s = (0.74 + hash(i * 13 + j, 4, 46) * 0.36 + (hash(x, y, 47) - 0.5) * 0.3) * (up < 0.05 || ix < 2.5 ? 0.5 : up < 0.18 && thick ? 1.1 : 1);
    return [s, s, s, 0, (up < 0.05 || ix < 2.5 ? 0 : 0.9 - up * 0.45 + (thick ? 0.1 : 0)) + hash(x, y, 48) * 0.08, 0.96];
  },
  // sheet metal with a standing seam every 40 cm
  (x, y) => {
    const wide = SIDE / 3, ix = x % wide, near = Math.min(ix, wide - ix), s = 0.98 + (noise(x / 50, y / 50, 11, 49) - 0.5) * 0.08 + (near < 3 ? 0.14 : near < 7 ? -0.22 : 0);
    return [s, s, s, 0, near < 4 ? 1 : 0.35 + 0.05 * Math.sin(ix / wide * 25), 0.38];
  },
  // upright boards with a batten over each joint
  (x, y) => {
    const wide = SIDE / 5, i = Math.floor(x / wide), ix = x % wide, bat = ix < 16, s = (0.86 + hash(i, 5, 51) * 0.18 + (noise(x / 2.5, y / 80, 205, 52) - 0.5) * 0.34) * (ix > 16 && ix < 20 || ix > wide - 3 ? 0.55 : 1);
    return [s, s, s, 0, bat ? 1 : 0.45 + noise(x / 2.5, y / 80, 205, 53) * 0.12, 0.8];
  },
  // logs, five high, with chinking between
  (x, y) => {
    const high = SIDE / 5, i = Math.floor(y / high), up = (y % high) / high, gap = up < 0.1, round = Math.sqrt(Math.max(0, 1 - ((up - 0.55) / 0.47) ** 2));
    if (gap) return [1.35, 1.3, 1.2, 0, 0.05, 0.95];
    const s = (0.62 + round * 0.42 + (noise(x / 60, y / 3, 170, 54 + i) - 0.5) * 0.4) * (0.9 + hash(i, 6, 55) * 0.2);
    return [s * 1.03, s, s * 0.95, 0, 0.1 + round * 0.9, 0.78];
  },
  // field stone, no two alike
  (x, y) => {
    const n = 7, c = SIDE / n, i = Math.floor(x / c), j = Math.floor(y / c); let a = 1e9, b = 1e9, who = 0;
    for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const gi = (i + p + n) % n, gj = (j + q + n) % n, dx = (i + p + 0.15 + 0.7 * hash(gi, gj, 56)) * c - x, dy = ((j + q + 0.15 + 0.7 * hash(gi, gj, 57)) * c - y) * 1.35, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; who = gi * 9 + gj; } else if (d < b) b = d; }
    const edge = b - a, tone = 0.7 + hash(who, 1, 58) * 0.5, s = tone + (grain(x, y, 59) - 0.5) * 0.45;
    if (edge < 6) return [0.75, 0.73, 0.68, 0, 0.1, 0.95];
    return [s * (0.97 + hash(who, 2, 60) * 0.12), s, s * (0.9 + hash(who, 3, 61) * 0.12), 0, 0.5 + Math.min(1, edge / 26) * 0.5, 0.88];
  },
  // clay barrel tiles: six columns, four courses
  (x, y) => {
    const wide = SIDE / 6, high = SIDE / 4, i = Math.floor(x / wide), j = Math.floor(y / high), ix = (x % wide) / wide, up = (y % high) / high, round = Math.sin(ix * Math.PI);
    const s = (0.45 + round * 0.6) * (0.85 + hash(i, j, 62) * 0.32) * (up < 0.07 ? 0.5 : 1) + (grain(x, y, 63) - 0.5) * 0.16;
    return [s, s * 0.98, s * 0.95, 0, round * 0.8 * (1 - up * 0.2) + (up < 0.07 ? -0.1 : 0.1), 0.85];
  },
  // square tiles, four to a side
  (x, y) => {
    const c = SIDE / 4, ix = x % c, iy = y % c, gap = ix < 4 || iy < 4, s = gap ? 0.62 : 0.97 + hash(Math.floor(x / c), Math.floor(y / c), 64) * 0.06 + (grain(x, y, 65) - 0.5) * 0.08;
    return [s, s, s, 0, gap ? 0 : 0.8, gap ? 0.9 : 0.25];
  },
  // floorboards, long and narrow, end to end
  (x, y) => {
    const high = SIDE / 14, i = Math.floor(y / high), iy = y % high, u = x + hash(i, 7, 66) * SIDE, j = Math.floor(u / (SIDE / 2)) % 2, seam = iy < 1.5 || u % (SIDE / 2) < 1.5;
    const s = seam ? 0.45 : 0.8 + hash(i, j, 67) * 0.3 + (noise(x / 50, y / 2.4, 213, 68) - 0.5) * 0.34;
    return [s * 1.03, s, s * 0.94, 0, seam ? 0 : 0.8, 0.42];
  },
];

function array(data, layers) {
  const t = new THREE.DataArrayTexture(data, SIDE, SIDE, layers);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return once(t);
}

let made = null;
// colour: a multiplier over the wall's own colour (128 = 1), mortar in alpha;
// relief: a normal map with roughness in alpha
export function materials() {
  if (made) return made;
  const layers = PATTERNS.length;
  const paint = new Uint8Array(SIDE * SIDE * 4 * layers);
  const relief = new Uint8Array(SIDE * SIDE * 4 * PATTERNS.length);
  const height = new Float32Array(SIDE * SIDE), rough = new Uint8Array(SIDE * SIDE);
  PATTERNS.forEach((pattern, layer) => {
    let at = layer * SIDE * SIDE * 4;
    for (let y = 0; y < SIDE; y++) {
      for (let x = 0; x < SIDE; x++, at += 4) {
        const [r, g, b, mortar, h, ro] = pattern(x, y);
        paint[at] = Math.max(0, Math.min(255, r * 128));
        paint[at + 1] = Math.max(0, Math.min(255, g * 128));
        paint[at + 2] = Math.max(0, Math.min(255, b * 128));
        paint[at + 3] = mortar * 255;
        height[y * SIDE + x] = h;
        rough[y * SIDE + x] = ro * 255;
      }
    }
    at = layer * SIDE * SIDE * 4;
    for (let y = 0; y < SIDE; y++) {
      const up = ((y + 1) % SIDE) * SIDE, down = ((y - 1 + SIDE) % SIDE) * SIDE, row = y * SIDE;
      for (let x = 0; x < SIDE; x++, at += 4) {
        const dx = (height[row + (x + 1) % SIDE] - height[row + (x - 1 + SIDE) % SIDE]) * 2.2;
        const dy = (height[up + x] - height[down + x]) * 2.2;
        const k = 127 / Math.hypot(dx, dy, 1);
        relief[at] = 128 - dx * k;
        relief[at + 1] = 128 - dy * k;
        relief[at + 2] = 128 + k;
        relief[at + 3] = rough[row + x];
      }
    }
  });
  made = { paint: array(paint, layers), relief: array(relief, layers) };
  return made;
}
