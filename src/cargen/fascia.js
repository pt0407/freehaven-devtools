// The two faces of a car: lamps, grilles and intakes set into holes cut in the
// body, with lenses that wrap round the corners. The designs are in faces.js.
//
// Everything is drawn on a flat sheet first: x across the car from its middle, y
// up. Past the corner x runs on along the side, so a lamp can turn it. warp() in
// build.js then bends the sheet to the shape of the nose.
import * as THREE from 'three';
import { across, LOOK, LOWER } from './shape.js';

// ---- flat shapes ----

// corners rounded off: [x, y] or [x, y, its own radius]
export function rounded(points, radius, steps = 3) {
  const out = [], n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[i], a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const r = Math.min(p[2] ?? radius, la * 0.48, lb * 0.48);
    if (r < 0.002) { out.push([p[0], p[1]]); continue; }
    const u = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], v = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, q = 1 - t;
      out.push([u[0] * q * q + p[0] * 2 * q * t + v[0] * t * t, u[1] * q * q + p[1] * 2 * q * t + v[1] * t * t]);
    }
  }
  return out;
}
export const circle = (x, y, r, n = 18) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r]);
// half an outline, from the middle at the top to the middle at the bottom, and its reflection
export const whole = (half) => [...half, ...half.slice().reverse().filter((p) => Math.abs(p[0]) > 1e-4).map((p) => [-p[0], ...p.slice(1)])];
const mirror = (points, side) => (side > 0 ? points : points.map((p) => [-p[0], ...p.slice(1)]));

function within(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
const bounds = (poly) => poly.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]);
// which way is out at each corner of an outline, whichever way round it runs
function outward(poly) {
  let area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  const s = Math.sign(area) || 1;
  return poly.map((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [dy / l * s, -dx / l * s];
  });
}
const tidy = (poly) => poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.0015; });

// the part of an outline where g(x, y) is above zero
function clip(poly, g) {
  const out = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], ga = g(a[0], a[1]), gb = g(b[0], b[1]);
    if ((ga > 0) !== (gb > 0)) {
      let lo = 0, hi = 1;
      for (let k = 0; k < 14; k++) { const t = (lo + hi) / 2; if ((g(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) > 0) === (ga > 0)) lo = t; else hi = t; }
      out.push([a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]);
    }
    if (gb > 0) out.push([b[0], b[1]]);
  }
  return tidy(out);
}

