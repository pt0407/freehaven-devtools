// The surface of the streets, worked out rather than laid road by road. Every
// spot knows how far it is from each roadway near it; where that runs out is the
// kerb, and a pavement's width beyond is where the pavement stops. Two streets
// meeting have their distances blended, which rounds the corner as a mason would.
// Nothing can lie across a road, however oddly the streets come together.
import * as THREE from 'three';
import { WIDE, fast } from './scale.js';

export const ROADWAY = 0.125, PAINT = 0.137, KERB = 0.17, WALKWAY = 3.6 * WIDE;
const ROUND = 5.6;          // how far two kerbs blend: a corner about 4.7 m in radius
const TAR = 0, FLAGS = 1, STONE = 2, WHITE = 3, YELLOW = 4, PAD = 5, RED = 6;

// expressways and ramps have no pavement and nobody crosses them; the parkways
// that are really streets do
export { fast };
// the wide ones with a red lane for buses
const BUSES = /^(1|2|3|5|6|8|LEXINGTON|MADISON|AMSTERDAM|COLUMBUS|WEBSTER|NOSTRAND|UTICA|FLATBUSH|BEDFORD) AVE|^BROADWAY$|^(W|E) +(14|23|34|42|57|86|125|181) ST|^FORDHAM RD|^JAMAICA AVE|^WOODHAVEN BLVD/;

// ---- how far from the road ----

export class Field {
  constructor() { this.list = []; this.roads = []; }

  // a stretch of road from a to b, starting `s` metres along it
  stretch(ax, az, bx, bz, half, walk, group, road, s) {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) return;
    this.list.push({ ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len, half, walk, group, road, s });
  }

  // a round of roadway, where a street bends or streets meet
  round(x, z, half, walk, group, road, s) { this.list.push({ ax: x, az: z, dx: 1, dz: 0, len: 0, half, walk, group, road, s }); }

  // sets f (below 0 on the road), s (below 0 out to the back of the pavement),
  // near (what it is nearest to) and other (how far the next street is)
  at(x, z) {
    let a = 1e9, b = 1e9, ga = -1, gb = -1, s = 1e9, near = null;
    for (const p of this.list) {
      const rx = x - p.ax, rz = z - p.az, u = rx * p.dx + rz * p.dz, v = Math.abs(rz * p.dx - rx * p.dz);
      const du = u < 0 ? -u : u - p.len, dv = v - p.half;
      let d;
      if (p.len === 0) d = Math.hypot(rx, rz) - p.half;
      else if (du <= 0) d = dv > du ? dv : du;
      else if (dv <= 0) d = du;
      else d = Math.sqrt(du * du + dv * dv);
      if (d - p.walk < s) s = d - p.walk;
      if (p.group === ga) { if (d < a) { a = d; if (p.len) near = p; } } else if (d < a) { b = a; gb = ga; a = d; ga = p.group; if (p.len) near = p; } else if (d < b) { b = d; gb = p.group; }
    }
    const h = Math.max(ROUND - (b - a), 0) / ROUND;
    this.f = a - h * h * ROUND / 4;
    this.s = Math.min(s, this.f + (s - a));
    this.near = near;
    this.other = b;
    return this;
  }
}

// ---- the surface ----

class Sheet {
  constructor() { this.pos = []; this.nor = []; this.flat = []; this.pave = []; }

  put(x, y, z, nx, ny, nz, s, o, kind, half) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.flat.push(s, o);
    this.pave.push(kind, half);
  }

  *geometry() {
    const g = new THREE.BufferGeometry(), nor = new Int8Array(this.nor.length / 3 * 4);      // (in fours: the chip takes no threes of bytes, and the browser would repack them)
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    yield;
    for (let i = 0, k = 0; i < nor.length; i += 4) for (let j = 0; j < 3; j++) nor[i + j] = Math.round(this.nor[k++] * 127);
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    yield;
    g.setAttribute('flat2', new THREE.BufferAttribute(new Float32Array(this.flat), 2));
    g.setAttribute('pave', new THREE.BufferAttribute(new Float32Array(this.pave), 2));
    yield;
    g.computeBoundingSphere();
    return g;
  }
}

// the part of a polygon where value `k` of each corner is below 0 (or above).
// Corners are [x, z, f, s]
function clip(poly, k, below) {
  const out = [], sign = below ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], a = p[k] * sign, b = q[k] * sign;
    if (a <= 0) out.push(p);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = a / (a - b), c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t];
      c[k] = 0;
      out.push(c);
    }
  }
  return out.length > 2 ? out : null;
}

