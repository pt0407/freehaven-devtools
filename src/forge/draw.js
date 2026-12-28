// Draws the pictures the models are covered in, from numbers alone. Runs in the
// worker. Two stacks for solid things (colour, and bumps with how rough), one of
// leaves with see-through gaps.
import { SKIN, SPRAY, dice, tint } from './form.js';

export const SIDE = 256, LEAF = 512;
// metres one tile of each covers, in the order of SKIN
export const TILE = { SMOOTH: 0.7, BRUSHED: 0.5, GALV: 0.5, RUST: 0.8, RUBBER: 0.3, CLOTH: 0.14, WOOD: 0.9, OLDWOOD: 0.9, CONCRETE: 1.5, STONE: 1.1, BRICK: 0.92, PAVER: 1.2, FIELD: 1.4, BARK: 0.7, SOIL: 0.6, MOSS: 0.45, HAY: 0.5, STUCCO: 0.9, WICKER: 0.16, GRAVEL: 0.45, CLAY: 0.9, CARD: 0.5, WATER: 2.2, GLOW: 1, LEAFY: 0.62 };

const S = SIDE, TAB = new Float32Array(1 << 16); { const r = dice(77); for (let i = 0; i < TAB.length; i++) TAB[i] = r(); }
const H = (i, j, s) => TAB[(i * 73 + j * 9277 + s * 31337) & 65535];
// noise that joins up at the edges: `p` by `q` cells to the tile
function N(x, y, p, q, s) {
  const fx = x / S * p, fy = y / S * q, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), i1 = (i + 1) % p, j1 = (j + 1) % q;
  const c = H(i % p, j % q, s), d = H(i1, j % q, s), e = H(i % p, j1, s), f = H(i1, j1, s);
  return c + (d - c) * u + (e - c) * v + (c - d - e + f) * u * v;
}
const G = (x, y, s, k = 4) => N(x, y, k, k, s) * 0.5 + N(x, y, k * 3, k * 3, s + 1) * 0.3 + N(x, y, k * 9, k * 9, s + 2) * 0.2;
// the nearest and next nearest of scattered points: how far each is, and which
function cells(x, y, p, q, s, wild = 0.8) {
  const fx = x / S * p, fy = y / S * q, i = Math.floor(fx), j = Math.floor(fy); let a = 9, b = 9, who = 0;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const ci = (i + m + p) % p, cj = (j + n + q) % q, dx = i + m + 0.5 + (H(ci, cj, s) - 0.5) * wild - fx, dy = j + n + 0.5 + (H(ci, cj, s + 1) - 0.5) * wild - fy, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; who = H(ci, cj, s + 2); } else if (d < b) b = d; }
  return [a, b, who];
}
const step = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const one = (v, h, r, m = 0) => [v, v, v, h, r, m];