// A sheet of cells between the columns `xs` and the levels `ys`, cut exactly along
// every outline. `each` is handed the triangles and the outline they lie in, or
// -1. `seams` are lines that pieces may not cross, such as the car's corners.
function sheet(xs, ys, polys, each, seams = []) {
  const nx = xs.length - 1, ny = ys.length - 1, at = (i, j) => [xs[i], ys[j]];
  const lines = [], add = (a, b, seam) => { if (a[1] === b[1] && !seam) return; const up = a[1] <= b[1]; lines.push(up ? [a[0], a[1], b[0], b[1], seam] : [b[0], b[1], a[0], a[1], seam]); };
  for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) add(p[j], p[i], false);
  for (const p of seams) for (let i = 1; i < p.length; i++) add(p[i - 1], p[i], true);
  const boxes = polys.map(bounds);
  const kind = (x, y) => polys.findIndex((q, k) => x > boxes[k][0] && x < boxes[k][2] && y > boxes[k][1] && y < boxes[k][3] && within(q, x, y));
  const xAt = (l, y) => (l[3] - l[1] < 1e-9 ? l[0] : l[0] + (l[2] - l[0]) * (y - l[1]) / (l[3] - l[1]));
  const piece = (a, b, c, d, k) => { if (Math.abs(b[0] - a[0]) > 1e-5) each(a, b, c, k); if (Math.abs(c[0] - d[0]) > 1e-5) each(a, c, d, k); };
  for (let j = 0; j < ny; j++) {
    const y0 = at(0, j)[1], y1 = at(0, j + 1)[1];
    if (y1 - y0 < 1e-6) continue;
    const row = lines.filter((l) => l[1] < y1 && l[3] > y0);
    for (let i = 0; i < nx; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), x0 = Math.min(a[0], d[0]), x1 = Math.max(b[0], c[0]);
      const near = row.filter((l) => Math.min(l[0], l[2]) < x1 && Math.max(l[0], l[2]) > x0);
      if (!near.length) { piece(a, b, c, d, kind((a[0] + c[0]) / 2, (y0 + y1) / 2)); continue; }
      // level cuts wherever a line begins, ends or crosses another
      const sides = [[a[0], y0, d[0], y1], [b[0], y0, c[0], y1]], all = [...near, ...sides], marks = [y0, y1];
      for (const l of near) for (const y of [l[1], l[3]]) if (y > y0 && y < y1) marks.push(y);
      for (let p = 0; p < all.length; p++) for (let q = p + 1; q < all.length; q++) {
        const lo = Math.max(y0, all[p][1], all[q][1]), hi = Math.min(y1, all[p][3], all[q][3]);
        if (hi - lo < 1e-6) continue;
        const u = xAt(all[p], lo) - xAt(all[q], lo), v = xAt(all[p], hi) - xAt(all[q], hi);
        if (u * v < -1e-12) marks.push(lo + (hi - lo) * u / (u - v));
      }
      marks.sort((p, q) => p - q);
      let ya = y0;
      for (const yb of marks) {
        if (yb - ya < 2e-5) continue;
        const ym = (ya + yb) / 2, cutsAt = near.filter((l) => l[1] <= ym && l[3] >= ym).map((l) => [xAt(l, ya), xAt(l, yb), xAt(l, ym), l[4]]).filter((l) => l[2] > xAt(sides[0], ym) + 1e-6 && l[2] < xAt(sides[1], ym) - 1e-6).sort((p, q) => p[2] - q[2]);
        const end = [xAt(sides[1], ya), xAt(sides[1], yb), xAt(sides[1], ym), true];
        let from = [xAt(sides[0], ya), xAt(sides[0], yb), xAt(sides[0], ym)], k = null;
        for (let n = 0; n <= cutsAt.length; n++) {
          const l = cutsAt[n] || end, prev = n ? cutsAt[n - 1] : from, now = l[2] - prev[2] > 1e-7 ? kind((l[2] + prev[2]) / 2, ym) : k;
          if (k !== null && (now !== k || prev[3])) { piece([from[0], ya], [prev[0], ya], [prev[1], yb], [from[1], yb], k); from = prev; }
          k = now;
          if (n === cutsAt.length) piece([from[0], ya], [l[0], ya], [l[1], yb], [from[1], yb], k);
        }
        ya = yb;
      }
    }
  }
}

// ---- one face of the car ----

