// Loose triangles for the building generator, and the few shapes it is made of.
// A wall frame measures `u` along the wall (left to right from the street), `y`
// up, and `d` out from the wall face.

// what the packed numbers stand for: materials.js multiplies them back
export const REACH = 256, PANE = 16;       // metres at full scale, on a wall and in a window
const REPEAT = 72;                        // every pattern comes round again within this many metres
const fixed = (v, full) => Math.max(-32767, Math.min(32767, Math.round((v / full) * 32767)));

export function sphere(position) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < position.length; i++) { const k = i % 3, v = position[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const mid = lo.map((v, k) => (v + hi[k]) / 2);
  return [...mid, Math.hypot(...lo.map((v, k) => (hi[k] - v) / 2))];
}

export function frame(a, e) {
  // seen from outside, `e` is on the left
  const len = Math.hypot(a[0] - e[0], a[1] - e[1]) || 1;
  const tx = (a[0] - e[0]) / len, tz = (a[1] - e[1]) / len;
  return { ox: e[0], oz: e[1], tx, tz, nx: -tz, nz: tx, len };
}
export const at = (f, u, y, d) => [f.ox + f.tx * u + f.nx * d, y, f.oz + f.tz * u + f.nz * d];

export class Soup {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.index = [];
  }

  get size() { return this.pos.length / 3; }

  // `u0`, `v0`: whole repeats of the pattern taken off, to keep the numbers small
  vertex(p, n, u, v, c, layer) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), 0);
    this.uv.push(fixed(u, REACH), fixed(v, REACH));
    this.col.push(Math.min(255, c[0] * 255), Math.min(255, c[1] * 255), Math.min(255, c[2] * 255), layer);
  }

  tri(a, b, c, n, ua, ub, uc, col, layer) {
    const i = this.size, u0 = Math.floor(Math.min(ua[0], ub[0], uc[0]) / REPEAT) * REPEAT, v0 = Math.floor(Math.min(ua[1], ub[1], uc[1]) / REPEAT) * REPEAT;
    this.vertex(a, n, ua[0] - u0, ua[1] - v0, col, layer);
    this.vertex(b, n, ub[0] - u0, ub[1] - v0, col, layer);
    this.vertex(c, n, uc[0] - u0, uc[1] - v0, col, layer);
    this.index.push(i, i + 1, i + 2);
  }

  // counter-clockwise from the side `n` points to
  quad(a, b, c, d, n, uvs, col, layer) {
    const i = this.size, u0 = Math.floor(Math.min(uvs[0][0], uvs[1][0], uvs[2][0], uvs[3][0]) / REPEAT) * REPEAT;
    const v0 = Math.floor(Math.min(uvs[0][1], uvs[1][1], uvs[2][1], uvs[3][1]) / REPEAT) * REPEAT;
    this.vertex(a, n, uvs[0][0] - u0, uvs[0][1] - v0, col, layer);
    this.vertex(b, n, uvs[1][0] - u0, uvs[1][1] - v0, col, layer);
    this.vertex(c, n, uvs[2][0] - u0, uvs[2][1] - v0, col, layer);
    this.vertex(d, n, uvs[3][0] - u0, uvs[3][1] - v0, col, layer);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  // ---- on a wall ----

  face(f, u0, u1, y0, y1, d, col, layer) {
    this.quad(at(f, u0, y0, d), at(f, u1, y0, d), at(f, u1, y1, d), at(f, u0, y1, d), [f.nx, 0, f.nz],
      [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], col, layer);
  }

  // the sides of a box standing on the wall; `which` picks faces
  box(f, u0, u1, y0, y1, d0, d1, col, layer, which = 'flrtb') {
    if (which.includes('f')) this.face(f, u0, u1, y0, y1, d1, col, layer);
    if (which.includes('l')) {
      this.quad(at(f, u0, y0, d0), at(f, u0, y0, d1), at(f, u0, y1, d1), at(f, u0, y1, d0), [-f.tx, 0, -f.tz],
        [[d0, y0], [d1, y0], [d1, y1], [d0, y1]], col, layer);
    }
    if (which.includes('r')) {
      this.quad(at(f, u1, y0, d1), at(f, u1, y0, d0), at(f, u1, y1, d0), at(f, u1, y1, d1), [f.tx, 0, f.tz],
        [[d1, y0], [d0, y0], [d0, y1], [d1, y1]], col, layer);
    }
    if (which.includes('t')) {
      this.quad(at(f, u0, y1, d1), at(f, u1, y1, d1), at(f, u1, y1, d0), at(f, u0, y1, d0), [0, 1, 0],
        [[u0, d1], [u1, d1], [u1, d0], [u0, d0]], col, layer);
    }
    if (which.includes('b')) {
      this.quad(at(f, u0, y0, d0), at(f, u1, y0, d0), at(f, u1, y0, d1), at(f, u0, y0, d1), [0, -1, 0],
        [[u0, d0], [u1, d0], [u1, d1], [u0, d1]], col, layer);
    }
  }

  // a sloping bar in the plane of the wall, `h` thick
  slope(f, u0, y0, u1, y1, h, d0, d1, col, layer) {
    if (u1 < u0) [u0, y0, u1, y1] = [u1, y1, u0, y0];
    const n = [f.nx, 0, f.nz];
    this.quad(at(f, u0, y0, d1), at(f, u1, y1, d1), at(f, u1, y1 + h, d1), at(f, u0, y0 + h, d1), n,
      [[u0, y0], [u1, y1], [u1, y1 + h], [u0, y0 + h]], col, layer);
    this.quad(at(f, u0, y0 + h, d1), at(f, u1, y1 + h, d1), at(f, u1, y1 + h, d0), at(f, u0, y0 + h, d0), [0, 1, 0],
      [[u0, d1], [u1, d1], [u1, d0], [u0, d0]], col, layer);
    this.quad(at(f, u0, y0, d0), at(f, u1, y1, d0), at(f, u1, y1, d1), at(f, u0, y0, d1), [0, -1, 0],
      [[u0, d0], [u1, d0], [u1, d1], [u0, d1]], col, layer);
  }

  // a bar running out from the wall and up or down, `w` wide
  brace(f, u, w, d0, y0, d1, y1, h, col, layer) {
    for (const [uu, side] of [[u, -1], [u + w, 1]]) {
      const p = [at(f, uu, y0, d0), at(f, uu, y1, d1), at(f, uu, y1 + h, d1), at(f, uu, y0 + h, d0)];
      const n = [f.tx * side, 0, f.tz * side];
      const uv = [[d0, y0], [d1, y1], [d1, y1 + h], [d0, y0 + h]];
      if (side > 0) this.quad(p[1], p[0], p[3], p[2], n, [uv[1], uv[0], uv[3], uv[2]], col, layer);
      else this.quad(p[0], p[1], p[2], p[3], n, uv, col, layer);
    }
    this.quad(at(f, u, y0 + h, d0), at(f, u, y1 + h, d1), at(f, u + w, y1 + h, d1), at(f, u + w, y0 + h, d0), [0, 1, 0],
      [[0, 0], [1, 0], [1, 1], [0, 1]], col, layer);
  }

  // ---- anywhere ----

  // an upright box in the world, turned by `yaw`
  block(x, z, y0, y1, sx, sz, yaw, col, layer) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corner = (i, k) => [x + (c * i * sx + s * k * sz) / 2, z + (-s * i * sx + c * k * sz) / 2];
    const ring = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-(b[1] - a[1]) / len, 0, (b[0] - a[0]) / len],
        [[0, y0], [len, y0], [len, y1], [0, y1]], col, layer);
    }
    this.quad([ring[0][0], y1, ring[0][1]], [ring[1][0], y1, ring[1][1]], [ring[2][0], y1, ring[2][1]], [ring[3][0], y1, ring[3][1]], [0, 1, 0],
      [[0, 0], [sx, 0], [sx, sz], [0, sz]], col, layer);
  }

  // a round post, tank or (with r1 = 0) cone
  round(x, z, y0, y1, r0, r1, sides, col, layer) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, m = (a + b) / 2;
      const p = (angle, r, y) => [x + Math.cos(angle) * r, y, z - Math.sin(angle) * r];
      const lean = (r0 - r1) / Math.max(0.01, y1 - y0);
      const k = Math.hypot(1, lean);
      const n = [Math.cos(m) / k, lean / k, -Math.sin(m) / k];
      const u0 = (i / sides) * Math.PI * 2 * r0, u1 = ((i + 1) / sides) * Math.PI * 2 * r0;
      this.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), n, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], col, layer);
    }
  }

  // as buffers, measured from (x, z)
  pack(x, z) {
    const position = new Float32Array(this.pos);
    for (let i = 0; i < position.length; i += 3) { position[i] = this.pos[i] - x; position[i + 2] = this.pos[i + 2] - z; }
    return { position, normal: new Int8Array(this.nor), uv: new Int16Array(this.uv), color: new Uint8Array(this.col), bake: this.bake && new Uint8Array(this.bake),
      index: this.size > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), sphere: sphere(position) };
  }
}

