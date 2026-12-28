// What lies on a landmark's ground: lawns, paving, water, footpaths and trees, in
// its own measure (u east, v south of its middle). No three.js in here: the map
// workers paint it on the ground and plant it (giga/tile.js), and the models lay
// the same thing down properly from close by (Kit.grounds).
//   { base, areas: [{ kind, ring }], paths: [{ wide, line, kind }], trees: [[u, v, size]] }
import { LINE, front } from './track.js';
const TAU = Math.PI * 2;
export const PAINT = { grass: '#5f7038', lawn: '#5a6d34', paved: '#9c9184', stone: '#a8a194', asphalt: '#4b4d50', runway: '#5b5c5b', apron: '#8d8b84', concrete: '#97948b', water: '#3c5a60', sand: '#a88a5c', clay: '#9c5a3a', turf: '#3b6b34', gravel: '#998d78' };
const OAK = 40, MAPLE = 10, LIVEOAK = 70, PINE = 80, BIRCH = 50;
const rnd = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const box = (u, v, w, d) => [[u - w / 2, v - d / 2], [u + w / 2, v - d / 2], [u + w / 2, v + d / 2], [u - w / 2, v + d / 2]];
const disc = (u, v, r, n = 28, r2 = r) => Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * TAU) * r, v + Math.sin(i / n * TAU) * r2]);
// a lake shore, or a wandering path: smooth through its marks
export function curve(pts, closed = false, parts = 6) {
  const n = pts.length, out = [], at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < parts; k++) { const t = k / parts; out.push([0, 1].map((m) => 0.5 * (2 * a[m] + (b[m] - p[m]) * t + (2 * p[m] - 5 * a[m] + 4 * b[m] - q[m]) * t * t + (3 * a[m] - p[m] - 3 * b[m] + q[m]) * t ** 3))); } }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