// each gives red, green, blue (1 leaves the paint as it is), height, roughness, mortar
const DRAW = {
  SMOOTH: (x, y) => { const g = G(x, y, 3), f = G(x, y, 8, 12); return one(0.97 + g * 0.06, f * 0.12, 0.36 + g * 0.16); },
  BRUSHED: (x, y) => { const g = N(x, y, 3, 128, 5) * 0.6 + N(x, y, 12, 256, 6) * 0.4; return one(0.88 + g * 0.24, g * 0.12, 0.24 + g * 0.2); },
  GALV: (x, y) => { const [a, b, w] = cells(x, y, 30, 30, 11, 1); return one(0.9 + w * 0.13 + step(0.03, 0, b - a) * 0.02, 0.2, 0.42 + w * 0.14); },
  RUST: (x, y) => { const g = G(x, y, 14), f = G(x, y, 18, 14), k = step(0.35, 0.7, g); return [0.62 + k * 0.7 + f * 0.25, 0.58 + k * 0.42 + f * 0.2, 0.6 + k * 0.1 + f * 0.2, f * 0.8 + k * 0.4, 0.78 + f * 0.2, 0]; },
  RUBBER: (x, y) => { const f = G(x, y, 21, 16); return one(0.86 + f * 0.28, f * 0.4, 0.8 + f * 0.14); },
  CLOTH: (x, y) => { const p = x / S * 24 * Math.PI, q = y / S * 24 * Math.PI, over = (Math.floor(x / S * 24) + Math.floor(y / S * 24)) % 2, h = over ? Math.abs(Math.sin(p)) : Math.abs(Math.sin(q)); return one(0.74 + h * 0.3 + (H(Math.floor(x / 11), Math.floor(y / 11), 4) - 0.5) * 0.12, h * 0.8, 0.92); },
  WOOD: (x, y) => { const w = N(x, y, 3, 2, 25) * 5, ring = Math.sin((x / S * 9 + w * 0.6) * Math.PI * 2) * 0.5 + 0.5, f = N(x, y, 128, 5, 26); return [0.84 + ring * 0.17 + f * 0.13, 0.83 + ring * 0.16 + f * 0.13, 0.82 + ring * 0.12 + f * 0.13, 0.5 + f * 0.25, 0.52 + f * 0.12, 0]; },
  OLDWOOD: (x, y) => { const w = N(x, y, 4, 2, 27) * 4, ring = Math.sin((x / S * 11 + w * 0.5) * Math.PI * 2) * 0.5 + 0.5, f = N(x, y, 90, 4, 28), crack = step(0.74, 0.86, N(x, y, 42, 3, 29)), g = G(x, y, 30); return one((0.72 + ring * 0.2 + f * 0.24 + g * 0.14) * (1 - crack * 0.55), 0.7 + f * 0.25 - crack * 0.7, 0.9); },
  CONCRETE: (x, y) => { const g = G(x, y, 33), f = N(x, y, 110, 110, 34), pit = step(0.12, 0.05, cells(x, y, 26, 26, 35)[0]) * (H(x >> 4, y >> 4, 36) > 0.6 ? 1 : 0); return one((0.86 + g * 0.2 + f * 0.08) * (1 - pit * 0.35), 0.6 + f * 0.2 - pit * 0.6, 0.88); },
  STONE: (x, y) => { const g = G(x, y, 37), f = N(x, y, 120, 120, 38), v = Math.abs(N(x, y, 5, 6, 39) - 0.5) * 2; return [0.86 + g * 0.2 + f * 0.07, 0.85 + g * 0.2 + f * 0.07 - step(0.08, 0, v) * 0.03, 0.83 + g * 0.2 + f * 0.07 - step(0.08, 0, v) * 0.05, 0.55 + f * 0.3 + g * 0.2, 0.78]; },
  BRICK: (x, y) => { const c = S / 12, l = S / 4, r = Math.floor(y / c), sh = (r % 2) * l / 2, i = Math.floor((x + sh) / l) % 4, u = (x + sh) % l, v = y % c, e = Math.min(u, l - u, v, c - v), g = G(x, y, 41), w = H(i, r, 42); if (e < 1.6) return [1, 1, 1, 0.2, 0.95, 1]; const k = 0.8 + w * 0.34 + (g - 0.5) * 0.24; return [k * 1.03, k, k * 0.96, 0.75 + Math.min(1, (e - 1.6) / 2.5) * 0.25 + (g - 0.5) * 0.2, 0.86, 0]; },
  PAVER: (x, y) => { const c = S / 8, l = S / 4, r = Math.floor(y / c), sh = (r % 2) * l / 2, i = Math.floor((x + sh) / l) % 4, u = (x + sh) % l, v = y % c, e = Math.min(u, l - u, v, c - v) + (N(x, y, 32, 32, 43) - 0.5) * 2.4, g = G(x, y, 44), w = H(i, r, 45); if (e < 2) return [0.7, 0.68, 0.6, 0.05, 0.96, 0.9]; const k = 0.76 + w * 0.42 + (g - 0.5) * 0.3; return [k * 1.02, k, k * 0.97, 0.55 + Math.min(1, (e - 2) / 6) * 0.45 + (g - 0.5) * 0.25, 0.8, 0]; },
  FIELD: (x, y) => { const [a, b, w] = cells(x, y, 6, 8, 47, 0.75), e = b - a, g = G(x, y, 48); if (e < 0.1) return [1, 1, 1, 0.1 + e, 0.95, 0.9]; const k = 0.66 + w * 0.6 + (g - 0.5) * 0.36; return [k * (1 + (w - 0.5) * 0.16), k, k * (1 - (w - 0.5) * 0.14), 0.5 + step(0.1, 0.45, e) * 0.5 + (g - 0.5) * 0.3, 0.84, 0]; },
  BARK: (x, y) => { const r = Math.abs(N(x, y, 13, 3, 51) + N(x, y, 26, 7, 52) * 0.6 - 0.8), k = step(0, 0.3, r), f = G(x, y, 53, 9); return one(0.45 + k * 0.6 + f * 0.24, k * 0.8 + f * 0.2, 0.93); },
  SOIL: (x, y) => { const [a, b, w] = cells(x, y, 15, 26, 55, 1), [, , q] = cells(x, y, 40, 40, 58, 1); return one((0.45 + w * 0.7 + q * 0.25) * (0.6 + step(0, 0.25, b - a) * 0.4), step(0, 0.3, b - a) * (0.4 + w * 0.6), 0.96); },
  MOSS: (x, y) => { const g = G(x, y, 61), f = N(x, y, 90, 60, 62), q = N(x, y, 60, 120, 63); return [0.62 + f * 0.5 + g * 0.3, 0.66 + f * 0.45 + g * 0.24, 0.6 + q * 0.3 + g * 0.2, f * 0.7 + q * 0.3, 0.95, 0]; },
  HAY: (x, y) => { const a = N(x, y, 10, 130, 65), b = N(x, y, 120, 12, 66), k = N(x, y, 9, 9, 67) > 0.5 ? a : b, d = step(0.55, 0.2, k); return [0.74 + k * 0.5, 0.72 + k * 0.48, 0.62 + k * 0.5, 0.2 + k * 0.8 - d * 0.2, 0.94, 0].map((v, i) => (i < 3 ? v * (1 - d * 0.35) : v)); },
  STUCCO: (x, y) => { const g = G(x, y, 71), f = N(x, y, 70, 70, 72) * 0.6 + N(x, y, 140, 140, 73) * 0.4; return one(0.9 + g * 0.12 + f * 0.08, f, 0.9); },
  WICKER: (x, y) => { const n = 8, i = Math.floor(x / S * n), j = Math.floor(y / S * n * 2), u = (x / S * n) % 1, v = (y / S * n * 2) % 1, over = (i + j) % 2, h = over ? Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(u * Math.PI)) : Math.sin(u * Math.PI) * 0.55; return one(0.42 + h * 0.66 + H(i, j, 75) * 0.14, h, 0.6); },
  GRAVEL: (x, y) => { const [a, b, w] = cells(x, y, 17, 17, 77, 0.9), e = step(0, 0.3, b - a); return [(0.55 + w * 0.7) * (0.55 + e * 0.45), (0.55 + w * 0.66) * (0.55 + e * 0.45), (0.55 + w * 0.6) * (0.55 + e * 0.45), e, 0.85, 0]; },
  CLAY: (x, y) => { const g = G(x, y, 81), f = N(x, y, 4, 110, 82), s = step(0.6, 0.85, N(x, y, 6, 6, 83)); return [0.86 + g * 0.2 + f * 0.05 + s * 0.12, 0.85 + g * 0.2 + f * 0.05 + s * 0.17, 0.84 + g * 0.2 + f * 0.05 + s * 0.2, 0.5 + f * 0.2 + g * 0.2, 0.86, 0]; },
  CARD: (x, y) => { const w = Math.sin(x / S * Math.PI * 2 * 64) * 0.5 + 0.5, g = G(x, y, 85); return one(0.92 + g * 0.12 + w * 0.03, w * 0.25, 0.9); },
  WATER: (x, y) => { const g = G(x, y, 87, 5); return one(0.95 + g * 0.1, g * 1.4, 0.05); },
  GLOW: () => one(1, 0.5, 0.4),
  // leaves packed close, as on a clipped hedge
  LEAFY: (x, y) => { leafy ||= pack(); const i = (y * S + x) * 4, v = leafy[i] / 128; return [v * 1.02, leafy[i + 1] / 128, leafy[i + 2] / 128, Math.min(1, v * 0.7), 0.74, 0]; },
};
let leafy = null;
function pack() {
  const c = new OffscreenCanvas(S, S), g = c.getContext('2d'), r = dice(5); g.fillStyle = grey([0.16, 0.18, 0.14]); g.fillRect(0, 0, S, S);
  for (let n = 0; n < 1500; n++) { const f = n / 1500, x = r() * S, y = r() * S, a = r() * 6.283, l = 11 + r() * 8, w = 4 + r() * 2.6, k = shade(r, f, 0.25, 1.5); for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (Math.abs(x + dx - S / 2) < S / 2 + 20 && Math.abs(y + dy - S / 2) < S / 2 + 20) leaf(g, x + dx, y + dy, a, l, w, k, { rib: 0 }); }
  return g.getImageData(0, 0, S, S).data;
}
const DEEP = { LEAFY: 2.6, SMOOTH: 0.5, BRUSHED: 0.4, WOOD: 0.9, STONE: 1.4, CONCRETE: 1.6, FIELD: 4, PAVER: 3.2, BRICK: 2.6, BARK: 4, SOIL: 3.2, MOSS: 2.2, HAY: 3, WICKER: 2.6, GRAVEL: 3.4, OLDWOOD: 2.4, STUCCO: 2, CLOTH: 1.8, RUST: 2.2, WATER: 2.4 };

