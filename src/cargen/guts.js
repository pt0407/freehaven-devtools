// What is under the skin: the engine bay, the running gear underneath and the
// parts of the cabin you only meet with a door off. It all goes into the car's
// existing meshes, so none of it costs a draw call. Lengths are metres.
import * as THREE from 'three';
import { LOOK } from './shape.js';

const finish = (hex, rough, metal = 0) => [new THREE.Color(hex), [rough, metal, 0]];
const PART = {
  cast: finish(0x55585c, 0.6, 0.7),        // engine block and gearbox
  alu: finish(0x9b9fa3, 0.48, 0.8),
  cover: finish(0x22242a, 0.42, 0.2),
  plastic: finish(0x141518, 0.62),
  hose: finish(0x0e0e10, 0.8),
  rust: finish(0x5a3a2a, 0.78, 0.45),
  pipe: finish(0x74706a, 0.55, 0.7),
  tank: finish(0x2c2e31, 0.55, 0.3),
  liner: finish(0x0b0b0c, 0.92),
  bottle: finish(0xcfd2c4, 0.3),
  yellow: finish(0xd9b21c, 0.6),
  red: finish(0xc01a16, 0.45),
  blue: finish(0x1650c8, 0.45),
  orange: finish(0xe2660f, 0.5),
  spring: finish(0x7c1c14, 0.45, 0.5),
};

const UP = new THREE.Vector3(0, 1, 0);

// shapes laid straight into one soup
function tools(soup, lite) {
  const seg = lite ? 7 : 12;
  const box = (w, h, d, look, x, y, z, rot) => soup.add(new THREE.BoxGeometry(w, h, d), look, [x, y, z], rot);
  // a cylinder from one point to another
  const rod = (a, b, radius, look, end = radius, sides = seg) => {
    const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from);
    const length = way.length();
    if (length < 0.001) return;
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.clone().divideScalar(length)));
    soup.add(new THREE.CylinderGeometry(end, radius, length, sides), look, from.addScaledVector(way, 0.5).toArray(), [turn.x, turn.y, turn.z]);
  };
  // a bent pipe or hose through some points
  const tube = (points, radius, look) => {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.35);
    soup.add(new THREE.TubeGeometry(path, points.length * (lite ? 3 : 6), radius, lite ? 5 : 8, false), look);
  };
  const ring = (radius, thick, look, x, y, z, rot) => soup.add(new THREE.TorusGeometry(radius, thick, lite ? 4 : 6, lite ? 10 : 18), look, [x, y, z], rot);
  return { box, rod, tube, ring, seg };
}

