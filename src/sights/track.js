// The line of the speedway, in its own measure: what its model (speedway.js) and its
// ground (plan.js, in the map workers) both go by. No three.js in here.
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const HALF = 292, R = 252, MID = -48, WIDE = 13.6, BANK = 31 * Math.PI / 180, BOW = 34, GATE = -262;     // where the bends turn round, and how far the front bows out
export const front = (u) => MID + R + BOW * Math.cos(clamp(u / HALF, -1, 1) * Math.PI / 2) ** 2;
export const slopeOf = (u) => -BOW * Math.PI / HALF / 2 * Math.sin(clamp(u / HALF, -1, 1) * Math.PI);
export const lean = (u, v) => { const a = Math.abs(u); if (v < MID) return mix(0.055, BANK, step(HALF - 90, HALF + 60, a)); return Math.max(mix(0.055, BANK, step(HALF - 50, HALF + 70, a)), 0.3 * step(170, 60, a)); };
// the inner edge of the track and the way out from it, all the way round
export const LINE = (() => { const out = [], N = 40, M = 44; for (let i = 0; i < N; i++) { const u = mix(HALF, -HALF, i / N), t = slopeOf(u), l = Math.hypot(1, t); out.push([u, front(u), -t / l, 1 / l]); } for (let i = 0; i < M; i++) { const a = Math.PI / 2 + i / M * Math.PI; out.push([-HALF + Math.cos(a) * R, MID + Math.sin(a) * R, Math.cos(a), Math.sin(a)]); } for (let i = 0; i < N; i++) out.push([mix(-HALF, HALF, i / N), MID - R, 0, -1]); for (let i = 0; i < M; i++) { const a = -Math.PI / 2 + i / M * Math.PI; out.push([HALF + Math.cos(a) * R, MID + Math.sin(a) * R, Math.cos(a), Math.sin(a)]); } return out; })();
export const lap = (s) => { const n = LINE.length, i = Math.floor(s), a = LINE[((i % n) + n) % n], b = LINE[(((i + 1) % n) + n) % n], t = s - i; return a.map((v, j) => mix(v, b[j], t)); };
// how far out from that edge a spot lies
export const out = (u, v) => (Math.abs(u) > HALF ? Math.hypot(u - Math.sign(u) * HALF, v - MID) - R : v < MID ? MID - R - v : (v - front(u)) / Math.hypot(1, slopeOf(u)));