export function drawSkins() {
  const names = Object.keys(SKIN), paint = new Uint8Array(S * S * 4 * names.length), relief = new Uint8Array(S * S * 4 * names.length), high = new Float32Array(S * S);
  names.forEach((name, l) => {
    const f = DRAW[name], o = l * S * S * 4, deep = DEEP[name] || 1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [r, g, b, h, rough, m] = f(x, y), i = o + (y * S + x) * 4; paint[i] = Math.min(255, r * 128); paint[i + 1] = Math.min(255, g * 128); paint[i + 2] = Math.min(255, b * 128); paint[i + 3] = m * 255; relief[i + 3] = rough * 255; high[y * S + x] = h; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = (high[y * S + (x + 1) % S] - high[y * S + (x + S - 1) % S]) * deep, dy = (high[((y + 1) % S) * S + x] - high[((y + S - 1) % S) * S + x]) * deep, k = 1 / Math.hypot(dx, dy, 1), i = o + (y * S + x) * 4; relief[i] = 127.5 - dx * k * 127; relief[i + 1] = 127.5 - dy * k * 127; relief[i + 2] = 127.5 + k * 127; }
  });
  return { paint, relief, side: S, layers: names.length, tile: names.map((n) => TILE[n]) };
}

// ---- leaves ----