// The tub under the bonnet and what sits in it. `z0` is the bulkhead, `z1` the
// front; `lower` gives the body's half section at any point along it.
export function engineBay(soup, { lower, m, z0, z1, zF, lite }) {
  const { box, rod, tube, ring } = tools(soup, lite);
  const rows = 8;
  const cut = (z) => {
    const p = lower(z);
    const floor = p[0][1] + 0.02, outer = p[9][0] - 0.012, top = p[9][1] - 0.02;
    const inner = Math.min(p[1][0], outer - 0.02);
    return { floor, inner, outer, top, shelf: Math.max(floor, Math.min(p[2][1] + 0.035, top - 0.03)) };
  };
  for (let i = 0; i < rows; i++) {
    const a = z0 + (z1 - z0) * i / rows, b = z0 + (z1 - z0) * (i + 1) / rows;
    const A = cut(a), B = cut(b);
    soup.quad([-A.inner, A.floor, a], [A.inner, A.floor, a], [B.inner, B.floor, b], [-B.inner, B.floor, b], [0, 1, 0], PART.liner);
    for (const s of [-1, 1]) {
      const n = [-s, 0, 0];
      soup.quad([s * A.inner, A.floor, a], [s * B.inner, B.floor, b], [s * B.inner, B.shelf, b], [s * A.inner, A.shelf, a], n, PART.tank);
      soup.quad([s * A.inner, A.shelf, a], [s * B.inner, B.shelf, b], [s * B.outer, B.shelf, b], [s * A.outer, A.shelf, a], [0, 1, 0], PART.tank);
      soup.quad([s * A.outer, A.shelf, a], [s * B.outer, B.shelf, b], [s * B.outer, B.top, b], [s * A.outer, A.top, a], n, PART.plastic);
    }
  }
  // the bulkhead and the radiator support close both ends
  for (const [z, way] of [[z0 + 0.004, 1], [z1 - 0.004, -1]]) {
    const c = cut(z);
    soup.quad([-c.outer, c.floor, z], [c.outer, c.floor, z], [c.outer, c.top, z], [-c.outer, c.top, z], [0, 0, way], PART.tank);
  }

  const zc = Math.max(z0 + 0.34, Math.min(z1 - 0.42, zF + 0.04));
  const at = cut(zc);
  const floor = at.floor, inner = at.inner;
  const top = Math.min(lower(zc - 0.25)[11][1], lower(zc)[11][1], lower(zc + 0.25)[11][1]) - 0.085;
  const h = Math.max(0.22, top - floor);
  // the tops of the suspension struts, one each side
  for (const s of [-1, 1]) {
    const c = cut(zF), x = s * Math.min(c.inner + 0.07, c.outer - 0.09), y = c.shelf;
    const cap = Math.max(y + 0.05, Math.min(c.top - 0.03, y + 0.13));
    rod([x, y - 0.02, zF], [x, cap, zF], 0.11, PART.tank, 0.08);
    ring(0.045, 0.012, PART.alu, x, cap + 0.004, zF, [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 3; k++) rod([x + Math.cos(k * 2.09) * 0.065, cap, zF + Math.sin(k * 2.09) * 0.065], [x + Math.cos(k * 2.09) * 0.065, cap + 0.022, zF + Math.sin(k * 2.09) * 0.065], 0.01, PART.alu, 0.01, 6);
  }

  if (m.electric || m.class === 'supercar') {
    // no engine up front: a moulded boot with its lid seals, and for an electric
    // car the orange high-voltage leads at the back of it
    const y = floor + h * 0.45;
    box(inner * 1.7, 0.05, (z1 - z0) * 0.68, PART.plastic, 0, y, (z0 + z1) / 2 + 0.04);
    for (const s of [-1, 1]) box(0.035, h * 0.5, (z1 - z0) * 0.68, PART.plastic, s * inner * 0.85, y + h * 0.2, (z0 + z1) / 2 + 0.04);
    if (m.electric) {
      box(inner * 0.9, 0.11, 0.2, PART.alu, 0, y + 0.08, z0 + 0.16);
      for (const s of [-1, 1]) tube([[s * 0.12, y + 0.14, z0 + 0.18], [s * 0.3, y + 0.2, z0 + 0.12], [s * inner * 0.8, y + 0.05, z0 + 0.09]], 0.022, PART.orange);
    } else {
      ring(0.2, 0.07, LOOK.rubber, 0, y + 0.09, (z0 + z1) / 2 + 0.06, [Math.PI / 2, 0, 0]);
    }
    return;
  }

  const wide = Math.min(0.68, inner * 1.3);
  const big = m.class === 'muscle car' || m.class === 'pickup' || m.class === 'full-size saloon' || m.class === 'off-roader';
  const long = Math.min(0.64, (z1 - z0) - 0.42);
  // sump, block and head
  box(wide * 0.42, 0.09, long * 0.82, PART.tank, 0, floor + 0.07, zc);
  box(wide * 0.6, h * 0.48, long, PART.cast, 0, floor + 0.1 + h * 0.24, zc);
  if (big) {
    // a vee: two banks leaning apart, the air cleaner sitting between
    for (const s of [-1, 1]) {
      box(wide * 0.3, 0.1, long, PART.alu, s * wide * 0.27, top - 0.14, zc, [0, 0, -s * 0.55]);
      box(wide * 0.27, 0.055, long * 0.95, PART.cover, s * wide * 0.33, top - 0.075, zc, [0, 0, -s * 0.55]);
      for (let k = 0; k < 4; k++) {
        const z = zc - long * 0.36 + k * long * 0.24;
        tube([[s * wide * 0.4, top - 0.16, z], [s * wide * 0.56, top - 0.2, z - 0.02], [s * wide * 0.52, floor + 0.14, z - 0.08]], 0.024, PART.rust);
        tube([[s * wide * 0.3, top - 0.05, z], [s * wide * 0.14, top - 0.015, z + 0.03], [0, top - 0.07, zc]], 0.007, PART.red);
      }
    }
    rod([0, top - 0.075, zc], [0, top - 0.015, zc], 0.15, PART.plastic);
    rod([0, top - 0.015, zc], [0, top - 0.004, zc], 0.155, LOOK.chrome);
  } else {
    box(wide * 0.56, 0.09, long * 0.98, PART.alu, 0, top - 0.13, zc);
    box(wide * 0.46, 0.07, long * 0.94, PART.cover, 0.02, top - 0.05, zc);
    for (let k = -1; k <= 1; k++) box(0.016, 0.014, long * 0.7, PART.alu, 0.02 + k * wide * 0.12, top - 0.011, zc);
    rod([-0.08, top - 0.015, zc + long * 0.28], [-0.08, top + 0.008, zc + long * 0.28], 0.032, PART.plastic);
    // intake runners into their chamber on one side, exhaust down the other
    rod([wide * 0.52, top - 0.09, zc - long * 0.46], [wide * 0.52, top - 0.09, zc + long * 0.46], 0.058, PART.plastic);
    for (let k = 0; k < 4; k++) {
      const z = zc - long * 0.34 + k * long * 0.227;
      tube([[wide * 0.24, top - 0.12, z], [wide * 0.4, top - 0.045, z], [wide * 0.52, top - 0.07, z]], 0.028, PART.alu);
      tube([[-wide * 0.26, top - 0.13, z], [-wide * 0.45, top - 0.17, z], [-wide * 0.4, floor + 0.12, zc - long * 0.3]], 0.022, PART.rust);
    }
  }
  // belt and pulleys on the front of it
  const front = zc + long / 2 + 0.025;
  const wheels = [[0, floor + 0.14, 0.085], [wide * 0.24, top - 0.2, 0.052], [-wide * 0.24, top - 0.17, 0.06]];
  for (const [x, y, r] of wheels) {
    rod([x, y, front - 0.02], [x, y, front + 0.02], r, PART.alu);
    rod([x, y, front + 0.02], [x, y, front + 0.03], r * 0.35, PART.cast);
  }
  wheels.forEach(([x, y, r], i) => {
    const [x2, y2, r2] = wheels[(i + 1) % 3];
    const len = Math.hypot(x2 - x, y2 - y) || 1, nx = (y2 - y) / len, ny = -(x2 - x) / len;
    rod([x + nx * r, y + ny * r, front], [x2 + nx * r2, y2 + ny * r2, front], 0.009, PART.hose, 0.009, 5);
  });

  // the radiator across the front, its fan and hoses
  const zr = z1 - 0.13, nose = cut(zr);
  const rw = nose.inner * 1.7, rh = Math.max(0.16, Math.min(h * 0.72, nose.top - nose.floor - 0.06)), ry = nose.floor + 0.04 + rh / 2;
  box(rw, rh, 0.035, PART.tank, 0, ry, zr);
  for (let i = 1; i < 9; i++) box(rw * 0.96, 0.004, 0.006, PART.alu, 0, ry - rh / 2 + rh * i / 9, zr - 0.021);
  for (const s of [-1, 1]) box(0.04, rh, 0.05, PART.plastic, s * rw / 2, ry, zr);
  box(nose.outer * 1.9, 0.035, 0.06, PART.tank, 0, ry + rh / 2 + 0.02, zr);
  const fan = Math.min(rh * 0.46, 0.15);
  ring(fan, 0.014, PART.plastic, 0, ry, zr - 0.05);
  rod([0, ry, zr - 0.075], [0, ry, zr - 0.04], fan * 0.24, PART.plastic);
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 0.4;
    box(fan * 0.42, fan * 0.78, 0.006, PART.cover, Math.sin(a) * fan * 0.52, ry + Math.cos(a) * fan * 0.52, zr - 0.052, [0, 0.35, -a]);
  }
  tube([[rw * 0.3, ry + rh / 2 - 0.02, zr - 0.02], [rw * 0.22, top - 0.05, front + 0.05], [wide * 0.16, top - 0.13, zc + long / 2]], 0.026, PART.hose);
  tube([[-rw * 0.3, ry - rh / 2 + 0.03, zr - 0.02], [-rw * 0.26, floor + 0.1, front + 0.04], [-wide * 0.2, floor + 0.16, zc + long / 2]], 0.028, PART.hose);

  // air filter box and its trunk to the intake
  const ax = -inner * 0.74, ay = top - 0.12;
  if (!big) {
    box(0.2, 0.13, 0.24, PART.plastic, ax, ay, zc + 0.2);
    box(0.21, 0.018, 0.25, PART.cover, ax, ay + 0.04, zc + 0.2);
    tube([[ax + 0.08, ay + 0.02, zc + 0.18], [-wide * 0.2, top + 0.005, zc + long * 0.55], [wide * 0.3, top + 0.002, zc + long * 0.5], [wide * 0.52, top - 0.09, zc + long * 0.44]], 0.042, PART.hose);
  }
  // the battery, with its label, posts and leads
  const bx = inner * 0.78, bz = z0 + 0.2, by = top - 0.16;
  box(0.19, 0.17, 0.25, PART.plastic, bx, by, bz);
  box(0.15, 0.005, 0.13, PART.yellow, bx, by + 0.087, bz - 0.01);
  for (const [dz, look] of [[0.09, PART.red], [-0.09, PART.liner]]) {
    rod([bx - 0.05, by + 0.085, bz + dz], [bx - 0.05, by + 0.11, bz + dz], 0.017, look);
    tube([[bx - 0.05, by + 0.105, bz + dz], [bx - 0.12, by + 0.11, bz + dz * 1.3], [wide * 0.3, floor + h * 0.45, zc - long * 0.4]], 0.011, look);
  }
  // fluid bottles: coolant, brake, washer
  rod([-inner * 0.78, top - 0.18, z0 + 0.2], [-inner * 0.78, top - 0.06, z0 + 0.2], 0.075, PART.bottle);
  rod([-inner * 0.78, top - 0.06, z0 + 0.2], [-inner * 0.78, top - 0.035, z0 + 0.2], 0.03, PART.blue);
  rod([inner * 0.42, top - 0.13, z0 + 0.09], [inner * 0.42, top - 0.04, z0 + 0.09], 0.04, PART.bottle);
  rod([inner * 0.42, top - 0.04, z0 + 0.09], [inner * 0.42, top - 0.018, z0 + 0.09], 0.028, PART.plastic);
  rod([inner * 0.72, top - 0.12, z1 - 0.26], [inner * 0.72, top - 0.04, z1 - 0.26], 0.026, PART.bottle);
  rod([inner * 0.72, top - 0.04, z1 - 0.26], [inner * 0.72, top - 0.02, z1 - 0.26], 0.03, PART.blue);
  // the fuse box, the plastic scuttle under the windscreen and the clips
  box(0.17, 0.09, 0.2, PART.plastic, -inner * 0.8, top - 0.12, z0 + 0.42);
  box(0.155, 0.012, 0.185, PART.cover, -inner * 0.8, top - 0.07, z0 + 0.42);
  box(at.outer * 1.96, 0.02, 0.12, PART.plastic, 0, at.top - 0.012, z0 + 0.06);
  for (const s of [-1, 1]) rod([s * at.outer * 0.93, at.shelf + 0.05, z0 + 0.08], [s * at.outer * 0.9, at.shelf + 0.05, z1 - 0.2], 0.032, PART.cast, 0.032, 4);
  // loose wiring and a hose along the bulkhead
  tube([[-inner * 0.9, at.shelf + 0.03, z0 + 0.06], [-0.2, top - 0.12, z0 + 0.04], [0.25, top - 0.15, z0 + 0.05], [inner * 0.9, at.shelf + 0.03, z0 + 0.12]], 0.018, PART.hose);
}

