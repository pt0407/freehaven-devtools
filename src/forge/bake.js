// Soft shading worked into a model as it is made. The model fills a small 3D grid;
// from every corner of it we feel outward for what stands near, so a wall darkens
// under its eaves, a step where it meets the porch, a room into its corners. Big
// flat pieces are cut finer, but only where the shade across them changes.
//
// Four bytes to a vertex: how open it is, how worn an edge it is, how grimy (low
// down and out of the rain), and how much of it is bare metal.
const TILT = 0.848, RISE = 0.53;                     // the ring of six looks out at 58 degrees
const RING = Array.from({ length: 6 }, (_, k) => [Math.cos(k * 1.0472 + 0.3) * TILT, Math.sin(k * 1.0472 + 0.3) * TILT]);
const STEPS = [[1.7, 0], [3.6, 1], [7.5, 2], [15, 3]];     // cells out from the surface, and which grid is read there

const KEPT = new Float64Array(65536 * 5);      // one model at a time is shaded

export class Shade {
  constructor(soups, { ground = true, fine = 64 } = {}) {
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const s of soups) for (let i = 0; i < s.pos.length; i++) { const v = s.pos[i], k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    this.ground = ground; this.kept = KEPT.fill(NaN);
    if (ground) lo[1] = Math.max(lo[1], -0.3);
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 0.05), c = (this.cell = size / fine);
    this.x = lo[0] - 8 * c; this.y = lo[1] - 8 * c; this.z = lo[2] - 8 * c;
    const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / c / 8 + 2) * 8);
    let grid = new Float32Array(n[0] * n[1] * n[2]);
    for (const s of soups) this.#fill(grid, n, s);
    this.levels = [[grid, ...n]];
    for (let l = 1; l < 4; l++) {
      const [a, ax, ay, az] = this.levels[l - 1], bx = ax >> 1, by = ay >> 1, bz = az >> 1, b = new Float32Array(bx * by * bz);
      for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
        let sum = 0;
        for (let d = 0; d < 8; d++) sum += a[((k * 2 + (d >> 2)) * ay + j * 2 + ((d >> 1) & 1)) * ax + i * 2 + (d & 1)];
        // a sheet one cell thick still shuts out the light, though it fills little of the box
        b[(k * by + j) * bx + i] = Math.min(1, sum / 8 * 1.75);
      }
      this.levels.push([b, bx, by, bz]);
    }
  }

  #fill(grid, [nx, ny, nz], s) {
    const { pos, index } = s, c = this.cell, step = c * 0.85;
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t] * 3, b = index[t + 1] * 3, e = index[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[e] - pos[a], vy = pos[e + 1] - pos[a + 1], vz = pos[e + 2] - pos[a + 2];
      const nu = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / step)), nv = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / step));
      for (let i = 0; i <= nu; i++) for (let j = 0, m = Math.floor(nv * (1 - i / nu) + 1e-6); j <= m; j++) {
        const u = i / nu, v = j / nv, x = Math.floor((pos[a] + ux * u + vx * v - this.x) / c), y = Math.floor((pos[a + 1] + uy * u + vy * v - this.y) / c), z = Math.floor((pos[a + 2] + uz * u + vz * v - this.z) / c);
        if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) grid[(z * ny + y) * nx + x] = 1;
      }
    }
  }

  #at(l, x, y, z) {
    const [g, nx, ny, nz] = this.levels[l], c = this.cell * (1 << l), fx = (x - this.x) / c - 0.5, fy = (y - this.y) / c - 0.5, fz = (z - this.z) / c - 0.5;
    const under = this.ground ? Math.min(1, Math.max(0, 0.5 - y / c)) : 0;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= nx - 1 || fy >= ny - 1 || fz >= nz - 1) return under;
    const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, o = (k * ny + j) * nx + i, p = o + nx * ny;
    const a = g[o] + (g[o + 1] - g[o]) * u, b = g[o + nx] + (g[o + nx + 1] - g[o + nx]) * u, d = g[p] + (g[p + 1] - g[p]) * u, e = g[p + nx] + (g[p + nx + 1] - g[p + nx]) * u;
    const near = a + (b - a) * v, f = near + (d + (e - d) * v - near) * w;
    return f > under ? f : under;
  }

  // 1 in the open, toward 0 shut in
  // (pieces share their corners, so the same spot is asked about again and again)
  open(x, y, z, nx, ny, nz) {
    const a = Math.round((x - this.x) * 4000), b = Math.round((y - this.y) * 4000), c = Math.round((z - this.z) * 4000), n = Math.round(nx * 60) * 16384 + Math.round(ny * 60) * 128 + Math.round(nz * 60);
    const h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(n, 39916801)) >>> 16, { kept } = this, q = h * 5;
    if (kept[q] === a && kept[q + 1] === b && kept[q + 2] === c && kept[q + 3] === n) return kept[q + 4];
    kept[q] = a; kept[q + 1] = b; kept[q + 2] = c; kept[q + 3] = n;
    return (kept[q + 4] = this.#open(x, y, z, nx, ny, nz));
  }
  #open(x, y, z, nx, ny, nz) {
    const c = this.cell, l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    // two ways across the surface
    let ax = Math.abs(ny) > 0.9 ? 1 : 0, ay = ax ? 0 : 1, d = ax * nx + ay * ny, tx = ax - nx * d, ty = ay - ny * d, tz = -nz * d; const t = Math.hypot(tx, ty, tz); tx /= t; ty /= t; tz /= t;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let sum = 0;
    for (let r = -1; r < 6; r++) {
      let dx = nx, dy = ny, dz = nz;
      if (r >= 0) { const [p, q] = RING[r]; dx = nx * RISE + tx * p + bx * q; dy = ny * RISE + ty * p + by * q; dz = nz * RISE + tz * p + bz * q; }
      let through = 1;
      for (const [far, level] of STEPS) through *= 1 - 0.92 * this.#at(level, x + dx * far * c + nx * c, y + dy * far * c + ny * c, z + dz * far * c + nz * c);
      sum += through * (r < 0 ? 0.28 : 0.12);
    }
    // an open wall always feels a little of itself
    return Math.max(0, Math.min(1, (sum - 0.04) / 0.8));
  }
}

