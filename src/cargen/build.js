// A model sheet from brands.js made into meshes: body, glass, doors, lamps,
// wheels, cabin, badges. Everything that is not paint, glass or a badge goes
// into one "detail" mesh with its finish stored per corner.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BRANDS } from './brands.js';
import { buildFace } from './fascia.js';
import { NOSES, TAILS } from './faces.js';
import { cockpit, engineBay, underbody } from './guts.js';
// (the sheets arrive with their traced shapes: see models.js)
import { decals, shadow, uvs, wheel } from './parts.js';
import { rocketGear } from './rocket.js';
import { CABS, dressCab } from './cabs.js';
import { bevelBox, across, curve, LOOK, LOWER, shapeOf, Soup, UPPER } from './shape.js';

const PARTS = ['paint', 'paint2', 'glass', 'detail', 'badge'];
const PAINT = LOOK.paint;
const RES_NEAR = { under: 1, rocker: 2, side: 4, shoulder: 4, top: 6, window: 4, rail: 3, roof: 6 };
// the game's cars: the same shapes cut into about half as many faces
const RES_LITE = { under: 1, rocker: 1, side: 2, shoulder: 3, top: 3, window: 3, rail: 2, roof: 4 };
const RES_FAR = { under: 1, rocker: 1, side: 1, shoulder: 1, top: 1, window: 1, rail: 1, roof: 1 };

// the pieces that can open or come off
export const LEAVES = ['door', 'door1', 'door2', 'door3', 'hood', 'roof'];
function bag() {
  const out = Object.fromEntries(['body', ...LEAVES].map((k) => [k, {}]));
  for (const g of Object.values(out)) for (const p of PARTS) g[p] = new Soup();
  return out;
}

function append(to, from, offset = [0, 0, 0], turn = false) {
  const k = turn ? -1 : 1;
  for (let i = 0; i < from.p.length; i += 3) {
    to.p.push(from.p[i] * k + offset[0], from.p[i + 1] + offset[1], from.p[i + 2] * k + offset[2]);
    to.n.push(from.n[i] * k, from.n[i + 1], from.n[i + 2] * k);
  }
  // one at a time: a whole body is too many to spread into one call
  for (const v of from.c) to.c.push(v);
  for (const v of from.f) to.f.push(v);
  for (const v of from.u) to.u.push(v);
}

const flip = (v) => [-v[0], v[1], v[2]];

// Sweeps the corners of the nose and tail back, gives the faces their profile
// from the design (bumper, shut line, lean) and raises the bonnet's shape.
const SWEEP = { wedge: [0.34, 0.2], round: [0.28, 0.17], box: [0.14, 0.05] };
function warp(m, front, back, hood) {
  const half = m.W / 2, L = m.L;
  // how far back the corners are: a curve, or on a folded body a shallow V and then a cut
  const swept = m.fold ? (x) => { const u = Math.min(1.08, Math.abs(x) / half); return 0.24 * u + Math.max(0, u - 0.7) * 2.773; } : (x) => Math.min(1.08, Math.abs(x) / half) ** 3;
  const sweep = m.sweep || SWEEP[m.plan || 'round'];
  const ends = [[front, sweep[0], Math.min(0.95, m.front)], [back, sweep[1], Math.min(0.95, L - m.front - m.wheelbase)]].map(([face, bow, span]) => {
    const line = curve(face.profile), smooth = (x, y) => bow * swept(x) - line((y - face.yb) / face.h);
    // bent only along the lines of the face's grid, so that all that lies on it fits
    const along = (list, f) => {
      const v = list.map(f);
      return (at) => { if (at <= list[0]) return f(at); for (let i = 1; i < list.length; i++) if (at <= list[i]) return v[i - 1] + (v[i] - v[i - 1]) * (at - list[i - 1]) / (list[i] - list[i - 1]); return f(at); };
    };
    const across = along(face.columns, (x) => bow * swept(x)), up = along(face.levels, (y) => line((y - face.yb) / face.h));
    const pull = Object.assign((x, y) => across(x) - up(y), { smooth });
    return [face.dir, span, pull, face, bow];
  });
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // the bonnet's own shape: a raised middle, or two ridges
  const rise = !hood || !m.bonnet ? null : (x, z) => {
    const u = Math.abs(x) / half, fade = smooth(hood[1] + 0.02, hood[1] - 0.45, z) * smooth(hood[0] - 0.35, hood[0] + 0.1, z), open = 1 - 0.22 * (hood[0] - z) / (hood[1] - hood[0]);
    if (m.bonnet === 'twin') return fade * 0.016 * Math.exp(-(((u * open - 0.42) / 0.1) ** 2));
    return fade * (m.bonnet === 'high' ? 0.034 : 0.015) * smooth(0.5, 0.4, u * open);
  };
  return (soup) => {
    const p = soup.p, n = soup.n;
    const round = ends.map(([dir, , , face, bow]) => { const k = 3 * bow / half, l = Math.hypot(1, k), a = 1 + k / l, b = 1 / l, q = Math.hypot(a, b); return [dir, face, a / q, b / q]; });
    for (let i = 0; i < p.length; i += 3) {
      const x0 = Math.abs(p[i]), y0 = p[i + 1], z0 = p[i + 2];
      if (rise && p[i + 1] > m.wheel * 2 - 0.02 && p[i + 2] > hood[0] - 0.35 && p[i + 2] < hood[1] + 0.05 && n[i + 1] > 0.3) {
        const x = p[i], z = p[i + 2], h = rise(x, z), e = 0.01, a = (rise(x + e, z) - rise(x - e, z)) / (2 * e), b = (rise(x, z + e) - rise(x, z - e)) / (2 * e);
        p[i + 1] += h;
        const nx = n[i] - a * n[i + 1], nz = n[i + 2] - b * n[i + 1], l = Math.hypot(nx, n[i + 1], nz) || 1;
        n[i] = nx / l; n[i + 1] /= l; n[i + 2] = nz / l;
      }
      for (const [dir, span, pull] of ends) {
        const f = Math.min(1.08, (dir * p[i + 2] - (L / 2 - span)) / span);
        if (f <= 0) continue;
        const x = p[i], y = p[i + 1], w = f ** 1.6, e = 0.008, by = pull(x, y);
        const a = -dir * w * (pull.smooth(x + e, y) - pull.smooth(x - e, y)) / (2 * e), b = -dir * w * (pull.smooth(x, y + e) - pull.smooth(x, y - e)) / (2 * e);
        const c = Math.max(0.12, 1 - 1.6 * f ** 0.6 / span * by);
        p[i + 2] -= dir * w * by;
        const nz = n[i + 2] / c, nx = n[i] - a * nz, ny = n[i + 1] - b * nz;
        const len = Math.hypot(nx, ny, nz) || 1;
        n[i] = nx / len; n[i + 1] = ny / len; n[i + 2] = nz / len;
      }
      if (!m.fold) for (const [dir, face, a, b] of round) {
        if (dir * z0 < L / 2 - 0.09 || y0 < face.yb || y0 > face.ys) continue;
        const near = 1 - Math.max(face.edge(y0) - x0, L / 2 - dir * z0) / 0.08, s = Math.sign(p[i]);
        if (near <= 0 || (n[i] * s * a + n[i + 2] * dir * b) < 0.5) continue;
        const w = near * near * (3 - 2 * near), nx = n[i] + (s * a - n[i]) * w, ny = n[i + 1] * (1 - w * 0.5), nz = n[i + 2] + (dir * b - n[i + 2]) * w, l = Math.hypot(nx, ny, nz) || 1;
        n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l;
      }
    }
  };
}

// where to cut the body into slices, nose first
function stations(shape, far, lite) {
  const { m, L, z, zF, zR, Ra } = shape;
  const list = new Set();
  const add = (v) => { if (v <= L / 2 && v >= -L / 2) list.add(Math.round(v * 2000) / 2000); };
  const ends = far ? [0, 0.015, 0.06] : [0, 0.003, 0.008, 0.016, 0.028, 0.045, 0.07];
  for (const s of ends) { add(z(s)); add(z(1 - s)); }
  const step = (far ? 0.5 : lite ? 0.16 : 0.095) * Math.max(1, L / 6);
  for (let v = -L / 2; v < L / 2; v += step) add(v);
  const arcs = far ? 5 : lite ? 13 : 22;
  for (const zc of [zF, zR]) {
    add(zc - Ra - 0.02); add(zc + Ra + 0.02);
    for (let k = 0; k <= arcs; k++) add(zc + Math.cos(k / arcs * Math.PI) * Ra);
  }
  const g = m.glass;
  for (const s of [g.cowl, g.header, g.rear, g.tail, ...m.doors, ...(m.bed || [])]) add(z(s));
  if (g.panelFrom) add(z(g.panelFrom));
  if (g.end) add(z(g.end));
  for (const p of pillars(shape)) { add(p[0]); add(p[1]); }
  if (m.fold) for (const [s] of [...m.deck, ...m.fold.crease, ...m.fold.spine, ...g.line]) add(z(s));
  return [...list].sort((a, b) => b - a);
}