// one square of the map, size `wide` with its corner at (x0, z0). Gives way now
// and then, so that it can be done a little each frame
export function* pave({ x0, z0, wide, field, pieces, ground, skip, trims }) {
  const sheet = new Sheet(), unit = 0.5, n = wide / unit + 1;
  const F = new Float32Array(n * n).fill(NaN), S = new Float32Array(n * n);
  const look = (i, j) => {
    const at = i * n + j;
    if (F[at] !== F[at]) { field.at(x0 + i * unit, z0 + j * unit); F[at] = field.f; S[at] = field.s; }
    return at;
  };
  // one flat polygon, with its texture laid along the street it belongs to
  const lay = (poly, kind, lift, seg, half) => {
    const put = (p) => {
      const rx = p[0] - seg.ax, rz = p[1] - seg.az;
      sheet.put(p[0], ground(p[0], p[1]) + lift, p[1], 0, 1, 0, seg.s + rx * seg.dx + rz * seg.dz, rz * seg.dx - rx * seg.dz, kind, half);
    };
    for (let i = 2; i < poly.length; i++) {
      const [a, b, c] = [poly[0], poly[i - 1], poly[i]];
      if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0) { put(a); put(b); put(c); } else { put(a); put(c); put(b); }
    }
  };
  const kerb = (p, q, seg) => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 0.02 || (p[3] + q[3]) / 2 > -0.2) return;
    // away from the roadway
    let nx = (q[1] - p[1]) / len, nz = -(q[0] - p[0]) / len;
    field.at((p[0] + q[0]) / 2 + nx * 0.2, (p[1] + q[1]) / 2 + nz * 0.2);
    if (field.f < 0) { nx = -nx; nz = -nz; [p, q] = [q, p]; }
    const y0 = ground(p[0], p[1]), y1 = ground(q[0], q[1]), along = (v) => seg.s + (v[0] - seg.ax) * seg.dx + (v[1] - seg.az) * seg.dz;
    const s0 = along(p), s1 = along(q), quad = (a, b, c, d, mx, my, mz) => { for (const [x, y, z, s, o] of [a, b, c, a, c, d]) sheet.put(x, y, z, mx, my, mz, s, o, STONE, 0); };
    const wide2 = 0.17, top = KERB + 0.006;
    const a = [p[0], y0 + ROADWAY - 0.05, p[1], s0, 0], b = [q[0], y1 + ROADWAY - 0.05, q[1], s1, 0], c = [q[0], y1 + top, q[1], s1, 0.2], d = [p[0], y0 + top, p[1], s0, 0.2];
    const e = [q[0] + nx * wide2, y1 + top, q[1] + nz * wide2, s1, 0.4], f = [p[0] + nx * wide2, y0 + top, p[1] + nz * wide2, s0, 0.4];
    quad(b, a, d, c, -nx, 0, -nz);
    quad(c, d, f, e, 0, 1, 0);
  };

  // squares are cut into four until each is all one thing, or its kerb runs straight
  const todo = [];
  for (let i = 0; i < n - 1; i += 16) for (let j = 0; j < n - 1; j += 16) todo.push([i, j, 16]);
  let turn = 0;
  while (todo.length) {
    if (++turn % 12 === 0) yield;
    const [i, j, size] = todo.pop(), h = size / 2, mid = look(i + h, j + h), f = F[mid], s = S[mid], reach = size * unit * 0.7072;
    const x = x0 + i * unit, z = z0 + j * unit, w = size * unit;
    if (skip(x + w / 2, z + w / 2)) { if (size > 4 && !skip(x, z) | !skip(x + w, z + w) | !skip(x + w, z) | !skip(x, z + w)) for (const a of [0, h]) for (const b of [0, h]) todo.push([i + a, j + b, h]); continue; }
    if (s > reach && f > reach) continue;
    const whole = f < -reach ? TAR : f > reach && s < -reach ? FLAGS : -1;
    const c = [look(i, j), look(i + size, j), look(i + size, j + size), look(i, j + size)];
    const corners = [[x, z], [x + w, z], [x + w, z + w], [x, z + w]].map(([px, pz], k) => [px, pz, F[c[k]], S[c[k]]]);
    if (whole < 0 && size > 2) {
      // straight enough to cut in one go?
      let bent = 0;
      for (const V of [F, S]) {
        const v = c.map((k) => V[k]);
        bent = Math.max(bent, Math.abs(V[mid] - (v[0] + v[1] + v[2] + v[3]) / 4), Math.abs(V[look(i + h, j)] - (v[0] + v[1]) / 2), Math.abs(V[look(i + size, j + h)] - (v[1] + v[2]) / 2),
          Math.abs(V[look(i + h, j + size)] - (v[2] + v[3]) / 2), Math.abs(V[look(i, j + h)] - (v[3] + v[0]) / 2));
      }
      if (bent > 0.02 || size > 8) { for (const a of [0, h]) for (const b of [0, h]) todo.push([i + a, j + b, h]); continue; }
    }
    field.at(x + w / 2, z + w / 2);
    const seg = field.near;
    if (!seg) continue;
    const plain = field.other < 1.5 ? 0 : seg.road?.tread || seg.half;
    if (whole >= 0) { lay(corners, whole, whole === TAR ? ROADWAY : KERB, seg, plain); continue; }
    for (const t of [[0, 1, 2], [0, 2, 3]]) {
      const tri = t.map((k) => corners[k]), road = clip(tri, 2, true), rest = clip(tri, 2, false), walk = rest && clip(rest, 3, true);
      if (road) {
        lay(road, TAR, ROADWAY, seg, plain);
        for (let k = 0; k < road.length; k++) { const p = road[k], q = road[(k + 1) % road.length]; if (p[2] === 0 && q[2] === 0) kerb(p, q, seg); }
      }
      if (walk) lay(walk, FLAGS, KERB, seg, plain);
    }
  }
  yield;

  // ---- paint ----
  for (const { road, from: here, to: there } of pieces) {
    yield;
    const { pts, width } = road, half = width / 2, { lengths, a, b, quick } = trims(road), total = lengths.at(-1);
    if (total < 1) continue;
    const at = (s, offset) => {
      let i = 1;
      while (i < pts.length - 1 && lengths[i] < s) i++;
      const len = lengths[i] - lengths[i - 1] || 1, k = (s - lengths[i - 1]) / len;
      const dx = (pts[i][0] - pts[i - 1][0]) / len, dz = (pts[i][1] - pts[i - 1][1]) / len;
      return [pts[i - 1][0] + dx * len * k - dz * offset, pts[i - 1][1] + dz * len * k + dx * offset];
    };
    const ribbon = (kind, s0, s1, o0, o1, y = PAINT) => {
      s0 = Math.max(s0, here); s1 = Math.min(s1, there);
      if (s1 - s0 < 0.1) return;
      const steps = Math.max(1, Math.ceil((s1 - s0) / 6));
      for (let i = 0; i < steps; i++) {
        const p = s0 + (s1 - s0) * i / steps, q = s0 + (s1 - s0) * (i + 1) / steps;
        for (const [s, o] of [[p, o0], [q, o1], [q, o0], [p, o0], [p, o1], [q, o1]]) { const [x, z] = at(s, o); sheet.put(x, ground(x, z) + y, z, 0, 1, 0, s, o, kind, half); }
      }
    };
    yield;
    const from = a ? a + 4.8 : 0, to = total - (b ? b + 4.8 : 0), lanes = road.tread ? 3 : quick && width < 8 ? 1 : road.oneway ? Math.floor(width / 3.6) : Math.floor(width / 7.2) * 2, wide = road.tread * 2 || width;
    if (!road.oneway && width >= 8) for (const o of [-0.17, 0.06]) ribbon(YELLOW, from, to, o, o + 0.11);
    if (BUSES.test((road.name || '').toUpperCase()) && width > 24 && !quick) ribbon(RED, from, to, half - 6.2, half - 2.9, PAINT - 0.004);
    for (let l = 1; l < lanes; l++) {
      const o = -wide / 2 + wide * l / lanes;
      if (!road.oneway && Math.abs(o) < 0.5) continue;
      for (let s = from; s + 3 <= to; s += 9) ribbon(WHITE, s, s + 3, o - 0.06, o + 0.06);
      // no changing lanes near the lights
      if (b && !quick && (road.oneway || o > 0)) ribbon(WHITE, Math.max(from, to - 14), to, o - 0.06, o + 0.06);
      if (a && !quick && !road.oneway && o < 0) ribbon(WHITE, from, Math.min(to, from + 14), o - 0.06, o + 0.06);
    }
    // the edge line of an expressway, or the line parked cars keep behind
    if (quick) { const o = road.tread || half - 0.6; ribbon(WHITE, 0, total, o - 0.08, o + 0.08); ribbon(road.oneway ? YELLOW : WHITE, 0, total, -o - 0.08, -o + 0.08); } else if (width > 17) for (const side of [-1, 1]) ribbon(WHITE, from, to, side * (half - 2.75) - 0.05, side * (half - 2.75) + 0.05);
    if (quick) continue;
    for (const end of [0, 1]) {
      const trim = end ? b : a;
      if (!trim || total < trim + 9) continue;
      const s = end ? total - b - 4 : a + 0.8;
      for (let o = -half + 0.45; o < half - 0.5; o += 1.15) ribbon(WHITE, s, s + 3.2, o, o + 0.56);
      // where those coming up to it stop
      if (end) ribbon(WHITE, total - b - 5.3, total - b - 4.9, road.oneway ? -half + 0.3 : 0.25, half - 0.3);
      else if (!road.oneway) ribbon(WHITE, a + 4.9, a + 5.3, -half + 0.3, -0.25);
      // studded pads at the kerb, for whoever cannot see it
      const m = s + 1.6;
      for (const side of [-1, 1]) {
        const [x, z] = at(m, side * (half + 0.62));
        field.at(x, z);
        if (field.f > 0.2 && field.s < -0.5) ribbon(PAD, m - 0.9, m + 0.9, side * (half + 0.62) - 0.38, side * (half + 0.62) + 0.38, KERB + 0.009);
      }
    }
  }
  yield;
  return sheet.pos.length ? yield* sheet.geometry() : null;
}