// panes of glass, each with the room behind it
export class Panes {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.pane = []; this.kind = [];
  }

  // `sill` is the pane's height over that room's floor, `tall` the room's height.
  // `room`, where the building knows: which picture (glimpse/list.js), and where
  // along the wall that room begins and ends, so several panes look into one
  add(f, u0, u1, y0, y1, d, sill, tall, seed, use, room = null) {
    const w = u1 - u0, h = y1 - y0, wide = room ? Math.max(0, Math.min(63, Math.round((room.u1 - room.u0 - 1.5) / 0.14))) : 0;
    const where = room ? Math.max(0, Math.min(127, Math.round((u0 - room.u0) / (1.5 + wide * 0.14) * 127))) : 0;
    const x_ = (Math.floor(seed) % 997 + 997) % 997 + 1024 * wide, y_ = use + 8 * ((room ? room.layer : 63) + 64 * where);
    for (const [u, y, x, up] of [[u0, y0, 0, 0], [u1, y0, w, 0], [u1, y1, w, h], [u0, y1, 0, h]]) {
      this.pos.push(...at(f, u, y, d));
      this.nor.push(Math.round(f.nx * 127), 0, Math.round(f.nz * 127), 0);
      this.uv.push(fixed(x, PANE), fixed(up, PANE));
      this.pane.push(fixed(w, PANE), fixed(h, PANE), fixed(sill, PANE), fixed(tall, PANE));
      this.kind.push(x_, y_);
    }
  }

  pack(x, z) {
    const position = new Float32Array(this.pos), n = position.length / 12;
    for (let i = 0; i < position.length; i += 3) { position[i] = this.pos[i] - x; position[i + 2] = this.pos[i + 2] - z; }
    const index = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
    for (let i = 0; i < n; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    return { position, normal: new Int8Array(this.nor), uv: new Int16Array(this.uv), pane: new Int16Array(this.pane), kind: new Uint16Array(this.kind),
      index, sphere: sphere(position) };
  }
}