const grey = (v) => `rgb(${v.map((q) => Math.max(0, Math.min(255, q * 128)) | 0)})`;
function leaf(g, x, y, a, L, W, col, { rib = 0.3, lobes = 0 } = {}) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = grey(col); g.beginPath(); g.moveTo(0, 0);
  if (lobes) { for (let s = 0; s <= lobes * 2; s++) { const t = s / (lobes * 2); g.lineTo(t * L, -Math.sin(t * Math.PI) * W * (s % 2 ? 1.2 : 0.6)); } for (let s = lobes * 2; s >= 0; s--) { const t = s / (lobes * 2); g.lineTo(t * L, Math.sin(t * Math.PI) * W * (s % 2 ? 1.2 : 0.6)); } } else { g.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8, L, 0); g.bezierCurveTo(L * 0.7, W * 0.8, L * 0.25, W, 0, 0); }
  g.fill();
  g.globalAlpha = 0.22; g.fillStyle = '#fffbe0'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, -W * 0.9, L * 0.7, -W * 0.7, L, 0); g.fill();
  if (rib && L > 20) { g.globalAlpha = rib; g.strokeStyle = '#f2f0c0'; g.lineWidth = Math.max(1, W * 0.09); g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.92, 0); if (L > 60) for (let k = 1; k < 7; k++) { const t = k / 7.5; for (const s of [1, -1]) { g.moveTo(t * L, 0); g.lineTo((t + 0.12) * L, s * W * 0.72 * Math.sin(t * Math.PI)); } } g.stroke(); }
  g.restore();
}
const shade = (r, f, lo = 0.45, hi = 1.45) => { const v = lo + (hi - lo) * Math.min(1, f * 0.72 + r() * 0.36), w = (r() - 0.5) * 0.12; return [v * (1 + w), v, v * (0.92 - w)]; };
const blade = (g, x, y, a, L, W, bend, col) => { const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L + bend, mx = x + Math.cos(a) * L * 0.55, my = y + Math.sin(a) * L * 0.6, nx = -Math.sin(a) * W, ny = Math.cos(a) * W; g.fillStyle = grey(col); g.beginPath(); g.moveTo(x - nx * 0.7, y - ny * 0.7); g.quadraticCurveTo(mx - nx, my - ny, ex, ey); g.quadraticCurveTo(mx + nx, my + ny, x + nx * 0.7, y + ny * 0.7); g.fill(); g.globalAlpha = 0.25; g.strokeStyle = '#fffde0'; g.lineWidth = Math.max(0.8, W * 0.25); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke(); g.globalAlpha = 1; };
const bloom = (g, r, x, y, R, petals, heart, k = 1) => { const a0 = r() * 6; for (const pass of [0, 1]) for (let i = 0; i < petals; i++) { const a = a0 + (i + pass * 0.5) / petals * 6.283, v = (pass ? 1.25 : 0.95) * k + r() * 0.2, q = R * (pass ? 0.72 : 1); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = grey([v, v, v]); g.beginPath(); g.ellipse(q * 0.55, 0, q * 0.5, q * 0.3, 0, 0, 6.3); g.fill(); g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.ellipse(q * 0.2, 0, q * 0.22, q * 0.12, 0, 0, 6.3); g.fill(); g.restore(); } g.fillStyle = heart; g.beginPath(); g.arc(x, y, R * 0.2, 0, 6.3); g.fill(); };

