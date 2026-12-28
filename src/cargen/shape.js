// The body as a surface: cross-sections from nose to tail, worked out from a
// few curves. z is forward, y up, x to the car's left.
import * as THREE from 'three';

// a smooth curve through points that never overshoots them
export function curve(points) {
  const n = points.length;
  const slope = [], m = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0] || 1e-6));
  for (let i = 0; i < n; i++) {
    const a = slope[i - 1], b = slope[i];
    m.push(a === undefined ? b : b === undefined ? a : a * b <= 0 ? 0 : 2 / (1 / a + 1 / b));
  }
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0], t = (x - points[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return points[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + points[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

// the same with straight runs and corners, for a body that is folded and not blown
export function polyline(points) {
  const n = points.length;
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const [ax, ay] = points[i], [bx, by] = points[i + 1];
    return ay + (by - ay) * (x - ax) / (bx - ax || 1e-6);
  };
}

// half width along the car, as a share of the full half width (the nose and
// tail are rounded further by `warp` in build.js)
const PLANS = {
  round: [[0, 0.84], [0.015, 0.91], [0.04, 0.95], [0.09, 0.98], [0.2, 1], [0.8, 1], [0.9, 0.98], [0.965, 0.95], [0.988, 0.92], [1, 0.87]],
  box: [[0, 0.92], [0.012, 0.965], [0.05, 0.99], [0.18, 1], [0.9, 1], [0.975, 0.98], [1, 0.93]],
  fold: [[0, 0.83], [0.05, 0.9], [0.13, 0.985], [0.26, 0.99], [0.34, 0.965], [0.6, 0.97], [0.74, 1], [0.88, 1], [0.95, 0.965], [1, 0.9]],
  wedge: [[0, 0.8], [0.02, 0.88], [0.06, 0.94], [0.14, 0.975], [0.3, 0.985], [0.72, 1.01], [0.9, 0.99], [0.975, 0.95], [1, 0.88]],
};
const BELLY = [[0, 0.14], [0.015, 0.06], [0.05, 0.02], [0.12, 0], [0.86, 0], [0.93, 0.04], [0.98, 0.1], [1, 0.2]];

// the control points across a half section, and the strips between hard edges
export const LOWER = [[0, 3, 'under'], [3, 4, 'rocker'], [4, 7, 'side'], [7, 9, 'shoulder'], [9, 11, 'top']];
export const UPPER = [[0, 2, 'window'], [2, 3, 'rail'], [3, 5, 'top']];

// the point `t` control points along a half section
export function across(points, strips, t) {
  const strip = strips.find(([a, b]) => t >= a && t <= b) || strips[strips.length - 1];
  const [a, b, name] = strip;
  const i = Math.min(b - 1, Math.floor(t));
  const u = t - i;
  const p1 = points[i], p2 = points[i + 1];
  if (name === 'under' || points.fold) return [p1[0] + (p2[0] - p1[0]) * u, p1[1] + (p2[1] - p1[1]) * u];
  const p0 = points[Math.max(a, i - 1)], p3 = points[Math.min(b, i + 2)];
  const spline = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u);
  return [spline(0), spline(1)];
}

export function shapeOf(m) {
  const { L, W, H, wheel: r, ground } = m;
  const zF = L / 2 - m.front, zR = zF - m.wheelbase;
  const z = (s) => L / 2 - s * L;
  const s = (zz) => (L / 2 - zz) / L;
  const deck = (m.fold ? polyline : curve)(m.deck);
  const plan = curve(PLANS[m.fold ? 'fold' : m.plan || 'round']);
  const belly = curve(BELLY);
  const Ra = r + 0.085;           // the wheel arch
  const archTop = r * 2 + 0.06;
  const sporty = m.class === 'supercar' || m.class === 'muscle car' || m.class === 'grand tourer';
  const flare = m.cladding ? 0.03 : sporty ? 0.045 : 0.018;

  // a rounded opening that comes down to the sill at both ends
  const arch = (zz) => {
    for (const zc of [zF, zR]) {
      const d = Math.abs(zz - zc) / Ra;
      if (d < 1) {
        const base = ground + belly(s(zz));
        return base + (archTop - base) * (1 - d ** 2.5) ** (1 / 2.5);
      }
    }
    return null;
  };
  const halfWidth = (zz) => {
    let k = 1;
    for (const zc of [zF, zR]) k += flare * Math.exp(-(((zz - zc) / (Ra * 1.25)) ** 4));
    return plan(s(zz)) * (W / 2) * k / (1 + flare);
  };
  // fenders that swell over the wheels where the bonnet or boot line is lower
  const crown = (zz) => {
    let h = 0;
    for (const zc of [zF, zR]) h = Math.max(h, Math.max(0, archTop + 0.07 - deck(s(zc))) * Math.exp(-(((zz - zc) / (Ra * 1.6)) ** 2)));
    return h;
  };

  // A body of flat panels: a dark band along the bottom, a side that leans out to
  // one crease running nose to tail, and a shoulder that leans back in to the glass.
  const crease7 = m.fold && polyline(m.fold.crease), spine = m.fold && polyline(m.fold.spine), dark = m.fold && polyline(m.fold.band);
  const folded = (zz) => {
    const t = s(zz), w = halfWidth(zz), base = ground + belly(t), low = Math.max(base, arch(zz) ?? base);
    let near = 0;
    for (const zc of [zF, zR]) near = Math.max(near, Math.exp(-(((zz - zc) / (Ra * 1.22)) ** 6)));
    const band = Math.max(low + 0.014, dark(t)), y7 = Math.max(crease7(t), band + 0.045), top = Math.max(deck(t), y7 + 0.012), centre = spine(t);
    const inner = Math.max(0.2, Math.min(W / 2 - m.tyre - 0.13, w - 0.1)), floor = base + 0.03, tuck = (k) => k + (0.992 - k) * near;
    const x9 = w * 0.79, x10 = w * (0.7 - 0.22 * Math.min(1, t / m.glass.cowl));
    return Object.assign([
      [0, floor], [inner, floor], [inner, Math.max(floor, low - 0.02)],
      [w * tuck(0.925), low], [w * tuck(0.935), band], [w * tuck(0.968), band + 0.01],
      [w * tuck(0.986), band + 0.01 + (y7 - band - 0.01) * 0.55], [w, y7],
      [(w + x9) / 2, (y7 + top) / 2], [x9, top],
      [x10, centre + (top - centre) * 0.05], [0, centre],
    ], { fold: true });
  };

  // twelve points from the middle of the floor to the middle of the bonnet
  const lower = m.fold ? folded : (zz) => {
    const t = s(zz), w = halfWidth(zz);
    const base = ground + belly(t);
    const a = arch(zz);
    const low = Math.max(base, a ?? base);
    const top = Math.max(deck(t) + crown(zz), low + 0.07);
    const centre = deck(t) + 0.035;
    const inner = Math.max(0.2, Math.min(W / 2 - m.tyre - 0.13, w - 0.1));
    const floor = base + 0.03;
    const sill = Math.min(0.085, (top - low) * 0.22);
    // the shoulder line, a hard crease that runs the length of the car
    const drop = (sporty ? 0.15 : m.plan === 'box' ? 0.12 : 0.135) - 0.035 * t;
    const crease = Math.max(base + (top - base) * 0.5, top - drop, low + Math.min(0.06, (top - low) * 0.6));
    const door = (k) => low + sill + (crease - low - sill) * k;
    let near = 0;
    for (const zc of [zF, zR]) near = Math.max(near, Math.exp(-(((zz - zc) / (Ra * 1.35)) ** 4)));
    const scoop = 1 - (1 - (m.cladding ? 0.985 : sporty ? 0.935 : 0.96)) * (1 - near);
    return [
      [0, floor], [inner, floor], [inner, Math.max(floor, low - 0.02)],
      [w * 0.95, low], [w * 0.985, low + sill],
      [w * scoop, door(0.24)], [w, door(0.68)], [w * 0.988, crease],
      [w * 0.935, crease + (top - crease) * 0.3],
      [w * 0.845, top],
      [w * 0.45, top + (centre - top) * 0.75 + 0.008], [0, centre],
    ];
  };

  // ---- the glasshouse ----

  const g = m.glass;
  const belt = (zz) => lower(zz)[9];
  const mid = (g.header + g.rear) / 2;
  const traced = g.line?.map(([t, y]) => [t, y - 0.028]);
  const roofLine = curve([
    [g.cowl, belt(z(g.cowl))[1]], ...(traced || [[g.header, H - 0.055], [mid, H - 0.025], [g.rear, H - 0.06]]), [g.tail, belt(z(g.tail))[1]],
  ].filter((p, i, all) => !i || p[0] > all[i - 1][0]));

  // the folded one's: a side pane that comes to a point at the back, a painted rail
  // that widens to take its place, and one black sheet from the bonnet to the tail
  const ridge = m.fold && polyline([[g.cowl, spine(g.cowl) + 0.004], ...g.line, [g.tail, spine(g.tail) + 0.004]]);
  const canopy = (zz) => {
    const t = s(zz), [bw, by] = belt(zz), base = bw + 0.002, y0 = by - 0.004, y = Math.max(y0 + 0.002, ridge(t)), h = y - y0;
    const k = Math.min(1, Math.max(0, h) / Math.max(0.1, H - by)), x3 = base - 0.03 * Math.min(1, h / 0.05) - (base - 0.03 - g.width * W / 2) * k, y3 = y - 0.018 * Math.min(1, h / 0.1);
    const long = Math.hypot(base - x3, y3 - y0) || 1e-6, rail = Math.min(0.075, long * 0.6) / long;
    const open = (1 - rail) * Math.max(0, Math.min(1, (g.end - t) / (g.end - g.rear))), at = (f) => [base + (x3 - base) * f, y0 + (y3 - y0) * f];
    return Object.assign([[base, y0], at(open / 2), at(open), [x3, y3], [x3 * 0.5, y + 0.002], [0, y + 0.006]], { fold: true });
  };

  // six points from the foot of the side window to the middle of the roof
  const upper = m.fold ? canopy : (zz) => {
    const t = s(zz);
    const [bw, by] = belt(zz);
    const base = bw + 0.004, y0 = by - 0.006;
    const y = Math.max(y0 + 0.002, roofLine(t));
    const h = y - y0;
    const q = Math.min(1, h / 0.14);
    const k = Math.min(1, h / Math.max(0.3, H - belt(z(mid))[1]));
    const roof = base - (base - Math.min(base, g.width * W / 2)) * k;
    return [
      [base, y0], [(base + roof) / 2 + 0.014 * q, y0 + h * 0.5], [roof + 0.036 * q, y - 0.092 * q],
      [roof - 0.05 * q, y - 0.012 * q], [roof * 0.6, y + 0.01 * q], [0, y + 0.028 * q],
    ];
  };

  return { m, L, W, H, r, Ra, zF, zR, z, s, arch, dark, lower, upper, belt, halfWidth, roofLine };
}

// ---- triangles ----

const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();

// A box with cut edges. Each side keeps its own flat normal and the cuts blend
// from one to the next, so it looks rounded for 44 triangles instead of 108.
export function bevelBox(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2], p = [], n = [], index = [], at = new Map();
  const corner = (axis, sx, sy, sz) => {
    const key = `${axis}${sx}${sy}${sz}`;
    if (!at.has(key)) {
      const sign = [sx, sy, sz];
      at.set(key, p.length / 3);
      for (let k = 0; k < 3; k++) { p.push(sign[k] * (half[k] - (k === axis ? 0 : r))); n.push(k === axis ? sign[k] : 0); }
    }
    return at.get(key);
  };
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const put = (a, su, sv, sa) => { const q = [0, 0, 0]; q[axis] = sa; q[u] = su; q[v] = sv; return corner(a, ...q); };
    for (const sa of [1, -1]) {
      const c = [put(axis, -1, -1, sa), put(axis, 1, -1, sa), put(axis, 1, 1, sa), put(axis, -1, 1, sa)];
      index.push(c[0], c[1], c[2], c[0], c[2], c[3]);
    }
    // the four edges that run along this axis
    for (const su of [1, -1]) for (const sv of [1, -1]) {
      const c = [put(u, su, sv, 1), put(v, su, sv, 1), put(v, su, sv, -1), put(u, su, sv, -1)];
      index.push(c[0], c[1], c[2], c[0], c[2], c[3]);
    }
  }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) index.push(corner(0, x, y, z), corner(1, x, y, z), corner(2, x, y, z));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(index);
  return g;
}