// `soups`: { paint, detail, glass, badge }. `spec`: a design from faces.js
export function buildFace({ m, lower, dir, soups, spec, res, lite, far, slices: stations, low: rockerPart }) {
  const D = soups.detail, zz = dir * m.L / 2;
  const ring = lower(zz);
  // the outline of the end, made of the very corners the sides end on
  const edgeLine = [], topLine = [];
  for (const [a, b, name] of LOWER) {
    if (name === 'under') continue;
    const per = res[name], to = name === 'top' ? topLine : edgeLine;
    for (let j = to.length ? 1 : 0; j <= (b - a) * per; j++) to.push(across(ring, LOWER, j === (b - a) * per ? b : a + j / per));
  }
  const yb = edgeLine[0][1], ys = edgeLine.at(-1)[1], yt = ring[11][1], hw = ring[6][0], h = yt - yb;
  // the outline carried on over the bonnet's edge to its middle
  const crown = [...edgeLine, ...topLine.slice(1)];
  const edge = (y) => {
    if (y <= yb) return crown[0][0];
    for (let i = 1; i < crown.length; i++) if (y <= crown[i][1] && crown[i][1] > crown[i - 1][1]) { const [ax, ay] = crown[i - 1], [bx, by] = crown[i]; return ax + (bx - ax) * (y - ay) / (by - ay); }
    return 0;
  };
  const corner = (y) => edge(Math.min(y, ys));
  const face = { z: zz, dir, hw, yb, yt, h, ys, edge };

  // the body's side at a distance back from the end, as flat as the body draws it
  const lines = new Map();
  const outline = (z, key) => {
    let line = lines.get(z + key);
    if (!line) {
      const r = lower(z); line = [];
      for (const [a, b, name] of LOWER) if (key === 'top' ? name === 'top' : name !== 'under' && name !== 'top') for (let q = line.length ? 1 : 0; q <= (b - a) * res[name]; q++) line.push(across(r, LOWER, a + q / res[name]));
      lines.set(z + key, line);
    }
    return line;
  };
  const between = (z, key) => {
    let i = 1;
    while (i < stations.length - 1 && stations[i] > z) i++;
    const a = outline(stations[i - 1], key), b = outline(stations[i], key), f = Math.max(0, Math.min(1, (stations[i - 1] - z) / (stations[i - 1] - stations[i])));
    return a.map((p, q) => [p[0] + (b[q][0] - p[0]) * f, p[1] + (b[q][1] - p[1]) * f]);
  };
  const cache = new Map();
  const lineAt = (z, key) => { const k = Math.round(z * 500) + key; let l = cache.get(k); if (!l) cache.set(k, l = between(z, key)); return l; };
  const sideAt = (z, y) => {
    const line = lineAt(z, 'side'), v = Math.min(line.at(-1)[1] - 0.004, Math.max(line[0][1] + 0.004, y));
    let i = 1;
    while (i < line.length - 1 && line[i][1] < v) i++;
    const [ax, ay] = line[i - 1], [bx, by] = line[i], slope = (bx - ax) / (by - ay || 1e-3);
    return [ax + slope * (v - ay), v, Math.max(-1.2, Math.min(0.6, slope))];
  };
  // how high the bonnet is, so far from the middle
  const topAt = (z, x) => {
    const line = lineAt(z, 'top');
    for (let i = 1; i < line.length; i++) if (x >= line[i][0]) { const [ax, ay] = line[i - 1], [bx, by] = line[i]; return x > ax ? ay : by + (ay - by) * (x - bx) / (ax - bx || 1); }
    return line.at(-1)[1];
  };
  // a spot of the sheet, `out` proud of it: where, which way it faces, and which way x runs
  const spot = (u, y, out = 0) => {
    const s = Math.sign(u) || 1, a = Math.abs(u), X = edge(y);
    if (a <= X + 1e-6) return { p: [u, y, zz + dir * out], n: [0, 0, dir], u: [1, 0, 0] };
    const c = corner(y);
    if (a < c) {                                           // over the edge of the bonnet: laid on it, as seen from in front
      let lo = 0, hi = 0.7;
      for (let k = 0; k < 9; k++) { const d = (lo + hi) / 2; if (topAt(zz - dir * d, a) < y) lo = d; else hi = d; }
      const z = zz - dir * hi, v = Math.min(y, topAt(z, a)), rise = Math.max(0.05, (topAt(z - dir * 0.04, a) - topAt(z + dir * Math.min(0.04, hi), a)) / (0.04 + Math.min(0.04, hi))), l = Math.hypot(1, rise);
      return { p: [u, v + out / l, z + dir * out * rise / l], n: [0, 1 / l, dir * rise / l], u: [1, 0, 0] };
    }
    const z = zz - dir * (a - c), [x, v, slope] = sideAt(z, y), l = Math.hypot(1, slope);
    return { p: [s * (x + out / l), v - out * slope / l, z], n: [s / l, -slope / l, 0], u: [0, 0, -dir * s] };
  };
  // the grid that everything on this end keeps to: columns, and levels where the
  // side has its corners or the profile its bends. warp() bends it only there.
  const n = far ? 3 : lite ? 8 : 16, columns = [], levels = [];
  for (let i = -n; i <= n; i++) columns.push(i / n * hw * 1.001);
  if (m.fold) { for (const k of [-0.7, 0.7]) if (!columns.some((x) => Math.abs(x - k * m.W / 2) < 0.012)) columns.push(k * m.W / 2); columns.sort((a, b) => a - b); }
  for (const y of [...crown.map((p) => p[1]), ...(far ? [] : spec.profile.map(([k]) => yb + k * h))].filter((y) => y >= yb && y <= yt)) if (!levels.some((v) => Math.abs(v - y) < 0.006)) levels.push(y);
  if (!levels.includes(yb)) levels.push(yb);
  levels.sort((a, b) => a - b);
  const part = (list, a, b) => [a, ...list.filter((v) => v > a + 1e-4 && v < b - 1e-4), b];
  // points put in wherever a line crosses the grid
  const refine = (points, closed = true) => {
    const out = [];
    for (let i = closed ? 0 : 1; i < points.length; i++) {
      const a = points[(i + points.length - 1) % points.length], b = points[i], t = [];
      for (const [list, q] of [[columns, 0], [levels, 1]]) for (const v of list) if ((a[q] < v - 1e-4 && b[q] > v + 1e-4) || (a[q] > v + 1e-4 && b[q] < v - 1e-4)) t.push((v - a[q]) / (b[q] - a[q]));
      if (!closed && i === 1) out.push([a[0], a[1]]);
      for (const f of t.sort((p, q) => p - q)) out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      out.push([b[0], b[1]]);
    }
    return closed ? tidy(out) : out;
  };
  const steps = stations.map((z) => dir * (zz - z)).filter((d) => d > 0.004 && d < 0.8);
  // the same along the side, where the body has its slices
  const slice = (points) => points.flatMap((b, i) => {
    if (!i) return [b];
    const a = points[i - 1], da = Math.abs(a[0]) - corner(a[1]), db = Math.abs(b[0]) - corner(b[1]);
    return [...[0, ...steps].filter((d) => (da < d - 1e-4 && db > d + 1e-4) || (da > d + 1e-4 && db < d - 1e-4)).map((d) => (d - da) / (db - da)).sort((p, q) => p - q).map((f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]), b];
  });
  const seam = [crown, [[corner(ys), ys], [corner(ys), ys + 1]], ...steps.map((d) => [...edgeLine.map(([x, y]) => [x + d, y]), [edgeLine.at(-1)[0] + d, ys + 1]])], seams = [...seam, ...seam.map((l) => l.map(([x, y]) => [-x, y]))];

  const tri = (soup, a, b, c, finish) => soup.tri(a.p, b.p, c.p, a.n, b.n, c.n, finish[0], finish[1]);
  const quad = (soup, a, b, c, d, finish) => { tri(soup, a, b, c, finish); tri(soup, a, c, d, finish); };

  // ---- the tools the designs are made with ----

  // a flat piece the shape of an outline. `keep(x, y)` picks part of it
  const fill = (soup, poly, out, finish, { keep, cut = [], rough = far } = {}) => {
    const b = bounds(poly), wraps = poly.some(([x, y]) => Math.abs(x) > edge(y));
    sheet(rough ? [b[0], b[2]] : part(columns, b[0], b[2]), rough ? [b[1], b[3]] : part(levels, b[1], b[3]), [...cut, poly], (p, q, r, k) => {
      if (k !== cut.length || (keep && !keep((p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3))) return;
      // a corner on the seam belongs to whichever side the piece is on
      const mx = (p[0] + q[0] + r[0]) / 3, my = (p[1] + q[1] + r[1]) / 3, lean = Math.abs(mx) > edge(my) ? 2e-5 : -2e-5, to = ([x, y]) => spot(Math.abs(Math.abs(x) - edge(y)) < 1e-4 ? x + Math.sign(x) * lean * 8 : x, y, out);
      tri(soup, to(p), to(q), to(r), finish);
    }, wraps ? seams : []);
  };
  // a profile of [how far outside the outline, how far proud] run round it
  const run = (soup, poly, profile, finish) => {
    const N = outward(poly), n = poly.length;
    for (let k = 1; k < profile.length; k++) {
      const [o0, z0] = profile[k - 1], [o1, z1] = profile[k];
      let no = -(z1 - z0), nz = o1 - o0;
      if (nz < 0) { no = -no; nz = -nz; }
      const l = Math.hypot(no, nz) || 1;
      const at = (i, o, z) => {
        const s = spot(poly[i][0] + N[i][0] * o, poly[i][1] + N[i][1] * o, z), a = N[i][0] * no / l, b = N[i][1] * no / l, c = nz / l;
        return { p: s.p, n: [s.u[0] * a + s.n[0] * c, b + s.n[1] * c, s.u[2] * a + s.n[2] * c] };
      };
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(soup, at(i, o0, z0), at(j, o0, z0), at(j, o1, z1), at(i, o1, z1), finish); }
    }
  };
  // a ridge from one spot to another
  const bar = (ax, ay, bx, by, w, z0, z1, finish, soup = D) => {
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 0.008) return;
    const tx = (bx - ax) / l, ty = (by - ay) / l, n = Math.max(1, Math.ceil(l * Math.abs(tx) / (lite ? 0.24 : 0.12)));
    const row = (k) => { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; return [[-w / 2, z0], [0, z1], [w / 2, z0]].map(([o, z]) => spot(x - ty * o, y + tx * o, z)); };
    let was = row(0);
    for (let k = 1; k <= n; k++) {
      const now = row(k);
      for (const [i, s] of [[0, -1], [1, 1]]) {
        const lean = (q) => ({ p: q.p, n: [-ty * s * 0.62 * q.u[0] + q.n[0] * 0.78, tx * s * 0.62 + q.n[1] * 0.78, -ty * s * 0.62 * q.u[2] + q.n[2] * 0.78] });
        quad(soup, lean(was[i]), lean(now[i]), lean(now[i + 1]), lean(was[i + 1]), finish);
      }
      was = now;
    }
  };
  // a flat ribbon along a line, `ends` making it narrower toward them
  const ribbon = (path, w, out, finish, { soup = D, step = lite || far ? 0.12 : 0.05, taper = 0 } = {}) => {
    const fine = [], line = slice(refine(path, false));
    for (let i = 1; i < line.length; i++) { const [ax, ay] = line[i - 1], [bx, by] = line[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step)); for (let k = i > 1 ? 1 : 0; k <= n; k++) fine.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); }
    const at = fine.map((p, i) => {
      const a = fine[Math.max(0, i - 1)], b = fine[Math.min(fine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, half = w / 2 * (1 - taper * i / (fine.length - 1));
      const ox = -(b[1] - a[1]) / l * half, oy = (b[0] - a[0]) / l * half;
      return [spot(p[0] - ox, p[1] - oy, out), spot(p[0] + ox, p[1] + oy, out)];
    });
    for (let i = 1; i < at.length; i++) quad(soup, at[i - 1][0], at[i][0], at[i][1], at[i - 1][1], finish);
  };
  const holes = [];
  // a hole with walls and a floor
  const pocket = (poly, deep, walls, floor, slope = 0.01, soup = D) => {
    holes.push(poly);
    run(soup, poly, [[0.004, 0.001], [-slope, -deep]], walls);
    const N = outward(poly), inner = tidy(poly.map((p, i) => [p[0] - N[i][0] * slope, p[1] - N[i][1] * slope]));
    fill(soup, inner, -deep, floor, { rough: soup === D && lite });
  };
  // where a level (or upright, or slanting) line crosses an outline
  const cuts = (poly, a, c) => {
    // the line x * sin(a) - y * cos(a) = c
    const s = Math.sin(a), k = Math.cos(a), hits = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const p = poly[j], q = poly[i], d0 = p[0] * s - p[1] * k - c, d1 = q[0] * s - q[1] * k - c;
      if ((d0 > 0) === (d1 > 0)) continue;
      const t = d0 / (d0 - d1), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
      hits.push([x * k + y * s, x, y]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    const out = [];
    for (let i = 0; i + 1 < hits.length; i += 2) out.push([hits[i][1], hits[i][2], hits[i + 1][1], hits[i + 1][2]]);
    return out;
  };
  const rows = (poly, angle, gap, w, z0, z1, finish) => {
    const s = Math.sin(angle), k = Math.cos(angle), at = poly.map(([x, y]) => x * s - y * k), lo = Math.min(...at), hi = Math.max(...at), n = Math.max(1, Math.round((hi - lo) / gap));
    for (let i = 0; i < n; i++) for (const c of cuts(poly, angle, lo + (hi - lo) * (i + 0.5) / n)) bar(...c, w, z0, z1, finish);
  };

  // a grille or an intake in its hole
  const FILL = {
    slats: (poly, g) => rows(poly, 0, g.gap || 0.05, g.wide || 0.02, -0.03, -0.004, g.finish || LOOK.gloss),
    bars: (poly, g) => rows(poly, Math.PI / 2, g.gap || 0.045, g.wide || 0.016, -0.035, -0.002, g.finish || LOOK.chrome),
    mesh: (poly, g) => { const gap = (g.gap || 0.05) * (lite ? 1.35 : 1); for (const a of [0.62, -0.62]) rows(poly, a, gap, g.wide || 0.009, -0.034, -0.022, g.finish || LOOK.gloss); },
    crate: (poly, g) => { rows(poly, 0, g.gap || 0.05, 0.01, -0.03, -0.014, g.finish || LOOK.gloss); rows(poly, Math.PI / 2, (g.gap || 0.05) * (lite ? 2 : 1.4), 0.01, -0.03, -0.014, g.finish || LOOK.gloss); },
    none: () => {},
  };
  const grille = (poly, g) => {
    if (g.paint) { if (!far) pocket(poly, g.deep, LOOK.paint, LOOK.paint, 0.012, soups.paint); return; }
    if (far) { fill(D, poly, 0.006, LOOK.well); if (g.frame) run(D, poly, [[0.012, 0.004], [-0.004, 0.012]], g.frame); return; }
    pocket(poly, g.deep || 0.06, LOOK.plastic, g.back || LOOK.well);
    (FILL[g.fill] || FILL.none)(poly, g);
    if (g.frame) { const w = g.border || 0.016; run(D, poly, [[w, 0.001], [w * 0.55, 0.01], [-w * 0.1, 0.008], [-w * 0.3, -0.012]], g.frame); }
  };

  // a round lamp: a bright bowl, a clear ball in it and a ring of light
  const eye = (x, y, r, deep, { ring: halo = false, finish = LOOK.head, bowl = LOOK.chrome } = {}) => {
    const n = lite ? 12 : 22, turn = (rad, z0, i) => { const a = i / n * 6.2832; return [x + Math.cos(a) * rad, y + Math.sin(a) * rad, zz + dir * z0]; };
    const cone = (profile, f) => {
      for (let k = 1; k < profile.length; k++) {
        const [r0, z0] = profile[k - 1], [r1, z1] = profile[k];
        let nr = -(z1 - z0), nz = r1 - r0; if (nz < 0) { nr = -nr; nz = -nz; } const l = Math.hypot(nr, nz) || 1;
        for (let i = 0; i < n; i++) {
          const no = (j) => { const a = j / n * 6.2832; return [Math.cos(a) * nr / l, Math.sin(a) * nr / l, dir * nz / l]; };
          D.tri(turn(r0, z0, i), turn(r0, z0, i + 1), turn(r1, z1, i + 1), no(i), no(i + 1), no(i + 1), f[0], f[1]);
          D.tri(turn(r0, z0, i), turn(r1, z1, i + 1), turn(r1, z1, i), no(i), no(i + 1), no(i), f[0], f[1]);
        }
      }
    };
    cone([[r, -deep * 0.2], [r * 0.86, -deep * 0.35], [r * 0.62, -deep * 0.95]], bowl);
    cone([[r * 0.62, -deep * 0.8], [r * 0.5, -deep * 0.45], [r * 0.28, -deep * 0.26], [0, -deep * 0.18]], finish);
    if (halo) cone([[r * 1.04, -deep * 0.2], [r * 0.99, -deep * 0.08], [r * 0.88, -deep * 0.12]], LOOK.head);
  };
  // a flat tile, for light modules and reversing lamps
  const tile = (x0, y0, x1, y1, out, finish) => { const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 0.14)), past = Math.abs(x1) > edge(y0) - 0.012; if (past) out = 0.008; for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; quad(D, spot(a, y0, out), spot(b, y0, out), spot(b, y1, out), spot(a, y1, out), finish); } };

  const X = (v) => v * hw, Y = (k) => yb + k * h;
  const plan = (points, r = 0.02) => { const p = tidy(rounded(points.map(([x, y, q]) => [X(x), Y(y), q]), r, lite || far ? 2 : 4)); return far ? p : slice([p.at(-1), ...refine(p)]).slice(1); };

  // a lamp unit: `shape` for the car's left, drawn on both sides
  const lamp = (l, red) => {
    for (const side of [1, -1]) {
      const poly = mirror(plan(l.shape, l.round ?? 0.018), side), deep = l.deep || 0.075, lens = red ? LOOK.lensRed : LOOK.lensClear;
      // the part of it on the end of the car, where there is room behind it
      const front = clip(poly, (x, y) => Math.min(edge(y) - 0.012 - Math.abs(x), yt - 0.01 - y)), wraps = front.length !== poly.length || front.some((p, i) => p[0] !== poly[i][0]);
      const base = red ? LOOK.tailBase : l.base || LOOK.lampBase;
      const path = (line) => line.map(([x, y]) => [X(x) * side, Y(y)]);
      if (far) {
        fill(D, poly, 0.008, red ? LOOK.tail : LOOK.lens);
        if (!red) for (const g of l.guides || []) ribbon(path(g), (l.wide || 0.016) * 1.3, 0.012, LOOK.head);
        continue;
      }
      const boxed = !l.flat && front.length > 2;
      if (boxed) pocket(front, deep, red ? LOOK.tailBase : LOOK.gloss, base);
      if (!boxed || wraps) fill(D, poly, 0.005, base, { cut: boxed ? [front] : [] });
      const ledge = l.flat ? 0.007 : -deep * 0.3;
      for (const [x, y, r] of l.eyes || []) eye(X(x) * side, Y(y), r, deep, { ring: l.halo });
      for (const [x, y, r] of l.pots || []) eye(X(x) * side, Y(y), r, deep, { finish: LOOK.tail, bowl: LOOK.tailBase });
      for (const [x0, y0, x1, y1, n = 1] of l.tiles || []) for (let i = 0; i < n; i++) { const w = (x1 - x0) / n; tile(X(x0 + w * (i + 0.08)) * side, Y(y0), X(x0 + w * (i + 0.92)) * side, Y(y1), ledge - 0.01, red ? LOOK.tail : LOOK.head); }
      for (const [x0, y0, x1, y1] of l.white || []) tile(X(x0) * side, Y(y0), X(x1) * side, Y(y1), ledge - 0.006, LOOK.reverse);
      for (const [x0, y0, x1, y1] of l.amber || []) tile(X(x0) * side, Y(y0), X(x1) * side, Y(y1), ledge - 0.006, LOOK.amber);
      // light guides: inside on the end of the car, just under the lens on its side
      for (const g of l.guides || []) {
        const line = path(g), bent = [];
        for (let i = 1; i < line.length; i++) for (let k = i > 1 ? 1 : 0; k <= 6; k++) bent.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k / 6, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k / 6]);
        const inner = bent.filter(([x, y]) => Math.abs(x) <= edge(y) - 0.014), outer = bent.filter(([x, y]) => Math.abs(x) > edge(y) - 0.03);
        if (inner.length > 1) ribbon(inner, l.wide || 0.016, ledge, red ? LOOK.tail : LOOK.head, { step: 1 });
        if (outer.length > 1) ribbon(outer, l.wide || 0.016, 0.009, red ? LOOK.tail : LOOK.head, { step: 1 });
      }
      fill(soups.glass, poly, 0.013, lens);
      run(D, poly, [[0.006, 0.001], [0.002, 0.0135], [-0.003, 0.0125]], l.rim || LOOK.gloss);
    }
  };

  // ---- the design ----

  const both = (list, fn) => { for (const g of list || []) for (const side of g.middle ? [1] : [1, -1]) fn(g, g.middle ? plan(whole(g.shape), g.round ?? 0.02) : mirror(plan(g.shape, g.round ?? 0.02), side), side); };
  both(spec.holes, (g, poly) => grille(poly, g));
  for (const l of spec.lamps || []) lamp(l, dir < 0);
  // round lamps standing on their own, in a bright ring
  for (const [x, k, r, how = {}] of spec.rounds || []) for (const side of x ? [1, -1] : [1]) {
    const poly = refine(circle(X(x) * side, Y(k), r, lite || far ? 14 : 26)), red = dir < 0 && !how.white;
    if (far) { fill(D, poly, 0.012, red ? LOOK.tail : LOOK.head); continue; }
    if (!how.inside) holes.push(poly);
    run(D, poly, [[0.004, 0.001], [-0.006, -0.05]], LOOK.gloss);
    eye(X(x) * side, Y(k), r * 0.95, 0.05, red ? { finish: LOOK.tail, bowl: LOOK.tailBase } : { ring: how.halo });
    fill(soups.glass, poly, how.proud || 0.006, red ? LOOK.lensRed : LOOK.lensClear);
    run(D, poly, [[0.013, 0], [0.008, 0.012], [-0.003, (how.proud || 0.006) + 0.002]], how.rim || LOOK.chrome);
  }
  // raised strips, light bars and shut lines
  for (const s of spec.strips || []) {
    const finish = LOOK[s.look] || LOOK.chrome, line = s.path.map(([x, k]) => [X(x), Y(k)]);
    for (const side of s.middle ? [1] : [1, -1]) {
      const l = mirror(line, side);
      if (s.proud && !far) { const f = refine(l, false); for (let i = 1; i < f.length; i++) bar(...f[i - 1], ...f[i], s.wide || 0.014, 0, s.proud, finish); } else if (!far || s.show) ribbon(l, s.wide || 0.014, s.out ?? 0.004, finish);
    }
  }
  if (!far) for (const line of spec.gaps || []) for (const side of line[0][0] === 0 && line.at(-1)[0] === 0 ? [1] : [1, -1]) ribbon(line.map(([x, k]) => [X(x) * side, Y(k)]), 0.007, 0.0022, LOOK.groove, { step: 1 });
  // panels: a plate of another finish, a skid plate, a diffuser
  for (const g of spec.panels || []) for (const side of g.middle ? [1] : [1, -1]) {
    const poly = g.middle ? plan(whole(g.shape), g.round ?? 0.015) : mirror(plan(g.shape, g.round ?? 0.015), side), finish = LOOK[g.look] || LOOK.plastic;
    fill(g.paint ? soups.paint : D, poly, g.out ?? 0.008, g.paint ? LOOK.paint : finish, { cut: holes });
    if (!far) run(g.paint ? soups.paint : D, poly, [[0.004, 0.0005], [0, g.out ?? 0.008]], g.paint ? LOOK.paint : finish);
    if (g.fins && !far) { const b = bounds(poly); for (let i = 0; i < g.fins; i++) { const x = b[0] + (b[2] - b[0]) * (i + 0.5) / g.fins; bar(x, b[1] + 0.004, x, b[3] - 0.02, 0.014, 0.006, 0.05, LOOK.gloss); } }
  }
  if (!far) for (const [x, k, r = 0.011] of spec.dots || []) for (const side of [1, -1]) { fill(D, circle(X(x) * side, Y(k), r, 8), 0.003, LOOK.groove); }

  // ---- the skin round them ----

  const split = rockerPart ? ring[4][1] : -1, solid = LOOK.plastic, hull = [...crown, ...crown.slice().reverse().filter((p) => p[0] > 1e-4).map(([x, y]) => [-x, y])];
  const flat = (x, y, back = 0) => ({ p: [x, y, zz - dir * back], n: [0, 0, dir] });
  sheet(columns, levels, [...holes, hull], (p, q, r, k) => {
    if (k !== holes.length) return;
    const dark = (p[1] + q[1] + r[1]) / 3 < split;
    tri(dark ? D : soups.paint, flat(...p), flat(...q), flat(...r), dark ? solid : LOOK.paint);
  });
  // a lip just inside the edge: the side is cut into fewer steps than the end, and
  // nothing may show through between them
  if (!far) {
    const line = refine(crown, false);
    for (const s of [1, -1]) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], dark = (a[1] + b[1]) / 2 < split, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, n = [s * nx, ny, 0];
      const at = ([x, y], back) => ({ p: [s * (x - nx * 0.002), y - ny * 0.002, zz - dir * back], n });
      quad(dark ? D : soups.paint, at(a, 0), at(b, 0), at(b, 0.03), at(a, 0.03), dark ? solid : LOOK.paint);
    }
  }
  // down to the floor
  for (let c = 1; c < columns.length; c++) { const lim = ring[3][0], x0 = Math.max(-lim, columns[c - 1]), x1 = Math.min(lim, columns[c]); if (x1 > x0) quad(D, flat(x0, ring[0][1]), flat(x1, ring[0][1]), flat(x1, yb), flat(x0, yb), solid); }
  return { ...face, columns, levels, spot, X, Y, bar, fill, run, ribbon };
}