// Everything slung under the floor goes in `soup`. `corners` takes what is only
// met when a wheel comes off: hub, disc, arms and the spring.
export function underbody(soup, corners, { lower, m, zF, zR, L, r, trackX, lite }) {
  const { box, rod, tube } = tools(soup, lite);
  const at = tools(corners, lite);
  const floor = (z) => lower(z)[0][1];
  const inner = (z) => lower(z)[1][0];
  const mid = (zF + zR) / 2;
  const sides = lite ? 6 : 10;

  for (const s of [-1, 1]) {
    // frame rails
    const x = s * inner(mid) * 0.82;
    for (const [a, b] of [[zF - 0.42, mid], [mid, zR + 0.42]]) rod([x, floor(a) - 0.012, a], [x, floor(b) - 0.012, b], 0.034, PART.liner, 0.034, 4);
    for (const zc of [zF, zR]) {
      const hub = s * (trackX - 0.085), in_ = s * inner(zc) * 0.72;
      at.rod([hub - s * 0.05, r, zc], [hub + s * 0.06, r, zc], 0.055, PART.cast);
      at.rod([hub + s * 0.035, r, zc], [hub + s * 0.06, r, zc], r * 0.48, LOOK.steel, r * 0.48, lite ? 12 : 22);
      // a two-legged lower arm and a track rod
      at.rod([in_, floor(zc) - 0.02, zc + 0.19], [hub, r - 0.1, zc], 0.024, PART.tank, 0.024, sides);
      at.rod([in_, floor(zc) - 0.02, zc - 0.19], [hub, r - 0.1, zc], 0.024, PART.tank, 0.024, sides);
      at.rod([in_, r - 0.02, zc - 0.1], [hub, r + 0.02, zc - 0.11], 0.012, PART.alu, 0.012, 5);
      // damper with its coil round it
      const low = [hub - s * 0.09, r - 0.06, zc + 0.05], high = [hub - s * 0.17, r + r * 0.82, zc + 0.02];
      at.rod(low, high, 0.024, PART.tank, 0.024, sides);
      for (let k = 1, turns = lite ? 4 : 6; k <= turns; k++) {
        const t = 0.2 + k * 0.66 / turns;
        at.ring(0.052, 0.011, PART.spring, low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t, low[2] + (high[2] - low[2]) * t, [Math.PI / 2 - 0.12, s * 0.2, 0]);
      }
    }
  }
  // crossmembers, and the axle shafts out to each hub
  for (const z of [zF + 0.2, zF - 0.55, zR + 0.55]) box(inner(z) * 1.7, 0.03, 0.08, PART.liner, 0, floor(z) - 0.008, z);
  for (const zc of [zF, zR]) {
    for (const s of [-1, 1]) {
      rod([s * 0.08, floor(zc), zc], [s * (trackX - 0.1), r, zc], 0.022, PART.pipe, 0.022, sides);
      rod([s * (trackX - 0.19), r - 0.012, zc], [s * (trackX - 0.12), r - 0.002, zc], 0.048, LOOK.rubber, 0.03, sides);
    }
    // anti-roll bar
    tube([[-(trackX - 0.16), r - 0.1, zc - 0.12], [-inner(zc) * 0.5, floor(zc), zc - 0.26], [inner(zc) * 0.5, floor(zc), zc - 0.26], [trackX - 0.16, r - 0.1, zc - 0.12]], 0.013, PART.tank);
  }

  if (m.electric) {
    // the battery pack fills the floor between the axles
    const w = inner(mid) * 1.55, long = zF - zR - 0.9;
    box(w, 0.07, long, PART.tank, 0, floor(mid) - 0.028, mid);
    for (let k = 1; k < 5; k++) box(w * 0.96, 0.008, 0.02, PART.alu, 0, floor(mid) - 0.067, mid - long / 2 + long * k / 5);
    for (const zc of [zF, zR]) rod([-0.17, floor(zc) + 0.03, zc], [0.17, floor(zc) + 0.03, zc], 0.12, PART.alu);
    return;
  }

  // gearbox, propshaft and differential
  rod([0, floor(zF) + 0.015, zF - 0.08], [0, floor(zF) + 0.01, zF - 0.42], 0.13, PART.cast, 0.1);
  rod([0, floor(zF) + 0.01, zF - 0.42], [0, floor(zF) - 0.005, zF - 0.78], 0.09, PART.cast, 0.055);
  rod([0, floor(zF) - 0.005, zF - 0.78], [0, floor(mid), mid], 0.033, PART.pipe, 0.033, sides);
  rod([0, floor(mid), mid], [0, floor(zR), zR + 0.09], 0.033, PART.pipe, 0.033, sides);
  soup.add(new THREE.SphereGeometry(0.11, lite ? 8 : 14, lite ? 6 : 10), PART.cast, [0, floor(zR) + 0.012, zR], [0, 0, 0], [1.15, 0.9, 1]);

  // exhaust: manifold pipe, converter, silencer, tail pipe
  const y = (z) => floor(z) - 0.038;
  const x = -Math.min(0.24, inner(mid) * 0.38);
  const back = -L / 2 + 0.14;
  tube([[x * 0.6, floor(zF - 0.1) + 0.09, zF - 0.1], [x, y(zF - 0.45), zF - 0.45], [x, y(mid), mid], [x, y(zR + 0.35), zR + 0.35], [x * 2.1, floor(zR) + 0.07, zR - 0.02], [x * 2.1, floor(zR) - 0.01, zR - 0.3], [x * 2.1, floor(back) + 0.03, back]], 0.031, PART.rust);
  box(0.15, 0.07, 0.3, PART.pipe, x, y(zF - 0.72), zF - 0.72);
  rod([x, y(mid) - 0.004, mid - 0.04], [x, y(mid) - 0.004, mid - 0.42], 0.062, PART.pipe);
  const up = floor(zR) + (L < 4.1 ? 0.07 : 0.045);        // tucked up into the floor, only its belly showing
  rod([x * 2.2, up, zR - 0.3], [x * 2.2 + 0.001, up, zR - 0.62], L < 4.1 ? 0.075 : 0.09, PART.pipe);
  // fuel tank ahead of the back axle, with its straps and a heat shield
  const tz = zR + 0.4, tw = inner(tz) * 0.8;
  box(tw, 0.11, 0.42, PART.tank, inner(tz) * 0.42, floor(tz) - 0.02, tz);
  for (const d of [-0.11, 0.11]) box(tw + 0.03, 0.008, 0.035, PART.alu, inner(tz) * 0.42, floor(tz) - 0.079, tz + d);
  box(0.2, 0.004, 0.5, PART.alu, x, floor(mid - 0.25) - 0.004, mid - 0.25);
}

