// The tools the models are made with. Every family of things (kinds/*.js) is a
// function that calls these: boxes with worn edges, turned shapes, bent tubes,
// swept rails, lofted hulls, stones, and leaves on cards. Sizes in metres, y up,
// standing on y = 0. No three.js in here: it runs in the worker and in node.
//
// Coarser versions come free. `detail` 1 and 2 are drawn with fewer sides, no
// bevels, and leave out whatever is too small to be seen from there.
export const REACH = 64;                       // metres a texture coordinate can run to
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fixed = (v, reach) => clamp(Math.round(v / reach * 32767), -32767, 32767);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vec = { sub, add, dot, cross, len, unit };

export const hash = (n) => { let h = n >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
export const word = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

// numbers that come out the same each time for the same seed
export function dice(seed) {
  let s = hash(seed + 0x9e3779b9);
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.n = (a, b) => a + (b - a) * r();
  r.i = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.chance = (p) => r() < p;
  r.near = (v, share = 0.08) => v * (1 + (r() * 2 - 1) * share);
  return r;
}

const h3 = (x, y, z, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) + Math.imul(s, 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), w = e(z - k), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(i, j, k, s), h3(i + 1, j, k, s), u), l(h3(i, j + 1, k, s), h3(i + 1, j + 1, k, s), u), v), l(l(h3(i, j, k + 1, s), h3(i + 1, j, k + 1, s), u), l(h3(i, j + 1, k + 1, s), h3(i + 1, j + 1, k + 1, s), u), v), w);
}

// a colour as written on a paint tin, as light. `k` lightens or darkens it
export function tint(hex, k = 1) {
  const n = typeof hex === 'number' ? hex : parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return Math.min(1, (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * k); });
}
export const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

class Mesh {
  constructor(reach) { this.reach = reach; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.ext = []; this.index = []; }
  get size() { return this.pos.length / 3; }
  pack() {
    const position = new Float32Array(this.pos);
    return { position, normal: new Int8Array(this.nor), uv: new Int16Array(this.uv), color: new Uint8Array(this.col), bake: new Uint8Array(this.bake || this.ext.length * 2),
      index: this.size > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index) };
  }
}

const EYE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const times = (a, b) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); return o; };

// a stroke that doubles back on itself, as at the waist of a B, is two strokes
function strokes([path, shut]) {
  const cut = shut ? [] : path.map((q, i) => { const a = path[i - 1], b = path[i + 1]; if (!a || !b) return 0; const u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]]; return u[0] * v[0] + u[1] * v[1] < -0.05 * Math.hypot(...u) * Math.hypot(...v) ? i : 0; }).filter(Boolean);
  let from = 0; const out = []; for (const i of [...cut, path.length - 1]) { out.push([path.slice(from, i + 1), shut]); from = i; } return out;
}

export class Form {
  constructor(detail = 0, size = 0) {
    this.detail = detail;
    this.least = Math.min(size * [0, 0.035, 0.11][detail], [0, 0.2, 0.45][detail]);      // parts smaller than this are left out
    this.solid = new Mesh(REACH);
    this.leaf = new Mesh(2);
    this.lights = [];                                  // where a lamp in it shines from: x, y, z, colour, reach
    this.m = EYE;
    this.paint('SMOOTH', [0.5, 0.5, 0.5]);
    this.drop = 0;
  }

  // ---- where, and out of what ----

