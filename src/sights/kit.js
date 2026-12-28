// What the landmarks are built with. A model stands in its own measure: u metres
// east of its middle, y up from its ground, v south (turned with its city's
// streets). Every corner carries what it is made of and how far along and up its
// face it is, and material.js draws the brick, glass or turf from that, so each
// landmark is one mesh however much there is on it.
import { Panes, frame } from '../bldgen/soup.js';
import { TRADES } from '../glimpse/list.js';
import * as THREE from 'three';
import { M } from '../bldgen/layers.js';
import { trace } from './letters.js';
import { plan, PAINT } from './plan.js';

// what a face is made of: the building generator's own walls first (0 to 18)
export const K = { ...M, PLAIN: 20, GLASS: 21, PANEL: 22, LAMP: 23, SEATS: 24, TURF: 25, ASPHALT: 26, PARKING: 27, CONCRETE: 28, GOLD: 29, WATER: 31, FOIL: 32, WINDOWS: 33, SCREEN: 34, PAVERS: 35, LAWN: 36, COURT: 37, CLAY2: 38, METAL: 39, STANDS: 40, TALLWIN: 41, LANE: 42 };

export const TAU = Math.PI * 2;
export const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const rnd = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const tones = new Map(), hue = new THREE.Color();
// as the square root of light, so that eight bits are enough for dark colours too
const tone = (hex) => { let t = tones.get(hex); if (!t) { hue.set(hex); tones.set(hex, t = [hue.r, hue.g, hue.b].map((v) => Math.round(Math.sqrt(v) * 255))); } return t; };

export const rect = (u, v, w, d) => [[u - w / 2, v - d / 2], [u + w / 2, v - d / 2], [u + w / 2, v + d / 2], [u - w / 2, v + d / 2]];
export const circle = (u, v, r, n, from = 0, r2 = r) => Array.from({ length: n }, (_, i) => [u + Math.cos(from + (i / n) * TAU) * r, v + Math.sin(from + (i / n) * TAU) * r2]);
// a rounded box, from round (2) to nearly square (6)
export const oval = (u, v, a, b, power, n, from = 0) => Array.from({ length: n }, (_, i) => { const t = from + i / n * TAU, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power); return [u + c * k * a, v + s * k * b]; });
export const spin = (ring, a, u = 0, v = 0) => { const c = Math.cos(a), s = Math.sin(a); return ring.map(([x, z]) => [u + (x - u) * c - (z - v) * s, v + (x - u) * s + (z - v) * c]); };
// from close by: truer than what the map is painted with
const SURFACE = { paved: '#7d6a5c', stone: '#8b8478', grass: '#4d5f2c', lawn: '#47602a', water: '#1f3b40', concrete: '#8f8c84', gravel: '#8a7c66', clay: '#9a5836', sand: '#b79a68', asphalt: '#46484b', runway: '#4e4f50', apron: '#85837c' };
const winding = (ring) => ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
const ccw = (ring) => (winding(ring) < 0 ? [...ring].reverse() : ring);
// a ring pushed out by `d` all round
export function grow(ring, d) {
  const r = ccw(ring), n = r.length, normal = (s, e) => { const l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1; return [(e[1] - s[1]) / l, -(e[0] - s[0]) / l]; };
  return r.map((p, i) => { const m = normal(r[(i + n - 1) % n], p), k = normal(p, r[(i + 1) % n]), s = d / Math.max(0.35, 1 + m[0] * k[0] + m[1] * k[1]); return [p[0] + (m[0] + k[0]) * s, p[1] + (m[1] + k[1]) * s]; });
}

class Column { constructor(Type, n) { this.a = new Type(n); this.n = 0; } room(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } }

export class Kit {
  // `far`: the plain version for the skyline
  constructor(site, far = false) {
    this.site = site; this.far = far; this.w = site.w; this.d = site.d;
    this.#clear(far ? 2000 : 24000);
    this.pieces = []; this.made = 0; this.inside = false;
    // for what is made next: how much of the sky reaches it (1 outdoors), and how brightly it is lit from below at night
    // (`glow` may be a function of the spot). `hall`: behind its glass is one great lit room, not many small ones
    this.set = null; this.shade = 1; this.glow = 0; this.hall = site.model !== 'tower';
    this.walls = []; this.floors = []; this.items = []; this.texts = []; this.moving = []; this.lights = []; this.cars = []; this.hooks = []; this.strolls = []; this.rails = []; this.panes = new Panes();
  }

