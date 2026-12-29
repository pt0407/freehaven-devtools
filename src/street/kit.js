// The shapes street things are made of, written straight into one list of
// triangles: flat paint, boxes, posts, bent tube and lumpy bags.
// `yaw` faces the direction (sin yaw, cos yaw).
import * as THREE from 'three';
import { R, SIZE } from './atlas.js';

const WHITE_U = (R.white[0] + 16) / SIZE, WHITE_V = 1 - (R.white[1] + 16) / SIZE;
const colours = new Map();
export function tint(hex) {
  if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex).toArray());
  return colours.get(hex);
}
const WHITE = [1, 1, 1];

// the four corners of a region, bottom left first, as texture coordinates
const corners = (name, from = 0, to = 1) => {
  const [x, y, w, h] = R[name];
  const u0 = (x + 1 + (w - 2) * from) / SIZE, u1 = (x + 1 + (w - 2) * to) / SIZE;
  const v0 = 1 - (y + h - 1) / SIZE, v1 = 1 - (y + 1) / SIZE;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
};
const PLAIN = [[WHITE_U, WHITE_V], [WHITE_U, WHITE_V], [WHITE_U, WHITE_V], [WHITE_U, WHITE_V]];

const ICO = new THREE.IcosahedronGeometry(1, 2).attributes.position.array;
const PEA = new THREE.IcosahedronGeometry(1, 1).attributes.position.array;   // for small round things

// A full rubbish sack, one metre across and standing on y = 0: slumped on its
// bottom, pulled into pleats where the neck is gathered, a knot with its tails.
const sacks = new Map();
function sack(seed) {
  seed = Math.abs(Math.round(seed * 10)) % 6;
  if (sacks.has(seed)) return sacks.get(seed);
  const COLS = 20, ROWS = 13, grid = [], pos = [], nor = [];
  // height and girth, from under it up to the tails
  const shape = [[0, 0.02], [0, 0.6], [0.05, 0.84], [0.16, 0.98], [0.3, 1.02], [0.45, 0.96], [0.58, 0.83], [0.69, 0.62], [0.77, 0.38], [0.82, 0.17], [0.855, 0.085], [0.9, 0.12], [0.98, 0.21]];
  const pull = 7 + seed % 3, w = (n) => Math.sin(seed * 3.7 + n * 5.1);
  for (let i = 0; i < ROWS; i++) {
    const [y, r] = shape[i], up = i / (ROWS - 1), row = [];
    for (let j = 0; j < COLS; j++) {
      const a = j / COLS * Math.PI * 2;
      // what is inside pushes out here and there; the pleats deepen toward the neck
      const lumps = 0.07 * Math.sin(a * 2 + seed + y * 5) + 0.05 * Math.sin(a * 3 - seed * 2 + y * 9) + 0.035 * Math.sin(a * 5 + y * 14 + w(1));
      const pleat = Math.sin(a * pull + w(2) * 2 + y * 2.5) * (up > 0.3 ? (up - 0.3) * 0.3 : 0);
      const k = r * 0.5 * (1 + lumps * Math.min(1, i / 2) + pleat), tail = i > 10 ? Math.sin(a * 2 + seed) * 0.05 * (i - 10) : 0;
      row.push([Math.cos(a) * k + w(3) * 0.06 * y, Math.max(0, y * 0.86 + 0.025 * Math.sin(a * 2 + w(4) * 3) * Math.min(1, y * 6) + tail), Math.sin(a) * k + w(5) * 0.06 * y]);
    }
    grid.push(row);
  }
  const at = (i, j) => grid[Math.max(0, Math.min(ROWS - 1, i))][(j + COLS) % COLS];
  const normal = (i, j) => {
    const a = at(i, j - 1), b = at(i, j + 1), c = at(i - 1, j), d = at(i + 1, j);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1;
    return n.map((x) => x / l);
  };
  for (let i = 0; i < ROWS - 1; i++) {
    for (let j = 0; j < COLS; j++) {
      for (const [a, b] of [[i, j], [i + 1, j + 1], [i, j + 1], [i, j], [i + 1, j], [i + 1, j + 1]]) { pos.push(...at(a, b)); nor.push(...normal(a, b)); }
    }
  }
  const made = { pos: new Float32Array(pos), nor: new Float32Array(nor) };
  sacks.set(seed, made);
  return made;
}

// the same as a mesh of its own, `r` across the middle
export function sackGeometry(r, seed) {
  const { pos, nor } = sack(seed), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.map((v) => v * r * 2), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(), 3));
  return g;
}