// The bits of the cabin that show once the doors are off or the glass is gone.
export function cockpit(soup, { helm, pilotless, seatX, seatZ, wheelAt, floorY, dashZ, dashY, mirrorZ, H, lite }) {
  const { box, rod, ring } = tools(soup, lite), turns = tools(helm, lite);
  if (pilotless) {                                        // nothing to hold: a rest between the seats and that is all
    box(0.3, 0.3, 0.75, LOOK.plastic, 0, floorY + 0.15, seatZ);
    box(0.24, 0.05, 0.5, LOOK.leather, 0, floorY + 0.32, seatZ - 0.05);
    return;
  }
  // the tunnel and console between the front seats, with the gear lever
  const back = seatZ - 0.3, front = dashZ - 0.16;
  box(0.19, 0.19, front - back, LOOK.plastic, 0, floorY + 0.095, (front + back) / 2);
  box(0.17, 0.02, 0.3, LOOK.gloss, 0, floorY + 0.2, seatZ + 0.22);
  rod([0, floorY + 0.19, seatZ + 0.26], [0.01, floorY + 0.33, seatZ + 0.22], 0.012, LOOK.chrome);
  soup.add(new THREE.SphereGeometry(0.032, 8, 6), LOOK.leather, [0.01, floorY + 0.345, seatZ + 0.218]);
  box(0.14, 0.07, 0.26, LOOK.leather, 0, floorY + 0.22, seatZ - 0.16);
  // column, spokes and hub behind the wheel's rim
  const [wx, wy, wz] = wheelAt;
  rod([wx, wy, wz], [wx, dashY - 0.05, dashZ - 0.02], 0.028, LOOK.plastic);
  for (const a of [Math.PI * 0.95, Math.PI * 0.05, -Math.PI / 2]) {
    const x = Math.cos(a) * 0.155, u = Math.sin(a) * 0.155;
    turns.rod([wx, wy, wz], [wx + x, wy + u * Math.cos(0.35), wz - u * Math.sin(0.35)], 0.017, LOOK.leather);
  }
  turns.rod([wx, wy, wz - 0.022], [wx, wy, wz + 0.012], 0.055, LOOK.plastic);
  // dials, vents and the glove box
  for (const d of [-0.075, 0.075]) ring(0.042, 0.006, LOOK.chrome, wx + d, dashY + 0.035, dashZ - 0.215);
  for (const x of [-0.52, -0.1, 0.1, 0.52]) box(0.1, 0.035, 0.012, LOOK.chrome, x * seatX * 2, dashY - 0.035, dashZ - 0.214);
  box(0.34, 0.075, 0.008, LOOK.gloss, -seatX, dashY - 0.11, dashZ - 0.216);
  for (const [dx, w] of [[0.1, 0.06], [-0.03, 0.06], [-0.14, 0.05]]) box(w, 0.1, 0.02, PART.alu, wx + dx, floorY + 0.09, dashZ - 0.06, [-0.6, 0, 0]);
  // the driving mirror
  box(0.2, 0.065, 0.03, LOOK.plastic, 0, H - 0.165, mirrorZ);
  rod([0, H - 0.135, mirrorZ], [0, H - 0.09, mirrorZ + 0.05], 0.008, LOOK.plastic);
}