const L = LEAF, SPRAYS = {
  // twigs going every way, each with its leaves: a ragged edge and plenty of gaps
  BOX: (g, r) => { const twigs = Array.from({ length: 70 }, (_, i) => { const a = i * 2.4 + r(), d = 150 * Math.sqrt((i + 1) / 70); return [256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - 0.5) * 1.5, 50 + r() * 45]; }); for (let n = 0; n < 1500; n++) { const [x0, y0, a, l] = twigs[n % 70], t = r(), x = x0 + Math.cos(a) * l * t + (r() - 0.5) * 22, y = y0 + Math.sin(a) * l * t + (r() - 0.5) * 22; leaf(g, x, y, a + (r() - 0.5) * 2.6, 15 + r() * 10, 5.5 + r() * 3.5, shade(r, n / 1500, 0.35, 1.5), { rib: 0 }); } },
  BROAD: (g, r) => { for (let n = 0; n < 120; n++) { const f = n / 120, a = r() * 6.283, d = Math.sqrt(r()) * 172, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d; leaf(g, x, y, a + (r() - 0.5) * 1.6, 52 + r() * 34, 15 + r() * 9, shade(r, f, 0.4, 1.4)); } },
  FERN: (g, r) => { g.strokeStyle = grey([0.8, 0.7, 0.5]); g.lineWidth = 4; g.beginPath(); g.moveTo(256, 508); g.lineTo(256, 14); g.stroke(); for (let k = 0; k < 25; k++) { const t = k / 25, y = 488 - t * 470, l = 205 * Math.sin(Math.min(1, t * 1.6 + 0.24) * 1.57) * (1 - t) ** 0.62 + 6; for (const s of [-1, 1]) { const a = s > 0 ? -0.36 - t * 0.35 : Math.PI + 0.36 + t * 0.35; for (let i = 1; i < l / 7; i++) { const q = i * 7, w = 10 * (1 - q / l) + 3; for (const e of [-1, 1]) leaf(g, 256 + Math.cos(a) * q, y + Math.sin(a) * q, a + e * 1.05, w, w * 0.34, shade(r, 0.35 + t * 0.4, 0.5, 1.35), { rib: 0 }); } } } },
  FAN: (g, r) => { const n = 30; for (let i = 0; i < n; i++) { const k = i / (n - 1), a = -Math.PI * (0.03 + 0.94 * k), l = 238 + Math.sin(k * Math.PI) * 60; blade(g, 256, 330, a, l * (0.92 + r() * 0.12), 8.5, 26 * Math.abs(k - 0.5), shade(r, (i % 2) * 0.4 + 0.25, 0.55, 1.35)); } g.strokeStyle = grey([0.8, 0.85, 0.5]); g.lineWidth = 7; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 330); g.stroke(); },
  BLADE: (g, r) => { for (let i = 0; i < 95; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.35, l = 260 + r() * 235; blade(g, 256 + (r() - 0.5) * 130, 512, a, l, 3 + r() * 3.4, Math.abs(Math.cos(a)) * 90 * r(), shade(r, i / 95, 0.45, 1.4)); } },
  LONG: (g, r) => { g.fillStyle = grey([0.92, 0.95, 0.95]); g.beginPath(); g.moveTo(176, 512); g.bezierCurveTo(120, 330, 190, 150, 256, 4); g.bezierCurveTo(322, 150, 392, 330, 336, 512); g.fill(); g.globalAlpha = 0.4; g.lineWidth = 9; g.strokeStyle = '#d8d6a4'; g.stroke(); g.globalAlpha = 0.12; for (let i = 0; i < 46; i++) { g.strokeStyle = i % 2 ? '#fff' : '#000'; g.lineWidth = 2 + r() * 4; const x = 190 + r() * 132; g.beginPath(); g.moveTo(x, 512); g.quadraticCurveTo(x + (x - 256) * 0.1, 250, 256 + (x - 256) * 0.1, 40); g.stroke(); } },
  BLOOM: (g, r) => { for (let n = 0; n < 15; n++) { const a = n * 2.4, d = 172 * Math.sqrt(n / 15); bloom(g, r, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 60 + r() * 18, 6, '#7a6a28', 0.9 + r() * 0.2); } },
  DAISY: (g, r) => { for (let n = 0; n < 42; n++) { const a = n * 2.4, d = 214 * Math.sqrt(n / 42); bloom(g, r, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 25 + r() * 11, 9, '#9a7414', 0.95 + r() * 0.2); } },
  IVY: (g, r) => { for (let n = 0; n < 330; n++) leaf(g, 22 + r() * 468, 22 + r() * 468, r() * 6.283, 32 + r() * 20, 15 + r() * 8, shade(r, n / 330, 0.35, 1.4), { lobes: 3 }); },
  REED: (g, r) => { for (let i = 0; i < 34; i++) { const x = 70 + r() * 372, a = -Math.PI / 2 + (r() - 0.5) * 0.4; blade(g, x, 512, a, 330 + r() * 170, 4 + r() * 3, 0, shade(r, i / 34, 0.5, 1.3)); if (i % 5 === 0) { const h = 380 + r() * 90, q = x + (r() - 0.5) * 40; g.strokeStyle = grey([0.9, 0.85, 0.5]); g.lineWidth = 4; g.beginPath(); g.moveTo(x, 512); g.lineTo(q, 512 - h); g.stroke(); g.fillStyle = '#5a3a1e'; g.beginPath(); g.ellipse(q, 512 - h, 8, 40, 0, 0, 6.3); g.fill(); } } },
  CORN: (g, r) => { g.strokeStyle = grey([0.95, 1, 0.7]); g.lineWidth = 11; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 60); g.stroke(); for (let k = 0; k < 13; k++) { const y = 480 - k * 32, s = k % 2 ? 1 : -1, l = 190 + r() * 50, c = shade(r, 0.3 + k * 0.05, 0.6, 1.35); g.fillStyle = grey(c); g.beginPath(); g.moveTo(256, y); g.bezierCurveTo(256 + s * l * 0.4, y - 95, 256 + s * l * 0.8, y - 70, 256 + s * l, y + 30 + r() * 30); g.bezierCurveTo(256 + s * l * 0.75, y - 38, 256 + s * l * 0.4, y - 58, 256, y + 16); g.fill(); } for (let i = 0; i < 12; i++) { g.strokeStyle = '#c9a869'; g.lineWidth = 3; g.beginPath(); g.moveTo(256, 70); g.lineTo(256 + (r() - 0.5) * 90, 6 + r() * 26); g.stroke(); } },
  FROND: (g, r) => { g.strokeStyle = grey([1.1, 1.1, 0.7]); g.lineWidth = 6; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 10); g.stroke(); for (let k = 0; k < 52; k++) { const t = k / 52, y = 480 - t * 462, l = 235 * Math.sin(Math.min(1, t * 1.7 + 0.2) * 1.57) * (1 - t * 0.72); for (const s of [-1, 1]) blade(g, 256, y, s > 0 ? -0.5 - t * 0.5 : Math.PI + 0.5 + t * 0.5, l, 4.6, 30 * (1 - t), shade(r, 0.3 + t * 0.3, 0.55, 1.35)); } },
  MESH: (g) => { const n = 16, d = L / n; for (const [c, w] of [['#4c4c4c', 5.4], ['#a4a4a4', 3.2]]) { g.strokeStyle = c; g.lineWidth = w; for (let i = -n; i <= n * 2; i++) { g.beginPath(); g.moveTo(i * d, 0); g.lineTo((i + n) * d, L); g.stroke(); g.beginPath(); g.moveTo(i * d, 0); g.lineTo((i - n) * d, L); g.stroke(); } } },
  NEEDLE: (g, r) => { for (let k = 0; k < 46; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 165, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, b = a + (r() - 0.5) * 1.4, l = 78; for (let i = 0; i < 34; i++) { const t = i / 34, s = i % 2 ? 1 : -1, c = shade(r, k / 46, 0.4, 1.45); g.strokeStyle = grey(c); g.lineWidth = 2.6; g.beginPath(); const px = x + Math.cos(b) * l * t, py = y + Math.sin(b) * l * t; g.moveTo(px, py); g.lineTo(px + Math.cos(b + s * 0.7) * 19, py + Math.sin(b + s * 0.7) * 19); g.stroke(); } } },
};

export function drawSprays() {
  const names = Object.keys(SPRAY), out = new Uint8Array(L * L * 4 * names.length), c = new OffscreenCanvas(L, L), g = c.getContext('2d', { willReadFrequently: true });
  names.forEach((name, l) => {
    g.globalAlpha = 1; g.clearRect(0, 0, L, L); g.lineCap = 'round'; SPRAYS[name](g, dice(100 + l));
    const d = g.getImageData(0, 0, L, L).data, sum = [0, 0, 0, 0];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; sum[3]++; }
    // what is behind the gaps is leaf coloured, so far leaves get no dark rim
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = (y * L + x) * 4, o = (l * L + L - 1 - y) * L * 4 + x * 4, a = d[i + 3]; for (let k = 0; k < 3; k++) out[o + k] = a > 60 ? d[i + k] : sum[k] / sum[3]; out[o + 3] = a; }
  });
  return { data: out, side: L, layers: names.length };
}