// stretches of the side windows that are solid, as [rear z, front z, finish]
function pillars(shape) {
  const { m, z } = shape;
  const g = m.glass, out = [];
  const post = (s, w, finish) => out.push([z(s) - w / 2, z(s) + w / 2, finish]);
  if (g.every) {
    for (let v = z(g.header) - g.every; v > z(g.rear); v -= g.every) out.push([v - 0.05, v + 0.05, 'gloss']);
    return out;
  }
  post(m.doors[1], m.fold ? 0.03 : 0.1, 'gloss');
  if (m.fold) return out;                                  // its panes come to a point of their own
  if (m.doors[2]) post(m.doors[2] + 0.012, 0.09, 'gloss');
  if (g.panelFrom) out.push([z(g.tail), z(g.panelFrom), 'paint']);
  else if (g.end && !m.bed) out.push([z(g.tail), z(g.end), 'paint']);
  else if (g.tail - g.rear < 0.05) {                       // a wagon back: a thick rear post
    post(g.rear - 0.02, 0.2, 'paint');
  } else {
    out.push([z(g.tail), z((m.doors[2] ? m.doors[2] + 0.075 : g.rear + 0.04)), 'paint']);
  }
  return out;
}

// run over a lofted half surface, handing each little face to `each`
function loft(profile, strips, list, res, each) {
  const rings = list.map(profile), above = strips === UPPER;
  // a folded body is hard at every line and not only between its strips
  const pieces = rings[0].fold ? strips.flatMap(([a, b, name]) => Array.from({ length: b - a }, (_, k) => [a + k, a + k + 1, name])) : strips;
  for (const [a, b, name] of pieces) {
    const per = res[name === 'top' && above ? 'roof' : name];
    const cols = (b - a) * per;
    const P = list.map((z, i) => Array.from({ length: cols + 1 }, (_, j) => [...across(rings[i], strips, j === cols ? b : a + j / per), z]));
    // the normal at each corner, not reaching across the steps at the arches
    const near = (i, k) => (k >= 0 && k < list.length && Math.abs(list[i] - list[k]) > 0.012 ? k : i);
    const N = P.map((row, i) => row.map((_, j) => {
      const u0 = P[near(i, i - 1)][j], u1 = P[near(i, i + 1)][j];
      const v0 = row[Math.max(0, j - 1)], v1 = row[Math.min(cols, j + 1)];
      const ux = u1[0] - u0[0], uy = u1[1] - u0[1], uz = u1[2] - u0[2] || -0.001;
      const vx = v1[0] - v0[0], vy = v1[1] - v0[1], vz = 0;
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, w = ux * vy - uy * vx;
      const len = Math.hypot(x, y, w);
      if (len < 1e-9) return [0, 1, 0];
      return [x / len, y / len, w / len];
    }));
    for (let i = 0; i < list.length - 1; i++) {
      for (let j = 0; j < cols; j++) {
        each({
          z: (list[i] + list[i + 1]) / 2, t: a + (j + 0.5) / per, strip: name,
          p: [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]],
          n: [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]],
        });
      }
    }
  }
}

function emit(soup, face, side, finish) {
  const [colour, surf] = finish;
  let { p, n } = face;
  if (side < 0) { p = p.map(flip); n = n.map(flip); }
  soup.tri(p[0], p[1], p[2], n[0], n[1], n[2], colour, surf);
  soup.tri(p[0], p[2], p[3], n[0], n[2], n[3], colour, surf);
}