export const within = (ring, u, v) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > v) !== (e > v) && u < (d - a) * (v - b) / (e - b) + a) c = !c; } return c; };
const off = (line, u, v) => { let best = 1e9; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, k = Math.max(0, Math.min(1, ((u - ax) * dx + (v - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(u - ax - dx * k, v - az - dz * k)); } return best; };

// what is planted in Florida where it would be oak, maple or pine further north
const south = (kind, u, v) => { const r = rnd(u, v, 4); return kind === MAPLE ? (r < 0.7 ? 110 : 120) : kind === OAK || kind === LIVEOAK ? (r < 0.5 ? LIVEOAK : 100) : kind === PINE ? (r < 0.55 ? 100 : PINE) : kind; };

class Ground {
  constructor(site, base) { this.site = site; this.w = site.w; this.d = site.d; this.base = base; this.areas = []; this.paths = []; this.trees = []; this.kept = []; }
  // no tree here: something stands on it
  keep(...rings) { this.kept.push(...rings); return this; }
  area(kind, ring) { this.areas.push({ kind, ring }); return this; }
  // a car park with its bays, that much of it full
  lot(u, v, w, d, full = 0.3) { this.areas.push({ kind: 'asphalt', ring: box(u, v, w, d), lot: [u, v, w, d, full] }); return this; }
  path(wide, line, kind = 'concrete') { this.paths.push({ wide, line, kind }); return this; }
  // may a tree stand here?
  free(u, v, r = 1.6) { return Math.abs(u) < this.w / 2 - 2 && Math.abs(v) < this.d / 2 - 2 && !this.kept.some((r) => within(r, u, v)) && !this.areas.some((a) => a.kind !== 'lawn' && a.kind !== 'grass' && within(a.ring, u, v)) && !this.paths.some((p) => off(p.line, u, v) < p.wide / 2 + r); }
  tree(u, v, kind = OAK, size = 1) { if (this.site.palms) kind = south(kind, u, v); this.trees.push([u, v, kind + size]); return this; }
  row(u0, v0, u1, v1, gap, kind = OAK, size = 0.9) { const l = Math.hypot(u1 - u0, v1 - v0), n = Math.round(l / gap); for (let i = 0; i <= n; i++) { const k = n ? i / n : 0; if (v0 === v1 && v0 > 0 && Math.abs(u0 + (u1 - u0) * k) < 5.5) continue; this.tree(u0 + (u1 - u0) * k, v0 + (v1 - v0) * k, kind, size * (0.88 + 0.24 * rnd(i, u0, v0))); } return this; }
  // scattered, thicker where `thick(u, v)` is nearer 1
  scatter(gap, thick, kinds = [OAK, MAPLE], size = [0.8, 1.5]) {
    for (let u = -this.w / 2 + gap / 2, i = 0; u < this.w / 2; u += gap, i++) for (let v = -this.d / 2 + gap / 2, j = 0; v < this.d / 2; v += gap, j++) {
      const x = u + (rnd(i, j, 1) - 0.5) * gap * 0.9, z = v + (rnd(i, j, 2) - 0.5) * gap * 0.9;
      if (rnd(i, j, 3) < thick(x, z) && this.free(x, z, 2.4)) this.tree(x, z, kinds[Math.floor(rnd(i, j, 4) * kinds.length)], size[0] + (size[1] - size[0]) * rnd(i, j, 5));
    }
    return this;
  }
}

const PLANS = {
  stadium(g) {
    const { w, d } = g, side = w / 2 - 152;
    g.area('asphalt', box(-w / 2 + side / 2 + 2, 0, side, d - 16));
    for (const s of [-1, 1]) g.row(150, s * 58, w / 2 - 8, s * 58, 11, MAPLE, 0.75).row(-110, s * (d / 2 - 6), 130, s * (d / 2 - 6), 15, OAK, 0.8);
  },
  bowl(g) {
    const { w, d, site } = g, side = Math.max(0, (w - (site.big || 230)) / 2 - 6);
    g.area('paved', box(0, 0, w - side * 2 - 8, d - 8)); if (side > 20) for (const s of [-1, 1]) g.lot(s * (w / 2 - side / 2 - 3), 0, side - 4, d - 14, 0.26);
    for (const s of [-1, 1]) g.row(-w / 2 + 8, s * (d / 2 - 4), w / 2 - 8, s * (d / 2 - 4), 15, OAK, 0.85);
  },
  gridiron(g) { const { w, d } = g, side = w / 2 - 146; g.area('paved', box(0, 0, 288, d - 6)); for (const s of [-1, 1]) { g.lot(s * (w / 2 - side / 2 - 3), 0, side - 4, d - 14, 0.3); for (const t of [-1, 1]) g.row(s * 140, t * (d / 2 - 14), s * 26, t * (d / 2 - 14), 13, PINE, 1.2); g.row(s * 143, -d / 2 + 26, s * 143, d / 2 - 26, 15, PINE, 1.15); } },
  roofpark(g) { const { w, d, site } = g; if (site.kind === 'tilt') { for (const [u, v] of [[1, 1], [1, -1], [-1, -1]]) g.lot(u * (w / 2 - 34), v * (d / 2 - 34), 60, 58, 0.3); g.keep(disc(0, 0, 128)).scatter(12, (u, v) => (Math.hypot(u, v) > 134 ? 0.6 : 0), [PINE, PINE, LIVEOAK], [0.9, 1.3]); g.row(-w / 2 + 6, d / 2 - 4, w / 2 - 6, d / 2 - 4, 13, PINE, 1.2); } else { g.area('stone', box(-w / 2 + 48, 0, 88, d - 8)); for (let q = 0; q < 5; q++) g.row(-w / 2 + 12, (q - 2) * 34 + 8, -w / 2 + 84, (q - 2) * 34 + 8, 14, PINE, 1.25); } },
  speedway(g) {
    const { w, d } = g, apron = (o) => LINE.map((p) => [p[0] + p[2] * o, p[1] + p[3] * o]), us = Array.from({ length: 23 }, (_, i) => -220 + i * 20);
    g.area('asphalt', apron(0.2)).area('lawn', apron(-13)); g.area('asphalt', [...us.map((u) => [u, front(u) - 22]), ...us.slice().reverse().map((u) => [u, front(u) - 39])]).path(9, curve([[-220, front(-220) - 30], [-262, front(-262) - 22], [-300, 190]]), 'asphalt').path(9, curve([[220, front(220) - 30], [262, front(262) - 22], [300, 190]]), 'asphalt');
    g.area('asphalt', box(-40, 45, 236, 120)).area('water', curve([[-126, -182], [-60, -212], [50, -210], [124, -186], [70, -158], [-40, -154]], true)).path(12, [[-262, d / 2], [-262, 150], [-220, 96], [-150, 96]], 'asphalt').path(8, [[78, 20], [180, -30], [250, -100]], 'asphalt').path(8, [[-158, 0], [-240, -60], [-300, -100]], 'asphalt');
    g.area('paved', box(0, d / 2 - 14, 500, 26)); for (const s of [-1, 1]) { g.area('asphalt', [[s * 300, d / 2 - 4], [s * (w / 2 - 6), d / 2 - 4], [s * (w / 2 - 6), d / 2 - 120], [s * 470, d / 2 - 70], [s * 380, d / 2 - 48], [s * 300, d / 2 - 44]]).row(s * 280, d / 2 - 3, s * (w / 2 - 6), d / 2 - 3, 15, PINE, 1.2).row(s * 84, -140, s * 150, -170, 14, PINE, 1.1); }
  },
  decorow(g) { const { w, d } = g; g.area('concrete', box(0, 0, 14, d - 4)); for (const s of [-1, 1]) g.row(s * (w / 2 - 2.6), -d / 2 + 10, s * (w / 2 - 2.6), d / 2 - 10, 14, PINE, 1.1); },
  resort(g) {
    const { w, d, site } = g, small = d < 200, back = -d / 2; g.area('sand', box(0, back + 13, w - 4, 24)).area('stone', box(0, back + (small ? 52 : 80), w - 40, small ? 50 : 104)); g.path(9, curve([[-w / 2 + 40, d / 2], [-w * 0.2, d / 2 - 20], [0, d / 2 - (small ? 34 : 34)], [w * 0.2, d / 2 - 20], [w / 2 - 40, d / 2]]), 'asphalt'); if (!small) for (const s of [-1, 1]) g.lot(s * (w / 2 - 34), d / 2 - 46, 58, 80, 0.4);
    const v = { curve: d / 2 - (small ? 62 : 78), towers: small ? -8 : -20, pink: -4 }[site.kind] ?? 0; g.keep(box(0, v, w - 90, 70), box(0, d / 2 - 30, 60, 60), box(0, back + (small ? 40 : 62), w * 0.7, 46)); g.scatter(10, (u, z) => (z < back + 26 ? 0.12 : 0.42), [PINE, PINE, OAK, PINE], [0.8, 1.5]).row(-w / 2 + 6, d / 2 - 4, -44, d / 2 - 4, 11, PINE, 1.4).row(44, d / 2 - 4, w / 2 - 6, d / 2 - 4, 11, PINE, 1.4);
  },
  cruise(g) { const { w, d } = g, Q = -d / 2 + 62; g.area('water', box(0, -d / 2 + 31, w - 2, 62)).area('concrete', box(0, Q + 17, w - 4, 34)).area('asphalt', box(0, Q + 86, w - 8, 14)).path(12, [[-90, d / 2], [-90, Q + 86]], 'asphalt').path(12, [[90, d / 2], [90, Q + 86]], 'asphalt'); g.lot(-w / 2 + 58, (Q + 96 + d / 2) / 2, 100, d / 2 - Q - 104, 0.5); g.area('paved', box(0, (Q + 94 + d / 2) / 2, 150, d / 2 - Q - 98)); g.row(-70, d / 2 - 14, 70, d / 2 - 14, 12, PINE, 1.35).row(-70, Q + 100, 70, Q + 100, 12, PINE, 1.35).row(-w / 2 + 8, d / 2 - 3, -110, d / 2 - 3, 12, PINE, 1.2).row(110, d / 2 - 3, w / 2 - 8, d / 2 - 3, 12, PINE, 1.2); },
  starfort(g) {
    const { w, d, site } = g, old = site.kind !== 'brick', half = old ? 32 : 46, deep = old ? 30 : 40, Z = old ? -14 : -16, e = old ? 22 : 13, o = old ? 13 : 12, spike = (q) => { const a = half + q * 0.75, b = deep + q * 0.75, x = half + e + q, y = deep + e + q; return [[a - 3, b], [x, y], [a, b - 3], [a, -b + 3], [x, -y], [a - 3, -b], [-a + 3, -b], [-x, -y], [-a, -b + 3], [-a, b - 3], [-x, y], [-a + 3, b]].map(([u, v]) => [u, v + Z]); };
    g.area(old ? 'lawn' : 'water', spike(o)); g.area(old ? 'gravel' : 'lawn', box(0, Z, old ? 34 : 60, old ? 32 : 40)); g.path(4, [[0, d / 2], [0, Z + deep + o]], 'paved').path(2.6, curve([[0, d / 2 - 14], [w * 0.3, d / 2 - 20], [w / 2 - 12, 0], [w * 0.34, -d / 2 + 10], [0, -d / 2 + 7], [-w * 0.34, -d / 2 + 10], [-w / 2 + 12, 0], [-w * 0.3, d / 2 - 20], [0, d / 2 - 14]]), 'gravel');
    g.keep(box(0, Z, half * 2 + e * 2 + o * 2 + 6, deep * 2 + e * 2 + o * 2 + 6)).scatter(12, (u, v) => (v > d * 0.25 || Math.abs(u) > w * 0.38 ? 0.3 : 0), [PINE, OAK, PINE], [0.8, 1.3]);
  },
  tallcapitol(g) { const { w, d } = g; g.area('paved', box(0, 0, w - 16, 14)); g.path(8, [[0, d / 2], [0, 40]], 'paved').path(3, [[-w / 2 + 6, d / 2 - 12], [w / 2 - 6, d / 2 - 12]], 'paved'); g.keep(box(0, 26, 84, 44), box(0, -d / 2 + 66, 154, 56)); g.lot(0, -d / 2 + 22, w - 30, 34, 0.7); for (const s of [-1, 1]) g.row(s * (w / 2 - 6), 0, s * (w / 2 - 6), d / 2 - 6, 13, OAK, 1.2); g.scatter(11, (u, v) => (v > 48 ? 0.34 : 0), [OAK, PINE, PINE], [0.9, 1.4]); },
  bubble(g) { const { w, d } = g; g.area('paved', box(0, d / 2 - 25, 26, 50)).area('gravel', box(-w / 2 + 28, d / 2 - 38, 27, 27)); g.path(3, curve([[0, d / 2 - 10], [w * 0.28, d / 2 - 16], [w / 2 - 12, 0], [w * 0.3, -d / 2 + 14]]), 'gravel'); g.lot(0, -d / 2 + 24, w - 24, 38, 0.6); g.keep(box(0, -4, 74, 66), box(-w / 2 + 28, d / 2 - 38, 28, 28)); g.scatter(12, () => 0.3, [PINE, PINE, OAK], [0.9, 1.4]); },
  alcazar(g) {
    const { w, d, site } = g; if (site.kind === 'ponce') { g.area('paved', box(0, 24, 46, 46)).area('lawn', box(-13, 34, 14, 18)).area('lawn', box(13, 34, 14, 18)).area('lawn', box(-13, 12, 14, 14)).area('lawn', box(13, 12, 14, 14)).area('paved', disc(0, 22, 9)); g.path(6, [[0, d / 2], [0, 44]], 'paved').path(3, curve([[-w / 2 + 6, d / 2 - 14], [-20, d / 2 - 12], [0, d / 2 - 18], [20, d / 2 - 12], [w / 2 - 6, d / 2 - 14]]), 'paved'); g.keep(box(0, 16, 86, 72), box(0, -11, 104, 34)); g.lot(0, -d / 2 + 24, w - 30, 36, 0.6).scatter(10, () => 0.36, [PINE, PINE, LIVEOAK, PINE], [0.8, 1.3]); return; }
    g.path(6, [[0, d / 2], [0, 8]], 'paved').path(4, [[-w / 2 + 14, 24], [w / 2 - 14, 24]], 'paved').path(6, curve([[-w / 2 + 14, d / 2], [-w / 2 + 14, 24]]), 'gravel'); g.lot(0, -d / 2 + 22, w - 40, 34, 0.6); g.keep(box(0, -8, 312, 50)); for (const s of [-1, 1]) g.row(s * 9, 32, s * 9, d / 2 - 8, 9, PINE, 1.3); g.scatter(13, (u, v) => (v > 28 ? 0.45 : 0), [LIVEOAK, PINE, LIVEOAK, PINE], [0.8, 1.2]);
  },
  diamond(g) { const { w, d } = g; g.area('paved', box(0, d / 2 - 28, Math.min(w - 8, 150), 52)); if (w > 300) { g.lot(w / 2 - 50, 4, 74, d - 34, 0.3).path(7, [[60, d / 2 - 10], [w / 2 - 50, d / 2 - 10]], 'asphalt'); g.keep(disc(0, d / 2 - 100, 118), box(0, d / 2 - 40, 190, 76)); g.scatter(12, () => 0.62, [OAK, PINE, MAPLE, OAK], [0.85, 1.6]); } g.row(-w / 2 + 6, -d / 2 + 6, -w / 2 + 6, d / 2 - 8, 13, OAK, 0.9).row(w / 2 - 6, -d / 2 + 6, w / 2 - 6, d / 2 - 8, 13, OAK, 0.9).row(-w / 2 + 16, -d / 2 + 5, w / 2 - 16, -d / 2 + 5, 13, PINE, 1).row(-w / 2 + 10, d / 2 - 3.5, w / 2 - 10, d / 2 - 3.5, 13, MAPLE, 0.75); },
  cityhall(g) {
    const { w, d, site } = g, half = { dome: 17, clock: 17, temple: 19, slab: 32, twin: 46, modern: 30 }[site.kind] || 20;
    if (d < 74) { g.area('stone', box(0, 0, w - 4, d - 4)); g.row(-w / 2 + 6, d / 2 - 5, w / 2 - 6, d / 2 - 5, 11, OAK, 0.7); return; }
    g.area('stone', box(0, d / 4 + 6, 22, d / 2 - 12)); g.path(3, [[-w / 2, d / 2 - 14], [w / 2, d / 2 - 14]]); for (const s of [-1, 1]) g.path(2.6, [[s * (half + 6), -d / 2], [s * (half + 6), d / 2 - 14]]);
    g.keep(box(0, 0, half * 2 + 8, 40)); g.scatter(15, () => 0.45, [OAK, OAK, MAPLE], [0.8, 1.45]);
  },
  coliseum(g) { const { w, d } = g; for (const s of [-1, 1]) g.area('lawn', box(s * (w / 4 + 8), d / 2 - 15, w / 2 - 34, 20)).row(s * 20, d / 2 - 15, s * (w / 2 - 14), d / 2 - 15, 10, OAK, 0.8); g.area('asphalt', box(0, -d / 2 + 14, w - 16, 20)); for (const s of [-1, 1]) g.row(s * (w / 2 - 6), -d / 2 + 30, s * (w / 2 - 6), d / 2 - 12, 12, OAK, 0.85); g.row(-w / 2 + 12, d / 2 - 4, w / 2 - 12, d / 2 - 4, 13, MAPLE, 0.75); },
  airstrip(g) {
    const { w, d, site } = g, F = strip(site), A = F.apron; for (const v of F.runways) { g.area('runway', box(0, v, F.long, 46)); for (const u of [-0.5, -0.18, 0.18, 0.5]) g.path(22, [[u * (F.long - 30), v], [u * (F.long - 30), F.taxi]], 'apron'); }
    g.area('apron', box(0, F.taxi, F.long, 22)); g.area('apron', box((A.u0 + A.u1) / 2, (A.v0 + A.v1) / 2, A.u1 - A.u0, A.v1 - A.v0)); if (site.base) g.area('asphalt', box(0, A.v1 + 42, F.long * 0.86, 84)); else g.path(12, [[-w / 2, d / 2 - 14], [w / 2, d / 2 - 14]], 'asphalt').path(12, [[F.house, d / 2 - 14], [F.house, A.v1 + 56]], 'asphalt').keep(box(F.house, A.v1 + 88, 190, 110));
    g.keep(box(0, (d / 2 + A.v1) / 2 - 6, site.base ? 460 : 40, d / 2 - A.v1)); g.scatter(26, (u, v) => (v > A.v1 + 50 ? 0.5 : 0), [PINE, OAK, PINE], [0.9, 1.5]);
  },
  college(g) {
    const { w, d, site } = g, { halls, lawn } = quad(site); g.path(4.4, [[0, -lawn[1]], [0, d / 2]], 'paved').path(3.6, [[-w / 2, 0], [w / 2, 0]], 'paved').area('paved', disc(0, 0, 8));
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.path(2.8, [[0, 0], [s * lawn[0], t * lawn[1] * 0.92]]); for (const s of [-1, 1]) g.path(3, [[s * lawn[0], -d / 2 + 6], [s * lawn[0], d / 2]]); g.path(3, [[-w / 2, d / 2 - 12], [w / 2, d / 2 - 12]]);
    g.keep(...halls.map((h) => { const q = Math.abs(Math.sin(h.yaw)) > 0.5; return box(h.u, h.v, (q ? h.d : h.w) + 13, (q ? h.w : h.d) + 13); }), box(0, d / 2 - 5, 60, 12)); g.scatter(16, () => 0.5, site.palms ? [PINE, LIVEOAK, OAK] : [OAK, OAK, MAPLE, PINE], [0.85, 1.6]);
  },
  mansion(g) {
    const { w, d } = g; g.path(3.4, [[0, 4], [0, d / 2]], 'paved').path(2.2, curve([[0, d / 2 - 12], [w / 4, d / 2 - 14], [w / 2 - 8, 0], [w / 4, -d / 2 + 8], [-w / 4, -d / 2 + 8], [-w / 2 + 8, 0], [-w / 4, d / 2 - 14], [0, d / 2 - 12]]), 'gravel');
    g.keep(box(0, 2, 34, 34), box(-20, -8, 12, 10)); g.scatter(12, () => 0.62, [LIVEOAK, OAK, OAK, MAPLE], [0.8, 1.6]);
  },
  museum(g) {
    const { w, d, site } = g; if (site.kind === 'air') { g.area('concrete', box(0, 42, w - 20, 66)).path(8, [[0, 60], [0, d / 2]], 'asphalt'); for (let i = 0; i < 6; i++) g.area('concrete', box(-w / 2 + 40 + i * (w - 70) / 6, -d / 2 + 60, 34, 92)); g.row(-w / 2 + 8, d / 2 - 6, w / 2 - 8, d / 2 - 6, 15, PINE, 1); return; }
    const m = Math.min(0, 36 - d / 2); g.area('stone', box(0, (m + 14 + d / 2) / 2, 16, d / 2 - m - 14)).path(3, [[-w / 2, d / 2 - 12], [w / 2, d / 2 - 12]]); g.keep(box(site.kind === 'river' ? -10 : 0, m, 88, 46), box(33, m, 40, 46)); g.scatter(14, () => 0.5, [OAK, MAPLE, OAK], [0.8, 1.4]);
  },
  depot(g) {
    const { w, d, site } = g; if (site.kind === 'roundhouse') { g.area('gravel', disc(6, -8, 32)).area('paved', box(6, d / 2 - 16, 22, 32)); g.keep(disc(6, -8, 58), box(-50, 5, 30, 66), box(52, 40, 40, 20)); g.scatter(13, () => 0.6, [OAK, LIVEOAK], [0.8, 1.4]); return; }
    if (site.kind === 'terminal') { const v = d / 2 - 22; g.area('stone', box(0, d / 2 - 10, w - 10, 18)).area('gravel', box(0, (v - 24 - d / 2) / 2, 60, v - 24 + d / 2)); g.keep(box(0, v - 12, 116, 28)); for (const s of [-1, 1]) g.area('asphalt', box(s * (w / 4 + 16), -12, w / 2 - 44, d - 78)); g.row(-w / 2 + 8, d / 2 - 4, w / 2 - 8, d / 2 - 4, 13, MAPLE, 0.75); return; }
    g.area('gravel', box(0, -17.5, w - 6, 13)).area('paved', box(0, d / 4 + 4, 30, d / 2 - 10)); g.keep(box(0, 2, 48, 22)); g.scatter(12, () => 0.55, [OAK, MAPLE, PINE], [0.8, 1.35]);
  },
  meeting(g) {
    const { w, d, site } = g, dep = { glass: 47, iron: 22, brick: 23 }[site.kind || 'brick'], front = Math.min(0, 7 - d / 2 + dep) + dep; g.area('stone', box(0, (front + d / 2) / 2, w - 24, d / 2 - front - 4)); if (d / 2 - front > 42) for (const s of [-1, 1]) g.lot(s * w / 4 + s * 6, (front + d / 2) / 2 + 10, w / 2 - 34, d / 2 - front - 40, 0.3);
    for (const s of [-1, 1]) g.row(s * 16, d / 2 - 4, s * (w / 2 - 10), d / 2 - 4, 12, OAK, 0.8).row(s * (w / 2 - 6), -d / 2 + 10, s * (w / 2 - 6), d / 2 - 14, 14, OAK, 0.9);
  },
  court(g) { const { w, d } = g; g.row(-w / 2 + 6, d / 2 - 4, w / 2 - 6, d / 2 - 4, 16, OAK, 0.85).row(-w / 2 + 6, -d / 2 + 5, w / 2 - 6, -d / 2 + 5, 16, PINE, 1); for (const s of [-1, 1]) g.row(s * (w / 2 - 5), -d / 2 + 20, s * (w / 2 - 5), d / 2 - 20, 16, OAK, 0.9); },
  port(g) { const { w, d } = g; g.area('water', box(0, -d / 2 + 31, w - 2, 62)).area('concrete', box(0, -d / 2 + 82, w - 2, 40)).area('asphalt', box(0, (d / 2 - 11 + 102 - d / 2) / 2 + 0, w - 10, d - 113)); g.row(-w / 2 + 8, d / 2 - 3, -40, d / 2 - 3, 13, PINE, 1).row(48, d / 2 - 3, w / 2 - 8, d / 2 - 3, 13, PINE, 1); },
  golf(g) {
    const { w, d, site } = g, P = links(site); for (const h of P.holes) { g.path(30, h.way, 'lawn'); g.area('lawn', disc(...h.way[0], 15)); g.area('lawn', disc(h.green[0], h.green[1], h.green[2] + 5)); g.area('turf', disc(h.green[0], h.green[1], h.green[2], 26, h.green[2] * 0.78)); g.area('lawn', box(h.tee[0], h.tee[1], 9, 7)); for (const [u, v, r] of h.sand) g.keep(disc(u, v, r + 2)); g.keep(disc(h.green[0], h.green[1], h.green[2] + 9)); } g.area('water', P.pond); g.path(5, P.creek, 'water');
    const [u, v] = P.house; g.path(6, [[u, d / 2], [u, v + 32]], 'asphalt').path(5, curve([[u, v + 32], [u - 9, v + 24], [u, v + 15], [u + 9, v + 24], [u, v + 32]]), 'asphalt'); g.keep(box(u, v - 4, 90, 46), box(P.board[0], P.board[1], 22, 14)); for (const s of [-1, 1]) g.row(u + s * 8, v + 40, u + s * 8, d / 2 - 10, 9, LIVEOAK, 0.8); g.scatter(13, (x, z) => (Math.abs(x - u) < 12 && z > v ? 0 : 0.72), [PINE, PINE, OAK, LIVEOAK], [0.9, 1.7]);
  },
  fort(g) {
    const { w, d } = g; g.area('lawn', box(-w * 0.2, d * 0.06, w * 0.46, d * 0.42)).path(9, [[0, d / 2], [w * 0.08, d * 0.3], [w * 0.08, -d / 2 + 60]], 'asphalt').path(8, [[-w / 2 + 6, -d * 0.2], [w / 2 - 6, -d * 0.2]], 'asphalt').path(3, [[-w * 0.44, d * 0.3], [w * 0.4, d * 0.3]]); g.area('stone', box(w * 0.3, d * 0.27, 18, d * 0.42)); g.area('sand', box(-w * 0.24, -d / 2 + 42, w * 0.44, 74));
    g.keep(box(-w * 0.2, d * 0.06, w * 0.48, d * 0.44), box(w * 0.3, 4, 96, 56), box(0, -d / 2 + 44, w - 20, 84), box(0, d / 2 - 14, 60, 30)); g.scatter(15, () => 0.55, [PINE, PINE, OAK], [0.9, 1.6]);
  },
  funpark(g) {
    const { w, d } = g; g.area('paved', disc(0, d * 0.12, 20)).path(9, [[0, d / 2], [0, d * 0.12]], 'paved').path(7, curve([[0, d * 0.12], [w * 0.2, d * 0.16], [w * 0.3, -d * 0.02], [w * 0.12, -d * 0.12], [-w * 0.12, -d * 0.12], [-w * 0.3, -d * 0.02], [-w * 0.2, d * 0.16], [0, d * 0.12]]), 'paved').area('asphalt', box(-w / 2 + 40, d / 2 - 38, 68, 64)).area('water', curve([[-w * 0.19, d * 0.24], [-w * 0.12, d * 0.3], [-w * 0.17, d * 0.41], [-w * 0.27, d * 0.38], [-w * 0.28, d * 0.28]], true));
    g.keep(box(0, -d * 0.32, w * 0.92, d * 0.32), box(-w * 0.34, 0, 50, 54), box(w * 0.4, 0, 40, 60), box(0, d / 2 - 12, 60, 26), box(0, 0, w * 0.3, d * 0.16)); g.scatter(12, () => 0.55, [PINE, OAK, LIVEOAK, PINE], [0.8, 1.4]);
  },
  lighthouse(g) { const { w, d, site } = g, r = (site.high || 30) * 0.12 + 3; g.area('paved', disc(0, 0, r)).path(3, [[0, r - 1], [0, d / 2]], 'paved').path(2, curve([[0, d * 0.32], [-w * 0.18, d * 0.2], [-w / 2 + Math.max(12, w * 0.2), d * 0.1]]), 'gravel'); g.keep(disc(0, 0, r + 3), box(-w / 2 + Math.max(12, w * 0.2), -d * 0.08, 18, 18)).scatter(9, (u, v) => (Math.abs(u) > w * 0.3 || v < -d * 0.25 ? 0.5 : 0.08), [OAK, MAPLE], [0.7, 1.1]); },
spaceport(g) {
    const { w, d } = g, way = -190; for (const s of [-1, 1]) g.path(13, [[-290, way + s * 14], [230, way + s * 14]], 'gravel'); g.area('concrete', box(-250, -170, 90, 200)).area('asphalt', box(-372, 60, 170, 56)).area('asphalt', box(-196, -42, 130, 40));
    g.path(9, [[-w / 2, 146], [-20, 146], [250, 110], [330, 40], [520, 20], [560, -60], [530, -190]], 'asphalt').path(8, [[-372, 90], [-372, 146]], 'asphalt').path(8, [[-196, -40], [-196, 146]], 'asphalt').path(12, [[0, d / 2], [0, d / 2 - 20]], 'asphalt').path(8, [[-485, 146], [-485, 250]], 'asphalt');
    g.lot(-400, 300, 330, 118, 0.4).lot(400, 300, 330, 118, 0.4).path(8, [[-240, d / 2 - 12], [240, d / 2 - 12]], 'asphalt'); g.area('paved', box(0, 302, 150, 74)).area('paved', box(-180, 226, 190, 62)).area('paved', box(-184, 170, 130, 34)).path(9, [[-90, 230], [0, 280], [90, 262], [170, 252]], 'paved').area('paved', box(152, 254, 130, 56)).path(6, [[90, 262], [108, 120], [196, 52]], 'paved').area('concrete', box(204, 26, 60, 60)); g.area('water', curve([[-150, -120], [-60, -140], [60, -130], [130, -100], [110, -40], [0, -30], [-110, -44]], true));
    g.keep(box(-372, -110, 200, 330), box(-190, -70, 150, 120), box(420, -190, 270, 260), box(0, way, 560, 70), box(-160, 210, 230, 110), box(170, 200, 130, 130), box(210, 30, 110, 90), box(0, 300, 170, 110)); g.scatter(17, (u, v) => (v > 90 ? 0.42 : v < -330 ? 0.7 : 0.14), [PINE, PINE, OAK, LIVEOAK], [0.7, 1.3]);
  },
  monument(g) { const { w, d, site } = g;
    if (site.kind === 'carillon') { g.area('paved', disc(0, 0, 12.6)).area('water', disc(0, 0, 19)).area('paved', disc(0, 0, 13.4)).area('paved', box(0, 0, 4, 42)).path(3, disc(0, 0, 24, 40).concat([[24, 0]]), 'paved').path(4, [[0, 20], [0, d / 2]], 'paved').path(2.2, curve([[24, 0], [w * 0.36, -d * 0.12], [w * 0.3, -d * 0.36], [0, -d * 0.4], [-w * 0.33, -d * 0.3], [-w * 0.38, d * 0.1], [0, d * 0.34]]), 'gravel'); g.keep(disc(0, 0, 28)).scatter(9, (u, v) => (Math.abs(u) < 14 && v > 0 ? 0 : 0.8), [LIVEOAK, OAK, LIVEOAK, PINE], [0.8, 1.6]); return; }
    if (site.kind === 'spiral') { g.area('concrete', disc(0, 0, 17)).path(5, [[0, 15], [0, d / 2]], 'asphalt'); return; }
    if (site.kind === 'beachball') { g.area('sand', box(0, 0, w - 4, d - 4)).area('paved', disc(0, 0, 9)).path(3, [[-w / 2, d / 2 - 10], [w / 2, d / 2 - 10]], 'concrete'); return; }
    if (site.kind === 'buoy') { g.area('paved', box(0, 0, w - 4, d - 4)); return; } g.area('paved', disc(0, 0, 13)).path(3.4, [[0, 8], [0, d / 2]], 'paved').path(2.6, curve([[13, 0], [w / 2 - 12, d / 4], [w / 4, d / 2 - 8], [0, d / 2 - 6]]), 'gravel').path(2.6, curve([[-13, 0], [-w / 2 + 12, d / 4], [-w / 4, d / 2 - 8], [0, d / 2 - 6]]), 'gravel'); g.keep(disc(0, 0, 15)); g.scatter(11, () => 0.6, [OAK, OAK, MAPLE], [0.8, 1.5]); },
  oldtower(g) { const { w, d } = g; g.row(-w / 2 + 5, d / 2 - 3, w / 2 - 5, d / 2 - 3, 9, MAPLE, 0.7); },
  green(g) {
    const { w, d, site } = g, kind = site.kind || 'river', trees = (gap, size = [0.8, 1.5], thick = 0.5) => g.scatter(gap, () => thick, [OAK, LIVEOAK, MAPLE, OAK], size);
    if (kind === 'tree') { g.area('lawn', disc(0, 0, 14)); g.path(2.4, [[0, 8], [0, d / 2]], 'paved'); g.tree(0, 0, OAK, 1.9); g.keep(disc(0, 0, 16)); g.scatter(11, () => 0.5, [OAK, MAPLE], [0.7, 1.1]); return; }
    g.path(4, [[0, d / 2], [0, d * 0.26]], 'paved');
    if (kind === 'river') { const su = site.stage ?? -w * 0.22, A = Math.min(-8, -d / 2 + 42); g.path(4, [[-w / 2 + 4, -d / 2 + 11], [w / 2 - 4, -d / 2 + 11]], 'paved').path(3.4, curve([[-w / 2 + 6, d * 0.3], [-w * 0.1, d * 0.27], [w * 0.08, 10], [w * 0.2, d * 0.2], [w / 2 - 6, d * 0.24]]), 'paved').path(3, [[w * 0.08, 0], [w * 0.08, -d / 2 + 11]], 'paved'); g.keep(box(su, A + 12, 80, 62), disc(w * 0.3, d * 0.16, 14), disc(w * 0.08, 2, 9), box(w * 0.32, -d * 0.24, 24, 13), box(w * 0.1, -d * 0.3, 18, 12)); trees(13); return; }
    if (kind === 'mounds') { g.path(3, curve([[0, d * 0.26], [-w * 0.08, d * 0.2], [-w * 0.2, d * 0.22]]), 'gravel').path(2.6, curve([[0, d * 0.26], [w * 0.08, d * 0.24], [w * 0.2, d * 0.2], [w * 0.28, 0], [w * 0.18, -d * 0.12]]), 'gravel'); g.keep(box(-w * 0.2, -d * 0.12, 98, 90), box(w * 0.18, -d * 0.28, 40, 38), box(-w * 0.38, d * 0.28, 28, 28), box(w * 0.36, -d * 0.02, 32, 28), disc(w * 0.08, d * 0.16, 15), box(w * 0.24, d * 0.3, 48, 20)); g.scatter(17, (u, v) => (Math.hypot(u / w, v / d) > 0.38 ? 0.8 : 0.1), [OAK, PINE, OAK], [0.9, 1.6]); return; }
    if (kind === 'garden') { g.path(4, [[0, d * 0.26], [0, -d * 0.24 + 10]], 'paved').path(3, [[-w * 0.34, d * 0.14], [w * 0.34, d * 0.14]], 'paved').path(2.4, curve([[w * 0.34, d * 0.14], [w * 0.42, 0], [w * 0.34, -d * 0.36], [0, -d * 0.44], [-w * 0.34, -d * 0.36], [-w * 0.42, 0], [-w * 0.34, d * 0.14]]), 'gravel'); g.keep(box(0, -d * 0.24, 70, 26), box(0, d * 0.14, 64, 36)); trees(12, [0.8, 1.6], 0.62); return; }
    if (kind === 'plaza') { g.area('lawn', box(0, 0, w - 10, d - 10)); g.path(3, [[-w / 2 + 4, 0], [w / 2 - 4, 0]], 'paved'); g.keep(disc(0, 0, 27)); trees(12, [0.7, 1.2], 0.6); return; }
    if (kind === 'springs') { g.path(3, curve([[0, d * 0.26], [w * 0.3, d * 0.2], [w * 0.42, -d * 0.08], [w * 0.2, -d * 0.42], [-w * 0.2, -d * 0.42], [-w * 0.42, -d * 0.08], [-w * 0.3, d * 0.2], [0, d * 0.26]]), 'gravel'); g.keep(disc(0, -d * 0.08, 60, 28, 44), box(w * 0.34, d * 0.3, 18, 12), box(-w * 0.33, d * 0.3, 28, 17)); g.scatter(12, () => 0.62, [LIVEOAK, PINE, OAK], [0.9, 1.6]); return; }
    if (kind === 'rowing') { g.area('stone', box(-w * 0.04, -d / 2 + 40, w * 0.66, 26)).area('asphalt', box(w * 0.3, d * 0.3, w * 0.3, d * 0.28)).path(4, [[-w / 2 + 5, -d / 2 + 6], [w / 2 - 5, -d / 2 + 6]], 'paved'); g.keep(box(-w * 0.16, -d / 2 + 26, 82, 40), box(w * 0.16, -d / 2 + 28, 24, 20), box(w * 0.33, -d / 2 + 58, 40, 52), box(-w * 0.2, d * 0.18, w * 0.4, 24)); g.scatter(15, () => 0.5, [PINE, OAK, PINE], [0.9, 1.5]); return; }
    g.area('concrete', box(0, -d / 2 + 20, w - 8, 12)).area('water', box(0, -d / 2 + 7, w - 4, 14)).path(4, [[-w / 2 + 5, d * 0.24], [w / 2 - 5, d * 0.24]], 'paved').path(3, [[0, d * 0.24], [0, -d / 2 + 26]], 'paved'); g.keep(box(0, d * 0.02, 40, 16), disc(w * 0.32, d * 0.1, 14), box(-w * 0.3, d * 0.1, 66, 44)); g.scatter(12, () => 0.4, [LIVEOAK, PINE, LIVEOAK], [0.8, 1.3]);
  },
  ballpark(g) { const { w, d } = g; g.area('asphalt', box(w / 2 - 62, 0, 116, d - 14)); g.row(-w / 2 + 8, -d / 2 + 8, -w / 2 + 8, d / 2 - 8, 14, OAK, 0.85).row(-w / 2 + 22, d / 2 - 6, 90, d / 2 - 6, 14, MAPLE, 0.8); },
  arena(g) { const { w, d } = g; for (const s of [-1, 1]) g.row(s * (w / 2 - 6), -d / 2 + 10, s * (w / 2 - 6), d / 2 - 10, 13, MAPLE, 0.75); },
  capitol(g) {
    const { w, d } = g;
    g.area('stone', box(0, 0, 110, 72));
    g.path(9, [[-w / 2, 0], [-52, 0]], 'stone').path(9, [[52, 0], [w / 2, 0]], 'stone').path(6, [[0, -d / 2], [0, -34]], 'stone').path(6, [[0, 34], [0, d / 2]], 'stone');
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.path(3, curve([[s * w / 2, t * d / 2], [s * (w / 2 - 22), t * 48], [s * 58, t * 20]]));
    g.scatter(17, (u, v) => (Math.abs(u) < 64 && Math.abs(v) < 44 ? 0 : Math.abs(v) < 16 ? 0.1 : 0.62), [OAK, OAK, MAPLE], [0.95, 1.55]);
  },
  campus(g) {
    const { w, d } = g;
    // walks from corner to corner, meeting under the tower
    g.area('paved', disc(0, 0, 26)).area('paved', box(0, d / 2 - 46, 150, 70));
    g.path(5, [[0, -d / 2], [0, d / 2]], 'paved').path(5, [[-w / 2, 0], [w / 2, 0]], 'paved');
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.path(3.4, [[0, 0], [s * 150, t * 110], [s * w / 2, t * 150]]).path(3, [[s * 150, t * 110], [s * 160, t * d / 2]]);
    g.keep(...HALLS.map(([, u, v, a, b]) => box(u, v, a + 9, b + 9))); g.scatter(19, () => 0.5, [OAK, OAK, MAPLE, PINE], [0.8, 1.5]);
  },
  aquarium(g) { const { w, d } = g; g.area('lawn', box(-w / 2 + 26, d / 2 - 22, 44, 34)).area('lawn', box(w / 2 - 26, d / 2 - 22, 44, 34)); g.row(-w / 2 + 8, d / 2 - 8, w / 2 - 8, d / 2 - 8, 12, MAPLE, 0.8); for (const s of [-1, 1]) g.row(s * (w / 2 - 36), d / 2 - 30, s * (w / 2 - 12), d / 2 - 30, 12, OAK, 0.8); },
  gallery(g) { const { w, d } = g; g.area('stone', box(8, 6, 150, 120)); g.path(5, [[-w / 2, 40], [-60, 40]], 'stone'); g.scatter(15, (u, v) => (Math.abs(u - 8) < 82 && Math.abs(v - 6) < 68 ? 0 : 0.7), [OAK, MAPLE], [0.8, 1.35]); },
  hall(g) { const { w, d } = g; g.row(-w / 2 + 10, d / 2 - 7, w / 2 - 10, d / 2 - 7, 14, OAK, 0.85); },
  tower(g) {
    const { w, d } = g;
    if (g.site.kind === 'crowns') { g.area('water', curve([[-120, 48], [-60, 66], [10, 58], [80, 70], [128, 52], [90, 34], [20, 40], [-70, 30]], true)); g.area('asphalt', box(0, -d / 2 + 24, w - 30, 40)).area('stone', box(-70, -8, 74, 60)).area('stone', box(70, -8, 74, 60)); g.keep(box(-150, -8, 74, 72), box(150, -8, 74, 72)); g.path(5, [[-w / 2, 12], [w / 2, 12]]).scatter(18, () => 0.55, [OAK, PINE, MAPLE], [0.8, 1.5]); return; }
    for (const s of [-1, 1]) g.area('lawn', box(s * (w / 2 - 26), 0, 40, d - 20)).row(s * (w / 2 - 38), -d / 2 + 14, s * (w / 2 - 38), d / 2 - 14, 11, MAPLE, 0.8).row(s * (w / 2 - 14), -d / 2 + 14, s * (w / 2 - 14), d / 2 - 14, 11, OAK, 0.85);
  },
  station(g) { const { w, d } = g; for (const s of [-1, 1]) g.row(s * (w / 2 - 8), -d / 2 + 8, s * (w / 2 - 8), d / 2 - 8, 11, MAPLE, 0.7); },
  mall(g) { const { w, d } = g; g.row(-w / 2 + 6, -d / 2 + 6, w / 2 - 6, -d / 2 + 6, 16, OAK, 0.9).row(-w / 2 + 6, d / 2 - 6, w / 2 - 6, d / 2 - 6, 16, OAK, 0.9); for (const s of [-1, 1]) g.row(s * (w / 2 - 6), -d / 2 + 20, s * (w / 2 - 6), d / 2 - 20, 16, OAK, 0.9); },
  wheel(g) { const { w, d } = g; for (const s of [-1, 1]) g.area('lawn', box(s * (w / 2 - 22), 0, 34, d - 18)).row(s * (w / 2 - 12), -d / 2 + 14, s * (w / 2 - 12), d / 2 - 14, 10, MAPLE, 0.75).row(s * (w / 2 - 32), -d / 2 + 14, s * (w / 2 - 32), d / 2 - 14, 12, OAK, 0.8); },
  theatre(g) { const { w } = g; g.area('asphalt', box(w / 2 - 24, 0, 42, g.d - 12)); g.row(-w / 2 + 8, g.d / 2 - 5, w / 2 - 50, g.d / 2 - 5, 12, OAK, 0.75); },
  airport(g) {
    const { w, d } = g, y = airfield(g.site);
    for (const r of y.runways) { g.area('runway', box(0, r.v, y.long, 60)); g.area('apron', box(0, r.taxi, y.long, 28)); for (let k = 0; k <= 6; k++) g.path(26, [[(k / 6 - 0.5) * (y.long - 40), r.v + Math.sign(r.taxi - r.v) * 29.5], [(k / 6 - 0.5) * (y.long - 40), r.taxi]], 'apron'); }
    // from the outer runway's taxiway over to the inner runway, at both ends
    for (const [a, b] of [[0, 1], [3, 2]]) for (const s of [-1, 1]) if (y.runways[a] && y.runways[b]) g.path(30, [[s * (y.long / 2 - 20), y.runways[a].taxi], [s * (y.long / 2 - 20), y.runways[b].v + Math.sign(y.runways[a].taxi - y.runways[b].v) * 29.5]], 'apron');
    g.area('apron', box(y.apron.u, 0, y.apron.w, y.apron.d));
    g.area('asphalt', box(-w / 2 + 120, 0, 220, y.apron.d - 60));
    for (const s of [-1, 1]) for (const r of [0, 1]) g.path(26, [[y.apron.u + s * (y.apron.w / 2 - 20), (r ? 1 : -1) * y.apron.d / 2], [y.apron.u + s * (y.apron.w / 2 - 20), (r ? 1 : -1) * (Math.abs(y.runways[r ? 2 : 1].v))]], 'apron');
    void d;
  },
  park(g) {
    const { w, d, site } = g;
    if (site.kind === 'games') {
      // a plaza with the fountain at its south end, a great lawn, walks of brick
      g.area('paved', box(0, d / 2 - 46, w, 92)).area('stone', disc(-34, d / 2 - 46, 27, 40)).area('water', box(56, d / 2 - 30, 46, 14));
      g.path(8, [[-w / 2, d / 2 - 96], [w / 2, d / 2 - 96]], 'paved').path(6, [[-w / 2 + 14, -d / 2], [-w / 2 + 14, d / 2 - 90]], 'paved').path(6, [[w / 2 - 14, -d / 2], [w / 2 - 14, d / 2 - 90]], 'paved').path(5, [[-w / 2, -d / 2 + 16], [w / 2, -d / 2 + 16]], 'paved');
      g.area('stone', box(0, -d / 2 + 44, 40, 24));
      g.row(-w / 2 + 6, -d / 2 + 26, -w / 2 + 6, d / 2 - 104, 11, OAK, 1).row(w / 2 - 6, -d / 2 + 26, w / 2 - 6, d / 2 - 104, 11, OAK, 1).row(-w / 2 + 22, -d / 2 + 26, -w / 2 + 22, d / 2 - 104, 13, MAPLE, 0.9).row(w / 2 - 22, -d / 2 + 26, w / 2 - 22, d / 2 - 104, 13, MAPLE, 0.9);
      for (const s of [-1, 1]) g.row(s * (w / 2 - 7), d / 2 - 84, s * (w / 2 - 7), d / 2 - 8, 11, OAK, 0.85);
      return;
    }
    if (site.kind === 'graves') {
      for (let i = -2; i <= 2; i++) g.path(3.4, curve([[i * w / 5.4, -d / 2 + 6], [i * w / 5.4 + 7, -d / 6], [i * w / 5.4 - 6, d / 6], [i * w / 5.4, d / 2 - 6]]), 'gravel');
      for (let j = -2; j <= 2; j++) g.path(j ? 3 : 5, [[-w / 2 + 6, j * d / 5.4], [w / 2 - 6, j * d / 5.4]], j ? 'gravel' : 'paved');
      g.keep(...TOMBS.map(([u, v]) => box(u, v, 11, 11)), box(0, -d / 2 + 34, 26, 22)); g.area('paved', disc(0, 0, 13)); g.scatter(17, (u, v) => (Math.hypot(u, v) < 20 ? 0 : 0.34), [OAK, OAK, MAPLE, LIVEOAK], [1, 1.7]);
      return;
    }
    // the meadow, the lake with its boathouse, the oval, and paths that wander between
    const lake = curve([[70, 250], [150, 214], [230, 250], [280, 200], [262, 120], [190, 90], [120, 120], [64, 160], [30, 214]], true).map(([u, v]) => [u * w / 667, v * d / 835]);
    g.area('water', lake).area('sand', box(-w / 2 + 92, d / 2 - 90, 34, 18));
    const s = (l) => curve(l.map(([u, v]) => [u * w / 667, v * d / 835]));
    g.path(7, s([[-333, 60], [-210, 40], [-90, 72], [10, 40], [120, 40], [230, 30], [333, 56]]), 'asphalt').path(5, s([[-150, 417], [-170, 300], [-110, 190], [-90, 72], [-130, -60], [-110, -190], [-20, -290], [40, -417]]), 'asphalt');
    g.path(4, s([[20, 417], [24, 320], [0, 240], [8, 150], [60, 84], [120, 40]])).path(4, s([[333, 330], [230, 300], [110, 290], [24, 320]])).path(4, s([[230, 30], [250, -90], [190, -220], [60, -260], [-20, -290]])).path(4, s([[-333, -230], [-230, -200], [-110, -190]])).path(3.5, s([[333, -200], [260, -170], [250, -90]]));
    g.keep(box(212, 78, 46, 30), box(-60, 118, 40, 26), box(180, -290, 60, 44), box(-20, 330, 34, 24)); g.area('clay', disc(-230 * w / 667, 300 * d / 835, 34)).area('asphalt', box(-232 * w / 667, 160 * d / 835, 76, 74));
    const meadow = (u, v) => Math.hypot((u - 70 * w / 667) / 130, (v + 100 * d / 835) / 120) < 1 || Math.hypot((u + 235 * w / 667) / 80, (v + 70 * d / 835) / 110) < 1;
    g.scatter(15.5, (u, v) => (meadow(u, v) ? 0.015 : 0.22 + 0.5 * (0.5 + 0.5 * Math.sin(u / 47 + 2) * Math.cos(v / 61))), [OAK, OAK, OAK, MAPLE, PINE, BIRCH], [0.85, 1.7]);
  },
};
// the halls of a campus: [kind, u, v, across, deep, high, name]
export const HALLS = [
  ['tower', -72, -140, 52, 40, 15, 'ADMINISTRATION'], ['brick', -72, -232, 110, 44, 17, 'CHEMISTRY'], ['brick', -226, -48, 128, 40, 16, 'MECHANICAL ENGINEERING'], ['modern', -246, -236, 130, 76, 24, 'INSTITUTE OF MATERIALS'],
  ['brick', 78, -140, 92, 40, 16, 'PHYSICS'], ['brick', 78, -232, 104, 44, 17, 'MATHEMATICS'], ['brick', 226, -48, 128, 40, 16, 'CIVIL ENGINEERING'], ['modern', 246, -236, 130, 76, 28, 'COMPUTING'],
  ['library', -78, 132, 92, 44, 19, 'LIBRARY'], ['brick', -226, 48, 128, 40, 15, 'AEROSPACE'], ['modern', -246, 236, 130, 76, 20, 'STUDENT CENTER'], ['brick', -117, 246, 54, 90, 14, 'GLENN HALL'],
  ['brick', 78, 132, 92, 44, 16, 'ELECTRICAL ENGINEERING'], ['brick', 226, 48, 128, 40, 15, 'BIOLOGY'], ['brick', 246, 236, 130, 60, 18, 'TOWERS HALL'], ['brick', 117, 246, 54, 90, 14, 'HARRIS HALL'],
];
// where the family tombs of a cemetery stand
export const TOMBS = Array.from({ length: 22 }, (_, i) => [(i % 6 - 2.5) * 68 + 16, (Math.floor(i / 6) - 1.5) * 74 + (i % 2) * 14 + 10]);
const BASE = { alcazar: 'lawn', tallcapitol: 'lawn', bubble: 'lawn', cruise: 'concrete', starfort: 'grass', resort: 'lawn', spaceport: 'grass', speedway: 'grass', lighthouse: 'grass', port: 'concrete', golf: 'grass', fort: 'grass', funpark: 'grass', monument: 'grass', oldtower: 'stone', green: 'grass', meeting: 'lawn', court: 'asphalt', museum: 'lawn', depot: 'lawn', mansion: 'lawn', college: 'grass', airstrip: 'grass', coliseum: 'stone', cityhall: 'lawn', bowl: 'grass', diamond: 'grass', park: 'grass', campus: 'grass', capitol: 'lawn', gallery: 'lawn', airport: 'grass', mall: 'asphalt', tower: 'stone', arena: 'stone', hall: 'concrete' };

// where the runways, taxiways and apron of an airport lie: the model draws the same
export function airfield(site) {
  const { w, d } = site, long = w - 120, n = site.runways.length, out = d / 2 - 90, runways = [-out, -out + 305, out - 305, out].slice(0, 4).filter((_, i) => i < n).map((v, i) => ({ v, taxi: v + (i % 2 ? 1 : i === 0 ? 1 : -1) * 0, names: site.runways[i] }));
  runways.forEach((r, i) => { r.taxi = i < 2 ? (i ? r.v + 130 : r.v + 150) : i === 2 ? r.v - 130 : r.v - 150; });
  return { long, runways, apron: { u: 120, w: w - 420, d: (out - 305) * 2 - 330 } };
}

// a smaller field: where its runways, taxiway, apron and terminal are (airstrip.js draws the same)
export function strip(site) {
  const { w, d } = site, long = w - 60, n = Math.max(1, site.runways?.length || 1), runways = Array.from({ length: n }, (_, i) => -d / 2 + 36 + i * 90), taxi = runways[n - 1] + 78, v1 = Math.min(taxi + (site.base ? 128 : 108), d / 2 - (site.base ? 170 : 92));
  return { long, runways, taxi, house: 0, apron: { u0: -long * 0.43, u1: long * 0.43, v0: taxi + 10, v1 } };
}

// where the halls of a college stand: one at the head of the lawn, more down both sides, the rest behind them
const TAUGHT = ['SCIENCE HALL', 'OLD COLLEGE', 'BUSINESS', 'HISTORY', 'MUSIC', 'NURSING', 'EDUCATION', 'LAW', 'CHEMISTRY', 'FINE ARTS', 'AGRICULTURE', 'MATHEMATICS', 'STUDENT UNION', 'EAST HALL', 'WEST HALL', 'NORTH HALL', 'BIOLOGY', 'PHILOSOPHY', 'ENGLISH', 'GEOGRAPHY'];
export function quad(site) {
  const { w, d } = site, a = Math.min(46, w * 0.17), b = d / 2 - 44, halls = [{ kind: 'head', u: 0, v: -d / 2 + 26, yaw: 0, w: Math.min(58, w * 0.3), d: 24, h: 11, name: site.library || 'LIBRARY' }], seed = [...site.id].reduce((n, c) => n + c.charCodeAt(0), 0); let i = seed;
  const put = (u, v, yaw, w_, d_) => { i++; halls.push({ kind: i % 4 === 3 ? 'dorm' : 'hall', u, v, yaw, w: w_, d: d_, h: 9.4 + (i % 3) * 3.3, name: TAUGHT[(i * 7) % TAUGHT.length], seed: i }); };
  const long = 40, n = Math.max(1, Math.floor((d - 78) / (long + 16))); for (const s of [-1, 1]) for (let j = 0; j < n; j++) put(s * (a + 16), -d / 2 + 62 + (j + 0.5) * (d - 78) / n, -s * Math.PI / 2, long, 17); const rows = Math.floor((w / 2 - a - 30) / 38); for (const s of [-1, 1]) for (let r = 0; r < rows; r++) for (let j = 0; j < Math.max(1, Math.floor((d - 30) / 62)); j++) put(s * (a + 48 + r * 38), -d / 2 + 34 + (j + 0.5) * (d - 44) / Math.max(1, Math.floor((d - 30) / 62)), s * (r % 2 ? 1 : -1) * Math.PI / 2, 42, 16);
  return { halls, lawn: [a, b] };
}

// a golf course in as much ground as there is: the clubhouse by the road, holes round a pond and a creek
export function links(site) {
  const { w, d } = site, U = -w * 0.28, house = [U, d / 2 - 92], holes = [
    { name: 'FIRST', tee: [U + 30, d / 2 - 130], green: [w * 0.02, -d * 0.02, 12], way: curve([[U + 32, d / 2 - 140], [-w * 0.1, d * 0.08], [w * 0.02, -d * 0.02]]), sand: [[w * 0.02 - 17, -d * 0.02 + 6, 5.5, 0], [w * 0.02 + 15, -d * 0.02 - 9, 4.5, 1]], back: 2.4 },
    { name: 'GOLDEN BELL', tee: [w * 0.16, d * 0.12], green: [w * 0.33, -d * 0.24, 11], way: curve([[w * 0.17, d * 0.1], [w * 0.26, -d * 0.04], [w * 0.33, -d * 0.24]]), sand: [[w * 0.33 - 3, -d * 0.24 + 15, 5, 0], [w * 0.33 - 5, -d * 0.24 - 14.6, 4, 2], [w * 0.33 + 9, -d * 0.24 - 13.4, 4, 3]], back: 3.4 },
    { name: 'AZALEA', tee: [w * 0.2, -d * 0.4], green: [-w * 0.2, -d * 0.3, 14], way: curve([[w * 0.17, -d * 0.4], [0, -d * 0.43], [-w * 0.2, -d * 0.3]]), sand: [[-w * 0.2 - 19, -d * 0.3 + 4, 6, 0], [-w * 0.2 - 12, -d * 0.3 - 15, 5, 1], [-w * 0.2 + 13, -d * 0.3 - 15.6, 5, 2]], back: 1.9 }];
  return { house, holes, pond: curve([[w * 0.12, -d * 0.12], [w * 0.2, -d * 0.2], [w * 0.17, -d * 0.31], [w * 0.05, -d * 0.31], [-w * 0.02, -d * 0.24], [w * 0.03, -d * 0.15]], true), creek: curve([[w * 0.18, -d * 0.2], [w * 0.27, -d * 0.14], [w * 0.36, -d * 0.1], [w / 2 - 3, -d * 0.14]]), bridge: [w * 0.37, -d * 0.101, 0.1], board: [-w * 0.02, d * 0.24, 0.3] };
}

const made = new Map();
export function plan(site) {
  if (!made.has(site.id)) { const g = new Ground(site, site.kind === 'crowns' ? 'lawn' : BASE[site.model] || 'paved'); PLANS[site.model]?.(g); made.set(site.id, g); }
  return made.get(site.id);
}

// all of it, on a canvas already set to metres
export function paint(g, site) {
  const p = plan(site), [w, n, e, s] = site.rim || [3, 3, 3, 3];
  g.save(); g.translate(site.x, site.z); g.rotate(site.turn); g.fillStyle = PAINT[p.base]; g.fillRect(-site.w / 2 - w, -site.d / 2 - n, site.w + w + e, site.d + n + s);
  for (const a of p.areas) { g.beginPath(); a.ring.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath(); g.fillStyle = PAINT[a.kind]; g.fill(); }
  g.lineCap = 'butt'; g.lineJoin = 'round';
  if (site.drive) { g.fillStyle = PAINT.asphalt; g.fillRect(-3.6, site.d / 2, 7.2, site.drive); }
  for (const a of p.paths) { g.beginPath(); a.line.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.lineWidth = a.wide; g.strokeStyle = PAINT[a.kind]; g.stroke(); }
  g.restore();
}

// its trees on the map: [x, z, size]
export function* planted(site) { const c = Math.cos(site.turn), s = Math.sin(site.turn); for (const [u, v, size] of plan(site).trees) yield [site.x + u * c - v * s, site.z + u * s + v * c, size]; }