  #clear(room) {
    this.pos = new Column(Float32Array, room * 3); this.nor = new Column(Int8Array, room * 4); this.col = new Column(Uint8Array, room * 4); this.face = new Column(Float32Array, room * 2); this.more = new Column(Uint8Array, room * 4); this.index = new Column(Uint32Array, room * 2);
  }

  // Everything so far becomes a piece of its own, a mesh that is drawn or left out by
  // itself. `inside`: only seen by whoever is at the door or through it
  cut(inside = this.inside) { if (!this.index.n) return; this.made += this.index.n / 3; this.pieces.push({ geometry: this.geometry(), inside }); this.#clear(24000); }
  // what is made from here on is indoors, `shade` of the sky reaching it; or it is not
  // `roof`: whether what is drawn from here on is under one, and out of the sun
  enter(shade = 0.3, roof = true) { this.cut(); this.inside = true; this.shade = shade; this.roofed = roof; }
  leave() { this.cut(); this.inside = false; this.shade = 1; this.roofed = false; }

  get triangles() { return this.made + this.index.n / 3; }

  // what `make` puts down goes at (u, v), turned so that its south faces `yaw`, and `y` up. One can hold another
  at(u, v, yaw, make, y = 0) {
    const was = this.set, [x, up, z] = this.#to(u, y, v), a = (was?.yaw || 0) + yaw;
    this.set = { u: x, v: z, y: up, yaw: a, c: Math.cos(a), s: Math.sin(a) };
    try { return make(this); } finally { this.set = was; }
  }
  #to(u, y, v) { const t = this.set; return t ? [t.u + u * t.c + v * t.s, y + t.y, t.v - u * t.s + v * t.c] : [u, y, v]; }
  #wall(a, b, top) { const p = this.#to(a[0], top, a[1]), q = this.#to(b[0], top, b[1]); this.walls.push(p[0], p[2], q[0], q[2], p[1]); }
  // a floor to stand on, `at` telling its height at a spot of its own box, or null
  #floor(u0, u1, v0, v1, at) {
    const t = this.set; if (!t) { this.floors.push({ u0, u1, v0, v1, at }); return; }
    const cs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => this.#to(u, 0, v)), us = cs.map((c) => c[0]), vs = cs.map((c) => c[2]);
    this.floors.push({ u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), at: (x, z, y) => { const a = x - t.u, b = z - t.v, u = a * t.c - b * t.s, v = a * t.s + b * t.c; if (u < u0 || u > u1 || v < v0 || v > v1) return null; const h = at(u, v, y == null ? y : y - t.y); return h == null ? null : h + t.y; } });
  }

  // ---- triangles ----

  #corner(p, n, colour, kind, f) {
    const { pos, nor, col, face, more, set } = this, t = tone(colour), i = pos.n / 3, lit = typeof this.glow === 'function' ? this.glow(p) : this.glow;
    if (set) { p = [set.u + p[0] * set.c + p[2] * set.s, p[1] + set.y, set.v - p[0] * set.s + p[2] * set.c]; n = [n[0] * set.c + n[2] * set.s, n[1], n[2] * set.c - n[0] * set.s]; }
    pos.room(3); nor.room(4); col.room(4); face.room(2); more.room(4);
    pos.a[pos.n++] = p[0]; pos.a[pos.n++] = p[1]; pos.a[pos.n++] = p[2];
    nor.a[nor.n++] = Math.round(n[0] * 127); nor.a[nor.n++] = Math.round(n[1] * 127); nor.a[nor.n++] = Math.round(n[2] * 127); nor.n++;
    col.a[col.n++] = t[0]; col.a[col.n++] = t[1]; col.a[col.n++] = t[2]; col.a[col.n++] = kind;
    face.a[face.n++] = f[0]; face.a[face.n++] = f[1];
    more.a[more.n++] = this.shade * 255; more.a[more.n++] = Math.max(lit, this.hall && kind === K.GLASS ? 0.8 : 0) * 255; more.a[more.n++] = this.roofed ? 255 : 0; more.n++;
    return i;
  }

  // seen from the side `out` points to. `ns` gives each corner a normal of its own
  poly(ps, colour, kind, out, fs, ns) {
    const [a, b, c] = ps, ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], q = ps[3] || c, gx = q[0] - a[0] || c[0] - a[0], gy = q[1] - a[1], gz = q[2] - a[2], hx = c[0] - a[0], hy = c[1] - a[1], hz = c[2] - a[2];
    let nx = ey * hz - ez * hy, ny = ez * hx - ex * hz, nz = ex * hy - ey * hx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) { nx = hy * gz - hz * gy; ny = hz * gx - hx * gz; nz = hx * gy - hy * gx; l = Math.hypot(nx, ny, nz); if (l < 1e-7) return; }
    nx /= l; ny /= l; nz /= l;
    const back = out && nx * out[0] + ny * out[1] + nz * out[2] < 0, n = back ? [-nx, -ny, -nz] : [nx, ny, nz];
    const at = ps.map((p, i) => this.#corner(p, ns ? ns[i] : n, colour, kind, fs ? fs[i] : [Math.abs(ny) > 0.7 ? p[0] : p[0] * Math.abs(nz) + p[2] * Math.abs(nx), Math.abs(ny) > 0.7 ? p[2] : p[1]]));
    const ix = this.index; ix.room(6);
    for (let i = 2; i < ps.length; i++) { ix.a[ix.n++] = at[0]; ix.a[ix.n++] = at[back ? i : i - 1]; ix.a[ix.n++] = at[back ? i - 1 : i]; }
  }
  tri(a, b, c, colour, kind, out, fs) { this.poly([a, b, c], colour, kind, out, fs); }
  quad(a, b, c, d, colour, kind, out, fs) { this.poly([a, b, c, d], colour, kind, out, fs); }
  // seen from both sides
  sheet(ps, colour, kind, fs, back = colour) { const [a, b, c] = ps, n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]; this.poly(ps, colour, kind, n, fs); this.poly(ps, back, kind, n.map((v) => -v), fs); }

  flat(ring, y, colour, kind = K.PLAIN, up = 1, holes = []) {
    const outer = ccw(ring).map((p) => new THREE.Vector2(p[0], p[1])), inner = holes.map((h) => [...ccw(h)].reverse().map((p) => new THREE.Vector2(p[0], p[1]))), all = [...outer, ...inner.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(outer, inner)) this.poly(t.map((i) => [all[i].x, y, all[i].y]), colour, kind, [0, up, 0]);
  }

  // an outline stood up from y0 to y1; `top` is the outline it ends at, if it tapers.
  // `soft`: a round thing, shaded smoothly round its corners
  prism(ring, y0, y1, colour, kind = K.PLAIN, { top, roof = colour, roofKind = K.PLAIN, soft = false, holes = [], along = 0, skip = null, under = null } = {}) {
    const lower = ccw(ring), upper = top ? ccw(top) : lower, n = lower.length, wall = [];
    for (let i = 0; i < n; i++) { const a = lower[i], b = lower[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; wall.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l, l]); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = lower[i], b = lower[j], c = upper[j], d = upper[i], [nx, nz, l] = wall[i], s = along; along += l;
      if (l < 1e-4 || skip?.(i)) continue;
      const lean = ((d[0] + c[0] - a[0] - b[0]) * nx + (d[1] + c[1] - a[1] - b[1]) * nz) / 2 / Math.max(0.01, y1 - y0), k = 1 / Math.hypot(1, lean);
      let ns = null;
      if (soft) { const p = wall[(i + n - 1) % n], q = wall[j], u = (m, o) => { const x = m[0] + o[0], z = m[1] + o[1], w = Math.hypot(x, z) || 1; return [x / w * k, -lean * k, z / w * k]; }, n0 = u(p, wall[i]), n1 = u(wall[i], q); ns = [n0, n1, n1, n0]; }
      this.poly([[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], colour, kind, [nx, -lean, nz], [[s, y0], [s + l, y0], [s + l, y1], [s, y1]], ns);
    }
    if (roof !== null) this.flat(upper, y1, roof, roofKind, 1, holes);
    if (under && !this.far) this.flat(lower, y0, under === true ? colour : under, kind, -1, holes);
  }
  box(u, v, w, d, y0, y1, colour, kind = K.PLAIN, extra) { this.prism(rect(u, v, w, d), y0, y1, colour, kind, extra); }
  // turned by `a`
  bar(u, v, w, d, a, y0, y1, colour, kind = K.PLAIN, extra) { this.prism(spin(rect(u, v, w, d), a, u, v), y0, y1, colour, kind, extra); }
  // a ledge standing proud of an outline
  band(ring, y0, y1, reach, colour, kind = K.PLAIN, { hollow = false, ...top } = {}) { const out = grow(ring, reach); this.prism(out, y0, y1, colour, kind, hollow ? { roof: null } : top); if (hollow) this.flat(out, y1, colour, kind, 1, [ring]); this.flat(out, y0, colour, kind, -1, hollow ? [ring] : []); }
  cone(u, v, r0, r1, y0, y1, n, colour, kind = K.PLAIN, roof = colour) { this.prism(circle(u, v, r0, n), y0, y1, colour, kind, { top: circle(u, v, Math.max(0.02, r1), n), roof: r1 > 0.03 ? roof : null, soft: n > 7 }); }
  // turned on a lathe: [radius, height] from the bottom up. Smooth where the line bends gently
  lathe(u, v, line, n, colour, kind = K.PLAIN, from = 0, sweep = TAU) {
    const m = line.length, slope = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(m - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    let up = 0;
    for (let i = 1; i < m; i++) {
      const [r0, y0] = line[i - 1], [r1, y1] = line[i], l = Math.hypot(r1 - r0, y1 - y0), own = [(y1 - y0) / l, -(r1 - r0) / l], pick = (s) => (s[0] * own[0] + s[1] * own[1] > 0.86 ? s : own), s0 = pick(slope[i - 1]), s1 = pick(slope[i]), big = Math.max(r0, r1);
      for (let k = 0; k < n; k++) {
        const a = from + k / n * sweep, b = from + (k + 1) / n * sweep, p = (t, r, y) => [u + Math.cos(t) * r, y, v + Math.sin(t) * r], q = (t, s) => [Math.cos(t) * s[0], s[1], Math.sin(t) * s[0]], mid = (a + b) / 2;
        this.poly([p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1)], colour, kind, [Math.cos(mid) * own[0], own[1], Math.sin(mid) * own[0]], [[a * big, up], [b * big, up], [b * big, up + l], [a * big, up + l]], [q(a, s0), q(b, s0), q(b, s1), q(a, s1)]);
      }
      up += l;
    }
  }
  // a skin through rows of points, all as long. `toward`: a spot inside it (or outside, `inward`)
  skin(rows, colour, kind, { closed = false, toward = null, inward = false, scale = 1, both = false, face = null } = {}) {
    const m = rows.length, n = rows[0].length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const at = (i, j) => rows[clamp(i, 0, m - 1)][closed ? (j + n) % n : clamp(j, 0, n - 1)], norm = (i, j) => { const v = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))), l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
    const ns = rows.map((r, i) => r.map((_, j) => norm(i, j))), across = [0];
    for (let j = 1; j <= n; j++) across.push(across[j - 1] + Math.hypot(...sub(at(m >> 1, j), at(m >> 1, j - 1))));
    let up = 0;
    for (let i = 1; i < m; i++) {
      const l = Math.hypot(...sub(at(i, n >> 1), at(i - 1, n >> 1)));
      for (let j = 0; j < (closed ? n : n - 1); j++) {
        const a = at(i - 1, j), b = at(i - 1, j + 1), c = at(i, j + 1), d = at(i, j), g = [0, 1, 2].map((k) => (a[k] + b[k] + c[k] + d[k]) / 4), n0 = ns[i - 1][j]; let sign = 1;
        if (toward) { const o = sub(g, toward); sign = (n0[0] * o[0] + n0[1] * o[1] + n0[2] * o[2] > 0) !== inward ? 1 : -1; } else sign = n0[1] >= 0 ? 1 : -1;
        const nn = [ns[i - 1][j], ns[i - 1][(j + 1) % n], ns[i][(j + 1) % n], ns[i][j]].map((v) => v.map((x) => x * sign)), f = face ? [face(i - 1, j), face(i - 1, j + 1), face(i, j + 1), face(i, j)] : [[across[j] * scale, up * scale], [across[j + 1] * scale, up * scale], [across[j + 1] * scale, (up + l) * scale], [across[j] * scale, (up + l) * scale]];
        this.poly([a, b, c, d], colour, kind, nn[0], f, nn);
        if (both) this.poly([a, b, c, d], colour, kind, nn[0].map((x) => -x), f, nn.map((v) => v.map((x) => -x)));
      }
      up += l;
    }
  }

  // a rod from a to b
  rod(a, b, r, colour, sides = 5, kind = K.METAL, r1 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, k = d.map((x) => x / l);
    let e = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; e = [k[1] * e[2] - k[2] * e[1], k[2] * e[0] - k[0] * e[2], k[0] * e[1] - k[1] * e[0]];
    const el = Math.hypot(...e); e = e.map((x) => x / el);
    const f = [k[1] * e[2] - k[2] * e[1], k[2] * e[0] - k[0] * e[2], k[0] * e[1] - k[1] * e[0]], side = (t) => e.map((x, i) => x * Math.cos(t) + f[i] * Math.sin(t)), p = (o, at, q) => [at[0] + o[0] * q, at[1] + o[1] * q, at[2] + o[2] * q];
    for (let i = 0; i < sides; i++) { const t0 = (i + 0.5) / sides * TAU, t1 = (i + 1.5) / sides * TAU, s = side(t0), t = side(t1), w = r * TAU / sides; this.poly([p(s, a, r), p(t, a, r), p(t, b, r1), p(s, b, r1)], colour, kind, side((t0 + t1) / 2), [[i * w, 0], [i * w + w, 0], [i * w + w, l], [i * w, l]], sides > 5 ? [s, t, t, s] : null); }
  }
  // a square beam from a to b, `w` across and `h` deep
  beam(a, b, w, h, colour, kind = K.METAL) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1e-3, s = [-dz / l * w / 2, dx / l * w / 2], c = (p, i, j) => [p[0] + s[0] * i, p[1] + (j ? 0 : -h), p[2] + s[1] * i], L = Math.hypot(l, b[1] - a[1]);
    for (const i of [-1, 1]) this.poly([c(a, i, 0), c(b, i, 0), c(b, i, 1), c(a, i, 1)], colour, kind, [s[0] * i, 0, s[1] * i], [[0, 0], [L, 0], [L, h], [0, h]]);
    for (const j of [0, 1]) this.poly([c(a, -1, j), c(b, -1, j), c(b, 1, j), c(a, 1, j)], colour, kind, [0, j ? 1 : -1, 0], [[0, 0], [L, 0], [L, w], [0, w]]);
  }
  // a lattice girder: two chords and the struts between
  truss(a, b, high, colour, { bays = 8, r = 0.18, wide = 0 } = {}) {
    if (this.far) { this.beam([a[0], a[1], a[2]], b, Math.max(0.6, wide), high, colour); return; }
    const at = (k, y) => [mix(a[0], b[0], k), mix(a[1], b[1], k) + y, mix(a[2], b[2], k)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, o = wide / 2, off = (p, s) => [p[0] - dz / l * o * s, p[1], p[2] + dx / l * o * s];
    for (const s of wide ? [-1, 1] : [0]) { this.rod(off(at(0, 0), s), off(at(1, 0), s), r * 1.3, colour, 5); this.rod(off(at(0, -high), s), off(at(1, -high), s), r * 1.3, colour, 5); for (let i = 0; i < bays; i++) this.rod(off(at(i / bays, i % 2 ? -high : 0), s), off(at((i + 1) / bays, i % 2 ? 0 : -high), s), r * 0.8, colour, 4); }
    if (wide) for (let i = 0; i <= bays; i++) { this.rod(off(at(i / bays, 0), -1), off(at(i / bays, 0), 1), r * 0.7, colour, 4); this.rod(off(at(i / bays, -high), -1), off(at(i / bays, -high), 1), r * 0.7, colour, 4); }
  }
  // a flight of steps going up from (u0,v0) to (u1,v1), `wide` across; people can walk on it
  steps(u0, v0, u1, v1, wide, y0, y1, colour, kind = K.CONCRETE) {
    const n = Math.max(1, Math.round((y1 - y0) / 0.165)), du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv), a = Math.atan2(dv, du);
    if (this.far) { this.bar((u0 + u1) / 2, (v0 + v1) / 2, l, wide, a, y0 - 0.4, (y0 + y1) / 2, colour, kind); return; }
    for (let i = 0; i < n; i++) { const s = (i + 0.5) / n, from = i / n, mid = (from + 1) / 2; this.bar(u0 + du * mid, v0 + dv * mid, l * (1 - from), wide, a, y0 + (y1 - y0) * i / n - (i ? 0 : 0.4), y0 + (y1 - y0) * (i + 1) / n, colour, kind); void s; }
    const c = Math.cos(a), s = Math.sin(a);
    this.#floor(Math.min(u0, u1) - wide, Math.max(u0, u1) + wide, Math.min(v0, v1) - wide, Math.max(v0, v1) + wide, (u, v) => { const x = (u - u0) * c + (v - v0) * s, z = (v - v0) * c - (u - u0) * s; return x < 0 || x > l || Math.abs(z) > wide / 2 ? null : y0 + (y1 - y0) * x / l; });
  }

  // ---- what it does ----

  // walls people and cars run into, up to `top` over its ground. `gaps`: which sides are open
  solid(ring, top, gaps = null, base = 0) { for (let i = 0; i < ring.length; i++) if (!gaps?.(i)) this.#wall(ring[i], ring[(i + 1) % ring.length], top); void base; }
  // where people walk: a line of spots on the ground
  stroll(...line) { if (!this.far) this.strolls.push(this.set ? line.map(([u, v, ...more]) => { const p = this.#to(u, 0, v); return [p[0], p[2], ...more]; }) : line); }
  // a rail upstairs: nothing to whoever walks under it
  rail(a, b, y) { const p = this.#to(a[0], y, a[1]), q = this.#to(b[0], y, b[1]); this.rails.push(p[0], p[2], q[0], q[2], p[1] + 1.1, p[1] - 0.4); }
  wall(a, b, top) { this.#wall(a, b, top); }
  post(u, v, r, top) { this.solid(circle(u, v, r, 6), top); }
  // ground over the ground: a terrace, a stage, a pool's edge
  deck(u, v, w, d, y) { this.#floor(u - w / 2, u + w / 2, v - d / 2, v + d / 2, () => y); }
  // the forge's own things: benches, lamps, flags (forge/kinds). `yaw` 0 looks south
  // a shop with glass to its front and a furnished room behind it (glimpse/): from
  // its left end to its right as seen from outside, along u or v. `trade` as in TRADES
  front(u0, v0, u1, v1, { y = 0, h = 2.9, top = 3.8, trade = 'shop', name = '', colour = '#2b3a44', frame: rim = '#22262a', seed = 1, layer = null, use = 1, ink = '#ffffff', tall = null } = {}) {
    if (this.far) return;
    const f = frame([u1, v1], [u0, v0]), L = f.len, along = Math.abs(f.tx) > 0.5, fits = TRADES[trade] || TRADES.shop, rooms = Math.max(1, Math.round(L / (use === 3 ? 9 : 6.2))), n = Math.max(rooms, Math.round(L / 1.6)), way = Math.floor(n / 2), was = this.glow, o = this.#to(f.ox, 0, f.oz), t = this.set, hung = t ? { ox: o[0], oz: o[2], tx: f.tx * t.c + f.tz * t.s, tz: f.tz * t.c - f.tx * t.s, nx: f.nx * t.c + f.nz * t.s, nz: f.nz * t.c - f.nx * t.s, len: f.len } : f, up = o[1];
    const slab = (a, b, y0, y1, d0, d1, c, kind = K.PANEL, o) => { const m = (a + b) / 2, d = (d0 + d1) / 2, u = f.ox + f.tx * m + f.nx * d, v = f.oz + f.tz * m + f.nz * d; this.box(u, v, along ? b - a : d1 - d0, along ? d1 - d0 : b - a, y + y0, y + y1, c, kind, { under: true, ...o }); };
    for (let i = 0; i < n; i++) {
      const a = i * L / n, b = a + L / n, door = i === way && use !== 3, room = Math.min(rooms - 1, Math.floor((i + 0.5) / n * rooms)), low = door ? 0.06 : 0.32;
      this.panes.add(hung, a, b, up + y + low, up + y + h, 0.02, low, tall ?? h + 0.35, seed * 31 + room, use, { u0: room * L / rooms, u1: (room + 1) * L / rooms, layer: layer ?? fits[(seed + room) % fits.length] });
      if (!door) slab(a, b, 0, 0.32, -0.04, 0.07, colour); else { slab(a + 0.06, b - 0.06, 1, 1.05, 0.03, 0.1, '#c9ccca', K.METAL); slab(a, a + 0.1, 0, h, 0, 0.09, rim, K.METAL); }
      slab(a - 0.03, a + 0.03, 0, h, 0, 0.07, rim, K.METAL);
    }
    for (const u of [0, L]) slab(u - 0.12, u + 0.12, 0, top, -0.05, 0.12, colour); slab(0, L, h, top, -0.05, 0.16, colour);
    if (name) { const m = L / 2; this.sign(name, f.ox + f.tx * m + f.nx * 0.19, y + h + (top - h) * 0.14, f.oz + f.tz * m + f.nz * 0.19, Math.atan2(f.nx, f.nz), Math.min(L * 0.9, name.length * (top - h) * 0.62), (top - h) * 0.72, { ink, lit: 1.2, day: 0.5 }); }
    this.glow = was;
  }
  // glass alone, in a wall from left to right as seen from outside, with a furnished room behind it.
  // `use`: 0 a home, 1 a shop, 2 an office, 3 a lobby, 4 stained glass
  pane(u0, v0, u1, v1, y0, y1, { trade = 'flat', use = 0, seed = 1, floor = y0 - 0.8, tall = null, out = 0.02 } = {}) {
    if (this.far) return;
    const fits = TRADES[trade] || TRADES.flat, a = this.#to(u1, y0, v1), b = this.#to(u0, y0, v0), f = frame([a[0], a[2]], [b[0], b[2]]), up = a[1] - y0;
    this.panes.add(f, 0, f.len, y0 + up, y1 + up, out, y0 - floor, tall ?? y1 - floor + 0.5, seed, use, { u0: -0.6, u1: f.len + 0.6, layer: fits[seed % fits.length] });
  }
  // a floor of any shape: `at(u, v)` is its height there, or null
  floor(u0, u1, v0, v1, at) { this.#floor(u0, u1, v0, v1, at); }
  item(kind, u, v, yaw = 0, more = {}) { if (this.far) return; const p = this.#to(u, more.y || 0, v); this.items.push({ kind, ...more, u: p[0], v: p[2], y: p[1], yaw: yaw + (this.set?.yaw || 0) }); }
  // a car left in a bay, nose along `yaw`
  car(u, v, yaw) { if (this.far) return; const p = this.#to(u, 0, v); this.cars.push([p[0], p[2], yaw + (this.set?.yaw || 0)]); }
  // painted letters on a board, a wall or a screen: signs.js. `yaw` 0 looks south
  sign(text, u, y, v, yaw, w, h, about = {}) { if (this.far && !about.far) return; const p = this.#to(u, y, v); this.texts.push({ text, w, h, ...about, u: p[0], y: p[1], v: p[2], yaw: yaw + (this.set?.yaw || 0) }); }
  // letters with a thickness, `high` metres tall (letters.js). `lean`: metres out for each metre up
  letters(text, u, y, v, yaw, high, colour, { deep = 0.5, kind = K.LAMP, lean = 0, side = '#8a8d90', face, spread = 1 } = {}) {
    const { shapes, wide } = trace(text, face), c = Math.cos(yaw), s = Math.sin(yaw), W = wide * high * spread;
    const at = (p, z) => { const x = p.x * high * spread - W / 2, up = p.y * high, o = z + up * lean; return [u + x * c + o * s, y + up, v - x * s + o * c]; };
    for (const { shape, holes } of shapes) {
      const all = [...shape, ...holes.flat()];
      for (const t of THREE.ShapeUtils.triangulateShape(shape, holes)) { this.poly(t.map((i) => at(all[i], deep)), colour, kind, [s, 0, c]); if (!this.far) this.poly(t.map((i) => at(all[i], 0)), side, K.METAL, [-s, 0, -c]); }
      if (!this.far) for (const r of [shape, ...holes]) r.forEach((p, i) => { const e = r[(i + 1) % r.length], dx = e.x - p.x, dy = e.y - p.y; this.poly([at(p, 0), at(e, 0), at(e, deep), at(p, deep)], side, K.METAL, [dy * c, -dx, -dy * s]); });
    }
    return W;
  }

  // letters painted on the ground, `high` metres tall and no wider than `most`, to be read by whoever looks from the side `yaw` faces
  lay(text, u, v, yaw, high, colour, y, most = 1e9) {
    if (this.far) return;
    const { shapes, wide } = trace(text), h = Math.min(high, most / wide), c = Math.cos(yaw), s = Math.sin(yaw);
    for (const { shape, holes } of shapes) { const all = [...shape, ...holes.flat()].map((p) => { const x = (p.x - wide / 2) * h, z = (0.5 - p.y) * h; return [u + x * c + z * s, y, v - x * s + z * c]; }); for (const t of THREE.ShapeUtils.triangulateShape(shape, holes)) this.poly(t.map((i) => all[i]), colour, K.PLAIN, [0, 1, 0]); }
  }

  // ---- whole pieces that many of them share ----

  // the ground it stands on, wall to wall, with holes for what is drawn otherwise. `rim` reaches
  // out to the pavements round it
  ground(colour, kind, holes = [], y = 0.05) {
    if (this.far) return;             // the map is painted there already
    const [w, n, e, s] = this.site.rim || [3, 3, 3, 3];
    this.flat([[-this.w / 2 - w, -this.d / 2 - n], [this.w / 2 + e, -this.d / 2 - n], [this.w / 2 + e, this.d / 2 + s], [-this.w / 2 - w, this.d / 2 + s]], y, colour, kind, 1, holes);
  }
  // its lawns, paving, water and paths, as the map has them (plan.js). `skip`: kinds the model draws itself
  grounds({ skip = [], holes = [], tint = {} } = {}) {
    if (this.far) return;
    const p = plan(this.site), made = { grass: K.LAWN, lawn: K.LAWN, paved: K.PAVERS, stone: K.PAVERS, asphalt: K.ASPHALT, runway: K.LANE, apron: K.LANE, concrete: K.CONCRETE, water: K.WATER, sand: K.CLAY2, clay: K.CLAY2, gravel: K.CLAY2, turf: K.TURF }, hue = (k) => tint[k] || SURFACE[k] || PAINT[k];
    this.ground(hue(p.base), made[p.base], holes);
    p.areas.forEach((a, i) => { if (a.lot) this.lot(...a.lot, 0.062 + i * 0.002); else if (!skip.includes(a.kind)) this.flat(a.ring, 0.062 + i * 0.002, hue(a.kind), made[a.kind]); });
    p.paths.forEach((a, i) => { if (!skip.includes(a.kind)) this.strip(a.line, a.wide, 0.09 + i * 0.003, hue(a.kind), made[a.kind]); });
  }
  // a flat ribbon along a line
  strip(line, wide, y, colour, kind) {
    const n = line.length, side = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * wide / 2, (b[0] - a[0]) / l * wide / 2]; });
    let run = 0;
    for (let i = 1; i < n; i++) { const a = line[i - 1], b = line[i], s = side[i - 1], t = side[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.poly([[a[0] - s[0], y, a[1] - s[1]], [b[0] - t[0], y, b[1] - t[1]], [b[0] + t[0], y, b[1] + t[1]], [a[0] + s[0], y, a[1] + s[1]]], colour, kind, [0, 1, 0], [[run, -wide / 2], [run + l, -wide / 2], [run + l, wide / 2], [run, wide / 2]]); run += l; }
  }

  // rows of parking bays, two and two with a lane between. Cars stand in some of them
  lot(u, v, w, d, full = 0.4, y = 0.06, colour = '#4b4d50') {
    this.flat(rect(u, v, w, d), y, colour, K.ASPHALT);
    if (this.far) return;
    const rows = Math.floor(d / 16.8), pad = (d - rows * 16.8) / 2, bays = Math.floor((w - 12) / 2.7), left = u - bays * 1.35;
    for (let r = 0; r < rows; r++) for (const s of [-1, 1]) {
      const mid = v - d / 2 + pad + (r + 0.5) * 16.8, far = mid + s * 8.4, near = mid + s * 3.3;
      this.poly([[left, y + 0.012, near], [left + bays * 2.7, y + 0.012, near], [left + bays * 2.7, y + 0.012, far], [left, y + 0.012, far]], colour, K.PARKING, [0, 1, 0], [[0, 0], [bays * 2.7, 0], [bays * 2.7, 5.1], [0, 5.1]]);
      for (let b = 0; b < bays; b++) if (rnd(b + u, r * 7 + s, v) < full * (1.35 - b / bays * 0.7)) this.car(left + (b + 0.5) * 2.7, (near + far) / 2, s * (rnd(b, r, s + 5) < 0.8 ? 1 : -1) > 0 ? 0 : Math.PI);
    }
    for (let r = 0; r <= rows; r += 2) for (let q = u - w / 2 + 20; q < u + w / 2 - 10; q += 44) this.item('lightmast', q, v - d / 2 + pad + r * 16.8, 0);
  }
  // a car park of several floors, open at the sides
  garage(u, v, w, d, floors, colour = '#b9b4a8') {
    const h = 3.1;
    for (let f = 0; f <= floors; f++) { this.box(u, v, w, d, f * h - 0.45, f * h, colour, K.CONCRETE, { roof: f === floors ? '#9b988f' : '#8b8880', roofKind: K.CONCRETE }); this.flat(rect(u, v, w, d), f * h - 0.45, '#77746c', K.CONCRETE, -1); this.prism(rect(u, v, w, d), f * h, f * h + 1.05, colour, K.CONCRETE, { roof: null }); if (!this.far) this.prism(rect(u, v, w - 0.4, d - 0.4).reverse(), f * h, f * h + 1.05, colour, K.CONCRETE, { roof: null }); }
    if (this.far) this.box(u, v, w - 3, d - 3, 0, floors * h, '#26272a', K.PLAIN); else { for (let a = -w / 2 + 0.5; a <= w / 2; a += (w - 1) / Math.round(w / 9)) for (const b of [-d / 2 + 0.5, d / 2 - 0.5]) this.box(u + a, v + b, 0.7, 0.7, 0, floors * h, colour, K.CONCRETE); for (const a of [-1, 1]) this.box(u + a * w * 0.32, v, 5, 7, 0, floors * h + 4, colour, K.CONCRETE); this.box(u, v, w * 0.5, 0.5, 0, floors * h, '#6b6962', K.CONCRETE); }
    this.solid(rect(u, v, w, d), floors * h + 1);
  }
  // something that moves: made in its own measure, `copies` of it set by `pose(i, matrix, how far)`,
  // where how far (0 to 1, or an angle) is what index.js keeps under `key`
  part(make, about = {}) { const p = new Kit(this.site, this.far); p.shade = this.shade; make(p); const t = this.set, own = { kit: p, copies: 1, key: 'turn', pose: (i, m) => m.identity(), ...about }, { pose } = own; if (t) { const put = new THREE.Matrix4().makeRotationY(t.yaw).setPosition(t.u, t.y, t.v); own.pose = (i, m, at) => { pose(i, m, at); m.premultiply(put); }; } this.moving.push(own); }

  geometry() {
    const g = new THREE.BufferGeometry(), n = this.pos.n / 3, set = (name, c, size, norm) => g.setAttribute(name, new THREE.BufferAttribute(c.a.slice(0, c.n), size, norm));
    set('position', this.pos, 3); set('normal', this.nor, 4, true); set('color', this.col, 4, true); set('face', this.face, 2); set('more', this.more, 4, true);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.index.a.slice(0, this.index.n) : new Uint16Array(this.index.a.subarray(0, this.index.n)), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
