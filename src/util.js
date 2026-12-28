// small things used everywhere
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// where a ray first meets an upright capsule (feet at y0), or Infinity
export function rayCapsule(o, d, x, z, y0, height, radius) {
  const ox = o.x - x, oz = o.z - z;
  const a = d.x * d.x + d.z * d.z;
  const b = ox * d.x + oz * d.z;
  const c = ox * ox + oz * oz - radius * radius;
  const root = b * b - a * c;
  if (a < 1e-9 || root < 0) return Infinity;
  const t = (-b - Math.sqrt(root)) / a;
  const y = o.y + d.y * t - y0;
  return t > 0 && y >= 0 && y <= height ? t : Infinity;
}