// loose triangles with a colour and (roughness, metalness, glow) at each corner
export class Soup {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.f = []; this.u = [];
  }

  // corners in either order: the face is turned to agree with its normals
  // (written out long: a car is tens of thousands of these)
  tri(a, b, c, na, nb, nc, colour, surf, ua, ub, uc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-12) return;
    if (x * (na[0] + nb[0] + nc[0]) + y * (na[1] + nb[1] + nc[1]) + z * (na[2] + nb[2] + nc[2]) < 0) {
      let t = b; b = c; c = t;
      t = nb; nb = nc; nc = t;
      t = ub; ub = uc; uc = t;
    }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    const r = colour.r, g = colour.g, bl = colour.b, s0 = surf[0], s1 = surf[1], s2 = surf[2] || 0;
    this.c.push(r, g, bl, r, g, bl, r, g, bl);
    this.f.push(s0, s1, s2, s0, s1, s2, s0, s1, s2);
    if (ua) this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    else this.u.push(0, 0, 0, 0, 0, 0);
  }

  // corners in order round the edge
  quad(a, b, c, d, normal, finish, uv) {
    const [colour, surf] = finish;
    this.tri(a, b, c, normal, normal, normal, colour, surf, uv?.[0], uv?.[1], uv?.[2]);
    this.tri(a, c, d, normal, normal, normal, colour, surf, uv?.[0], uv?.[2], uv?.[3]);
  }

  // any three.js shape, moved into place
  add(geometry, finish, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
    const [colour, surf] = finish;
    const g = geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale)));
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const index = g.index?.array, count = index ? index.length : p.length / 3;
    const at = (arr, i) => { const k = (index ? index[i] : i) * 3; return [arr[k], arr[k + 1], arr[k + 2]]; };
    for (let i = 0; i < count; i += 3) {
      this.tri(at(p, i), at(p, i + 1), at(p, i + 2), at(n, i), at(n, i + 1), at(n, i + 2), colour, surf);
    }
  }

  get empty() { return !this.p.length; }

  // Packed small: corners that agree are stored once, and each kind of part
  // carries only what its material reads. (A car that crashes gets its own
  // loose copy: see damage.js.)
  geometry(offset = [0, 0, 0], part = 'detail') {
    const { p, n, c, f, u } = this, count = p.length / 3, whole = part === 'detail' || part === 'blade', size = 1 << Math.ceil(Math.log2(count * 1.6 + 4));
    const table = new Int32Array(size).fill(-1), from = new Int32Array(count), index = new Uint32Array(count);
    let kept = 0;
    for (let i = 0; i < count; i++) {
      const a = i * 3;
      let h = (Math.imul(Math.round(p[a] * 5000), 73856093) ^ Math.imul(Math.round(p[a + 1] * 5000), 19349663) ^ Math.imul(Math.round(p[a + 2] * 5000), 83492791) ^ Math.imul(Math.round(n[a] * 90 + n[a + 1] * 7000), 2654435)) & (size - 1);
      for (; ; h = (h + 1) & (size - 1)) {
        const k = table[h];
        if (k < 0) { table[h] = kept; from[kept] = i; index[i] = kept++; break; }
        const b = from[k] * 3;
        if (p[a] === p[b] && p[a + 1] === p[b + 1] && p[a + 2] === p[b + 2] && n[a] === n[b] && n[a + 1] === n[b + 1] && n[a + 2] === n[b + 2]
          && (part === 'paint' || part === 'paint2' || (part === 'badge' ? u[i * 2] === u[from[k] * 2] && u[i * 2 + 1] === u[from[k] * 2 + 1] : c[a] === c[b] && c[a + 1] === c[b + 1] && f[a] === f[b] && f[a + 2] === f[b + 2]))) { index[i] = k; break; }
      }
    }
    const g = new THREE.BufferGeometry(), P = new Float32Array(kept * 3), N = new Int16Array(kept * 4), C = whole ? new Uint16Array(kept * 4) : null, F = whole || part === 'glass' ? new Uint16Array(kept * 4) : null, U = part === 'badge' ? new Float32Array(kept * 2) : null;
    const unit = (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535);
    for (let k = 0; k < kept; k++) {
      const a = from[k] * 3, l = Math.hypot(n[a], n[a + 1], n[a + 2]) || 1;
      for (let q = 0; q < 3; q++) {
        P[k * 3 + q] = p[a + q] - offset[q];
        N[k * 4 + q] = Math.round(n[a + q] / l * 32767);
        if (C) C[k * 4 + q] = unit(c[a + q]);
        if (F) F[k * 4 + q] = unit(q === 2 ? f[a + 2] / 10 : f[a + q]);       // glow is a number up to 10
      }
      if (C) C[k * 4 + 3] = 65535;
      if (U) { U[k * 2] = u[from[k] * 2]; U[k * 2 + 1] = u[from[k] * 2 + 1]; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
    if (F) g.setAttribute('surf', new THREE.BufferAttribute(F, 4, true));
    if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.setIndex(new THREE.BufferAttribute(kept < 65536 ? new Uint16Array(index) : index, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// colour and how it takes the light: [roughness, metalness, glow]
const finish = (hex, rough, metal = 0, glow = 0) => [new THREE.Color(hex), [rough, metal, glow]];
export const LOOK = {
  paint: finish(0xffffff, 0.3, 0.4),
  plastic: finish(0x17181b, 0.55),
  gloss: finish(0x07080a, 0.12, 0.35),
  carbon: finish(0x121316, 0.32, 0.45),
  rubber: finish(0x101011, 0.86),
  groove: finish(0x050505, 0.95),
  chrome: finish(0xd9dde3, 0.12, 1),
  alloy: finish(0xb9bec6, 0.28, 1),
  darkAlloy: finish(0x3b3e44, 0.34, 0.9),
  steel: finish(0x6c7076, 0.45, 0.8),
  burnt: finish(0x8b8378, 0.3, 1),
  brass: finish(0xb08a45, 0.3, 1),
  leather: finish(0x2b231f, 0.62),
  cabin: finish(0x1d1d21, 0.82),
  well: finish(0x050505, 0.96),
  head: finish(0xeaf2ff, 0.08, 0.3, 0.5),     // glow 0.5: headlamps
  lens: finish(0x8d98a8, 0.04, 0.95),
  lampBase: finish(0x3a3e45, 0.2, 0.9),
  lampPale: finish(0xb4bac2, 0.18, 0.95),
  tailBase: finish(0x3d0609, 0.25, 0.4),
  reflector: finish(0x8a0c12, 0.2, 0.35),
  paintless: finish(0x24262a, 0.4, 0.3),
  reverse: finish(0xe9edf2, 0.12, 0.35, 4),    // glow 4: reversing lamps
  gold: finish(0x07080a, 0.12, 0.35, 5),       // in the glass: a film of gold on it, and the clearer windscreen
  goldScreen: finish(0x07080a, 0.12, 0.35, 6),
  screen: finish(0x07080a, 0.12, 0.35, 9),     // the windscreen, clearer than the rest
  lensClear: finish(0xdfe8f2, 0.03, 0, 7),     // glow 7 and 8: clear and red lamp covers, in the glass
  lensRed: finish(0xb0121a, 0.05, 0, 8),
  rim: finish(0xc2c7cf, 0.24, 1, 5),          // glow 5: takes the chosen rim colour
  rimDark: finish(0x34373d, 0.3, 0.9, 5),
  rimSteel: finish(0x8a8e94, 0.4, 0.85, 5),
  tail: finish(0xd0141b, 0.14, 0.2, 1),       // glow 1: tail and brake lamps
  amber: finish(0xff8c14, 0.2, 0.2, 6),       // glow 6: the indicators
  barRed: finish(0xff1622, 0.18, 0.1, 2),
  barBlue: finish(0x1741ff, 0.18, 0.1, 3),
  white: finish(0xf0f0ec, 0.45),
  skin: finish(0x9c6a4c, 0.7),
  shirt: finish(0x3f4a5c, 0.85),
  jacket: finish(0x6a1d22, 0.8),
};
export const paintFinish = (hex, metallic) => finish(hex, metallic ? 0.32 : 0.24, metallic ? 0.55 : 0.12);