  // `fn` with everything in it moved, turned (y, then x, then z, radians) and scaled
  at(x, y, z, fn, { yaw = 0, pitch = 0, roll = 0, k = 1, mirror = false } = {}) {
    const old = this.m, cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll), f = mirror ? -k : k;
    this.m = times(old, times([cy, 0, sy, x, 0, 1, 0, y, -sy, 0, cy, z], times([1, 0, 0, 0, 0, cx, -sx, 0, 0, sx, cx, 0], [cz * f, -sz * k, 0, 0, sz * f, cz * k, 0, 0, 0, 0, k, 0])));
    fn(); this.m = old;
    return this;
  }
  // what is drawn from here on: a skin (skins.js), its colour, how much is bare metal
  paint(skin, colour, { metal = 0, k = 1 } = {}) { this.skin = typeof skin === 'number' ? skin : SKIN[skin]; this.colour = (typeof colour === 'string' || typeof colour === 'number' ? tint(colour) : colour).map((v) => clamp(Math.round(v * k * 255), 0, 255)); this.metal = Math.round(metal * 255); return this; }

  move(p) { const { m } = this; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]; }
  turn(n) { const { m } = this; return unit([m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[4] * n[0] + m[5] * n[1] + m[6] * n[2], m[8] * n[0] + m[9] * n[1] + m[10] * n[2]]); }
  small(...sizes) { return this.least > 0 && Math.hypot(...sizes) < this.least; }

  v(p, n, u, w, edge = 0) {
    const s = this.solid, q = this.move(p), t = this.turn(n);
    s.pos.push(q[0], q[1], q[2]); s.nor.push(Math.round(t[0] * 127), Math.round(t[1] * 127), Math.round(t[2] * 127), 0);
    s.uv.push(fixed(u, REACH), fixed(w, REACH)); s.col.push(this.colour[0], this.colour[1], this.colour[2], this.skin); s.ext.push(edge, this.metal);
    return s.size - 1;
  }
  // a triangle, turned to face the way its corners say
  tri(a, b, c) {
    const { pos: p, nor: n, index } = this.solid, A = a * 3, B = b * 3, C = c * 3, a4 = a * 4, b4 = b * 4, c4 = c * 4;
    const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-16) return;
    if (x * (n[a4] + n[b4] + n[c4]) + y * (n[a4 + 1] + n[b4 + 1] + n[c4 + 1]) + z * (n[a4 + 2] + n[b4 + 2] + n[c4 + 2]) < 0) index.push(a, c, b); else index.push(a, b, c);
  }
  // a flat piece with four corners in order; this is what the shading may cut finer
  face(a, b, c, d, uv) {
    let n = unit(cross(sub(b, a), sub(c, a)));
    const w = len(sub(b, a)), h = len(sub(d, a)), q = uv || [[0, 0], [w, 0], [w, h], [0, h]], i = this.v(a, n, ...q[0]);
    this.v(b, n, ...q[1]); this.v(c, n, ...q[2]); this.v(d, n, ...q[3]);
    const f = this.m[0] * (this.m[5] * this.m[10] - this.m[6] * this.m[9]) - this.m[1] * (this.m[4] * this.m[10] - this.m[6] * this.m[8]) + this.m[2] * (this.m[4] * this.m[9] - this.m[5] * this.m[8]);
    if (f < 0) { this.solid.index.push(i, i + 2, i + 1, i, i + 3, i + 2); } else this.solid.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  // ---- shapes ----

  // a box standing on y, `b` its worn bevel. x, z: its middle
  box(w, h, d, { x = 0, y = 0, z = 0, b = 0.006, grain = 0 } = {}) {
    if (this.small(w, h, d)) return this;
    const H = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z];
    b = this.detail || Math.min(w, h, d) < 0.021 ? 0 : Math.min(b, H[0] * 0.45, H[1] * 0.45, H[2] * 0.45);
    const AX = [[2, 1], [0, 2], [0, 1]], shift = ((x * 7.3 + y * 3.1 + z * 5.7) % 1) * 0.9;
    // the grain runs along the longest side
    const long = grain ? H.indexOf(Math.max(...H)) : -1;
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const [i, j] = AX[k], a = H[i] - b, c = H[j] - b, n = [0, 0, 0]; n[k] = s;
      if (this.detail > 1 && ((Math.min(H[i], H[j]) * 2 < THIN && H[k] > Math.min(...H) + 1e-6) || (k === 1 && s < 0 && y < 0.03 && this.m[5] > 0.99))) continue;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const o = [0, 0, 0]; o[k] = s * H[k]; o[i] = p * a; o[j] = q * c; return o; }), hand = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))[k] * s > 0;
      const order = hand ? pts : [pts[1], pts[0], pts[3], pts[2]], uv = order.map((o) => (long === i ? [o[j] + shift, o[i] + shift] : [o[i] + shift, o[j] + shift]));
      this.face(...order.map((o) => add(o, C)), uv);
    }
    if (!b) return this;
    const fine = b > 0.0045, R = Math.SQRT1_2, q = b * 0.293;
    for (let k = 0; k < 3; k++) {
      const [i, j] = [(k + 1) % 3, (k + 2) % 3];
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const row = (pi, pj, ni, nj, e) => [-1, 1].map((g) => { const o = [0, 0, 0], n = [0, 0, 0]; o[k] = g * (H[k] - b); o[i] = s * pi; o[j] = t * pj; n[i] = s * ni; n[j] = t * nj; return this.v(add(o, C), n, o[k] + shift, 0.01, e); });
        const A = row(H[i], H[j] - b, 1, 0, 0), B = row(H[i] - b, H[j], 0, 1, 0), strips = fine ? [[A, row(H[i] - q, H[j] - q, R, R, 255)], [null, B]] : [[A, B]];
        if (fine) strips[1][0] = strips[0][1];
        for (const [p, o] of strips) { this.tri(p[0], p[1], o[0]); this.tri(p[1], o[1], o[0]); }
      }
    }
    for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) {
      const g = [a, c, e], T = [0, 1, 2].map((k) => { const o = g.map((s, i) => s * (i === k ? H[i] : H[i] - b)), n = [0, 0, 0]; n[k] = g[k]; return this.v(add(o, C), n, 0.01, 0.01, fine ? 90 : 0); });
      this.tri(T[0], T[1], T[2]);
    }
    return this;
  }

  // a board: a box with the grain along it
  board(w, h, d, o = {}) { return this.box(w, h, d, { grain: 1, b: 0.004, ...o }); }

  // a round thing turned on a lathe. `line`: [radius, height] from the foot up
  lathe(line, { sides = 24, x = 0, z = 0, arc = 1, soft = 0, turns = null, square = 0 } = {}) {
    const wide = Math.max(...line.map((p) => p[0])), tall = Math.max(...line.map((p) => p[1])) - Math.min(...line.map((p) => p[1]));
    if (this.small(wide * 2, tall)) return this;
    const n = Math.max(5, Math.round(sides * [1, 0.55, 0.34][this.detail]));
    if (this.detail && line.length > 7) { const keep = this.detail === 1 ? 2 : 3; line = line.filter((p, i) => i === 0 || i === line.length - 1 || i % keep === 0); }
    const rows = this.#profile(this.detail ? line : bevel(line, soft)), ring = [];
    for (const [r, y, nr, ny, l, e] of rows) {
      const list = [];
      for (let i = 0; i <= n; i++) {
        const a = i / n * Math.PI * 2 * arc, c = Math.cos(a), s = Math.sin(a), k = square ? 1 / Math.max(Math.abs(c), Math.abs(s)) * square + 1 - square : turns ? turns(a, y) : 1;
        list.push(this.v([x + c * r * k, y, z + s * r * k], [c * nr, ny, s * nr], i / n * Math.PI * 2 * arc * wide, l, e));
      }
      ring.push(list);
    }
    this.#stitch(ring);
    return this;
  }
  rod(x, z, y0, y1, r, { sides = 12, r1 = r, soft = 0 } = {}) { return this.lathe([[0, y0], [r, y0], [r1, y1], [0, y1]], { x, z, sides, soft }); }
  // a profile gives each point the way it faces, twice where it turns a corner
  #profile(line) {
    const seg = [];
    for (let i = 0; i + 1 < line.length; i++) { const dr = line[i + 1][0] - line[i][0], dy = line[i + 1][1] - line[i][1], l = Math.hypot(dr, dy) || 1e-9; seg.push([dy / l, -dr / l, l]); }
    const out = []; let run = 0;
    line.forEach((p, i) => {
      const a = seg[i - 1], b = seg[i]; if (a) run += a[2];
      const e = p[2] || 0;
      if (a && b && a[0] * b[0] + a[1] * b[1] < 0.66) { out.push([p[0], p[1], a[0], a[1], run, e], [p[0], p[1], b[0], b[1], run, e, 1]); return; }
      const nr = (a ? a[0] * a[2] : 0) + (b ? b[0] * b[2] : 0), ny = (a ? a[1] * a[2] : 0) + (b ? b[1] * b[2] : 0), l = Math.hypot(nr, ny) || 1;
      out.push([p[0], p[1], nr / l, ny / l, run, e]);
    });
    this.cuts = out.map((o) => !!o[6]);
    return out;
  }
  #stitch(rows, closed = false) {
    const cuts = this.cuts || []; this.cuts = null;
    for (let j = 0; j + 1 < rows.length; j++) { if (cuts[j + 1]) continue; const a = rows[j], b = rows[j + 1]; for (let i = 0; i + 1 < a.length; i++) { this.tri(a[i], a[i + 1], b[i]); this.tri(a[i + 1], b[i + 1], b[i]); } }
    if (closed) { const a = rows[rows.length - 1], b = rows[0]; for (let i = 0; i + 1 < a.length; i++) { this.tri(a[i], a[i + 1], b[i]); this.tri(a[i + 1], b[i + 1], b[i]); } }
  }

  // a pipe, bar, wire or limb through some points. `bend` rounds the corners
  tube(points, r, { sides = 8, r1 = r, bend = 0, caps = true, flat = 1, closed = false } = {}) {
    let path = points; const far = path.reduce((n, p, i) => (i ? n + len(sub(p, path[i - 1])) : 0), 0);
    if (this.small(r * 6, far * 0.3) || (this.least && r * 2 < this.least * 0.1)) return this;
    if (bend && !this.detail) path = rounded(path, bend, closed);
    const n = Math.max(3, Math.round(sides * [1, 0.6, 0.45][this.detail])), rows = []; let side = null, run = 0;
    path.forEach((q, k) => {
      const d = unit(sub(path[k + 1] || (closed ? path[1] : q), path[k - 1] || (closed ? path[path.length - 2] : q)));
      side = side ? unit(add(side, d, -dot(side, d))) : unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
      const other = cross(d, side), g = r + (r1 - r) * k / (path.length - 1); if (k) run += len(sub(q, path[k - 1]));
      const row = [];
      for (let s = 0; s <= n; s++) { const a = s / n * Math.PI * 2, c = Math.cos(a), t = Math.sin(a) * flat, o = add(add([0, 0, 0], side, c), other, t); row.push(this.v(add(q, o, g), o, a * g, run)); }
      rows.push(row);
    });
    this.#stitch(rows);
    if (caps && !closed && r > 0.012) for (const [k, s] of [[0, -1], [path.length - 1, 1]]) { const d = unit(sub(path[k], path[k - s])), g = k ? r1 : r; if (g < 0.008) continue; const mid = this.v(path[k], d, 0, 0), row = rows[k].map((i) => { const { pos } = this.solid; return [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; }); const old = this.m, dn = this.turn(d); this.m = EYE; const rim = row.map((p, i) => this.v(p, dn, Math.cos(i / n * 6.283) * g, Math.sin(i / n * 6.283) * g)); this.m = old; for (let i = 0; i < n; i++) this.tri(mid, rim[i], rim[i + 1]); }
    return this;
  }
  bar(a, b, r, o) { return this.tube([a, b], r, o); }

  // an outline carried along a path on the ground or up it. `line`: [out, up] pairs
  sweep(line, path, { closed = false, soft = 0, caps = true } = {}) {
    const rows0 = this.#profile(this.detail ? line : bevel(line, soft)), cuts = this.cuts, rows = rows0.map(() => []); let run = 0;
    const n = path.length;
    for (let k = 0; k < n; k++) {
      const p = path[k], a = path[k - 1] || (closed ? path[n - 2] : null), b = path[k + 1] || (closed ? path[1] : null), da = a && unit(sub(p, a)), db = b && unit(sub(b, p)), d = unit(da && db ? add(da, db) : da || db), s = unit(cross(d, [0, 1, 0])), up = cross(s, d), miter = da && db ? 1 / Math.max(0.35, dot(d, da)) : 1;
      if (k) run += len(sub(p, a));
      rows0.forEach(([o, y, no, ny, l, e], j) => rows[j].push(this.v(add(add(p, s, o * miter), up, y), add(add([0, 0, 0], s, no), up, ny), run, l, e)));
    }
    this.cuts = cuts; this.#stitch(rows);
    if (caps && !closed && line.length > 2) for (const k of [0, n - 1]) { const p = path[k], q = path[k ? k - 1 : 1], d = unit(sub(p, q)), g = k ? d : [-d[0], -d[1], -d[2]], s = unit(cross(g, [0, 1, 0])), up = cross(s, g), pts = line.map(([o, y]) => add(add(p, s, o), up, y)); this.#flat(pts, d, line.map(([o, y]) => [o, y])); }
    return this;
  }
  #flat(pts, n, flat) { const at = pts.map((p, i) => this.v(p, n, flat[i][0], flat[i][1])); for (const [a, b, c] of ears(flat)) this.tri(at[a], at[b], at[c]); }

  // a flat outline [x, y] with thickness, standing up and facing z
  prism(poly, d, { x = 0, y = 0, z = 0, b = 0.004 } = {}) {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    if (this.small(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))) return this;
    let area = 0; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) poly = [...poly].reverse();
    b = this.detail ? 0 : Math.min(b, d * 0.4); const h = d / 2, n = poly.length, inner = b ? inset(poly, b) : poly;
    for (const s of [1, -1]) this.#flat(inner.map((p) => [x + p[0], y + p[1], z + h * s]), [0, 0, s], inner);
    if (this.detail > 1 && d < THIN) return this;
    for (let i = 0; i < n; i++) {
      const p = poly[i], q = poly[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nn = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, 0], k = h - b;
      this.face([x + p[0], y + p[1], z + k], [x + p[0], y + p[1], z - k], [x + q[0], y + q[1], z - k], [x + q[0], y + q[1], z + k]);
      if (b) for (const s of [1, -1]) { const u = inner[i], w = inner[(i + 1) % n], A = this.v([x + p[0], y + p[1], z + k * s], nn, 0, 0, 200), B = this.v([x + q[0], y + q[1], z + k * s], nn, l, 0, 200), C = this.v([x + w[0], y + w[1], z + h * s], [0, 0, s], l, b), D = this.v([x + u[0], y + u[1], z + h * s], [0, 0, s], 0, b); this.tri(A, B, C); this.tri(A, C, D); }
    }
    return this;
  }

  // a curved skin: `f(u, v)` a point for u, v in 0..1. `two`: seen from behind too
  sheet(f, nu, nv, { two = false, thick = 0.004, flip = false } = {}) {
    const k = [1, 0.5, 0.3][this.detail]; nu = Math.max(1, Math.round(nu * k)); nv = Math.max(1, Math.round(nv * k));
    const p = [], e = 0.002; let probe = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, q = f(u, v), a = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); let n = cross(a, b); if (len(n) < 1e-14) n = null; p.push([q, n && unit(n)]); if (i) probe += len(sub(q, p[p.length - 2][0])); }
    p.forEach((q, i) => { if (!q[1]) q[1] = p[i + nu + 1]?.[1] || p[i - nu - 1]?.[1] || [0, 1, 0]; });
    const wide = probe / (nv + 1), tall = Array.from({ length: nv }, (_, j) => len(sub(p[(j + 1) * (nu + 1) + (nu >> 1)][0], p[j * (nu + 1) + (nu >> 1)][0]))).reduce((a, b) => a + b, 0), W = nu + 1;
    for (const s of two ? [1, -1] : [flip ? -1 : 1]) { const at = p.map(([q, n], i) => this.v(two ? add(q, n, thick / 2 * s) : q, [n[0] * s, n[1] * s, n[2] * s], (i % W) / nu * wide, Math.floor(i / W) / nv * tall)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; this.tri(at[a], at[a + 1], at[a + W]); this.tri(at[a + 1], at[a + W + 1], at[a + W]); } }
    return this;
  }

  // a stone, a cushion, a clipped bush: a ball pushed in and out by noise
  ball(rx, ry, rz, { x = 0, y = 0, z = 0, fine = 3, lump = 0, rough = 2, seed = 0, flat = 0, square = 1 } = {}) {
    if (this.small(rx * 2, ry * 2, rz * 2)) return this;
    const [P, T] = sphere(Math.max(0, fine - this.detail)), pts = P.map((q) => {
      let [a, b, c] = q; if (square !== 1) { const e = (v) => Math.sign(v) * Math.abs(v) ** square; [a, b, c] = [e(a), e(b), e(c)]; }
      const k = lump ? 1 + ((noise(q[0] * rough + 9, q[1] * rough + 9, q[2] * rough + 9, seed) - 0.5) * 1.4 + (noise(q[0] * rough * 2.7 + 9, q[1] * rough * 2.7 + 9, q[2] * rough * 2.7 + 9, seed + 5) - 0.5) * 0.6) * lump : 1;
      const o = [a * rx * k, b * ry * k, c * rz * k]; if (flat && o[1] < -ry * flat) o[1] = -ry * flat; return add(o, [x, y, z]);
    }), n = pts.map(() => [0, 0, 0]);
    for (const [a, b, c] of T) { const g = cross(sub(pts[b], pts[a]), sub(pts[c], pts[a])); for (const i of [a, b, c]) n[i] = add(n[i], g); }
    const at = pts.map((p, i) => { const q = P[i]; return this.v(p, len(n[i]) > 1e-12 ? n[i] : q, Math.atan2(q[2], q[0]) * Math.max(rx, rz), q[1] * ry * 1.4 + p[0] * 0.2); });
    for (const [a, b, c] of T) this.tri(at[a], at[b], at[c]);
    return this;
  }

  // a skin over a row of outlines, each the same number of points: hulls, bodies, hoods
  loft(rings, { closed = false, caps = false, crease = 0.6 } = {}) {
    if (this.detail === 2 && rings.length > 5) rings = rings.filter((_, i) => i === 0 || i === rings.length - 1 || i % 2 === 0);
    const nj = rings.length, ni = rings[0].length, grid = [];
    const normal = (j, i, di, dj) => { const p = rings[j][i], a = rings[j][closed ? (i + di + ni) % ni : i + di], b = rings[j + dj]?.[i]; if (!a || !b) return null; const c = cross(sub(a, p), sub(b, p)), l = len(c); return l < 1e-12 ? null : [c[0] / l * di * dj, c[1] / l * di * dj, c[2] / l * di * dj]; };
    let sum = 0; const mid = rings.flat().reduce((o, p) => add(o, p, 1 / (nj * ni)), [0, 0, 0]);
    for (let j = 0; j + 1 < nj; j++) for (let i = 0; i + 1 < ni; i++) { const n = normal(j, i, 1, 1); if (n) sum += Math.sign(dot(n, sub(rings[j][i], mid))); }
    const s = sum < 0 ? -1 : 1, last = closed ? ni : ni - 1; let far = 0;
    for (let j = 0; j + 1 < nj; j++) {
      const step = len(sub(rings[j + 1][0], rings[j][0])); let across = 0;
      for (let i = 0; i < last; i++) {
        const k = (i + 1) % ni, q = [[j, i], [j, k], [j + 1, k], [j + 1, i]], own = unit(cross(sub(rings[j][k], rings[j][i]), sub(rings[j + 1][i], rings[j][i]))), own2 = unit(cross(sub(rings[j + 1][k], rings[j + 1][i]), sub(rings[j + 1][k], rings[j][k]))), flat = unit(add(own, own2)), w = len(sub(rings[j][k], rings[j][i]));
        const at = q.map(([b, a], m) => { let n = [0, 0, 0]; for (const di of [-1, 1]) for (const dj of [-1, 1]) { const g = normal(b, a, di, dj); if (g && dot(g, flat) > crease) n = add(n, g); } if (len(n) < 0.01) n = flat; return this.v(rings[b][a], [n[0] * s, n[1] * s, n[2] * s], across + (m === 1 || m === 2 ? w : 0), far + (m > 1 ? step : 0)); });
        this.tri(at[0], at[1], at[2]); this.tri(at[0], at[2], at[3]); across += w;
      }
      far += step;
    }
    if (caps) for (const [j, k] of [[0, 1], [nj - 1, nj - 2]]) { const c = rings[j].reduce((o, p) => add(o, p, 1 / ni), [0, 0, 0]), d = unit(sub(c, rings[k].reduce((o, p) => add(o, p, 1 / ni), [0, 0, 0]))), m = this.v(c, d, 0, 0), at = rings[j].map((p) => this.v(p, d, p[0] - c[0] + p[2] - c[2], p[1] - c[1])); for (let i = 0; i < last; i++) this.tri(m, at[i], at[(i + 1) % ni]); }
    return this;
  }

  // ---- leaves ----

  // a card with a picture of leaves, `w` by `h`, its foot at p, growing along `up`
  // and facing `out`. Lit as though it faced `lit`. `sway` how far the wind moves its tip
  card(p, up, out, w, h, skin, colour, { lit = out, sway = 0.3, mid = false, flip = false, keep = false, curl = 0 } = {}) {
    let k = 1;
    if (this.detail && !keep) { const each = [1, 2.4, 6.5][this.detail]; this.drop += 1; if (this.drop < each) return this; this.drop -= each; k = [1, 1.42, 2.15][this.detail]; }
    const s = this.leaf, layer = SPRAY[skin], u = unit(up), side = unit(cross(u, out)), face = cross(side, u), n0 = this.turn(lit);
    // the few that are left cover for the rest: what stands on its foot gets wider, but no taller
    if (mid) { w *= k; h *= k; } else { const up = 1 + (k - 1) * 0.15; h *= up; w *= Math.min(2.5, k * k / up); }
    if (mid) p = add(p, u, -h / 2);
    const c = colour.map((v) => clamp(Math.round(v * 255), 0, 255)), rows = curl && !this.detail ? 3 : 1, base = s.size;
    for (let j = 0; j <= rows; j++) for (const x of [-1, 1]) {
      const t = j / rows, q = this.move(add(add(add(p, side, x * w / 2), u, h * t * (1 - Math.abs(curl) * 0.25 * t)), face, -curl * h * t * t * 0.8)), foot = [q[0], q[1], q[2]];
      s.pos.push(...foot); s.nor.push(Math.round(n0[0] * 127), Math.round(n0[1] * 127), Math.round(n0[2] * 127), 0);
      s.uv.push(fixed((flip ? -x : x) / 2 + 0.5, 2), fixed(t, 2)); s.col.push(c[0], c[1], c[2], layer); s.ext.push(Math.round(clamp(sway * t, 0, 1) * 255), 0);
    }
    for (let j = 0; j < rows; j++) { const a = base + j * 2; s.index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    return this;
  }

  // wire netting, two metres to a side at most: the picture repeats every metre
  net(p, right, up, colour) {
    const s = this.leaf, n = this.turn(cross(right, up)), base = s.size, w = len(right), h = len(up), c = colour.map((v) => Math.round(v * 255));
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = this.move(add(add(p, right, a), up, b)); s.pos.push(...q); s.nor.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), 0); s.uv.push(fixed(a * w, 2), fixed(b * h, 2)); s.col.push(...c, SPRAY.MESH); s.ext.push(0, 0); }
    s.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  // lettering, `h` tall, standing up and facing z, its middle at x
  text(words, h, { x = 0, y = 0, z = 0, weight = 0.15, gap = 0.3, wide = 0.62 } = {}) {
    if (this.small(h * 1.6)) return this;
    const k = h / 6, w = k * 4 * wide / 0.667, t = h * weight / 2, step = w + h * gap; let left = x - (words.length * step - h * gap) / 2;
    for (const letter of words.toUpperCase()) {
      for (const [path, shut] of glyph(letter, !this.detail).flatMap(strokes)) {
        const p = path.map(([a, b]) => [left + a / 4 * w, y + b * k]), n = p.length, rows = p.map((q, i) => {
          const a = p[i - 1] || (shut ? p[n - 2] : null), b = p[i + 1] || (shut ? p[1] : null), da = a && unit([q[0] - a[0], q[1] - a[1], 0]), db = b && unit([b[0] - q[0], b[1] - q[1], 0]), d = unit(add(da || [0, 0, 0], db || [0, 0, 0])), m = Math.min(1.8, da && db ? 1 / Math.max(0.4, dot(d, da)) : 1);
          const e = !a ? -t * 0.9 : !b ? t * 0.9 : 0; return [1, -1].map((s) => this.v([q[0] - d[1] * t * m * s + d[0] * e, q[1] + d[0] * t * m * s + d[1] * e, z], [0, 0, 1], q[0], q[1]));
        });
        for (let i = 0; i + 1 < rows.length; i++) { this.tri(rows[i][0], rows[i][1], rows[i + 1][0]); this.tri(rows[i][1], rows[i + 1][1], rows[i + 1][0]); }
      }
      left += step;
    }
    return this;
  }

  light(x, y, z, colour, reach) { const p = this.move([x, y, z]); this.lights.push([...p, colour, reach]); return this; }
}

