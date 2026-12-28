// Finds the ground for a landmark that says where it is in life (`at`, latitude and
// longitude) and how much it wants (`size`, metres): the whole blocks of its city
// nearest to there that are dry, fairly level, clear of highways and their ramps, of
// squares and of other landmarks. A city is smaller than its county, so what lies
// far out is drawn in towards the middle along the same bearing.
import { GRID } from '../src/giga/towns.js';

const CELL = 6000, EDGE = 29, TAU = Math.PI * 2;
export class Finder {
  constructor(giga, land, exits, towns) {
    Object.assign(this, { giga, land, exits, towns }); this.cells = new Map(); let id = 0;
    for (const [name, kind, flat] of giga.roads) for (let i = 2; i < flat.length; i += 2) { const [x0, z0, x1, z1] = flat.slice(i - 2, i + 2), seg = [x0, z0, x1, z1, name, kind, id++]; for (let a = Math.floor(Math.min(x0, x1) / CELL); a <= Math.floor(Math.max(x0, x1) / CELL); a++) for (let b = Math.floor(Math.min(z0, z1) / CELL); b <= Math.floor(Math.max(z0, z1) / CELL); b++) { const k = a * 8192 + b; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(seg); } }
  }
  // the pieces of road that may pass within r of a spot: [x0, z0, x1, z1, name, kind]
  roads(x, z, r) { const out = new Map(); for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) for (const s of this.cells.get(a * 8192 + b) || []) out.set(s[6], s); return out.values(); }

  // everything about a city that a sight has to keep clear of, in the city's own measure
  #around(city) {
    const X = city.x * 1000, Z = city.z * 1000, c = Math.cos(city.turn || 0), s = Math.sin(city.turn || 0), R = city.r * 1000 + 1500, own = (x, z) => [(x - X) * c + (z - Z) * s, (z - Z) * c - (x - X) * s], lines = [], marks = [];
    for (const [x0, z0, x1, z1, , kind] of this.roads(X, Z, R)) { const L = Math.hypot(x1 - x0, z1 - z0); if (Math.hypot((x0 + x1) / 2 - X, (z0 + z1) / 2 - Z) > R + L) continue; const n = Math.ceil(L / 40); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; if (Math.hypot(x - X, z - Z) < R) lines.push([...own(x, z), kind]); } }
    for (const e of [...this.exits.exits, ...this.exits.forks]) if (Math.hypot(e[0] - X, e[1] - Z) < R) marks.push([...own(e[0], e[1]), 330]);
    for (const e of this.exits.downs) if (Math.hypot(e[0] - X, e[1] - Z) < R) { marks.push([...own(e[0], e[1]), 290]); }
    return { X, Z, c, s, lines, marks };
  }

  // A sight that stands by itself, X, Z being where it is in life. On land: the nearest level, dry ground clear
  // of towns and roads, its front to the nearest road, with a drive to it. `sea`: a pier, from the nearest beach
  // straight out over the water
  wild(s, X, Z, wrong) {
    const out = {}, wet = (x, z) => this.land.at(x, z, out).water != null, [w, d] = s.size;
    if (s.sea) {
      let best = null, cost = 1e9;
      for (let r = 0; r <= 5200 && r * 0.7 < cost; r += 60) for (let q = 0, n = r ? Math.ceil(r * TAU / 60) : 1; q < n; q++) {
        const x = X + Math.cos(q / n * TAU) * r, z = Z + Math.sin(q / n * TAU) * r; if (wet(x, z)) continue;
        let ex = 0, ez = 0, k = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; for (const f of [70, 160]) if (wet(x + Math.cos(a) * f, z + Math.sin(a) * f)) { ex += Math.cos(a); ez += Math.sin(a); k++; } }
        const l = Math.hypot(ex, ez); if (k < 8 || k > 36 || l < 4) continue; ex /= l; ez /= l;
        let from = 0; while (from < 130 && !wet(x + ex * from, z + ez * from)) from += 4; if (from >= 130) continue;
        let clear = true, deep = 0; for (let t = from + 10; t <= d + 260 && clear; t += 20) for (const side of [-60, 0, 60]) if (!wet(x + ex * t - ez * side, z + ez * t + ex * side)) clear = false; if (!clear) continue; deep = -this.land.at(x + ex * d * 0.8, z + ez * d * 0.8, out).y;
        const price = r * 0.7 + Math.max(0, 1.5 - deep) * 300; if (price < cost) { cost = price; best = [x + ex * from, z + ez * from, ex, ez]; }
      }
      if (!best) { wrong.push(`${s.id}: no beach for it within 5 km`); return null; }
      // its foot is 26 m up the beach; v runs from the far end back to the land
      const [x, z, ex, ez] = best, foot = 26, mid = d / 2 - foot, y = this.land.at(x - ex * foot, z - ez * foot, out).y;
      return { x: +(x + ex * mid).toFixed(2), z: +(z + ez * mid).toFixed(2), turn: +Math.atan2(ex, -ez).toFixed(4), w, d, y: 0, foot: +Math.max(0.4, y).toFixed(2), moved: Math.round(Math.hypot(x - X, z - Z)) };
    }
    const lines = [], reach = 7000; for (const [x0, z0, x1, z1, name] of this.roads(X, Z, reach * 1.6)) { const L = Math.hypot(x1 - x0, z1 - z0); const n = Math.ceil(L / 30); for (let k = 0; k <= n; k++) lines.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, name.startsWith('I-') ? 1 : 0]); }
    const towns = this.towns.places.filter((p) => Math.hypot(p.x - X, p.z - Z) < 30000), half = Math.hypot(w, d) / 2, edge = w < 150 ? 14 : 60; let best = null, cost = 1e9;
    for (let r = 0; r <= reach && r * 0.6 < cost; r += 90) for (let q = 0, n = r ? Math.ceil(r * TAU / 90) : 1; q < n; q++) {
      const x = X + Math.cos(q / n * TAU) * r, z = Z + Math.sin(q / n * TAU) * r; if (wet(x, z) || towns.some((p) => Math.hypot(p.x - x, p.z - z) < (p.r > 100 ? p.r : p.r * 1000) * (p.city ? 1 : 0.8) + half)) continue;
      let to = null, far = 1e18; for (const l of lines) { if (l[2]) continue; const p = l[0] - x, o = l[1] - z, m = p * p + o * o; if (m < far) { far = m; to = l; } } far = Math.sqrt(far); if (far > 9000) to = null;
      const turn = to ? Math.atan2(-(to[0] - x), to[1] - z) : 0, c = Math.cos(turn), n1 = Math.sin(turn), own = (l) => Math.hypot(Math.max(0, Math.abs((l[0] - x) * c + (l[1] - z) * n1) - w / 2), Math.max(0, Math.abs((l[1] - z) * c - (l[0] - x) * n1) - d / 2));
      if (lines.some((l) => own(l) < (l[2] ? 90 : 48))) continue;
      let lo = 1e9, hi = -1e9, bad = false; for (let i = -4; i <= 4 && !bad; i++) for (let j = -4; j <= 4; j++) { const u = i / 8 * (w + edge), v = j / 8 * (d + edge), a = this.land.at(x + u * c - v * n1, z + u * n1 + v * c, out); if (a.water != null) { bad = true; break; } lo = Math.min(lo, a.y); hi = Math.max(hi, a.y); } if (bad) continue;
      const drive = to ? far - d / 2 : 0; let ford = 0; for (let t = 0; t < drive; t += 25) if (wet(x - n1 * (d / 2 + t), z + c * (d / 2 + t))) ford++;
      const price = r * 0.6 + (hi - lo) ** 1.6 * 7 + drive * 0.16 + ford * 60 + (to ? 0 : 900); if (price < cost) { cost = price; best = { x: +x.toFixed(2), z: +z.toFixed(2), turn: +turn.toFixed(4), w, d, drive: Math.round(drive), moved: Math.round(r) }; }
    }
    if (!best) wrong.push(`${s.id}: no ground for it within ${reach} m of where it stands`); return best;
  }

  // gives every sight of a city that has none its `blocks`; `wrong` hears about those that find none
  settle(city, list, wrong) {
    const all = Object.values(list).flatMap((a) => [].concat(a)).filter((s) => s?.model), want = all.filter((s) => !s.blocks && s.at), taken = all.filter((s) => s.blocks).map((s) => s.blocks);
    if (!want.length) return;
    if (!list.centre) { wrong.push(`${city.name}: its sights say where they are, but not where its middle is (centre)`); return; }
    const [bu, bv] = GRID[city.kind], A = this.#around(city), place = this.towns.places.find((p) => p.city && p.name === city.name && Math.abs(p.x - A.X) < 10), out = {}, wet = new Map(), grounds = new Map();
    const world = (u, v) => [A.X + u * A.c - v * A.s, A.Z + u * A.s + v * A.c], corner = (map, i, j, f) => { const k = i * 4096 + j; if (!map.has(k)) map.set(k, f(...world(i * bu, j * bv))); return map.get(k); };
    const water = (i, j) => corner(wet, i, j, (x, z) => this.land.at(x, z, out).water != null), high = (i, j) => corner(grounds, i, j, (x, z) => this.land.at(x, z, out).y);
    // the biggest first: small ones fit in what is left
    want.sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1]);
    for (const s of want) {
      const n = Math.max(1, Math.ceil((s.size[0] * 0.965 + EDGE) / bu)), m = Math.max(1, Math.ceil((s.size[1] * 0.965 + EDGE) / bv)), lat = list.centre[0] * Math.PI / 180, far = Math.hypot(n * bu, m * bv) / 2;
      let x = (s.at[1] - list.centre[1]) * 111320 * Math.cos(lat), z = -(s.at[0] - list.centre[0]) * 111130; const d = Math.hypot(x, z), most = city.r * 1000 * 0.95 - far; if (d > most) { x *= most / d; z *= most / d; }
      const u = x * A.c + z * A.s, v = z * A.c - x * A.s, i = Math.round(u / bu - n / 2), j = Math.round(v / bv - m / 2), tries = [], reach = s.shore ? 2600 : 2000;
      for (let a = -Math.ceil(reach / bu); a <= reach / bu; a++) for (let b = -Math.ceil(reach / bv); b <= reach / bv; b++) { const off = Math.hypot((i + a + n / 2) * bu - u, (j + b + m / 2) * bv - v); if (off <= reach && Math.hypot((i + a + n / 2) * bu, (j + b + m / 2) * bv) + far < city.r * 1000 * 0.985) tries.push([off, i + a, j + b]); }
      tries.sort((a, b) => a[0] - b[0]); let best = null, cost = 1e9; for (const [off, i0, j0] of tries) {
        if (off * 0.6 >= cost) break; const i1 = i0 + n, j1 = j0 + m;
        if (taken.some((t) => i0 < t[2] + 1 && i1 > t[0] - 1 && j0 < t[3] + 1 && j1 > t[1] - 1)) continue;
        const [u0, v0, u1, v1] = [i0 * bu, j0 * bv, i1 * bu, j1 * bv], outside = (p) => Math.hypot(Math.max(u0 - p[0], p[0] - u1, 0), Math.max(v0 - p[1], p[1] - v1, 0));
        if (A.lines.some((p) => outside(p) < (p[2] ? 62 : 130)) || A.marks.some((p) => outside(p) < p[2])) continue;
        let bad = false; for (let a = i0; a < i1 && !bad; a++) for (let b = j0; b < j1; b++) if (this.towns.green(place, a, b)) { bad = true; break; } if (bad) continue;
        let lo = 1e9, hi = -1e9, near = !s.shore; for (let a = i0; a <= i1 && !bad; a++) for (let b = j0; b <= j1; b++) { if (water(a, b)) { bad = true; break; } const y = high(a, b); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (bad) continue;
        for (let a = i0; a < i1 && !bad; a++) for (let b = j0; b < j1; b++) for (const [fu, fv] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]]) if (this.land.at(...world((a + fu) * bu, (b + fv) * bv), out).water != null) { bad = true; break; } if (bad) continue;
        let shore = 0; if (!near) { shore = 5; for (let r = 1; r <= 4 && shore === 5; r++) for (let a = i0 - r; a <= i1 + r && shore === 5; a++) for (let b = j0 - r; b <= j1 + r; b++) if ((a < i0 || a > i1 || b < j0 || b > j1) && water(a, b)) { shore = r; break; } }
        const price = off * 0.6 + (hi - lo) ** 1.6 * 7 + shore * 260; if (price < cost) { cost = price; best = [i0, j0, i1, j1]; }
      }
      if (!best) { wrong.push(`${s.id}: no ground for it in ${city.name} within ${reach} m of where it stands`); continue; } s.blocks = best; taken.push(best); s.moved = Math.round(Math.hypot((best[0] + n / 2) * bu - u, (best[1] + m / 2) * bv - v));
    }
  }
}
