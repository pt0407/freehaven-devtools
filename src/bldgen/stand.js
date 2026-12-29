// Buildings as they stand in the distance: walls and a flat roof, with windows
// painted on by bldgen/materials.js. Used by the map workers.
import { ShapeUtils, Vector2 } from '/vendor/three/build/three.core.js';
import { M } from './layers.js';
import { recordOf, planOf, wallOf, areaOf } from './lots.js';
import { roofOf } from './layout.js';

// Everything about a wall is in whole numbers, a few bytes each: there are a
// great many walls. bldgen/materials.js turns them back
export class Soup {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.home = []; this.at = []; this.style = []; this.rise = []; this.index = []; }

  // `look` is { colour, layer, home, shop, style, rise }
  vertex(x, y, z, nx, ny, nz, u, v, look) {
    this.pos.push(x, y, z);
    this.nor.push(nx * 127, ny * 127, nz * 127, 0);
    const c = look.colour;
    this.col.push(Math.sqrt(c[0]) * 255, Math.sqrt(c[1]) * 255, Math.sqrt(c[2]) * 255, 255);
    // the 64 m square it belongs to, so that it can be hidden once it has been made in full
    this.home.push(look.home ? ((look.home[0] % 128) + 128) % 128 : 0, look.home ? ((look.home[1] % 128) + 128) % 128 : 0, look.layer, (look.home ? 1 : 0) + (look.shop ? 2 : 0));
    this.at.push(Math.min(65535, u * 64), Math.min(65535, Math.max(0, v) * 64));
    const [a, b, c2, d] = look.style || ZERO, [e, f, g, h] = look.rise || ZERO;
    this.style.push(a * 4096, b * 4096, c2 * 4096, d * 4096);
    this.rise.push(e * 64, f * 64, g * 64, h * 64);
  }

  // the last four corners, wound one way for the ground and the other for walls
  quad(wall) { const n = this.pos.length / 3; if (wall) this.index.push(n - 4, n - 2, n - 3, n - 4, n - 1, n - 2); else this.index.push(n - 4, n - 3, n - 2, n - 4, n - 2, n - 1); }

  done() {
    return this.index.length ? { position: new Float32Array(this.pos), normal: new Int8Array(this.nor), color: new Uint8Array(this.col), home: new Uint8Array(this.home),
      wall: new Uint16Array(this.at), style: new Uint16Array(this.style), rise: new Uint16Array(this.rise), index: new Uint32Array(this.index) } : null;
  }
}
const ZERO = [0, 0, 0, 0];

// walls and a flat roof, painted by what kind of building `b` is
export function block(out, b, base, floor, home, street) {
  const { ring } = b, record = recordOf(b), s = planOf(record), top = floor + b.height + 0.55, turned = areaOf(ring) < 0;
  const on = (p, c) => c && Math.abs(p[0] * c[0] + p[1] * c[1] - c[2]) < 0.02;
  for (let i = 0; i < ring.length; i++) {
    let a = ring[i], e = ring[(i + 1) % ring.length];
    if (turned) [a, e] = [e, a];
    const dx = e[0] - a[0], dz = e[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const nx = dz / len, nz = -dx / len;
    // against the house next door only what stands above it can be seen
    const next = on(a, b.left) && on(e, b.left) ? b.leftTop : on(a, b.right) && on(e, b.right) ? b.rightTop : null;
    if (next != null && next >= top - 0.05) continue;
    const party = next != null, from = party ? next - 0.2 : base;
    const shop = !party && record.retail && s.ground > 3.4 && !!street && street((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, nx, nz);
    const look = { colour: party ? s.wall.map((v) => v * 0.82) : s.wall, layer: party && (s.layer === M.ASHLAR || s.curtain) ? M.BRICK : s.layer, home, shop,
      style: party ? [0, 3, 0, 0] : wallOf(s, len), rise: [s.sill || 0, s.floors ? s.ground : top - floor, s.floors, party ? 0 : s.h] };
    out.vertex(a[0], from, a[1], nx, 0, nz, 0, from - floor, look);
    out.vertex(e[0], from, e[1], nx, 0, nz, len, from - floor, look);
    out.vertex(e[0], top, e[1], nx, 0, nz, len, top - floor, look);
    out.vertex(a[0], top, a[1], nx, 0, nz, 0, top - floor, look);
    out.quad(true);
  }
  const pts = ring.map((p) => new Vector2(p[0], p[1])), look = { colour: roofOf(s), layer: M.TAR, home }, [ox, oz] = ring[0], start = out.pos.length / 3;
  for (const p of pts) out.vertex(p.x, floor + b.height, p.y, 0, 1, 0, p.x - ox + 400, p.y - oz + 400, look);
  for (let [i, j, k] of ShapeUtils.triangulateShape(pts, [])) {
    const [p, q, r] = [pts[i], pts[j], pts[k]];
    if ((q.y - p.y) * (r.x - p.x) - (q.x - p.x) * (r.y - p.y) < 0) [j, k] = [k, j];
    out.index.push(start + i, start + j, start + k);
  }
}

// the box round an outline, turned to its longest side
export function boxed(ring) {
  if (ring.length <= 4) return ring;
  let ax = 1, az = 0, longest = 0;
  for (let i = 0; i < ring.length; i++) {
    const dx = ring[(i + 1) % ring.length][0] - ring[i][0], dz = ring[(i + 1) % ring.length][1] - ring[i][1];
    const l = dx * dx + dz * dz;
    if (l > longest) { longest = l; ax = dx / Math.sqrt(l); az = dz / Math.sqrt(l); }
  }
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, z] of ring) {
    const u = x * ax + z * az, v = -x * az + z * ax;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u * ax - v * az, u * az + v * ax]);
}