// ---- lettering: each letter a few strokes on a grid 4 wide and 6 high ----
// `r` rounds a corner, `*` joins the end to the start
const LETTERS = { A: '00 26 40,12 32', B: '00 06 46r 43r 03,33 43r 40r 00', C: '45 46r 06r 00r 40r 41', D: '00 06 46r 40r 00', E: '46 06 00 40,03 33', F: '46 06 00,03 33', G: '45 46r 06r 00r 40r 43 23', H: '00 06,40 46,03 43', I: '20 26', J: '46 40r 00r 01', K: '00 06,46 02,13 40', L: '06 00 40', M: '00 06 22 46 40', N: '00 06 40 46', O: '06r 46r 40r 00r *', P: '00 06 46r 43r 03', Q: '06r 46r 40r 00r *,21 40', R: '00 06 46r 43r 03,23 40', S: '45 46r 06r 03r 43r 40r 00r 01', T: '06 46,26 20', U: '06 00r 40r 46', V: '06 20 46', W: '06 10 24 30 46', X: '00 46,06 40', Y: '06 23 46,23 20', Z: '06 46 00 40',
  0: '06r 46r 40r 00r *', 1: '15 26 20', 2: '05 06r 46r 43r 00 40', 3: '05 06r 46r 43r 13,23 43r 40r 00r 01', 4: '30 36 02 42', 5: '46 06 03 43r 40r 00r 01', 6: '45 46r 06r 00r 40r 43r 03', 7: '06 46 10', 8: '06r 46r 40r 00r *,03 43', 9: '01 00r 40r 46r 06r 03r 43', '-': '13 33', '.': '20 21', '/': '00 46', '&': '40 04 06r 26r 24 01 00r 20r 42', "'": '26 24', '!': '26 22,20 21', '$': '45 46r 06r 03r 43r 40r 00r 01,26 20', '^': '20 26,04 26 44', '<': '03 43,25 03 21', '>': '03 43,25 43 21', '#': '10 16,30 36,02 42,04 44' };
