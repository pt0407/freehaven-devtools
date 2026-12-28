// Where people walk at a landmark: its paths, its plaza, the halls behind its
// doors. They are joined where they meet, cut where a wall is in the way, and
// go to the street graph as footpaths; the crowd does the rest (density.js).
import { plan, airfield } from './plan.js';

const FOOT = new Set(['concrete', 'stone', 'paved', 'gravel', 'asphalt', 'sand']);

// where two stretches cross, as how far along each; or null
function meet(a, b, c, d) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], k = rx * sz - rz * sx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / k, e = 1.2 / Math.hypot(rx, rz), f = 1.2 / Math.hypot(sx, sz);
  return t >= -e && t <= 1 + e && u >= -f && u <= 1 + f ? [Math.max(0, Math.min(1, t)), Math.max(0, Math.min(1, u))] : null;
}

// each line in pieces that begin and end where it meets another
export function knit(lines) {
  const cuts = lines.map((l) => l.map(() => []));
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) for (let p = 1; p < lines[i].length; p++) for (let q = 1; q < lines[j].length; q++) {
    const m = meet(lines[i][p - 1], lines[i][p], lines[j][q - 1], lines[j][q]); if (!m) continue;
    const a = lines[i][p - 1], b = lines[i][p], spot = [a[0] + (b[0] - a[0]) * m[0], a[1] + (b[1] - a[1]) * m[0]];
    cuts[i][p].push([m[0], spot]); cuts[j][q].push([m[1], spot]);
  }
  const out = [];
  lines.forEach((l, i) => {
    let run = [l[0]];
    for (let p = 1; p < l.length; p++) {
      for (const [, spot] of cuts[i][p].sort((x, y) => x[0] - y[0])) { if (Math.hypot(spot[0] - run[0][0], spot[1] - run[0][1]) < 1.3 && run.length < 2) { run = [spot]; continue; } run.push(spot); out.push(run); run = [spot]; }
      const e = run[run.length - 1]; if (Math.hypot(l[p][0] - e[0], l[p][1] - e[1]) > 0.3) run.push(l[p]);
    }
    if (run.length > 1) out.push(run);
  });
  return out.filter((l) => l.length > 1);
}

// the parts of a line that nobody has to squeeze or go through a wall for
export function* open(line, walls, up = 0, room = 0.55) {
  let run = [], u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9; for (const [u, v] of line) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const by = []; for (let i = 0; i < walls.length; i += 5) if (walls[i + 4] > up + 0.4 && Math.min(walls[i], walls[i + 2]) < u1 + 1 && Math.max(walls[i], walls[i + 2]) > u0 - 1 && Math.min(walls[i + 1], walls[i + 3]) < v1 + 1 && Math.max(walls[i + 1], walls[i + 3]) > v0 - 1) by.push(i);
  const shut = (u, v) => { for (const i of by) { const dx = walls[i + 2] - walls[i], dz = walls[i + 3] - walls[i + 1], t = Math.max(0, Math.min(1, ((u - walls[i]) * dx + (v - walls[i + 1]) * dz) / (dx * dx + dz * dz || 1))); if ((walls[i] + dx * t - u) ** 2 + (walls[i + 1] + dz * t - v) ** 2 < room * room) return true; } return false; };
  const done = function* () { if (run.length > 1) { let l = 0; for (let i = 1; i < run.length; i++) l += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]); if (l > 7) yield run; } run = []; };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.9)); let last = null;
    for (let k = i === 1 ? 0 : 1; k <= n; k++) { const s = [ax + (bx - ax) * k / n, az + (bz - az) * k / n]; if (shut(s[0], s[1])) { if (last) run.push(last); last = null; yield* done(); } else if (!run.length) run.push(s); else last = s; }
    if (last) run.push(last);
  }
  yield* done();
}

const ring = (a, b, power = 2, u = 0, v = 0, n = 32) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), r = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power); return [u + c * r * a, v + s * r * b]; });
const across = (v, half, from = -half) => [[from, v], [half, v]], down = (u, a, b) => [[u, a], [u, b]];

