// What a bridge of bars does under a load: the forces in every bar and how far
// every joint moves (the direct stiffness method). No three.js, so it can be
// tried in node.
export const PRICE = { thin: 100, thick: 190 }, STRONG = { thin: 60, thick: 128, deck: 170 };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// what a bar bears: pulled, all of it; pushed, less the longer it is (it buckles)
export const bears = (kind, long, push) => (push ? Math.min(STRONG[kind], STRONG[kind] * 1.5 / (long * long)) : STRONG[kind]);
export const key = (a, b) => (a[0] - b[0] || a[1] - b[1]) < 0 ? `${a}|${b}` : `${b}|${a}`;
export const cost = (bars) => Math.round(bars.reduce((n, b) => n + (b.deck ? 0 : len(b.a, b.b) * PRICE[b.thick ? 'thick' : 'thin']), 0));

// `bars`: { a:[x,y], b:[x,y], thick, deck }; the deck runs from -n/2 to n/2 at y 0;
// `x`: where the load stands. null: it folds up
export function solve(bars, n, load, x) {
  const ids = new Map(), nodes = [], of = (p) => { const k = `${p}`; if (!ids.has(k)) { ids.set(k, nodes.length); nodes.push(p); } return ids.get(k); };
  const ends = bars.map((b) => [of(b.a), of(b.b)]), N = nodes.length * 2, K = Array.from({ length: N }, () => new Float64Array(N + 1));
  bars.forEach((b, i) => {
    const [p, q] = ends[i], L = len(b.a, b.b), c = (b.b[0] - b.a[0]) / L, s = (b.b[1] - b.a[1]) / L, k = (b.deck ? 2.4 : b.thick ? 2 : 1) / L;
    for (const [r, t, g] of [[p, p, 1], [q, q, 1], [p, q, -1], [q, p, -1]]) { K[r * 2][t * 2] += g * k * c * c; K[r * 2][t * 2 + 1] += g * k * c * s; K[r * 2 + 1][t * 2] += g * k * c * s; K[r * 2 + 1][t * 2 + 1] += g * k * s * s; }
  });
  const put = (p, w) => { const i = ids.get(`${p}`); if (i != null) K[i * 2 + 1][N] -= w; }, half = n / 2;
  for (let i = 0; i <= n; i++) put([i - half, 0], 1.2);                                       // the deck's own weight
  if (Math.abs(x) <= half) { const l = Math.min(n - 1, Math.floor(x + half)), t = x + half - l; put([l - half, 0], load * (1 - t)); put([l + 1 - half, 0], load * t); }
  const hold = [ids.get(`${[-half, 0]}`) * 2, ids.get(`${[-half, 0]}`) * 2 + 1, ids.get(`${[half, 0]}`) * 2 + 1];
  for (const h of hold) { for (let j = 0; j <= N; j++) K[h][j] = 0; for (let i = 0; i < N; i++) K[i][h] = 0; K[h][h] = 1; }
  for (let i = 0; i < N; i++) {
    let p = i; for (let r = i + 1; r < N; r++) if (Math.abs(K[r][i]) > Math.abs(K[p][i])) p = r;
    if (Math.abs(K[p][i]) < 1e-7) return null;
    [K[i], K[p]] = [K[p], K[i]];
    for (let r = i + 1; r < N; r++) { const f = K[r][i] / K[i][i]; if (f) for (let j = i; j <= N; j++) K[r][j] -= f * K[i][j]; }
  }
  const u = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { let s = K[i][N]; for (let j = i + 1; j < N; j++) s -= K[i][j] * u[j]; u[i] = s / K[i][i]; }
  const forces = bars.map((b, i) => { const [p, q] = ends[i], L = len(b.a, b.b), c = (b.b[0] - b.a[0]) / L, s = (b.b[1] - b.a[1]) / L; return (b.deck ? 2.4 : b.thick ? 2 : 1) / L * (c * (u[q * 2] - u[p * 2]) + s * (u[q * 2 + 1] - u[p * 2 + 1])); });
  const ratio = forces.map((f, i) => Math.abs(f) / bears(bars[i].deck ? 'deck' : bars[i].thick ? 'thick' : 'thin', len(bars[i].a, bars[i].b), f < 0));
  return { forces, ratio, moved: (p) => { const i = ids.get(`${p}`); return i == null ? [0, 0] : [u[i * 2], u[i * 2 + 1]]; } };
}
export const deck = (n) => Array.from({ length: n }, (_, i) => ({ a: [i - n / 2, 0], b: [i + 1 - n / 2, 0], deck: true }));

// a bridge that holds: the plain one with uprights and slanted bars, thick where it must be
export function good(n, load) {
  const h = n / 2, bars = [], add = (a, b) => bars.push({ a, b, thick: false });
  for (let i = 1; i < n; i++) add([i - h, 0], [i - h, 1]);
  for (let i = 1; i < n - 1; i++) add([i - h, 1], [i + 1 - h, 1]);
  add([-h, 0], [1 - h, 1]); add([h, 0], [h - 1, 1]);
  for (let i = 1; i < h; i++) { add([i - h, 1], [i + 1 - h, 0]); add([h - i, 1], [h - i - 1, 0]); }
  for (let pass = 0; pass < 3; pass++) for (let x = -h; x <= h; x += 0.25) solve([...deck(n), ...bars], n, load, x).ratio.slice(n).forEach((r, i) => { if (r > 0.93) bars[i].thick = true; });
  return bars;
}