const cut = new Map();
function glyph(letter, fine) {
  const key = letter + fine; if (cut.has(key)) return cut.get(key);
  const out = (LETTERS[letter] || '').split(',').filter(Boolean).map((line) => {
    const parts = line.trim().split(' '), shut = parts[parts.length - 1] === '*'; if (shut) parts.pop();
    const p = parts.map((q) => [+q[0], +q[1], q[2] === 'r']), n = p.length, path = [];
    for (let i = 0; i < n; i++) {
      const q = p[i], a = p[i - 1] || (shut ? p[n - 1] : null), b = p[(i + 1) % n];
      if (!q[2] || !a) { path.push(q); continue; }
      const A = [a[0] - q[0], a[1] - q[1]], B = [b[0] - q[0], b[1] - q[1]], la = Math.hypot(...A), lb = Math.hypot(...B), c = Math.min(1.5, la * 0.5, lb * 0.5), s = [q[0] + A[0] / la * c, q[1] + A[1] / la * c], e = [q[0] + B[0] / lb * c, q[1] + B[1] / lb * c], m = fine ? 4 : 2;
      for (let j = 0; j <= m; j++) { const t = j / m; path.push([s[0] * (1 - t) ** 2 + 2 * q[0] * t * (1 - t) + e[0] * t * t, s[1] * (1 - t) ** 2 + 2 * q[1] * t * (1 - t) + e[1] * t * t]); }
    }
    if (shut) path.push(path[0]);
    return [path, shut];
  });
  cut.set(key, out); return out;
}

