// The great bridges: what stands on a raised interstate where it crosses wide water.
// The road itself is a viaduct (giga/viaduct.js); this is the towers, the cables, the
// arch or the steelwork. `site.line`: the road as [along, height, to the right], every
// 22 metres, `site.bed` the ground below it. `kind`: cable, suspension, arch or truss.
import { K, mix, oval, rect } from './kit.js';

const EDGE = 16.6;                    // from the middle of the road to where it hangs
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export default function* span(k) {
  const { site, far } = k, L = site.line, half = site.w / 2, kind = site.kind || 'cable', tall = site.tower, S = Math.min(site.long / 2, half * 0.72), paint = site.colour || '#cfc8b8', wire = site.cable || paint, steel = site.steel ? K.METAL : K.CONCRETE;
  const find = (u, list, get) => { let i = 1; while (i < L.length - 1 && L[i][0] < u) i++; const t = clamp((u - L[i - 1][0]) / (L[i][0] - L[i - 1][0] || 1), 0, 1); return mix(get(list[i - 1]), get(list[i]), t); };
  const road = (u) => find(u, L, (p) => p[1]), mid = (u) => find(u, L, (p) => p[2]), bed = (u) => find(u, site.bed, (v) => v);
  // a leg: four faces, from [v, y] to [v, y], so many metres along the road and across it
  const leg = (u, a, b, [w0, d0], [w1, d1], colour = paint, of = steel) => {
    const c = ([v, y], w, d) => [[u - w / 2, y, v - d / 2], [u + w / 2, y, v - d / 2], [u + w / 2, y, v + d / 2], [u - w / 2, y, v + d / 2]], p = c(a, w0, d0), q = c(b, w1, d1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, wide = i % 2 ? d0 : w0; k.poly([p[i], p[j], q[j], q[i]], colour, of, out[i], [[0, 0], [wide, 0], [wide, l], [0, l]]); }
    k.poly(q, colour, of, [0, 1, 0], [[0, 0], [w1, 0], [w1, d1], [0, d1]]);
  };
  const across = (u, y, reach, deep, thick = 2.4, colour = paint) => k.box(u, mid(u), thick, reach * 2, y - deep, y, colour, steel, { roof: colour, roofKind: steel, under: colour });
  // what a leg stands on in the water, and the fender round it
  const foot = (u, v, r) => { const g = Math.min(bed(u), 0) - 1.5, n = far ? 10 : 28; k.prism(oval(u, v, r * 1.25, r, 3, n), g, 3.4, '#8f8b80', K.CONCRETE, { roof: '#a19c90', roofKind: K.CONCRETE }); if (!far) { k.prism(oval(u, v, r * 1.25 + 1.1, r + 1.1, 3, n), g, 1.3, '#4a4038', K.BOARDS, { roof: '#5a4f44', roofKind: K.BOARDS }); k.solid(rect(u, v, r * 2.2, r * 1.8), 3.4); } };
  const beacon = (u, v, y) => { k.rod([u, y, v], [u, y + 2.6, v], 0.09, '#8d9296', 4); k.box(u, v, 0.5, 0.5, y + 2.6, y + 3.2, '#ff2a18', K.LAMP); };
  const cable = (a, b, r) => k.rod(a, b, far ? Math.max(0.26, r * 1.6) : r, wire, far ? 3 : 6, K.PLAIN);

  // the edge it hangs by; from afar the road as well, which is only drawn from close by
  for (let i = 1; i < L.length; i++) {
    const [u0, y0, v0] = L[i - 1], [u1, y1, v1] = L[i];
    for (const s of [-1, 1]) k.beam([u0, y0 - 0.15, v0 + s * EDGE], [u1, y1 - 0.15, v1 + s * EDGE], 1.5, 1.7, paint, steel);
    if (far) k.beam([u0, y0 - 0.4, v0], [u1, y1 - 0.4, v1], 30, 1.3, '#77756e', K.CONCRETE);
    else if (kind !== 'truss') for (let q = 0; q < 4; q++) { const t = (q + 0.5) / 4, u = mix(u0, u1, t), y = mix(y0, y1, t), v = mix(v0, v1, t); k.beam([u, y - 0.55, v - EDGE], [u, y - 0.55, v + EDGE], 0.5, 1.25, paint, steel); }
  }
  yield;

  if (kind === 'cable') {
    const n = far ? 9 : 18, solo = site.sub === 'A';
    for (const s of [-1, 1]) {
      const u = s * S, y = road(u), v = mid(u), top = y + tall, knee = y + tall * 0.62; k.glow = 0.3;
      if (solo) {
        for (const q of [-1, 1]) { leg(u, [v + q * 15, 3], [v + q * 20.4, y - 3], [7.4, 5], [5.6, 4.2]); leg(u, [v + q * 20.4, y - 3], [v + q * 1.7, knee], [5.6, 4.2], [4.6, 3.4]); }
        leg(u, [v, knee - 5], [v, top], [4.8, 6.6], [4, 3.4]); across(u, y - 2.6, 20, 4.2, 4.4);
      } else {
        for (const q of [-1, 1]) { leg(u, [v + q * 20.6, 3], [v + q * 18.9, y - 2], [7, 4.6], [5.4, 3.6]); leg(u, [v + q * 18.9, y - 2], [v + q * 17.2, top], [5.4, 3.6], [4, 2.7]); }
        across(u, y - 2.6, 18, 4.4, 4.2); across(u, y + tall * 0.52, 16.6, 4, 3); across(u, top - 6, 16, 3.4, 2.8);
      }
      k.glow = 0; foot(u, v - (solo ? 14.6 : 20.6), solo ? 7 : 6.6); foot(u, v + (solo ? 14.6 : 20.6), solo ? 7 : 6.6); for (const q of solo ? [0] : [-1, 1]) beacon(u, v + q * 17.2, top);
      yield;
      // the stays, a fan to either side
      for (const way of [-1, 1]) {
        const room = way === -s ? S - 5 : half - S - 4;
        for (let i = 0; i < n; i++) { const t = (i + 1) / n, to = u + way * (9 + (room - 9) * t), h = mix(tall * (solo ? 0.66 : 0.58), tall * 0.965, t); for (const q of [-1, 1]) { const e = mid(to) + q * EDGE, from = solo ? v + q * 1.2 : v + q * mix(18.9, 17.2, h / tall); cable([u, y + h, from], [to, road(to) + 0.1, e], 0.125); if (!far) k.rod([to, road(to) + 0.1, e], [mix(to, u, 0.025), mix(road(to), y + h, 0.025), mix(e, from, 0.025)], 0.2, '#6e7276', 6); } }
      }
      yield;
    }
  }

  if (kind === 'suspension') {
    const end = half - 6, sag = site.low ?? 3.2, step = far ? 44 : 15.2, tops = [-1, 1].map((s) => road(s * S) + tall);
    // where the main cable runs above the road
    const high = (u) => { const a = Math.abs(u); if (a <= S) { const t = u / S, m = road(0) + sag; return m + (mix(tops[0], tops[1], (t + 1) / 2) - m) * t * t; } const t = (a - S) / (end - S), y0 = tops[u < 0 ? 0 : 1], y1 = road(Math.sign(u) * end) + 1; return mix(y0, y1, t) - 4 * t * (1 - t) * (end - S) * 0.035; };
    for (const s of [-1, 1]) {
      const u = s * S, y = road(u), v = mid(u), top = y + tall, levels = site.levels || 4; k.glow = 0.3;
      for (const q of [-1, 1]) {
        // stepped back as it rises
        const cuts = Array.from({ length: levels + 1 }, (_, i) => y + tall * (i / levels) ** 0.92); leg(u, [v + q * 19.2, 3], [v + q * 19, y], [10.4, 6.4], [9.2, 5.6]);
        for (let i = 0; i < levels; i++) { const w = mix(8.6, 5.4, i / levels), d = mix(5.2, 3.4, i / levels); leg(u, [v + q * 19, cuts[i]], [v + q * 19, cuts[i + 1]], [w, d], [w * 0.96, d * 0.96]); if (!far) for (const f of [-1, 1]) for (const o of [-0.28, 0, 0.28]) k.box(u + o * w, v + q * 19 + f * d * 0.49, w * 0.12, 0.26, cuts[i] + 1, cuts[i + 1] - 1.4, paint, steel); }
        k.box(u, v + q * 19, 6.4, 4.2, top, top + 1.6, paint, steel, { roof: paint }); foot(u, v + q * 19.2, 9); beacon(u, v + q * 19, top + 1.6);
      }
      across(u, y - 2.4, 17, 5, 5);
      for (let i = 1; i <= levels; i++) { const h = y + tall * (i / levels) ** 0.92; across(u, h - 0.4, 17, mix(7.5, 5, i / levels), mix(5.2, 3.6, i / levels)); if (site.brace === 'x' && i < levels + 1) { const l = y + tall * ((i - 1) / levels) ** 0.92 + 1; if (i > 1) for (const q of [-1, 1]) k.beam([u, l + 0.6, v - q * 17], [u, h - 5, v + q * 17], 1.6, 1.4, paint, steel); } }
      // the block of concrete that holds the cables ashore
      const a = s * end; k.box(a + s * 6, mid(a), 20, 46, Math.min(bed(a), 0) - 2, road(a) - 2.2, '#9a958a', K.CONCRETE); k.glow = 0; yield;
    }
    const m = far ? 26 : 90; for (const q of [-1, 1]) for (let i = 0; i < m; i++) { const a = mix(-end, end, i / m), b = mix(-end, end, (i + 1) / m); k.rod([a, high(a), mid(a) + q * 19 - q * (EDGE < 19 ? 0.4 : 0)], [b, high(b), mid(b) + q * 18.6], far ? 0.75 : 0.46, wire, far ? 4 : 9, K.PLAIN); }
    yield;
    for (let u = -end + step; u < end; u += step) { if (Math.abs(Math.abs(u) - S) < 6) continue; const y = high(u), r = road(u); if (y - r < 1.5) continue; for (const q of [-1, 1]) k.rod([u, y, mid(u) + q * 18.6], [u, r - 0.4, mid(u) + q * (EDGE + 0.5)], far ? 0.16 : 0.055, wire, far ? 3 : 4, K.PLAIN); }
  }

  if (kind === 'arch') {
    const n = far ? 16 : 36, rise = (u) => road(u) + tall * (1 - (u / S) ** 2), at = (i) => mix(-S, S, i / n); k.glow = 0.25;
    for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), lean = (u) => mid(u) + q * (18.2 - (site.lean ?? 5) * (1 - (u / S) ** 2)); k.beam([a, rise(a) + 1.3, lean(a)], [b, rise(b) + 1.3, lean(b)], 1.9, 2.8, paint, steel); if (i && i % (far ? 2 : 2) === 0) k.rod([a, rise(a), lean(a)], [a, road(a), mid(a) + q * EDGE], far ? 0.16 : 0.07, wire, far ? 3 : 5, K.PLAIN); }
    for (let i = 3; i < n - 2; i += far ? 3 : 4) { const u = at(i), w = 18.2 - (site.lean ?? 5) * (1 - (u / S) ** 2), y = rise(u); if (y - road(u) < 7) continue; k.beam([u, y + 0.6, mid(u) - w], [u, y + 0.6, mid(u) + w], 1.1, 1.4, paint, steel); if (!far) { const b = at(Math.min(n - 3, i + 4)), o = 18.2 - (site.lean ?? 5) * (1 - (b / S) ** 2); if (b > u) for (const q of [-1, 1]) k.beam([u, y + 0.3, mid(u) - q * w], [b, rise(b) + 0.3, mid(b) + q * o], 0.6, 0.7, paint, steel); } }
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const u = s * S, v = mid(u) + q * 18.2; leg(u, [v, 3], [v, road(u) - 0.2], [8, 5.4], [6.4, 4.4], '#a39e92', K.CONCRETE); foot(u, v, 7.4); }
    k.glow = 0; beacon(0, mid(0), rise(0) + 1.3);
  }

  if (kind === 'truss') {
    // tallest over its piers, as the cantilevers of the thirties are
    const end = Math.min(half - 4, S * 1.9), bay = far ? 34 : 12, n = Math.round(end * 2 / bay), low = site.low ?? 9, h = (u) => { const a = Math.abs(u), t = a < S ? a / S : clamp((end - a) / (end - S), 0, 1); return mix(low, tall, t ** 1.7); }, at = (i) => mix(-end, end, i / n), V = 17.6; k.glow = 0.2;
    const bar = (a, b, w) => k.beam(a, b, w, w, paint, steel);
    for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), va = mid(a) + q * V, vb = mid(b) + q * V, ya = road(a), yb = road(b); bar([a, ya + h(a), va], [b, yb + h(b), vb], 1.2); bar([a, ya + 0.6, va], [b, yb + 0.6, vb], 1.3); bar([a, ya, va], [a, ya + h(a), va], 0.8); if ((i % 2 === 0) === (a < 0)) bar([a, ya + 0.4, va], [b, yb + h(b), vb], 0.75); else bar([a, ya + h(a), va], [b, yb + 0.4, vb], 0.75); }
    yield;
    for (let i = 0; i <= n; i += far ? 2 : 1) { const u = at(i), y = road(u) + h(u); if (h(u) > 6.6) { bar([u, y, mid(u) - V], [u, y, mid(u) + V], 0.7); if (!far && i < n && h(at(i + 1)) > 6.6) bar([u, y, mid(u) - (i % 2 ? V : -V)], [at(i + 1), road(at(i + 1)) + h(at(i + 1)), mid(at(i + 1)) + (i % 2 ? V : -V)], 0.45); } }
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const u = s * S, v = mid(u) + q * V; leg(u, [v, 3], [v, road(u) - 0.8], [9, 5.6], [7, 4.4], '#98938a', K.CONCRETE); foot(u, v, 8); if (q > 0) { across(u, road(u) - 4, V, 4, 4, '#98938a'); beacon(u, v, road(u) + tall); } }
    k.glow = 0;
  }
}