export class Mesher {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }

  get empty() { return !this.pos.length; }

  tri(a, b, c, ua, ub, uc, col, n) {
    if (!n) {
      const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
      const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, l = Math.hypot(nx, ny, nz) || 1;
      n = [nx / l, ny / l, nz / l];
    }
    for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(u[0], u[1]);
      this.col.push(col[0], col[1], col[2]);
    }
  }

  // corners counter-clockwise seen from the front
  quad(a, b, c, d, uvs = PLAIN, col = WHITE, n) {
    this.tri(a, b, c, uvs[0], uvs[1], uvs[2], col, n);
    this.tri(a, c, d, uvs[0], uvs[2], uvs[3], col, n);
  }

  // lying on the ground, its picture's top toward `yaw`; w across, l along
  flat(x, y, z, w, l, yaw, region, col = WHITE, from, to) {
    const fx = Math.sin(yaw) * l / 2, fz = Math.cos(yaw) * l / 2, rx = -Math.cos(yaw) * w / 2, rz = Math.sin(yaw) * w / 2;
    this.quad([x - rx - fx, y, z - rz - fz], [x + rx - fx, y, z + rz - fz], [x + rx + fx, y, z + rz + fz], [x - rx + fx, y, z - rz + fz],
      corners(region, from, to), col, [0, 1, 0]);
  }

  // standing upright, facing `yaw`, its foot at y
  panel(x, y, z, w, h, yaw, region, col = WHITE) {
    const sx = Math.cos(yaw) * w / 2, sz = -Math.sin(yaw) * w / 2;
    this.quad([x - sx, y, z - sz], [x + sx, y, z + sz], [x + sx, y + h, z + sz], [x - sx, y + h, z - sz], region ? corners(region) : PLAIN, col);
  }

  // w across, d along `yaw`, from y to y + h
  box(x, y, z, w, h, d, yaw, colour) {
    const col = typeof colour === 'string' ? tint(colour) : colour;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const at = (i, j, k) => [x + c * i * w / 2 + s * k * d / 2, y + (j > 0 ? h : 0), z - s * i * w / 2 + c * k * d / 2];
    const face = (list) => this.quad(...list.map((p) => at(...p)), PLAIN, col);
    face([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]);
    face([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]);
    face([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]);
    face([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]);
    face([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]);
  }

  // a round bar from a to b, radius r0 at a and r1 at b
  tube(a, b, r0, colour, sides = 6, r1 = r0, cap = false) {
    const col = typeof colour === 'string' ? tint(colour) : colour;
    const w = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(Math.abs(w.y) > 0.9 ? 1 : 0, Math.abs(w.y) > 0.9 ? 0 : 1, 0).cross(w).normalize();
    const v = w.clone().cross(u);
    const ring = (p, r, i) => {
      const t = i / sides * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r;
      return [p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s];
    };
    for (let i = 0; i < sides; i++) {
      this.quad(ring(a, r0, i), ring(a, r0, i + 1), ring(b, r1, i + 1), ring(b, r1, i), PLAIN, col);
      if (cap) this.tri(b, ring(b, r1, i), ring(b, r1, i + 1), PLAIN[0], PLAIN[0], PLAIN[0], col);
    }
  }

  post(x, y, z, h, r, colour, sides = 6) { this.tube([x, y, z], [x, y + h, z], r, colour, sides, r, true); }

  // a tied rubbish sack `r` in half-width, standing at y and turned by `yaw`
  sack(x, y, z, r, colour, seed, yaw = 0) {
    const col = tint(colour), { pos, nor } = sack(seed), c = Math.cos(yaw), s = Math.sin(yaw), k = r * 2;
    for (let i = 0; i < pos.length; i += 3) {
      this.pos.push(x + (pos[i] * c + pos[i + 2] * s) * k, y + pos[i + 1] * k, z + (pos[i + 2] * c - pos[i] * s) * k);
      this.nor.push(nor[i] * c + nor[i + 2] * s, nor[i + 1], nor[i + 2] * c - nor[i] * s);
      this.uv.push(WHITE_U, WHITE_V);
      this.col.push(col[0], col[1], col[2]);
    }
  }

  // a stone or a fruit: a ball pushed out of shape, creased but rounded
  blob(x, y, z, rx, ry, rz, colour, seed = 1, small = false) {
    const col = tint(colour), ball = small ? PEA : ICO;
    for (let i = 0; i < ball.length; i += 9) {
      const normals = [];
      const p = [0, 3, 6].map((k) => {
        const [a, b, c] = [ball[i + k], ball[i + k + 1], ball[i + k + 2]];
        const bump = 1 + 0.13 * Math.sin(a * 5.3 + seed) * Math.sin(b * 4.1 + seed * 2) + 0.07 * Math.sin(c * 8.7 + seed * 3 + a * 6);
        normals.push([a, b, c]);
        return [x + a * rx * bump, y + Math.max(-0.72, b) * ry * bump, z + c * rz * bump];
      });
      // the ball's own normals, so the light rolls over it without facets
      for (let k = 0; k < 3; k++) {
        this.pos.push(...p[k]);
        this.nor.push(...normals[k]);
        this.uv.push(...PLAIN[0]);
        this.col.push(...col);
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}