// ---- helpers for outlines ----

// corners cut back a little, with a worn line down the middle of each
function bevel(line, b) {
  if (!b) return line;
  const out = [];
  line.forEach((p, i) => {
    const a = line[i - 1], c = line[i + 1]; if (!a || !c) { out.push(p); return; }
    const u = [p[0] - a[0], p[1] - a[1]], v = [c[0] - p[0], c[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), t = (u[0] * v[0] + u[1] * v[1]) / (lu * lv || 1);
    if (t > 0.8 || p[0] < 1e-4) { out.push(p); return; }
    const k = Math.min(b, lu * 0.4, lv * 0.4), A = [p[0] - u[0] / lu * k, p[1] - u[1] / lu * k], C = [p[0] + v[0] / lv * k, p[1] + v[1] / lv * k], turn = u[0] * v[1] - u[1] * v[0] > 0;
    out.push(A, [(A[0] + C[0] + p[0] * 2) / 4, (A[1] + C[1] + p[1] * 2) / 4, turn ? 220 : 0], C);
  });
  return out;
}
function rounded(path, r, closed) {
  const out = [], n = path.length;
  path.forEach((p, i) => {
    const a = path[i - 1] || (closed ? path[n - 2] : null), c = path[i + 1] || (closed ? path[1] : null); if (!a || !c) { out.push(p); return; }
    const u = unit(sub(a, p)), v = unit(sub(c, p)), k = Math.min(r, len(sub(a, p)) * 0.48, len(sub(c, p)) * 0.48); if (dot(u, v) < -0.985) { out.push(p); return; }
    const A = add(p, u, k), C = add(p, v, k); for (let j = 0; j <= 4; j++) { const t = j / 4; out.push(add(add([A[0] * (1 - t) ** 2, A[1] * (1 - t) ** 2, A[2] * (1 - t) ** 2], p, 2 * t * (1 - t)), C, t * t)); }
  });
  return out;
}
function inset(poly, b) {
  const n = poly.length;
  return poly.map((p, i) => { const a = poly[(i + n - 1) % n], c = poly[(i + 1) % n], u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([c[0] - p[0], c[1] - p[1], 0]), na = [-u[1], u[0]], nc = [-v[1], v[0]], k = 1 + na[0] * nc[0] + na[1] * nc[1], s = b / Math.max(0.3, k); return [p[0] + (na[0] + nc[0]) * s, p[1] + (na[1] + nc[1]) * s]; });
}
// an outline cut into triangles
// from afar an edge thinner than this is less than a dot on the screen, and is left out
const THIN = 0.036;

// how wide a panel of each sort of fence is
export const PANEL = { picket: 2.4, plankfence: 2.4, ironfence: 2.2, chainlink: 3, gardenwall: 2.5, railfence: 3, wirefence: 3.6, hedge: 2, guardrail: 3.81, jersey: 3.81 };

const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;
export function ears(poly) {
  const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const left = Array.from({ length: n }, (_, i) => (area > 0 ? i : n - 1 - i)), out = [], side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = n * n;
  while (left.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < left.length; i++) {
      const a = left[(i + left.length - 1) % left.length], b = left[i], c = left[(i + 1) % left.length], A = poly[a], B = poly[b], C = poly[c];
      if (side(A, B, C) <= 1e-12) continue;
      // a corner lying on one of these three (where a seam runs in to a hole) does not spoil it
      if (left.some((k) => k !== a && k !== b && k !== c && !same(poly[k], A) && !same(poly[k], B) && !same(poly[k], C) && side(A, B, poly[k]) >= 0 && side(B, C, poly[k]) >= 0 && side(C, A, poly[k]) >= 0)) continue;
      out.push([a, b, c]); left.splice(i, 1); cut = true; break;
    }
    if (!cut) { left.pop(); }
  }
  if (left.length === 3) out.push([left[0], left[1], left[2]]);
  return out;
}
export const arc = (x, y, r, from, to, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

const balls = [];
function sphere(n) {
  if (balls[n]) return balls[n];
  const t = (1 + Math.sqrt(5)) / 2; let P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
  let T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < n; k++) { const seen = new Map(), half = (a, b) => { const key = a < b ? a * 1e5 + b : b * 1e5 + a; if (!seen.has(key)) { seen.set(key, P.length); P.push(unit(add(P[a], P[b]))); } return seen.get(key); }; T = T.flatMap(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
  return (balls[n] = [P, T]);
}

// ---- what things are made of, by number (skins.js draws them) ----

const list = (names) => Object.fromEntries(names.split(' ').map((n, i) => [n, i]));
export const SKIN = list('SMOOTH BRUSHED GALV RUST RUBBER CLOTH WOOD OLDWOOD CONCRETE STONE BRICK PAVER FIELD BARK SOIL MOSS HAY STUCCO WICKER GRAVEL CLAY CARD WATER GLOW LEAFY');
export const SPRAY = list('BOX BROAD FERN FAN BLADE LONG BLOOM DAISY IVY REED CORN FROND MESH NEEDLE');
