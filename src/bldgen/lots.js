// From an outline on the state map to the buildings that stand there. A block
// front drawn as one shape is really a row of separate houses, put up by
// different people: it is cut along the street into lots, each with a height,
// brick and age of its own. The map worker cuts them, so the distant walls and
// the full models agree to the metre.
import { spec, storeys, bays } from './layout.js';

export const STYLES = ['brick_red', 'brick_cream', 'fireescape', 'limestone', 'warehouse', 'brownstone', 'postwar', 'glass',
  'modern', 'castiron', 'church', 'school', 'garage', 'condo'];
const ROWS = new Set([0, 1, 2, 3, 5, 9]);
const BRICKS = [[142, 72, 56], [122, 58, 47], [160, 98, 74], [178, 152, 120], [198, 184, 152], [150, 118, 90], [108, 72, 60], [92, 60, 52], [170, 88, 66], [186, 168, 140], [134, 84, 66], [204, 196, 178]];
const PAINTS = [[146, 74, 60], [214, 208, 194], [92, 108, 118], [112, 54, 48], [196, 170, 120]];

const chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export function areaOf(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}

// one building's record as layout.js wants it
export function recordOf({ ring, height, floors, style, rgb, seed }) {
  const name = STYLES[style & 63] || 'brick_red', size = Math.abs(areaOf(ring));
  return {
    polygon: ring, height, floors, style: name, retail: style >= 128 && style !== 255, color: rgb.map((v) => v / 255), seed: seed + 1,
    year: (seed + 1) % 3 ? 1910 : 1895, class: floors <= 3 && size < 160 ? 'A1' : 'C4', escapes: name === 'fireescape', dry: (style & 64) > 0 && style !== 255, size,
  };
}

// its storeys, once: what the far walls are painted from
export function planOf(record) {
  const s = spec(record);
  return storeys(s, record.retail, record.floors);
}

export function wallOf(s, len) {
  if (s.curtain) return [len / Math.max(1, Math.round(len / s.bay)), s.floorH, s.bay - 0.12, s.floorH - 0.5];
  const grid = bays(s, len);
  return [grid.bw, s.floorH, grid.winW, s.winH];
}

// the side of the line u = cut that is kept
function half(ring, ax, az, cut, sign) {
  const out = [], side = (p) => ((p[0] * ax + p[1] * az) - cut) * sign;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], a = side(p), b = side(q);
    if (a >= 0) out.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

// `along` is the way the street in front runs. Each lot comes back with the cuts
// either side of it, [ax, az, where], and how high the neighbour there is
export function cut(b, along) {
  const { ring, height, floors, style, rgb, seed } = b;
  if (!along || !ROWS.has(style & 63) || style === 255 || ring.length > 16 || floors > 13) return [b];
  // squared up to its own longest side
  let ax = 1, az = 0, longest = 0;
  for (let i = 0; i < ring.length; i++) {
    const q = ring[(i + 1) % ring.length], dx = q[0] - ring[i][0], dz = q[1] - ring[i][1], l = Math.hypot(dx, dz);
    if (l > longest) { longest = l; ax = dx / l; az = dz / l; }
  }
  if (Math.abs(ax * along[0] + az * along[1]) < 0.7) [ax, az] = [-az, ax];
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, z] of ring) { const u = x * ax + z * az, v = -x * az + z * ax; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const L = u1 - u0, brown = (style & 63) === 5;
  if (L < 16.5 || Math.abs(areaOf(ring)) < L * (v1 - v0) * 0.6) return [b];
  const wide = brown ? 7.6 + chance(seed) * 1.4 : 8.6 + chance(seed) * 5, n = Math.max(2, Math.round(L / wide));
  // not all of a width
  const cuts = [u0];
  for (let i = 1; i < n; i++) cuts.push(u0 + L * (i + (chance(seed + i * 7) - 0.5) * (brown ? 0.05 : 0.34)) / n);
  cuts.push(u1);
  const storey = height / Math.max(1, floors), out = [];
  for (let i = 0; i < n; i++) {
    let r = ring;
    if (i) r = half(r, ax, az, cuts[i], 1);
    if (i < n - 1) r = half(r, ax, az, cuts[i + 1], -1);
    r = r.filter((p, j) => { const q = r[(j + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
    if (r.length < 3 || Math.abs(areaOf(r)) < 12) continue;
    const k = seed + i * 31 + 1, dice = chance(k);
    // rows of brownstones went up together; the rest as and when
    let f = floors, own = rgb, kind = style;
    if (!brown) {
      if (floors >= 4) f += dice < 0.17 ? -1 : dice > 0.86 ? 1 : 0;
      if (floors >= 4 && chance(k + 5) < 0.045) f = Math.max(2, Math.round(floors * 0.4));
      const taste = chance(k + 2);
      if (taste < 0.62) own = BRICKS[Math.floor(chance(k + 3) * BRICKS.length)];
      else if (taste > 0.93) own = PAINTS[Math.floor(chance(k + 3) * PAINTS.length)];
      if ((style & 63) < 3 && chance(k + 4) < 0.55) kind = (style & 192) | Math.floor(chance(k + 6) * 2.99);
    }
    const shade = 0.9 + chance(k + 8) * 0.2;
    out.push({ ring: r, height: height + (f - floors) * storey + (brown ? 0 : (chance(k + 9) - 0.5) * 0.9), floors: f, style: kind, rgb: own.map((v) => Math.min(255, v * shade)), seed: k,
      left: i ? [ax, az, cuts[i]] : null, right: i < n - 1 ? [ax, az, cuts[i + 1]] : null });
  }
  return out;
}