// what the plan does not say: the ways over a plaza and through the rooms
const WAYS = {
  stadium: (s, w, d) => [ring(153, 131, 2.7), ring(121, 99, 2.9), ring(106, 83, 3), across(d / 2 - 8, w / 2 - 4), across(-d / 2 + 8, w / 2 - 4), down(0, d / 2, 78), down(0, -d / 2, -78), across(0, w / 2, 100), across(0, -100, -w / 2), down(-90, d / 2, 104), down(90, d / 2, 104)],
  ballpark: (s, w, d) => [across(d / 2 - 14, 90, -w / 2 + 4), ring(124, 119, 2.3, -62, 0), down(-150, d / 2, 100), down(20, d / 2, 100)],
  arena: (s, w, d) => [across(d / 2 - 5, w / 2 - 4), across(d / 2 - 18, 84), down(-3, d / 2, 40), down(4, d / 2, 40), ring(72, 55, 3, 0, -14), down(-52, d / 2, 70), down(52, d / 2, 70)],
  aquarium: (s, w, d) => [across(d / 2 - 5, w / 2 - 4), across(58, 60), down(-16, d / 2, 12), down(-10, d / 2, 12), across(26, 44), across(14, 40), across(-8, 40), down(-34, 26, -30), down(34, 26, -30)],
  hall: (s, w, d) => [across(d / 2 - 4, w / 2 - 6), across(68, 200), across(52, 190), across(44, 190), ...[-132, 0, 132].flatMap((u) => [down(u - 3, d / 2, 0), down(u + 3, d / 2, 0), across(14, u + 58, u - 58), across(-22, u + 58, u - 58), across(-52, u + 58, u - 58), down(u - 40, 14, -60), down(u + 40, 14, -60)])],
  station: (s, w, d) => [across(d / 2 - 5, w / 2 - 6), across(16, 90), down(-5, d / 2, -8), down(5, d / 2, -8), across(0, 70), across(-8, 70), across(-14, 70)],
  mall: () => [across(-15, 146), across(-5, 146), ring(17, 17, 2, 0, -10, 20), down(-3, 70, 8), down(3, 70, 8), across(52, 130), across(66, 300), down(-60, 52, 190), down(60, 52, 190)],
  wheel: (s, w, d) => [across(d / 2 - 6, w / 2 - 4), across(-d / 2 + 6, w / 2 - 4), ring(26, 27), down(-50, d / 2, -d / 2), down(50, d / 2, -d / 2)],
  tower: (s, w, d) => [across(d / 2 - 4, w / 2 - 4), across(-d / 2 + 4, w / 2 - 4), down(-48, d / 2, -d / 2), down(48, d / 2, -d / 2), down(0, 30, 6), down(8, d / 2, 12)],
  theatre: (s, w, d) => [across(d / 2 - 3, 40, -w / 2 + 4), down(0, d / 2, 12), down(8, 20, -14)],
  gallery: () => [across(50, 62, -70), down(8, 58, -24), across(20, 44, -30), across(2, 44, -40)],
  capitol: () => [across(-1.8, 46), across(1.8, 46), down(-7, 11, -11), down(7, 11, -11), across(11, 16), across(-11, 16)],
  park: (s) => (s.kind === 'games' ? [ring(31, 31, 2, -34, s.d / 2 - 47, 24), ring(20, 20, 2, -34, s.d / 2 - 47, 20)] : []),
  airport: (s) => { const front = -1160, half = 270, own = [down(front - 6, -half, half), down(front - 16, -half, half), down(front + 12, -half, half), down(front + 82, -half, half), down(front + 104, -half, half), ...[-200, -70, 70, 200].map((v) => across(v, front + 104, front - 16))]; void airfield; return [...own, ...[-3.2, 3.2].map((v) => ({ up: 4.6, line: across(v, -746, -1000) })), ...[-6.5, 6.5].map((u) => ({ up: 4.6, line: down(-760 + u, -370, 370) })), ...[-250, -60, 60, 250].map((v) => ({ up: 4.6, line: across(v, -746, -774) }))]; },
};

// the footpaths of a site, in its own measure: { line, up }, `up` being how high the floor is
export function* strolls(site, own, walls) {
  const paths = plan(site).paths.filter((p) => FOOT.has(p.kind) && p.wide < 12), all = [...paths.map((p) => p.line), ...(WAYS[site.model]?.(site, site.w, site.d) || []), ...own].map((l) => (l.line ? l : { line: l, up: 0 })), out = [];
  for (const up of new Set(all.map((l) => l.up))) {
    const runs = []; for (const l of all) if (l.up === up) { for (const run of open(l.line, walls, up)) runs.push(run); yield 'strolls'; }
    for (const line of knit(runs)) out.push({ line, up });
    yield 'strolls';
  }
  return out;
}