// ---- what it looks like ----

const LOOKS = `
#define grit shHash
#define blotch shNoise
float stroke(float d, float w, float px) { return (1.0 - smoothstep(w, w + max(px, 0.004), abs(d))) * min(1.0, w * 2.0 / max(px, 0.0001)); }
#define TARMAC (vPave.x < 0.5)
varying vec2 vFlat, vWhere;
varying vec2 vPave;
float paveRough = 0.9;`;

const SURFACE = `
{
  float px = length(fwidth(vFlat)), kind = vPave.x;
  vec3 c;
  if (kind < 0.5) {
    c = vec3(0.0315, 0.033, 0.0365) * (0.78 + 0.28 * blotch(vWhere * 0.21) + 0.16 * blotch(vWhere * 1.3) + 0.1 * blotch(vWhere * 9.0) * (1.0 - smoothstep(0.03, 0.12, px)));
    paveRough = 0.86;
    if (vPave.y > 0.5) {
      float s = vFlat.x, o = vFlat.y, lanes = max(1.0, floor(vPave.y * 2.0 / 3.6)), lane = vPave.y * 2.0 / lanes, l = (o + vPave.y) / lane, f = fract(l);
      // where the wheels go it is polished, and between them oil has dripped
      float wheels = exp(-pow((f - 0.24) * 9.0, 2.0)) + exp(-pow((f - 0.76) * 9.0, 2.0));
      c *= 1.0 + 0.10 * wheels - 0.20 * exp(-pow((f - 0.5) * 8.0, 2.0)) * blotch(vec2(s * 0.13, floor(l) * 7.0));
      paveRough -= 0.10 * wheels;
      // squares dug up and filled again
      vec2 cell = vec2(floor(s / 9.5), floor(l)), in2 = vec2(fract(s / 9.5) * 9.5, f * lane);
      float dug = grit(cell + 3.7);
      if (dug > 0.84) {
        vec2 size = vec2(2.0 + 5.5 * grit(cell + 1.1), lane * (0.45 + 0.5 * grit(cell + 5.3))), lo = vec2(0.6, 0.12);
        vec2 e = min(in2 - lo, lo + size - in2);
        float into = min(e.x, e.y), fill = smoothstep(-px, px, into);
        c *= mix(1.0, 0.66 + 0.5 * grit(cell + 8.9), fill);
        c *= 1.0 - 0.45 * stroke(into, 0.03, px);
      }
      // cracks, some of them run over with tar
      float across = floor(s / 13.0), line = (fract(s / 13.0) - 0.2 - 0.6 * grit(vec2(across, 2.0))) * 13.0 + (blotch(vec2(o * 0.6, across * 3.0)) - 0.5) * 1.5 + (blotch(vec2(o * 3.1, across)) - 0.5) * 0.3;
      if (grit(vec2(across, 9.0)) > 0.42) c *= 1.0 - 0.5 * stroke(line, 0.028, px);
      float seam = (f - step(0.5, f)) * lane + (blotch(vec2(s * 0.5, floor(l + 0.5) * 5.0)) - 0.5) * 0.5;
      c *= 1.0 - 0.42 * stroke(seam, 0.022, px) * smoothstep(0.45, 0.6, blotch(vec2(s * 0.08, floor(l + 0.5) * 11.0)));
      // dirt washed into the gutter
      float edge = vPave.y - abs(o);
      c *= 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.9 + 0.5 * blotch(vec2(s * 0.4, 1.0)), edge));
      paveRough += 0.08 * (1.0 - smoothstep(0.0, 1.0, edge));
    }
  } else if (kind < 1.5) {
    c = vec3(0.178, 0.168, 0.147);
    vec2 q = vFlat / 1.524, cell = floor(q), edge = (0.5 - abs(fract(q) - 0.5)) * 1.524;
    float joint = max(stroke(edge.x, 0.007, px), stroke(edge.y, 0.007, px)), shade = grit(cell);
    c *= 0.88 + 0.19 * shade + step(0.94, grit(cell + 7.3)) * 0.15 - step(0.95, grit(cell + 2.9)) * 0.16;
    c *= 1.0 - joint * 0.5;
    // a flag cracked across
    if (grit(cell + 4.1) > 0.93) { vec2 r = fract(q) - 0.5; c *= 1.0 - 0.45 * stroke((r.x * (grit(cell) - 0.5) + r.y * 0.6 + (blotch(vFlat * 4.0) - 0.5) * 0.12) * 1.5, 0.006, px); }
    vec2 g = vFlat / 0.34, gi = floor(g), spot = (fract(g) - 0.5 - (vec2(grit(gi + 1.7), grit(gi + 9.2)) - 0.5) * 0.7) * 0.34;
    float gum = step(0.83, grit(gi)) * (1.0 - smoothstep(0.011, 0.014 + px, length(spot) - grit(gi + 3.1) * 0.012));
    c *= 1.0 - gum * 0.55 * (1.0 - smoothstep(0.015, 0.05, px));
    c *= 0.84 + 0.22 * blotch(vFlat * 0.55) + 0.08 * blotch(vFlat * 3.1);
    paveRough = 0.84;
  } else if (kind < 2.5) {
    c = vec3(0.15, 0.145, 0.137) * (0.8 + 0.3 * blotch(vFlat * vec2(1.3, 9.0)));
    c *= 1.0 - 0.6 * stroke((fract(vFlat.x / 2.1) - 0.5) * 2.1, 0.008, px);
    c *= mix(0.55, 1.0, smoothstep(0.0, 0.2, vFlat.y));
    paveRough = 0.75;
  } else if (kind > 4.5 && kind < 5.5) {
    vec2 b = fract(vFlat / 0.06) - 0.5;
    c = vec3(0.33, 0.075, 0.035) * (0.75 + 0.4 * blotch(vFlat * 3.0)) * (1.0 + 0.5 * (0.5 - smoothstep(0.1, 0.3, length(b))) * (1.0 - smoothstep(0.02, 0.05, px)));
  } else {
    c = kind < 3.5 ? vec3(0.50, 0.495, 0.455) : kind < 4.5 ? vec3(0.49, 0.26, 0.014) : vec3(0.21, 0.045, 0.028);
    float wear = blotch(vWhere * 1.7) * 0.6 + blotch(vWhere * 7.0) * 0.4;
    c = mix(c, vec3(0.045, 0.046, 0.05), smoothstep(0.46, 0.76, wear) * (kind > 5.5 ? 0.6 : 0.85));
    paveRough = 0.68;
  }
  diffuseColor.rgb = c;
}`;

export function pavingMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 flat2, pave;\nvarying vec2 vFlat, vWhere;\nvarying vec2 vPave;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = flat2; vPave = pave; vWhere = (modelMatrix * vec4(transformed, 1.0)).xz;')
      // paint wins over what it is painted on, however far off
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (pave.x > 1.5) gl_Position.z += 0.00002 * gl_Position.w;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LOOKS}`)
      .replace('#include <map_fragment>', SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = paveRough;');
  };
  m.customProgramCacheKey = () => 'paving';
  return m;
}