const lerp = (a, b, t) => a + (b - a) * t;

// `s` is a Soup or a Form. Gives it `bake`, and finer flat pieces.
// `tol`: how much the shade may be out; `least`, `most`: metres a piece may be
export function bake(s, shade, { tol = 0.07, least = 0.22, most = 6, grime = 1, low = 0.9 } = {}) {
  const { pos, nor, uv, col, index } = s, ext = s.ext, out = { pos: [], nor: [], uv: [], col: [], index: [], bake: [] };
  const open = (p, n) => shade.open(p[0], p[1], p[2], n[0], n[1], n[2]);
  const push = (p, n, u, v, c, ao, edge, metal) => {
    out.pos.push(p[0], p[1], p[2]); out.nor.push(n[0], n[1], n[2], 0); out.uv.push(u, v); out.col.push(c[0], c[1], c[2], c[3]);
    const foot = shade.ground ? Math.max(0, 1 - Math.max(0, p[1]) / low) : 0;
    out.bake.push(ao * 255, edge, Math.min(255, (foot * foot * 0.75 + (1 - ao) * 0.35) * grime * 255), metal);
  };
  const take = (i) => ({ p: [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n: [nor[i * 4], nor[i * 4 + 1], nor[i * 4 + 2]], u: uv[i * 2], v: uv[i * 2 + 1], c: [col[i * 4], col[i * 4 + 1], col[i * 4 + 2], col[i * 4 + 3]], e: ext ? ext[i * 2] : 0, m: ext ? ext[i * 2 + 1] : 0 });
  const mid = (a, b) => { const q = { p: [lerp(a.p[0], b.p[0], 0.5), lerp(a.p[1], b.p[1], 0.5), lerp(a.p[2], b.p[2], 0.5)], n: a.n, u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, c: a.c, e: a.e, m: a.m }; q.o = open(q.p, q.n); return q; };
  const far = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
  // a flat piece, cut across until the shade runs straight over it
  const cut = (a, b, c, d, deep) => {
    const wide = Math.max(far(a, b), far(d, c)), tall = Math.max(far(a, d), far(b, c)), first = wide >= tall;
    if (deep < 9) for (const across of [first, !first]) {
      const [p, q, r, t] = across ? [a, b, d, c] : [a, d, b, c], long = across ? wide : tall;
      if (long < least * 2) continue;
      const m0 = mid(p, q), m1 = mid(r, t);
      if (long > most || Math.abs(m0.o - (p.o + q.o) / 2) > tol || Math.abs(m1.o - (r.o + t.o) / 2) > tol) { if (across) { cut(a, m0, m1, d, deep + 1); cut(m0, b, c, m1, deep + 1); } else { cut(a, b, m1, m0, deep + 1); cut(m0, m1, c, d, deep + 1); } return; }
    }
    const i = out.pos.length / 3;
    for (const q of [a, b, c, d]) push(q.p, q.n, q.u, q.v, q.c, q.o, q.e, q.m);
    // the crease runs the way that keeps the shade even
    if (Math.abs(a.o - c.o) > Math.abs(b.o - d.o)) out.index.push(i, i + 1, i + 3, i + 1, i + 2, i + 3); else out.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const moved = new Int32Array(pos.length / 3).fill(-1);
  for (let t = 0; t < index.length;) {
    const i = index[t], flat = t + 5 < index.length && index[t + 1] === i + 1 && index[t + 2] === i + 2 && index[t + 3] === i && index[t + 4] === i + 2 && index[t + 5] === i + 3;
    if (flat && (!ext || ext[i * 2] === 0)) {
      const q = [0, 1, 2, 3].map((k) => { const v = take(i + k); v.o = open(v.p, v.n); return v; });
      cut(q[0], q[1], q[2], q[3], 0); t += 6; continue;
    }
    for (let k = 0; k < 3; k++, t++) {
      const v = index[t];
      if (moved[v] < 0) { const q = take(v); moved[v] = out.pos.length / 3; push(q.p, q.n, q.u, q.v, q.c, open(q.p, q.n), q.e, q.m); }
      out.index.push(moved[v]);
    }
  }
  Object.assign(s, out);
  return s;
}