export function buildCar(id, m, { livery = null, far = false, lite = false } = {}) {
  const shape = shapeOf(m);
  const { L, W, H, r, Ra, zF, zR, z, s, lower, upper, halfWidth, belt } = shape;
  const g = m.glass;
  const out = bag();
  const list = stations(shape, far, lite);
  const res = far ? RES_FAR : { ...(lite ? RES_LITE : RES_NEAR), ...(m.fold ? { rocker: 1, side: 1, shoulder: 1, window: 1, rail: 1 } : {}) };
  const posts = pillars(shape);
  const police = livery === 'police';

  const door = [z(m.doors[1]), z(m.doors[0])];             // the driver's door: rear, front
  const rearDoor = m.doors[2] ? [z(m.doors[2]), z(m.doors[1])] : null;
  const inside = (v, range) => range && v > range[0] && v < range[1];
  // the driver's side is +x: door, then door1 in front; door2 and door3 behind
  const groupOf = (zz, side) => (inside(zz, door) ? (side > 0 ? 'door' : 'door1') : inside(zz, rearDoor) ? (side > 0 ? 'door2' : 'door3') : 'body');
  const hood = [z(g.cowl) + 0.02, z(0.045)];
  const hasHood = hood[1] - hood[0] > 0.5;
  const paintAt = (zz) => (police && (inside(zz, door) || inside(zz, rearDoor)) ? 'paint2' : 'paint');
  const cabin = [z(Math.min(g.tail, m.bed ? m.bed[0] - 0.008 : g.cover ? g.rear + 0.03 : g.tail)) + 0.02, z(g.cowl) - 0.03];
  const bed = m.bed && [z(m.bed[1]), z(m.bed[0])];

  // ---- the body below the windows ----
  loft(lower, LOWER, list, res, (face) => {
    for (const side of [1, -1]) {
      // the floor and sill stay with the car when its doors go
      const fixed = face.strip === 'under' || face.strip === 'rocker';
      const to = out[face.strip === 'top' && hasHood && inside(face.z, hood) && !(m.fold && face.t < 10) ? 'hood' : fixed ? 'body' : groupOf(face.z, side)];
      let part = 'detail', finish = LOOK.well;
      if (face.strip === 'rocker') finish = m.sill === 'carbon' ? LOOK.carbon : LOOK.plastic;
      if (face.strip === 'rocker' && !m.cladding && shape.arch(face.z) != null && !(m.fold && face.p[0][1] < shape.dark(s(face.z)))) { part = paintAt(face.z); finish = PAINT; }
      else if (face.strip !== 'under' && face.strip !== 'rocker') {
        if (face.strip === 'top' && (inside(face.z, cabin) || inside(face.z, bed))) continue;
        if (m.cladding && face.t < 4.7) finish = LOOK.plastic;
        else { part = face.strip === 'top' ? 'paint' : paintAt(face.z); finish = PAINT; }
      }
      emit(to[part], face, side, finish);
      // the bonnet has an underside, seen when it is up or lying in the road
      if (!far && to === out.hood) emit(to.detail, { p: face.p.map((v) => [v[0], v[1] - 0.018, v[2]]), n: face.n.map((v) => [-v[0], -v[1], -v[2]]) }, side, LOOK.plastic);
    }
  });

  // ---- the glasshouse ----
  const glassFinish = m.gold && !far ? LOOK.gold : LOOK.gloss, cloth = [new THREE.Color(m.soft ?? 0), [0.93, 0]];
  loft(upper, UPPER, list, res, (face) => {
    const zz = face.z, t = s(zz);
    if (t < g.cowl || t > g.tail) return;
    for (const side of [1, -1]) {
      // a soft top: all behind the windscreen and above the doors folds away
      const folds = m.soft != null && t > g.header - 0.001 && (face.strip !== 'window' || zz < door[0]);
      const to = out[folds ? 'roof' : face.strip === 'window' ? groupOf(zz, side) : 'body'];
      let part = police ? 'paint2' : 'paint', finish = PAINT;
      if (face.strip === 'window') {
        const post = posts.find((p) => zz > p[0] && zz < p[1]);
        if (post && post[2] === 'gloss') { part = 'detail'; finish = LOOK.gloss; }
        else if (!post) { part = 'glass'; finish = glassFinish; }
      } else if (face.strip === 'top') {
        if (g.cover && t > g.rear + 0.004) { part = 'detail'; finish = face.t > 3.9 && Math.floor(t * L / 0.09) % 2 ? LOOK.groove : LOOK.gloss; }
        else if (t < g.header - 0.004 || (t > g.rear + 0.004 && !m.barn && !g.solid)) { part = 'glass'; finish = glassFinish; }
        else if (g.roof || (m.sunroof && face.t > 3.12 && t > g.header + 0.035 && t < (g.header + g.rear) / 2 + 0.05)) { part = 'detail'; finish = LOOK.gloss; }
        if (part === 'glass' && t < g.header) finish = m.gold && !far ? LOOK.goldScreen : LOOK.screen;
      }
      if (folds && !(part === 'glass' && face.strip === 'top' && face.t > 3.35 && t > g.rear + 0.012 && t < g.tail - 0.02)) { part = 'detail'; finish = cloth; }
      // far off, glass is only a dark shine
      emit(to[far && part === 'glass' ? 'detail' : part], face, side, finish);
      // the back of a windscreen pillar, on show with the top down
      if (!far && m.soft != null && !folds && part !== 'glass') emit(to.detail, { p: face.p.map((v) => [v[0] - 0.016, v[1] - 0.006, v[2] - 0.012]), n: face.n.map((v) => [-v[0], -v[1], -v[2]]) }, side, LOOK.gloss);
      // the lining, seen through the windows
      if (!far && face.strip === 'top' && part !== 'glass') {
        emit(to.detail, { p: face.p.map((v) => [v[0], v[1] - 0.025, v[2]]), n: face.n.map((v) => [-v[0], -v[1], -v[2]]) }, side, LOOK.cabin);
      }
    }
  });

  // ---- the two ends: faces.js says what is on them ----
  const nose = (NOSES[m.nose] || NOSES.kaido)(m), stern = (TAILS[m.stern] || TAILS.kaido)(m);
  const end = (dir, spec) => ({ ...buildFace({ m, lower, dir, spec, res, lite, far, slices: stations(shape, far, lite), low: true, soups: { paint: out.body.paint, detail: out.body.detail, glass: out.body.glass } }), profile: spec.profile });
  const front = end(1, nose), back = end(-1, stern);

  // ---- things fixed to the faces and sides ----

  const D = out.body.detail;
  const box = (soup, w, h, d, finish, x, y, zz, round = 0.015, rot) => {
    const radius = Math.min(round, w / 2.2, h / 2.2, d / 2.2);
    soup.add(far || radius < 0.004 ? new THREE.BoxGeometry(w, h, d) : lite ? bevelBox(w, h, d, radius) : new RoundedBoxGeometry(w, h, d, 2, radius), finish, [x, y, zz], rot);
  };
  // a slab on an end face, `depth` proud of it: rounded corners, and cut fine
  // enough to bend round the nose with the paint
  const slab = (face, w, h, depth, finish, x, y, lift = 0) => {
    const nx = far ? 2 : Math.max(2, Math.ceil(w / (lite ? 0.11 : 0.045))), ny = far ? 1 : Math.max(2, Math.ceil(h / (lite ? 0.07 : 0.03)));
    const geometry = new THREE.BoxGeometry(w, h, depth, nx, ny, 1);
    const p = geometry.attributes.position, round = Math.min(w, h) * 0.42;
    for (let i = 0; i < p.count; i++) {
      const dx = Math.abs(p.getX(i)) - (w / 2 - round), dy = Math.abs(p.getY(i)) - (h / 2 - round);
      const len = Math.hypot(dx, dy);
      if (dx > 0 && dy > 0 && len > round) {
        p.setXY(i, Math.sign(p.getX(i)) * (w / 2 - round + dx * round / len), Math.sign(p.getY(i)) * (h / 2 - round + dy * round / len));
      }
    }
    D.add(geometry, finish, [x, y, face.z + face.dir * (depth / 2 - 0.012 + lift)]);
  };
  const disc = (face, radius, finish, x, y) => {
    D.add(new THREE.TorusGeometry(radius, radius * 0.14, lite ? 4 : 8, lite ? 14 : 22), LOOK.chrome, [x, y, face.z + face.dir * 0.02]);
    D.add(new THREE.CircleGeometry(radius * 0.96, lite ? 14 : 22), finish, [x, y, face.z + face.dir * 0.024], [0, face.dir > 0 ? 0 : Math.PI, 0]);
  };
  const badgeOn = (face, name, w, h, x, y, lift = 0.03) => {
    const zz = face.z + face.dir * lift, a = face.dir * w / 2, [p, q, r] = uvs(name), nx = w > 0.2 ? 3 : 1, ny = h > 0.12 ? 4 : 1;
    // in pieces, so that it bends with what it is fixed to
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const at = (u, v) => [x - a + 2 * a * u, y - h / 2 + h * v, zz], uv = (u, v) => [p[0] + (q[0] - p[0]) * u + (r[0] - q[0]) * v, p[1] + (q[1] - p[1]) * u + (r[1] - q[1]) * v];
      const c = [[i / nx, j / ny], [(i + 1) / nx, j / ny], [(i + 1) / nx, (j + 1) / ny], [i / nx, (j + 1) / ny]];
      out.body.badge.quad(...c.map((k) => at(...k)), [0, 0, face.dir], PAINT, c.map((k) => uv(...k)));
    }
  };

  // a point on the body's side and which way it faces
  const skin = (zz, t, lift, side) => {
    const at = (a, b) => [...across(lower(a), LOWER, b), a];
    const p = at(zz, t);
    const a = at(Math.min(L / 2, zz + 0.01), t), b = at(Math.max(-L / 2, zz - 0.01), t);
    const c = at(zz, Math.max(3, t - 0.08)), d = at(zz, Math.min(11, t + 0.08));
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize();
    const q = [p[0] + n.x * lift, p[1] + n.y * lift, p[2] + n.z * lift];
    return side > 0 ? { p: q, n: [n.x, n.y, n.z] } : { p: flip(q), n: flip([n.x, n.y, n.z]) };
  };
  // a piece laid on the side: from zFront to zRear, between two lines across
  const patch = (soup, zFront, zRear, lo, hi, side, finish, { lift = 0.008, nz = 6, nt = 4, decal } = {}) => {
    const rect = decal && uvs(decal);
    const uv = (f, k) => {
      const u = side > 0 ? f : 1 - f;                      // so words read from outside
      return [rect[0][0] + (rect[1][0] - rect[0][0]) * u, rect[0][1] + (rect[3][1] - rect[0][1]) * k];
    };
    const corner = (i, k) => {
      const f = i / nz, zz = zFront + (zRear - zFront) * f;
      return skin(zz, lo(f) + (hi(f) - lo(f)) * (k / nt), lift, side);
    };
    const [colour, surf] = finish;
    for (let i = 0; i < nz; i++) {
      for (let k = 0; k < nt; k++) {
        const a = corner(i, k), b = corner(i + 1, k), c = corner(i + 1, k + 1), d = corner(i, k + 1);
        const t = rect && [uv(i / nz, k / nt), uv((i + 1) / nz, k / nt), uv((i + 1) / nz, (k + 1) / nt), uv(i / nz, (k + 1) / nt)];
        soup.tri(a.p, b.p, c.p, a.n, b.n, c.n, colour, surf, t?.[0], t?.[1], t?.[2]);
        soup.tri(a.p, c.p, d.p, a.n, c.n, d.n, colour, surf, t?.[0], t?.[2], t?.[3]);
      }
    }
  };
  const both = (fn) => { fn(1); fn(-1); };
  const quality = far ? { nz: 2, nt: 2 } : {};

  const F = front, B = back;
  if (!far) {
    // number plates in their holders
    const plate = (face, spec, lift) => {
      const [x, k] = spec.plateAt || [0, spec.plate], y = face.Y(k);
      if (!k) return;
      slab(face, 0.322, 0.168, 0.012, LOOK.plastic, x * face.hw, y, lift);
      badgeOn(face, 'plate', 0.305, 0.152, x * face.hw, y, lift + 0.007);
    };
    plate(F, nose, 0.042);
    plate(B, stern, stern.holes?.some((g) => g.paint) ? -0.018 : 0.016);
    const [mark, name] = [stern.mark ?? 0.86, stern.words ?? 0.5];
    if (mark) badgeOn(B, 'logo', 0.1, 0.1, 0, B.Y(mark), 0.022);
    if (name) for (const [what, x] of [['name', -0.47], ['maker', 0.47]]) badgeOn(B, what, 0.3, 0.075, x * B.hw, B.Y(name), 0.02);
    // the maker's mark: on the grille, or lying on the bonnet
    if (nose.mark) badgeOn(F, 'logo', nose.mark[1], nose.mark[1], 0, F.Y(nose.mark[0]), 0.024);
    else {
      const y = (s0) => lower(z(s0))[11][1] + 0.012, s0 = 0.014, s1 = s0 + 0.11 / L;
      out.body.badge.quad([-0.055, y(s0), z(s0)], [0.055, y(s0), z(s0)], [0.055, y(s1), z(s1)], [-0.055, y(s1), z(s1)], [0, 1, 0], PAINT, uvs('logo'));
    }
  }
  // exhausts: a bright collar and a dark throat
  if (!m.electric && !far && m.pipes !== 'none') {
    const at = { quad: [-0.68, -0.54, 0.54, 0.68], twin: [-0.62, 0.62], centre: [-0.09, 0.09], one: [-0.6], wide: [-0.6, 0.6] }[m.pipes || 'one'];
    for (const x of at) {
      const rad = m.pipes === 'quad' || m.pipes === 'centre' ? 0.05 : 0.044, y = B.yb + (m.pipes === 'centre' ? 0.1 : 0.05), n = lite ? 12 : 22, wide = m.pipes === 'wide' ? 1.9 : 1;
      D.add(new THREE.CylinderGeometry(rad, rad, 0.16, n, 1, true), LOOK.chrome, [x * B.hw, y, B.z + 0.045], [Math.PI / 2, 0, 0], [wide, 1, 1]);
      D.add(new THREE.RingGeometry(rad * 0.84, rad, n), LOOK.chrome, [x * B.hw, y, B.z - 0.035], [0, Math.PI, 0], [wide, 1, 1]);
      D.add(new THREE.CircleGeometry(rad * 0.86, n), LOOK.well, [x * B.hw, y, B.z - 0.012], [0, Math.PI, 0], [wide, 1, 1]);
    }
  }
  if (m.splitter) box(D, F.hw * 2.04, 0.025, 0.24, LOOK.carbon, 0, F.yb + 0.012, F.z - 0.06);
  if (m.spare) {
    D.add(new THREE.CylinderGeometry(0.37, 0.37, 0.2, far ? 12 : 28), LOOK.rubber, [0, B.yt - 0.3, B.z - 0.11], [Math.PI / 2, 0, 0]);
    D.add(new THREE.CircleGeometry(0.24, far ? 10 : 24), LOOK.darkAlloy, [0, B.yt - 0.3, B.z - 0.215], [0, Math.PI, 0]);
  }

  // mirrors: a shaped housing on an arm from the door
  const mirrorZ = z(g.cowl) - 0.17;
  if (m.mirrors !== 'none') both((side) => {
    const to = out[side > 0 ? 'door' : 'door1'];
    const [bx, by] = lower(mirrorZ)[9];
    const big = m.mirrors === 'tall' ? 1.7 : 1, x = side * (bx + 0.17), y = by + 0.1 * big;
    box(to.paint, 0.19, 0.115 * big, 0.115, PAINT, x, y + 0.008, mirrorZ, 0.05, [0, side * 0.14, side * 0.05]);
    if (!far) {
      box(to.detail, 0.184, 0.05, 0.108, LOOK.gloss, x, y - 0.045 * big, mirrorZ, 0.022, [0, side * 0.14, side * 0.05]);
      box(to.detail, 0.15, 0.085 * big, 0.012, LOOK.gloss, x, y, mirrorZ - 0.054, 0.005, [0, side * 0.14, side * 0.05]);
      box(to.detail, 0.136, 0.074 * big, 0.012, LOOK.chrome, x, y, mirrorZ - 0.057, 0.005, [0, side * 0.14, side * 0.05]);
      box(to.detail, 0.12, 0.012, 0.012, LOOK.amber, x + side * 0.02, y - 0.01, mirrorZ + 0.052, 0.004, [0, side * 0.22, 0]);
    }
    box(to.detail, 0.13, 0.03, 0.07, LOOK.gloss, side * (bx + 0.03), by + 0.03, mirrorZ, 0.012, [0, 0, side * 0.5]);
  });

  // a thin round moulding through a run of points
  const moulding = (soup, points, radius, finish) => {
    if (points.length < 2) return;
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
    soup.add(new THREE.TubeGeometry(path, Math.max(4, points.length * (lite ? 1 : 2)), radius, far || lite ? 4 : 7, false), finish);
  };
  // the same along the car, the driver's stretch going with the door
  const run = (zFront, zRear, at, radius, finish, side, into) => {
    const n = Math.max(3, Math.ceil((zFront - zRear) / 0.09));
    const cuts = [zFront, zRear, ...door, ...(rearDoor || [])].filter((v) => v <= zFront && v >= zRear).sort((a, b) => b - a);
    for (let i = 0; i < cuts.length - 1; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      if (a - b < 0.02) continue;
      const count = Math.max(2, Math.ceil(n * (a - b) / (zFront - zRear)));
      const points = Array.from({ length: count + 1 }, (_, k) => at(a + (b - a) * k / count, side));
      moulding(out[into || groupOf((a + b) / 2, side)].detail, points, radius, finish);
    }
  };

  both((side) => {
    for (const zc of [zF, zR]) {
      const points = Array.from({ length: far ? 7 : 25 }, (_, k, n) => {
        const zz = zc + Math.cos(k / (far ? 6 : 24) * Math.PI) * (Ra - 0.008);
        return skin(zz, m.cladding ? 3.5 : 3.04, m.cladding ? 0.012 : -0.004, side).p;
      });
      // a broad black surround, or just the rolled edge of the wing
      if (m.cladding) moulding(out[groupOf(zc, side)].detail, points, 0.038, LOOK.plastic);
      else if (!far && m.fold) {                           // the ends of it dark, where the band is
        const k = points.findIndex((p) => p[1] > shape.dark(s(p[2]))), e = points.length - 1 - [...points].reverse().findIndex((p) => p[1] > shape.dark(s(p[2]))), to = out[groupOf(zc, side)];
        moulding(to.paint, points.slice(k, e + 1), 0.009, PAINT);
        moulding(to.detail, points.slice(0, k + 1), 0.009, LOOK.carbon);
        moulding(to.detail, points.slice(e), 0.009, LOOK.carbon);
      } else if (!far) moulding(out[groupOf(zc, side)].paint, points, 0.011, PAINT);
    }
  });

  if (!far) {
    // the rubber (or bright) surround of the side windows
    const trim = m.chromeBelt ? LOOK.chrome : LOOK.gloss;
    const glassEnd = z(Math.min(g.panelFrom || g.end || g.tail - 0.015, g.tail - 0.01));
    const glassStart = z(g.cowl) - 0.06;
    const slim = m.fold ? 0.4 : 1;
    const side3 = (index) => (zz, side) => { const p = upper(zz)[index]; return [side * (p[0] + 0.004), p[1], zz]; };
    both((side) => {
      run(glassStart, glassEnd, side3(0), 0.011 * slim, trim, side);
      run(m.soft != null ? z(g.header) : z(g.cowl + 0.03), glassEnd, side3(2), 0.012 * slim, m.soft != null ? cloth : trim, side, m.soft != null ? 'roof' : null);
      // the edge of the windscreen up the front pillar
      run(z(g.cowl) - 0.01, z(g.header), side3(3), m.soft != null ? 0.019 : 0.012 * slim, m.classic && m.soft != null ? LOOK.chrome : LOOK.gloss, side);
      if (m.soft != null) run(z(g.cowl) - 0.04, z(g.header), side3(2), 0.016, m.classic ? LOOK.chrome : LOOK.gloss, side, 'body');
    });
    for (const [t, radius] of [[g.header, m.soft != null ? 0.024 : 0.012], [g.rear, 0.012], [g.cowl + 0.004, 0.02]].map(([t, w]) => [t, w * slim])) {
      if (g.every && t !== g.header) continue;
      const half = upper(z(t)).slice(3);
      const line = [...half.slice().reverse().map((p) => [p[0], p[1] + 0.003, z(t)]), ...half.slice(0, -1).map((p) => [-p[0], p[1] + 0.003, z(t)])].reverse();
      moulding(m.soft != null && t === g.rear ? out.roof.detail : D, line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 0.02), radius, LOOK.gloss);
    }
    // wipers
    if (!g.every && !m.fold && !m.pod) {
      const zz = z(g.cowl + 0.012), base = upper(zz);
      for (const [x, lean] of [[0.34, 0.09], [-0.12, 0.09]]) box(D, 0.55, 0.012, 0.022, LOOK.plastic, x, base[5][1] + 0.014 - Math.abs(x) * 0.03, zz - 0.02, 0.004, [0, lean, 0]);
    }
  }

  if (!far) {
    // door gaps, the bonnet and boot lines, handles
    const gap = LOOK.groove;
    const seam = (soup, zz, side) => patch(soup, zz + 0.004, zz - 0.004, () => 4.1, () => 8.98, side, gap, { lift: 0.0035, nz: 1, nt: 12 });
    const edge = m.doors.map(z);
    both((side) => {
      edge.forEach((zz) => seam(out.body.detail, zz, side));
      for (let i = 0; i < edge.length - 1; i++) {
        const to = out[i === 0 ? (side > 0 ? 'door' : 'door1') : i === 1 ? (side > 0 ? 'door2' : 'door3') : 'body'];
        patch(to.detail, edge[i], edge[i + 1], () => 4.08, () => 4.16, side, gap, { lift: 0.0035, nz: 8, nt: 1 });
        const hz = edge[i + 1] + 0.2;
        if (m.fold) patch(to.detail, hz - 0.02, hz - 0.18, () => 7.3, () => 7.42, side, gap, { lift: 0.002, nz: 2, nt: 1 });
        else if (m.flush) patch(to.detail, hz + 0.1, hz - 0.1, () => 7.08, () => 7.32, side, LOOK.alloy, { lift: 0.004, nz: 4, nt: 1 });
        else if (!(m.slides && i === 1)) {
          patch(to.detail, hz + 0.05, hz - 0.07, () => 6.96, () => 7.5, side, LOOK.gloss, { lift: 0.0025, nz: 3, nt: 2 });
          for (const [d, wide, look] of [[0, 0.17, m.chromeBelt ? LOOK.chrome : PAINT]]) { const at = skin(hz + d, 7.24, 0.02, side); box(look === PAINT ? to.paint : to.detail, 0.022, 0.026, wide, look, at.p[0], at.p[1], at.p[2], 0.01); }
        }
        if (police) {
          if (i === 0) patch(to.badge, edge[i] - 0.06, edge[i + 1] + 0.08, () => 5.0, () => 7.0, side, PAINT, { lift: 0.006, nz: 8, nt: 6, decal: 'police' });
        }
        if ((livery === 'ambulance' || livery === 'icecream') && i === 0) {
          // along the van's side: a band between the wheels, and the words above it
          const band = [new THREE.Color(livery === 'ambulance' ? 0xc4161c : 0x7fd0cf), [0.3, 0.1]];
          for (const [a, b] of [[zF - Ra - 0.06, zR + Ra + 0.05], [zR - Ra - 0.04, z(0.975)]]) if (a - b > 0.1) patch(out.body.detail, a, b, () => 5.75, () => 6.35, side, band, { lift: 0.006, nz: 8, nt: 2 });
          const hatch = livery === 'icecream' && side < 0;
          const b = z(0.955), a = hatch ? z(0.6) - 0.74 : Math.min(door[0] - 0.22, b + 2.5), w = a - b, h = Math.min(w / 3.2, 0.72);
          const up = (zz, y) => {                          // a point on the tall panel at a height
            const p = upper(zz);
            for (let k = 0; k < 2; k++) if (y <= p[k + 1][1] || k === 1) { const f = Math.min(1, Math.max(0, (y - p[k][1]) / (p[k + 1][1] - p[k][1]))); return [p[k][0] + (p[k + 1][0] - p[k][0]) * f + 0.007, y]; }
          };
          const foot = Math.max(...[a, b].map((zz) => upper(zz)[0][1])) + (hatch ? 0.12 : 0.1), rect = uvs('police');
          for (let q = 0; q < 6; q++) for (let k = 0; k < 4; k++) {
            const at = (f, v) => { const zz = a - w * f, [x, y] = up(zz, foot + h * v); return [side * x, y, zz]; };
            const uv = (f, v) => [rect[0][0] + (rect[1][0] - rect[0][0]) * (side > 0 ? f : 1 - f), rect[0][1] + (rect[3][1] - rect[0][1]) * v];
            const f0 = q / 6, f1 = (q + 1) / 6, v0 = k / 4, v1 = (k + 1) / 4;
            out.body.badge.quad(at(f0, v0), at(f1, v0), at(f1, v1), at(f0, v1), [side, 0.05, 0], PAINT, [uv(f0, v0), uv(f1, v0), uv(f1, v1), uv(f0, v1)]);
          }
        }
      }
      patch(out.body.detail, z(0.035), z(g.cowl), () => (m.fold ? 9.97 : 8.96), () => (m.fold ? 10.02 : 9.04), side, gap, { lift: 0.0035, nz: 14, nt: 1 });
      if (g.tail < 0.93 && !m.bed) patch(out.body.detail, z(g.tail), z(0.975), () => 8.96, () => 9.04, side, gap, { lift: 0.0035, nz: 8, nt: 1 });
      if (hasHood) patch(out.body.detail, hood[1] + 0.004, hood[1] - 0.004, () => (m.fold ? 10 : 9), () => 11, side, gap, { lift: 0.003, nz: 1, nt: 8 });
    });
  }

  if (!far) sides();
  function sides() {
    const amber = z(0) - 0.32, red = z(1) + 0.3;
    both((side) => {
      if (!m.classic && !m.fold) {
        patch(D, Math.min(amber, zF + Ra + 0.16), Math.min(amber, zF + Ra + 0.16) - 0.09, () => 5.96, () => 6.1, side, LOOK.amber, { lift: 0.005, nz: 2, nt: 1 });
        patch(D, Math.max(red, zR - Ra - 0.08), Math.max(red, zR - Ra - 0.08) - 0.1, () => 5.66, () => 5.8, side, LOOK.reflector, { lift: 0.005, nz: 2, nt: 1 });
      }
      if (m.vent) {                                        // air let out behind the front wheel
        const a = zF - Ra - 0.05, long = m.vent === 'scoop' ? 0.12 : 0.26;
        if (m.vent === 'scoop') patch(D, zR + Ra + 0.42, zR + Ra + 0.06, (f) => 5.2 + f * 0.2, (f) => 6.2 + f * 1.1, side, LOOK.well, { lift: 0.004, nz: 5, nt: 3 });
        else { patch(D, a, a - long, () => 6.5, () => 7.0, side, LOOK.gloss, { lift: 0.004, nz: 3, nt: 2 }); patch(D, a, a - long - 0.16, () => 6.72, () => 6.82, side, LOOK.chrome, { lift: 0.01, nz: 4, nt: 1 }); }
      }
      if (m.rubStrip) for (const [a, b] of [[z(0.05), zF + Ra + 0.03], [zF - Ra - 0.03, zR + Ra + 0.03], [zR - Ra - 0.03, z(0.96)]]) if (a - b > 0.1) run(a, b, (zz, sd) => skin(zz, 5.6, 0.006, sd).p, 0.022, LOOK.plastic, side);
      if (m.steps) { const a = zF - Ra - 0.06, b = zR + Ra + 0.06; box(D, 0.16, 0.045, a - b, LOOK.plastic, side * (W / 2 - 0.05), m.ground + 0.03, (a + b) / 2, 0.02); box(D, 0.09, 0.012, (a - b) * 0.9, LOOK.steel, side * (W / 2 - 0.03), m.ground + 0.058, (a + b) / 2, 0.004); }
      if (m.flaps) for (const zc of [zF, zR]) box(D, m.tyre * 0.95, 0.32, 0.012, LOOK.rubber, side * (W / 2 - m.tyre / 2 - 0.02), m.ground + 0.13, zc - Ra - 0.02, 0.004);
      if (m.rails) {                                       // roof rails on three feet
        const a = z(g.header) - 0.12, b = z(g.rear) + 0.06, look = LOOK[m.rails], at = (zz, up) => { const p = upper(zz)[3]; return [side * (p[0] - 0.02), p[1] + up, zz]; };
        moulding(D, Array.from({ length: 9 }, (_, i) => at(a + (b - a) * i / 8, i === 0 || i === 8 ? 0.004 : 0.042)), 0.014, look);
        for (const f of [0.14, 0.5, 0.86]) { const p = at(a + (b - a) * f, 0.018); box(D, 0.026, 0.045, 0.09, look, ...p, 0.008); }
      }
    });
    // the filler cap, on the right
    if (!m.fold) {
      const a = zR + 0.12, b = zR - 0.06, lo = () => 7.5, hi = () => 8.35, k = 0.05, o = { lift: 0.003, nz: 3, nt: 1 };
      if (skin(a, 7.5, 0, 1).p[1] > r * 2 + 0.05) { patch(D, a, b, lo, () => 7.5 + k, -1, LOOK.groove, o); patch(D, a, b, () => 8.35 - k, hi, -1, LOOK.groove, o); patch(D, a, a - 0.006, lo, hi, -1, LOOK.groove, { ...o, nz: 1, nt: 3 }); patch(D, b + 0.006, b, lo, hi, -1, LOOK.groove, { ...o, nz: 1, nt: 3 }); }
    }
    if (m.fins) {                                          // tail fins with a pair of bullet lamps in each
      both((side) => {
        const n = lite ? 9 : 16, a = z(0.66), b = z(0.992), outer = [], inner = [], P = out.body.paint;
        for (let i = 0; i <= n; i++) {
          const f = i / n, zz = a + (b - a) * f, base = lower(zz), h = 0.31 * f ** 1.35, x = base[8][0] - 0.01;
          outer.push([[side * x, base[8][1] - 0.01, zz], [side * (x - 0.02), base[8][1] + 0.04 + h, zz - 0.13 * f]]);
          inner.push([[side * (x - 0.055 - 0.07 * (1 - f)), base[9][1] - 0.02, zz], [side * (x - 0.034), base[8][1] + 0.04 + h, zz - 0.13 * f]]);
        }
        for (let i = 0; i < n; i++) {
          P.quad(outer[i][0], outer[i + 1][0], outer[i + 1][1], outer[i][1], [side, 0.12, 0], PAINT);
          P.quad(inner[i][0], inner[i + 1][0], inner[i + 1][1], inner[i][1], [-side, 0.2, 0], PAINT);
          P.quad(outer[i][1], outer[i + 1][1], inner[i + 1][1], inner[i][1], [0, 1, 0.3], PAINT);
        }
        const o = outer[n], q = inner[n];
        P.quad(o[0], q[0], q[1], o[1], [0, 0.1, -1], PAINT);
        moulding(D, outer.map((v) => [v[1][0] - side * 0.007, v[1][1] + 0.003, v[1][2]]), 0.007, LOOK.chrome);
        for (const k of [0.42, 0.62]) {
          const x = (o[0][0] + q[0][0]) / 2, y = o[0][1] + (o[1][1] - o[0][1]) * k, zz = b - 0.03;
          D.add(new THREE.ConeGeometry(0.034, 0.17, lite ? 9 : 16), LOOK.tail, [x, y, zz - 0.13], [-Math.PI / 2, 0, 0]);
          D.add(new THREE.CylinderGeometry(0.038, 0.034, 0.05, lite ? 9 : 16), LOOK.chrome, [x, y, zz - 0.035], [-Math.PI / 2, 0, 0]);
        }
      });
    }
    if (livery === 'icecream') {                           // the cone on the roof and the hatch it is sold from
      const top = upper(z(0.42))[5][1], zz = z(0.42), c = lite ? 10 : 20;
      D.add(new THREE.CylinderGeometry(0.17, 0.05, 0.42, c), [new THREE.Color(0xc98a3c), [0.8, 0]], [0, top + 0.2, zz]);
      D.add(new THREE.SphereGeometry(0.2, c, lite ? 7 : 12), [new THREE.Color(0xfff3e2), [0.5, 0]], [0, top + 0.5, zz], [0, 0, 0], [1, 0.85, 1]);
      D.add(new THREE.SphereGeometry(0.14, c, lite ? 7 : 12), [new THREE.Color(0xf29bb4), [0.5, 0]], [0, top + 0.68, zz]);
      D.add(new THREE.SphereGeometry(0.035, 8, 6), LOOK.barRed, [0, top + 0.83, zz]);
      const x = upper(z(0.6))[1][0] + 0.03, y = belt(z(0.6))[1] + 0.42;
      box(D, 0.05, 0.62, 1.25, LOOK.white, -x, y, z(0.6), 0.01, [0, 0, -0.05]);
      box(D, 0.05, 0.5, 1.12, LOOK.gloss, -x - 0.012, y, z(0.6), 0.01, [0, 0, -0.05]);
      for (let i = 0; i < 8; i++) box(D, 0.42, 0.018, 0.156, [new THREE.Color(i % 2 ? 0xf5f3ec : 0xd9486f), [0.8, 0]], -x - 0.2, y + 0.33, z(0.6) + (i - 3.5) * 0.156, 0.003, [0, 0, 0.32]);
      box(D, 0.24, 0.03, 1.2, LOOK.steel, -x - 0.1, y - 0.33, z(0.6), 0.008);
    }
    if (m.barn) {                                          // two doors at the back, each with a small window
      const a = upper(z(g.rear)), b = upper(z(g.tail)), hw = a[3][0];
      const at = (x, k, out = 0) => {
        const y = a[5][1] + (b[5][1] - a[5][1]) * k;
        let lo = g.rear, hi = g.tail;
        for (let i = 0; i < 12; i++) { const t = (lo + hi) / 2, u = upper(z(t)); if (u[4][1] > y) lo = t; else hi = t; }
        return [x, y, z(hi) - out];
      };
      const pane = (to, x0, x1, k0, k1, look, out) => to.quad(at(x0, k1, out), at(x1, k1, out), at(x1, k0, out), at(x0, k0, out), [0, 0.1, -1], look);
      for (const side of [1, -1]) {
        for (let i = 0; i < 4; i++) {
          pane(D, side * 0.09, side * hw * 0.8, 0.2 + i * 0.105, 0.305 + i * 0.105, LOOK.plastic, 0.004);
          pane(D, side * 0.115, side * hw * 0.77, 0.225 + i * 0.0925, 0.3175 + i * 0.0925, LOOK.gloss, 0.009);
        }
        for (const k of [0.12, 0.85]) { const p = at(side * hw * 0.93, k); box(D, 0.05, 0.09, 0.03, LOOK.plastic, p[0], p[1], p[2] - 0.004, 0.008); }
      }
      for (let i = 0; i < 6; i++) pane(D, -0.005, 0.005, i / 6, (i + 1) / 6, LOOK.groove, 0.005);
    }
    if (m.fin && !m.bed) {                                 // the aerial
      const zz = z(g.rear) + (g.tail - g.rear < 0.08 ? 0.2 : 0.12), y = upper(zz)[5][1] - 0.004, w = 0.028, tip = [0, y + 0.062, zz - 0.075], base = [[w, y, zz - 0.09], [0, y, zz + 0.1], [-w, y, zz - 0.09]], P = out.body.paint;
      for (let i = 0; i < 3; i++) { const a = base[i], b = base[(i + 1) % 3], nx = i === 0 ? 0.93 : i === 1 ? -0.93 : 0, n = i === 2 ? [0, 0.1, -1] : [nx, 0.34, 0.12]; P.tri(a, b, tip, n, n, n, PAINT[0], PAINT[1]); }
    }
    if (!m.classic && !g.every && !m.bed && !m.barn && m.soft == null && !m.fold) { const zz = z(g.rear) - 0.05, y = upper(zz)[5][1]; box(D, 0.3, 0.018, 0.02, LOOK.tail, 0, y - 0.035, zz, 0.005); }
    if (m.wiper) { const t = (g.rear + g.tail) / 2 + 0.01, zz = z(t), a = upper(z(g.tail - 0.012)), b = upper(zz); moulding(D, [[0, a[5][1] + 0.02, z(g.tail - 0.012)], [0.16, (a[5][1] + b[5][1]) / 2 + 0.015, (z(g.tail - 0.012) + zz) / 2 - 0.01], [0.32, b[5][1] - 0.02, zz - 0.012]], 0.007, LOOK.plastic); }
    if (m.scoop) { const y = lower(z(0.24))[11][1], w = 0.5; box(out[hasHood ? 'hood' : 'body'].paint, w, 0.06, 0.62, PAINT, 0, y + 0.03, z(0.24), 0.028, [0.03, 0, 0]); box(out[hasHood ? 'hood' : 'body'].detail, w * 0.86, 0.036, 0.02, LOOK.well, 0, y + 0.034, z(0.24) + 0.31, 0.006); }
  }

  // ---- the cabin ----
  const floorY = m.ground + 0.12;
  const beltAt = (zz) => lower(zz)[9];
  const wallAt = (zz) => beltAt(zz)[0] - 0.06;
  const eye = beltAt(z(g.cowl));
  const wx = wallAt(z(g.cowl) - 0.5);
  const seatX = wx * 0.52;
  const seatZ = Math.min(z(g.cowl) - 1.0, door[0] + 0.28);
  const helm = new Soup();                                 // the steering wheel, which turns by itself
  const wheelAt = [seatX, eye[1] - 0.02, Math.min(z(g.cowl) - 0.5, seatZ + 0.56)];   // within reach of the seat
  if (!far) {
    const rows = [];
    for (let v = cabin[1]; v > cabin[0]; v -= 0.3) rows.push(v);
    rows.push(cabin[0]);
    for (let i = 0; i < rows.length - 1; i++) {
      const [a, b] = [rows[i], rows[i + 1]];
      const mid = (a + b) / 2;
      both((side) => {
        // the driver's own door carries its trim
        const to = out[groupOf(mid, side)].detail;
        const va = beltAt(a), vb = beltAt(b), xa = side * wallAt(a), xb = side * wallAt(b);
        to.quad([xa, floorY, a], [xb, floorY, b], [xb, vb[1] - 0.02, b], [xa, va[1] - 0.02, a], [-side, 0, 0], LOOK.cabin);
        to.quad([xa, va[1] - 0.02, a], [xb, vb[1] - 0.02, b], [side * (vb[0] + 0.006), vb[1] - 0.005, b], [side * (va[0] + 0.006), va[1] - 0.005, a], [0, 1, 0], LOOK.plastic);
      });
      D.quad([-wallAt(a), floorY, a], [wallAt(a), floorY, a], [wallAt(b), floorY, b], [-wallAt(b), floorY, b], [0, 1, 0], LOOK.cabin);
    }
    for (const [zz, dir] of [[cabin[1], -1], [cabin[0], 1]]) {
      const x = wallAt(zz), y = beltAt(zz)[1] - 0.02;
      D.quad([-x, floorY, zz], [x, floorY, zz], [x, y, zz], [-x, y, zz], [0, 0, dir], LOOK.cabin);
    }
    if (!m.pod) {
      box(D, wx * 2, 0.17, 0.42, LOOK.plastic, 0, eye[1] - 0.12, z(g.cowl) - 0.2, 0.07);
      box(D, m.pilotless ? 0.56 : 0.34, m.pilotless ? 0.22 : 0.14, 0.03, LOOK.gloss, 0, eye[1] - (m.pilotless ? 0 : 0.03), z(g.cowl) - 0.4, 0.01);
    }
    if (!m.yoke && !m.pilotless) helm.add(new THREE.TorusGeometry(0.17, 0.0195, 10, 44), LOOK.leather, wheelAt, [-0.35, 0, 0]);
    const seat = (x, zz, w = 0.5) => {
      const top = Math.min(eye[1] + 0.17, H - 0.19);
      box(D, w, 0.14, 0.5, LOOK.leather, x, floorY + 0.2, zz, 0.05);
      box(D, w, Math.max(0.4, top - floorY - 0.34), 0.13, LOOK.leather, x, (top + floorY) / 2 - 0.04, zz - 0.28, 0.05, [-0.18, 0, 0]);
      box(D, 0.22, 0.14, 0.09, LOOK.leather, x, top, zz - 0.36, 0.035);
      for (const d of [-1, 1]) {
        box(D, 0.07, 0.11, 0.46, LOOK.cabin, x + d * (w / 2 - 0.035), floorY + 0.27, zz, 0.03);
        box(D, 0.075, Math.max(0.3, top - floorY - 0.46), 0.13, LOOK.cabin, x + d * (w / 2 - 0.04), (top + floorY) / 2 - 0.07, zz - 0.25, 0.03, [-0.18, 0, 0]);
        box(D, 0.035, 0.12, 0.42, LOOK.steel, x + d * w * 0.32, floorY + 0.07, zz, 0.005);
        box(D, 0.012, 0.09, 0.012, LOOK.chrome, x + d * 0.06, top - 0.09, zz - 0.35, 0.002);
      }
    };
    if (m.pod) {
      // two benches looking at each other across an open floor, a post and a screen by each door
      const cloth = [new THREE.Color(0x4a6f68), [0.88, 0]];
      for (const [zz, d] of [[cabin[1] - 0.8, -1], [cabin[0] + 0.8, 1]]) {
        box(D, wx * 1.96, 0.05, 0.5, LOOK.plastic, 0, floorY + 0.62, zz - d * 0.53, 0.02);
        box(D, wx * 1.9, 0.42, 0.52, LOOK.plastic, 0, floorY + 0.21, zz, 0.04);
        for (const x of [-1, 1]) {
          box(D, wx * 0.88, 0.11, 0.5, cloth, x * wx * 0.47, floorY + 0.45, zz + d * 0.03, 0.045);
          box(D, wx * 0.88, 0.66, 0.12, cloth, x * wx * 0.47, floorY + 0.82, zz - d * 0.24, 0.045, [-d * 0.14, 0, 0]);
          box(D, 0.24, 0.17, 0.09, cloth, x * wx * 0.47, floorY + 1.23, zz - d * 0.3, 0.035);
        }
        box(D, 0.06, 0.06, 0.44, LOOK.steel, 0, floorY + 0.56, zz, 0.02);
      }
      both((side) => {
        for (const v of [door[1] + 0.05, (rearDoor || door)[0] - 0.05]) D.add(new THREE.CylinderGeometry(0.014, 0.014, H - floorY - 0.2, 8), LOOK.steel, [side * (wx - 0.1), (H + floorY) / 2 - 0.06, v]);
        box(D, 0.02, 0.2, 0.13, LOOK.gloss, side * (wx - 0.05), eye[1] + 0.3, door[1] + 0.06, 0.006);
      });
      box(D, 0.5, 0.02, (cabin[1] - cabin[0]) * 0.6, [new THREE.Color(0xe6fff6), [0.3, 0, 0.5]], 0, H - 0.09, (cabin[0] + cabin[1]) / 2, 0.006);
    } else seat(seatX, seatZ);
    if (!m.rocket && !m.pod) seat(-seatX, seatZ);
    if (g.every) for (let v = seatZ - 1.1; v > cabin[0] + 0.5; v -= 0.85) for (const x of [-0.78, 0.78]) seat(x, v, 0.8);
    else if (m.doors[2] && !m.pod) seat(0, Math.max(seatZ - 0.95, cabin[0] + 0.45), wx * 1.85);
    if (m.soft != null) {
      const y = eye[1] + 0.2, bz = Math.max(cabin[0] + 0.12, seatZ - 0.5), pipe = (points) => moulding(D, points, 0.026, LOOK.gloss);
      if (g.rear > 0.9) {                                  // a cage that stays when the cloth comes off
        const hi = (zz) => upper(zz)[3], b0 = z(g.header) - 0.1, b1 = z(g.rear) + 0.12;
        both((side) => { const p = (zz, dy = -0.05) => [side * (hi(zz)[0] - 0.05), hi(zz)[1] + dy, zz]; pipe([p(b0), p((b0 + b1) / 2), p(b1)]); for (const zz of [bz, b1]) pipe([p(zz), [side * (wallAt(zz) - 0.05), beltAt(zz)[1] - 0.1, zz]]); });
        for (const zz of [b0, bz, b1]) pipe([[-hi(zz)[0] + 0.05, hi(zz)[1] - 0.05, zz], [0, hi(zz)[1] - 0.045, zz], [hi(zz)[0] - 0.05, hi(zz)[1] - 0.05, zz]]);
      } else if (!m.classic) for (const x of [-seatX, seatX]) pipe([[x - 0.17, y - 0.42, bz], [x - 0.16, y - 0.02, bz], [x, y + 0.05, bz], [x + 0.16, y - 0.02, bz], [x + 0.17, y - 0.42, bz]]);
    }
    if (!m.pod) cockpit(D, { helm: far ? D : helm, pilotless: m.pilotless, seatX, seatZ, wheelAt, floorY, dashZ: z(g.cowl) - 0.2, dashY: eye[1] - 0.12, mirrorZ: z(g.header) - 0.02, H, lite });
    // a shelf under the back window of a car with a boot
    if (!bed && !g.every && g.tail - g.rear > 0.05) {
      const a = cabin[0], b = Math.min(cabin[1], z(g.rear) - 0.04);
      D.quad([-wallAt(a), beltAt(a)[1] - 0.05, a], [wallAt(a), beltAt(a)[1] - 0.05, a], [wallAt(b), beltAt(b)[1] - 0.05, b], [-wallAt(b), beltAt(b)[1] - 0.05, b], [0, 1, 0], LOOK.plastic);
    }
    // door jambs and the doors' own edges, so neither is a paper shell; an
    // armrest and speaker on each door
    for (const [range, names] of [[door, ['door', 'door1']], [rearDoor, ['door2', 'door3']]]) {
      if (!range) continue;
      both((side) => {
        const trim = out[names[side > 0 ? 0 : 1]];
        const profile = (zz) => [4, 5, 6, 7, 8, 9].map((t) => across(lower(zz), LOWER, t));
        for (const [zz, way] of [[range[0], -1], [range[1], 1]]) {
          const pts = profile(zz), x = wallAt(zz);
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const quad = [[side * a[0], a[1], zz], [side * b[0], b[1], zz], [side * x, Math.min(b[1], beltAt(zz)[1]), zz], [side * x, Math.max(floorY, Math.min(a[1], beltAt(zz)[1])), zz]];
            trim.paint.quad(...quad, [0, 0, way], PAINT);
            out.body.paint.quad(...quad.map((v) => [v[0], v[1], v[2] + way * 0.004]), [0, 0, -way], PAINT);
          }
        }
        // the step over the sill
        for (let k = 0; k < 4; k++) {
          const a = range[0] + (range[1] - range[0]) * k / 4, b = range[0] + (range[1] - range[0]) * (k + 1) / 4;
          const pa = across(lower(a), LOWER, 4), pb = across(lower(b), LOWER, 4);
          out.body.paint.quad([side * wallAt(a), floorY + 0.004, a], [side * wallAt(b), floorY + 0.004, b], [side * pb[0], pb[1], b], [side * pa[0], pa[1], a], [0, 1, 0], PAINT);
        }
        const mid = (range[0] + range[1]) / 2, x = side * (wallAt(mid) - 0.028), y = beltAt(mid)[1] - 0.17;
        box(trim.detail, 0.055, 0.045, (range[1] - range[0]) * 0.46, LOOK.leather, x, y, mid - 0.04, 0.02);
        box(trim.detail, 0.02, 0.022, 0.13, LOOK.chrome, x, y + 0.08, mid + 0.02, 0.006);
        trim.detail.add(new THREE.CircleGeometry(0.075, lite ? 10 : 18), LOOK.groove, [side * (wallAt(mid) - 0.004), floorY + 0.14, range[1] - 0.18], [0, -side * Math.PI / 2, 0]);
      });
    }
    if (bed) {
      const y = 0.82, x = (zz) => beltAt(zz)[0] - 0.07;
      const [b0, b1] = bed;
      D.quad([-x(b0), y, b0], [x(b0), y, b0], [x(b1), y, b1], [-x(b1), y, b1], [0, 1, 0], LOOK.plastic);
      for (const [zz, dir] of [[b0, 1], [b1, -1]]) D.quad([-x(zz), y, zz], [x(zz), y, zz], [x(zz), beltAt(zz)[1], zz], [-x(zz), beltAt(zz)[1], zz], [0, 0, dir], LOOK.plastic);
      both((side) => {
        for (let v = b0; v < b1 - 0.001; v += (b1 - b0) / 6) {
          const c = v + (b1 - b0) / 6, pa = beltAt(v), pc = beltAt(c);
          D.quad([side * x(v), y, v], [side * x(c), y, c], [side * x(c), pc[1] - 0.01, c], [side * x(v), pa[1] - 0.01, v], [-side, 0, 0], LOOK.plastic);
          D.quad([side * x(v), pa[1] - 0.01, v], [side * x(c), pc[1] - 0.01, c], [side * pc[0], pc[1], c], [side * pa[0], pa[1], v], [0, 1, 0], LOOK.plastic);
        }
      });
    }
  }

  // ---- working liveries ----
  const roofZ = z((g.header + g.rear) / 2), cab = CABS[livery];
  if (cab) dressCab(cab, { m, lower, out, box, both, patch, skin, uvs, upper, z, H, roofZ, far, lite, door, rearDoor, PAINT });
  if (police) {
    for (const x of [-0.42, 0.42]) box(D, 0.06, F.h * 0.8, 0.06, LOOK.gloss, x, F.yb + F.h * 0.5, F.z + 0.09);
    for (const y of [0.35, 0.75]) box(D, 0.96, 0.05, 0.05, LOOK.gloss, 0, F.yb + F.h * y, F.z + 0.1);
  }

  // ---- what the car editor can bolt on ----
  const extra = () => ({ blade: new Soup(), detail: new Soup(), badge: new Soup() });
  const extras = {};
  // a spoiler sits on the boot lid, or over the rear window of a hatch
  const hatch = g.tail > 0.92 && !m.bed;
  const sz = z(hatch ? g.rear + 0.02 : 0.975);
  const sy = (hatch ? upper(sz)[5][1] : lower(sz)[11][1]) + 0.015;
  const sw = (hatch ? upper(sz)[2][0] : halfWidth(sz)) * 1.7;
  const lip = extra(), wing = extra();
  box(lip.blade, sw * 0.96, 0.034, 0.16, LOOK.gloss, 0, sy + 0.008, sz, 0.015, [-0.14, 0, 0]);
  const tall = hatch ? 0.09 : 0.19;
  box(wing.blade, sw, 0.035, 0.27, LOOK.gloss, 0, sy + tall, sz - 0.04, 0.015, [-0.16, 0, 0]);
  for (const x of [-1, 1]) {
    box(wing.detail, 0.05, tall + 0.02, 0.09, LOOK.gloss, x * sw * 0.3, sy + tall / 2 - 0.01, sz - 0.02, 0.012);
    box(wing.detail, 0.022, 0.11, 0.29, LOOK.carbon, x * sw * 0.5, sy + tall, sz - 0.04, 0.01);
  }
  extras.lip = lip;
  extras.wing = wing;
  const lights = extra();
  box(lights.detail, 1.16, 0.045, 0.3, LOOK.plastic, 0, H + 0.015, roofZ);
  box(lights.detail, 0.46, 0.085, 0.25, LOOK.barRed, 0.33, H + 0.075, roofZ, 0.035);
  box(lights.detail, 0.46, 0.085, 0.25, LOOK.barBlue, -0.33, H + 0.075, roofZ, 0.035);
  box(lights.detail, 0.16, 0.07, 0.22, LOOK.chrome, 0, H + 0.065, roofZ, 0.02);
  extras.police_lightbar = lights;
  const sign = extra(), signZ = cab?.board ? z(g.header) - 0.1 : roofZ, signY = Math.max(...upper(signZ).map((p) => p[1]));
  box(sign.detail, 0.58, 0.17, 0.24, LOOK.white, 0, signY + 0.075, signZ, 0.04);
  for (const dir of [1, -1]) {
    const zz = signZ + dir * 0.125, a = dir * 0.23, y = signY + 0.078;
    sign.badge.quad([-a, y - 0.065, zz], [a, y - 0.065, zz], [a, y + 0.065, zz], [-a, y + 0.065, zz], [0, 0, dir], PAINT, uvs('taxi'));
  }
  extras.taxi_sign = sign;

  // what a car with thrusters carries
  const gear = m.rocket && rocketGear({ m, shape, helm: far ? D : helm, soup: D, out, extras, extra, box, both, skin, patch, moulding, far, lite, front: F, back: B, seat: { x: -seatX, z: seatZ, floor: floorY, wheel: wheelAt }, cabin });

  // ---- wheels ----
  const trackX = W / 2 - m.tyre / 2 - (m.inset || 0.012);
  const wheels = [['FL', trackX, zF], ['FR', -trackX, zF], ['RL', trackX, zR], ['RR', -trackX, zR]].map(([name, x, zz]) => ({ name, x, y: r, z: zz }));
  const rolling = wheel(r, m.tyre, m.rim, far, lite, m.whitewall);
  if (far) for (const w of wheels) append(D, rolling, [w.x, w.y, w.z], w.x < 0);
  else {
    // calipers stay still while the wheel turns
    const colour = m.caliper ? [new THREE.Color(m.caliper), [0.35, 0.3, 0]] : LOOK.darkAlloy;
    for (const w of wheels) {
      box(D, 0.05, r * 0.3, r * 0.42, colour, w.x + Math.sign(w.x) * (m.tyre / 2 - 0.085), r + r * 0.34, w.z - r * 0.2, 0.02, [-0.5, 0, 0]);
    }
  }

  // ---- under the skin ----
  // the engine bay and the corners behind the wheels are only seen once a car is
  // opened up or broken, so the closed car does without them
  const bay = new Soup();
  if (!far) {
    underbody(D, bay, { lower, m, zF, zR, L, r, trackX, lite });
    if (hasHood) engineBay(bay, { lower, m, z0: hood[0], z1: hood[1], zF, lite });
  }

  const bend = warp(m, front, back, hasHood ? hood : null);
  for (const group of [...Object.values(out), ...Object.values(extras)]) for (const soup of Object.values(group)) bend(soup);
  bend(bay);
  const wheelWas = [...wheelAt];
  const jets = gear?.fit(bend);
  const make = (soup, offset, part = 'detail') => (soup.empty ? null : soup.geometry(offset, part));

  if (far) {
    const all = bag().body;
    for (const p of PARTS) for (const k of ['body', ...LEAVES]) append(all[p], out[k][p]);
    append(all.detail, all.glass);
    append(all.detail, helm);
    return { paint: make(all.paint, undefined, 'paint'), paint2: make(all.paint2, undefined, 'paint'), detail: make(all.detail) };
  }

  // closed: all of it in one mesh per part. body and leaves: the same in pieces
  const closed = {}, body = {};
  for (const p of PARTS) {
    const whole = new Soup();
    for (const k of ['body', ...LEAVES]) append(whole, out[k][p]);
    closed[p] = make(whole, undefined, p);
    if (p === 'detail' && !bay.empty) append(out.body[p], bay);
    body[p] = make(out.body[p], undefined, p);
  }
  const hingeAt = {
    door: door[1] && [skin(door[1], 6, 0, 1).p[0], 0, door[1]], door1: [skin(door[1], 6, 0, -1).p[0], 0, door[1]],
    door2: rearDoor && [skin(rearDoor[1], 6, 0, 1).p[0], 0, rearDoor[1]], door3: rearDoor && [skin(rearDoor[1], 6, 0, -1).p[0], 0, rearDoor[1]],
    hood: hasHood && [0, lower(hood[0])[11][1], hood[0]],
    roof: m.soft != null && [0, belt(z(g.tail))[1] - 0.03, z(g.tail) + 0.02],
  };
  const leaves = {};
  for (const k of LEAVES) {
    if (!hingeAt[k] || PARTS.every((p) => out[k][p].empty)) continue;
    leaves[k] = { hinge: hingeAt[k], parts: Object.fromEntries(PARTS.map((p) => [p, make(out[k][p], hingeAt[k], p)])) };
  }

  // where people sit
  const cushion = floorY + 0.27;
  const roofAt = (zz) => {
    const p = upper(zz).slice().sort((a, b) => b[0] - a[0]);
    for (let i = 1; i < p.length; i++) if (p[i][0] <= seatX) { const [a, b] = [p[i - 1], p[i]], t = (a[0] - seatX) / Math.max(1e-6, a[0] - b[0]); return a[1] + (b[1] - a[1]) * t - 0.02; }
    return H;
  };
  const lining = roofAt(seatZ - 0.2), hips = Math.max(floorY + 0.05, Math.min(cushion + 0.13, lining - 0.93));
  const slide = Math.min(0.14, Math.max(0, 0.92 - lining + hips) * 0.8);      // lying back, they sit further forward
  const seats = {
    x: seatX, z: seatZ + slide, wheel: wheelAt, H,
    rearZ: g.every ? seatZ - 1.1 : m.pod ? cabin[0] + 0.86 : m.doors[2] ? Math.max(seatZ - 0.95, cabin[0] + 0.45) : null,
    rearX: g.every ? 0.78 : m.pod ? wx * 0.47 : seatX,
    // the lining over the driver's head, and hips low enough on the cushion to clear it
    roof: lining, y: m.pod ? floorY + 0.6 : hips,
  };

  // someone at the wheel, for cars that are being driven
  const driver = (shirt) => {
    const man = new Soup();
    const limb = (a, b, radius, finish) => {
      const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
      const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
      man.add(new THREE.CapsuleGeometry(radius, way.length(), lite ? 2 : 4, lite ? 7 : 10), finish, from.add(to).multiplyScalar(0.5).toArray(), [turn.x, turn.y, turn.z]);
    };
    const chest = Math.min(eye[1] - 0.02, H - 0.45), headY = Math.min(eye[1] + 0.2, H - 0.19);
    limb([seatX, floorY + 0.35, seatZ - 0.14], [seatX, chest, seatZ - 0.19], 0.165, shirt);
    man.add(new THREE.SphereGeometry(0.105, lite ? 10 : 16, lite ? 8 : 12), LOOK.skin, [seatX, headY, seatZ - 0.15], [0, 0, 0], [0.92, 1.08, 1]);
    man.add(new THREE.SphereGeometry(0.112, lite ? 10 : 16, lite ? 6 : 10, 0, Math.PI * 2, 0, Math.PI * 0.5), LOOK.plastic, [seatX, headY + 0.012, seatZ - 0.16], [-0.35, 0, 0]);
    for (const side of [-1, 1]) {
      const shoulder = [seatX + side * 0.19, chest - 0.03, seatZ - 0.16];
      const elbow = [seatX + side * 0.25, chest - 0.24, seatZ + 0.12];
      const hand = [wheelAt[0] + side * 0.14, wheelAt[1] + 0.03, wheelAt[2] - 0.01];
      limb(shoulder, elbow, 0.052, shirt);
      limb(elbow, hand, 0.04, LOOK.skin);
    }
    return man.geometry();
  };

  const track = trackX * 2;
  for (const set of Object.values(extras)) for (const [key, soup] of Object.entries(set)) set[key] = make(soup, undefined, key);
  return {
    id, closed, body, leaves, seats, wheels, extras, wheel: rolling.geometry(), driver: driver(LOOK.shirt), helm: make(helm, wheelWas),
    jets, scissor: !!m.scissor, slides: m.slides && rearDoor ? rearDoor[0] - rearDoor[1] : 0, parting: m.pod ? door[1] - door[0] : 0,
    shadow: shadow(L, W, zF, zR, track), sheet: decals(m, BRANDS[m.brand], livery, cab),
    halfW: W / 2 - 0.02, halfL: L / 2, height: H, zF, zR, r, track,
    door: { x: W / 2, z: (door[0] + door[1]) / 2, rearZ: rearDoor && (rearDoor[0] + rearDoor[1]) / 2 },
  };
}
