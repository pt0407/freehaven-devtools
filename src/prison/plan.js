// The prison maker. A sentence gives it a security level and a number, and out
// comes a prison: how big, which way its buildings stand, who walks where, what
// lies about and which of the ways out it has. The same number always gives the
// same place, so what he learns about it is worth something the next night.
// Every building is laid out in its own frame, u along it and v across it, and
// set down turned or mirrored.
import * as THREE from 'three';

export const F = 3.1;                  // floor to floor
const CW = 2.7, CD = 3.3, WALK = 1.5;  // a cell, and the gallery in front of it
const BLOCK = 0xc9c5b6, LOW = 0x7d8a86, STEEL = 0x8b9197, BARS = 0x6f767c, SLAB = 0x9b9991, DARK = 0x2a2d31;

// what each level of security is made of. `routes` are the ways out it may have,
// `ways` how many of them this one does
export const TIERS = [
  { name: ['Peach Street Lock-up', 'Fifth Precinct Lock-up'], level: 'MINIMUM SECURITY', size: [46, 40], floors: 1, cells: 6, both: false, staff: 3, ring: 'fence', high: 3.4, rooms: ['mess', 'workshop', 'staff'], routes: ['vent', 'fence', 'gate'], ways: 3, dig: 9 },
  { name: ['Fulmont County Jail', 'Harbor County Jail'], level: 'LOW SECURITY', size: [58, 50], floors: 2, cells: 7, both: false, staff: 5, ring: 'fence', high: 3.8, rooms: ['mess', 'laundry', 'workshop', 'staff'], routes: ['vent', 'fence', 'gate', 'van', 'roof'], ways: 3, dig: 14 },
  { name: ['Red Clay State Prison', 'Eastmarsh State Prison'], level: 'MEDIUM SECURITY', size: [74, 62], floors: 2, cells: 9, both: true, staff: 7, ring: 'double', high: 4, towers: 2, rooms: ['mess', 'laundry', 'workshop', 'infirmary', 'staff'], routes: ['vent', 'fence', 'van', 'uniform', 'roof'], ways: 3, dig: 20 },
  { name: ['Stone Ridge Penitentiary', 'Gallows Point Penitentiary'], level: 'HIGH SECURITY', size: [84, 70], floors: 2, cells: 10, both: true, staff: 9, ring: 'wall', high: 6, towers: 4, eyes: 3, rooms: ['mess', 'laundry', 'workshop', 'infirmary', 'security', 'staff'], routes: ['vent', 'van', 'uniform', 'roof'], ways: 2, dig: 28 },
  { name: ['Blackwater Supermax', 'Blackwater Supermax'], level: 'SUPERMAX', size: [92, 76], floors: 2, cells: 11, both: true, staff: 12, ring: 'wall', high: 7, towers: 4, eyes: 5, beams: true, rooms: ['mess', 'laundry', 'workshop', 'infirmary', 'security', 'staff'], routes: ['vent', 'uniform', 'roof'], ways: 2, dig: 40 },
];

// the ways out, in the order they are gone about: what he has to have or do
export const ROUTES = {
  vent: { name: 'The vent in your cell', steps: [['spoon', 'A spoon, from the mess hall'], ['dug', 'Work the vent loose'], ['drain', 'Down the storm drain']] },
  fence: { name: 'Through the wire', steps: [['cutters', 'Bolt cutters, from the workshop'], ['fence', 'Cut the wire by the lamp post']] },
  gate: { name: 'Out of the front gate', steps: [['gate', 'The gate keys, off an officer’s belt'], ['gateway', 'Unlock the front gate']] },
  van: { name: 'The laundry van', steps: [['sack', 'A laundry sack to hide under'], ['ride', 'In the back of the van, 9 to 11 or 3 to 6']] },
  uniform: { name: 'Dressed as an officer', steps: [['card', 'A keycard, off an officer’s belt'], ['uniform', 'A uniform, from the staff lockers'], ['staffgate', 'Out of the staff gate']] },
  roof: { name: 'Over the roof', steps: [['rope', 'Sheets for a rope, from the laundry'], ['hatch', 'Up the ladder at the end of the gallery'], ['over', 'Across the roof, and down the far side']] },
};

const shuffled = (list, r) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// a building's own frame, set down on the plan
class Frame {
  constructor(p, ox, oz, [ux, uz], [vx, vz]) { Object.assign(this, { p, ox, oz, ux, uz, vx, vz, turned: Math.abs(uz) > 0.5 }); }
  at(u, v) { return [this.ox + u * this.ux + v * this.vx, this.oz + u * this.uz + v * this.vz]; }
  yaw(du, dv) { return Math.atan2(du * this.ux + dv * this.vx, du * this.uz + dv * this.vz); }
  box(w, h, d, color, u, y, v, finish) { const [x, z] = this.at(u, v); this.p.box(this.turned ? d : w, h, this.turned ? w : d, color, x, y, z, 0, finish); }
  rod(r, h, color, u, y, v, finish = 'shine', sides = 6) { const [x, z] = this.at(u, v); this.p.rod(r, h, color, x, y, z, finish, sides); }
  model(kind, u, v, du = 0, dv = -1, o) { const [x, z] = this.at(u, v); return this.p.model(kind, x, z, this.yaw(du, dv), o); }
  point(u, v, what) { const [x, z] = this.at(u, v); this.p.point(x, z, what); }
  way(u, v, y = 0) { const [x, z] = this.at(u, v); return this.p.node(x, z, y); }
  zone(list, u0, v0, u1, v1, ...more) { const [a, b] = this.at(u0, v0), [c, d] = this.at(u1, v1); this.p.zone(list, Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d), ...more); }
  ground(u0, v0, u1, v1, kind, y) { const [a, b] = this.at(u0, v0), [c, d] = this.at(u1, v1); this.p.ground(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d), kind, y); }
  guard(path, what) { this.p.guard(path.map(([u, v, y = 0]) => [...this.at(u, v), y]), what); }
  lamp(u, v, y, r, tint) { const [x, z] = this.at(u, v); this.p.lamp(x, z, y, r, tint); }

  // painted blockwork, dark to the elbow and pale above, from `y` up
  wall(u0, v0, u1, v1, h = F, y = 0, thick = 0.2) {
    const [x0, z0] = this.at(u0, v0), [x1, z1] = this.at(u1, v1), { p } = this, len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const put = (hh, color, yy, t) => p.add(new THREE.BoxGeometry(along ? len + t : t, hh, along ? t : len + t), color, (x0 + x1) / 2, yy + hh / 2, (z0 + z1) / 2, 0, 'block');
    const low = Math.min(1.2, h * 0.4);
    put(low, LOW, y, thick + 0.012);
    put(h - low, BLOCK, y + low, thick);
    p.stop(x0, z0, x1, z1, y + h, y);
  }
  // collision and nothing to see
  hold(u0, v0, u1, v1, top, base = 0, thin = false) { p4(this, u0, v0, u1, v1, (a, b, c, d) => this.p.stop(a, b, c, d, top, base, thin)); }
  // upright bars, seen through
  bars(u0, v0, u1, v1, h = F - 0.24, y = 0, { gap = 0.13, color = BARS, stop = true } = {}) {
    p4(this, u0, v0, u1, v1, (x0, z0, x1, z1) => {
      const { p } = this, len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / gap)), along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      for (let i = 0; i <= n; i++) p.rod(0.0125, h, color, x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, 'shine', 5);
      for (const k of [0.06, h * 0.5, h - 0.06]) p.box(along ? len : 0.05, 0.055, along ? 0.05 : len, color, (x0 + x1) / 2, y + k - 0.03, (z0 + z1) / 2, 0, 'shine');
      if (stop) p.stop(x0, z0, x1, z1, y + h, y, true);
    });
  }
  // a handrail with uprights, at the edge of something high
  rail(u0, v0, u1, v1, y) {
    p4(this, u0, v0, u1, v1, (x0, z0, x1, z1) => {
      const { p } = this, len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > Math.abs(z1 - z0), n = Math.max(1, Math.round(len / 1.35));
      for (const k of [0.12, 0.42, 0.74, 1.06]) p.box(along ? len : 0.04, 0.04, along ? 0.04 : len, 0x59666b, (x0 + x1) / 2, y + k, (z0 + z1) / 2, 0, 'shine');
      for (let i = 0; i <= n; i++) p.rod(0.02, 1.08, 0x59666b, x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, 'shine', 6);
      p.stop(x0, z0, x1, z1, y + 1.05, y, true);
    });
  }
  // a bar on the slope, from one height to another
  slope(u0, y0, u1, y1, v, w, h, color) {
    const len = Math.hypot(u1 - u0, y1 - y0), [x, z] = this.at((u0 + u1) / 2, v), g = new THREE.BoxGeometry(len, h, w);
    g.rotateZ(Math.atan2(y1 - y0, u1 - u0));
    this.p.add(g, color, x, (y0 + y1) / 2, z, Math.atan2(-this.uz, this.ux), 'shine');
  }
  // a floor to walk on up there, and a ceiling to whoever is under it
  slab(u0, v0, u1, v1, y, thick = 0.2) {
    this.box(Math.abs(u1 - u0), thick, Math.abs(v1 - v0), SLAB, (u0 + u1) / 2, y - thick, (v0 + v1) / 2);
    this.zone('floors', u0, v0, u1, v1, y);
  }
}
const p4 = (f, u0, v0, u1, v1, run) => { const [a, b] = f.at(u0, v0), [c, d] = f.at(u1, v1); run(a, b, c, d); };

// ---- the parts of it ----

function strip(f, u, v, y, long = true) {
  f.box(long ? 1.25 : 0.16, 0.05, long ? 0.16 : 1.25, 0xdfe2de, u, y, v, 'shine');
  f.box(long ? 1.18 : 0.1, 0.02, long ? 0.1 : 1.18, 0xd9d6c4, u, y - 0.021, v, 'glow');
}

// one cell: `a` across from its left wall, `b` from the back wall to the bars
function cell(f, p, i, far, y, V, his) {
  const at = (a, b) => [i * CW + a, far ? V - b : b], s = far ? -1 : 1, box = (w, h, d, c, a, yy, b, fin) => { const [u, v] = at(a, b); f.box(w, h, d, c, u, y + yy, v, fin); };
  const u0 = i * CW, v = (b) => (far ? V - b : b), r = p.random;
  // the back wall, with a barred slit in it
  const top = F - 0.2;
  p4(f, u0, v(0), u0 + CW, v(0), (a, b, c, d) => p.stop(a, b, c, d, y + top, y));
  const slab = (w, h, a, yy, color) => { const [u, vv] = at(a, 0); const [x, z] = f.at(u, vv); p.add(new THREE.BoxGeometry(f.turned ? 0.24 : w, h, f.turned ? w : 0.24), color, x, y + yy + h / 2, z, 0, 'block'); };
  slab(CW, 1.2, CW / 2, 0, LOW); slab(CW, 0.6, CW / 2, 1.2, BLOCK); slab(CW, top - 2.35, CW / 2, 2.35, BLOCK);
  slab(CW / 2 - 0.42, 0.55, (CW / 2 - 0.42) / 2, 1.8, BLOCK); slab(CW / 2 - 0.42, 0.55, CW - (CW / 2 - 0.42) / 2, 1.8, BLOCK);
  for (let k = 0; k < 5; k++) { const [u, vv] = at(CW / 2 - 0.34 + k * 0.17, 0); f.rod(0.014, 0.55, 0x4c5257, u, y + 1.8, vv, 'shine', 6); }
  // the wall to the next one, then the bars with the door slid back
  if (i) f.wall(u0, v(0.1), u0, v(CD), top, y, 0.16);
  f.bars(u0 + 0.08, v(CD), u0 + CW - 1.12, v(CD), top, y);
  f.bars(u0 + 0.3, v(CD + 0.07), u0 + CW - 1.16, v(CD + 0.07), top - 0.35, y, { stop: false, color: 0x7f868c });
  box(CW, 0.12, 0.16, 0x4f565c, CW / 2, top - 0.3, CD + 0.05, 'shine');
  // two bunks on a frame let into the wall
  for (const [h, tint] of [[0.42, 0x9aa38f], [1.42, 0x8f9aa3]]) {
    box(0.82, 0.05, 2, 0x5d656c, 0.55, h, 1.2, 'shine');
    box(0.76, 0.1, 1.94, tint, 0.55, h + 0.05, 1.2, 'cloth');
    box(0.5, 0.08, 0.32, 0xd9d8cf, 0.55, h + 0.15, 0.42, 'cloth');
    if (r() < 0.7) box(0.74, 0.06, 0.9 + r() * 0.5, p.pick([0x6d7a86, 0x7b6f63, 0x59636b]), 0.55, h + 0.14, 1.65, 'cloth');
  }
  for (const a of [0.18, 0.95]) for (const b of [0.22, 2.18]) { const [u, vv] = at(a, b); f.rod(0.022, 1.75, 0x5d656c, u, y, vv, 'shine', 8); }
  { const [u, vv] = at(0.55, 1.2); if (y < 0.1) { const [x, z] = f.at(u, vv); p.solid(x, z, f.turned ? 2 : 0.82, f.turned ? 0.82 : 2, 0.55); } }
  // the steel pan and basin in one
  box(0.44, 1.02, 0.3, 0xa9afb4, CW - 0.4, 0, 0.3, 'shine');
  box(0.36, 0.03, 0.24, 0x5e6468, CW - 0.4, 1.02, 0.31, 'shine');
  { const [u, vv] = at(CW - 0.4, 0.62); f.rod(0.17, 0.4, 0xa9afb4, u, y, vv, 'shine', 16); f.rod(0.14, 0.012, 0x3a3f43, u, y + 0.4, vv, 'shine', 16); }
  // a shelf to write on, a stool bolted down
  box(0.42, 0.035, 0.7, 0x8b9197, CW - 0.32, 0.76, 1.7, 'shine');
  { const [u, vv] = at(CW - 0.62, 1.7); f.rod(0.03, 0.44, 0x5d656c, u, y, vv, 'shine', 8); f.rod(0.15, 0.03, 0x8b9197, u, y + 0.44, vv, 'shine', 16); }
  if (r() < 0.6) box(0.17, 0.05, 0.24, p.pick([0x7a2f2a, 0x2f4a6a, 0x3d5a3f]), CW - 0.3, 0.8, 1.55);
  if (r() < 0.5) box(0.09, 0.1, 0.09, 0xd8d4c8, CW - 0.28, 0.8, 1.9);
  for (let k = Math.floor(r() * 4); k > 0; k--) { const [u] = at(0.13, 0); f.box(0.012, 0.28 + r() * 0.2, 0.2 + r() * 0.16, p.pick([0xd9cfb8, 0xb9c4c9, 0xc9a28a, 0x9fae97]), u - 0.02, y + 1.9 + r() * 0.35, v(0.7 + r() * 1.8)); }
  strip(f, ...at(CW / 2, 1.9), y + top - 0.04, false);
  if (his) {
    f.point(...at(1.35, 1.35), { label: 'Sleep the day away', do: 'sleep', y });
    f.p.home = { at: f.at(...at(1.45, 2.1)), yaw: f.yaw(0, s), y };
  }
  return at;
}

// a cell house: cells down one side or both, a gallery and stairs if it has two floors
function cellhouse(p, f, T, his) {
  const L = T.cells * CW, V = T.both ? CD * 2 + 7.4 : CD + 6.2, two = T.floors > 1, H = two ? F * 2 + 0.1 : F + 0.5;
  f.ground(0, 0, L, V, 'slab', 0.006);
  f.zone('lids', 0, 0, L, V, H, two ? 0 : 0);
  f.zone('roofs', 0, 0, L, V);
  f.zone('open_to', 0, 0, L, V);
  const mine = Math.floor(T.cells * (0.25 + p.random() * 0.5)), up = two && !his.vent && p.random() < 0.6 ? 1 : 0;
  for (let y = 0; y < T.floors; y++) for (const far of T.both ? [0, 1] : [0]) for (let i = 0; i < T.cells; i++) cell(f, p, i, far, y * F, V, y === up && !far && i === mine);
  // the ends, a door in the first of them; and the long side with no cells
  const mid = T.both ? V / 2 : CD + 3.1, door = 1.05;
  f.wall(0, 0, 0, mid - door, H); f.wall(0, mid + door, 0, V, H);
  f.wall(0, mid - door, 0, mid + door, H - 2.35, 2.35);
  f.wall(L, 0, L, V, H);
  if (!T.both) f.wall(0, V, L, V, H);
  else if (two) { f.wall(0, 0, L, 0, 0.3, F * 2 - 0.2); f.wall(0, V, L, V, 0.3, F * 2 - 0.2); }
  // the steel frame of the door, standing open
  for (const s of [-1, 1]) f.box(0.26, 2.35, 0.07, 0x4b545c, 0, 0, mid + s * (door - 0.02), 'shine');
  f.box(0.98, 2.25, 0.06, 0x596a72, 0.62, 0, mid + door + 0.05, 'shine');
  // the roof, open to the sky down the middle behind steel bars
  const gap = two ? 1.1 : 0, roof = (a, b) => { f.box(L + 0.5, 0.24, b - a, 0x8d8b84, L / 2, H, (a + b) / 2); f.zone('floors', -0.25, a, L + 0.25, b, H + 0.24); };
  if (gap) {
    roof(-0.25, mid - gap); roof(mid + gap, V + 0.25);
    for (let u = 1.2; u < L; u += 1.35) f.box(0.09, 0.2, gap * 2 + 0.1, 0x4e565c, u, H, mid, 'shine');
    f.box(L, 0.05, 0.07, 0x4e565c, L / 2, H + 0.2, mid, 'shine');
    for (const s of [-1, 1]) f.box(L, 0.42, 0.14, 0xa9a69c, L / 2, H + 0.1, mid + s * gap, 'matte');
    f.zone('floors', 0, mid - gap, L, mid + gap, H + 0.24);
  } else roof(-0.25, V + 0.25);
  for (let u = 2.2; u < L - 1; u += 4.4) for (const v of T.both ? [mid - 2, mid + 2] : [mid]) strip(f, u, v, H - 0.05);
  for (let u = 4; u < L; u += 9) f.lamp(u, mid, two ? 4.6 : 2.8, 11, 0xe9edf2);
  // the floor of the hall: tables bolted down, a set on the wall, the desk
  const foot = L - (two ? 6.4 : 1.5);
  for (let u = 4.6; u < foot - 1.4; u += 4.2) f.model('foodtable', u, mid + (T.both ? 0 : 0.5), 0, -1, { same: 'hall', solid: true });
  f.model('payphone', 0.45, mid - door - 1, 1, 0, { solid: false });
  f.point(0.95, mid - door - 1, { label: (run) => run.bailWords(), do: 'bail' });
  f.box(0.09, 0.62, 1.06, 0x15171a, 0.17, 2.5, mid - door - 1.1, 'shine');
  // paint on the floor: the line nobody crosses, and the number of each cell
  for (const v of T.both ? [CD + 1.72, V - CD - 1.72] : [CD + 1.72]) f.box(L - 3, 0.004, 0.09, 0xc9a227, L / 2 - 0.4, 0.007, v);
  for (let y = 0; y < T.floors; y++) for (const far of T.both ? [0, 1] : [0]) for (let i = 0; i < T.cells; i++) {
    const [x, z] = f.at(i * CW + CW - 0.6, far ? V - CD - 0.02 : CD + 0.02);
    p.signs.push({ x: x + Math.sin(f.yaw(0, far ? -1 : 1)) * 0.13, y: y * F + F - 0.34, z: z + Math.cos(f.yaw(0, far ? -1 : 1)) * 0.13, yaw: f.yaw(0, far ? -1 : 1), w: 0.42, h: 0.2, style: 'plate', lines: [`${'AB'[far]}${y + 1}${String(i + 1).padStart(2, '0')}`] });
  }
  const g1 = CD + WALK, g2 = V - CD - WALK;
  if (two) {
    f.slab(0, 0, L, g1, F); f.rail(0.1, g1, T.both ? L - 1.6 : L - 1.7, g1, F);
    if (T.both) { f.slab(0, g2, L, V, F); f.rail(0.1, g2, L - 1.6, g2, F); f.slab(L - 1.6, g1, L, g2, F); } else f.slab(L - 1.6, g1, L, mid + 0.75, F);
    const end = T.both ? g2 : mid + 0.75;
    // one flight up the middle to the bridge at the end
    const w = 0.68, n = 17, run = 4.7, u0 = L - 1.6 - run;
    for (let k = 0; k < n; k++) f.box(run / n + 0.03, 0.045, w * 2, 0x6a7278, u0 + run * (k + 0.5) / n, F * (k + 1) / n - 0.045, mid, 'shine');
    for (const s of [-1, 1]) {
      f.slope(u0, 0.02, u0 + run, F - 0.1, mid + s * (w + 0.03), 0.05, 0.24, 0x4c555b);
      for (let k = 0; k <= 6; k++) f.rod(0.018, 1, 0x59666b, u0 + run * k / 6, F * k / 6, mid + s * (w + 0.03), 'shine', 6);
      for (const q of [0.5, 0.98]) f.slope(u0, q, u0 + run, F + q, mid + s * (w + 0.03), 0.042, 0.045, 0x59666b);
      for (let k = 0; k < 6; k++) f.hold(u0 + run * k / 6, mid + s * (w + 0.06), u0 + run * (k + 1) / 6, mid + s * (w + 0.06), F * (k + 1) / 6 + 0.9, 0, true);
    }
    f.hold(u0 + run, mid - w, u0 + run, mid + w, F - 0.3, 0, true);
    f.rail(L - 1.6, g1, L - 1.6, mid - w - 0.05, F);
    if (end > mid + w + 0.2) f.rail(L - 1.6, mid + w + 0.05, L - 1.6, end, F);
    if (!T.both) f.rail(L - 1.6, end, L, end, F);
    { const [x, z] = f.at(u0, mid), [dx, dz] = [f.ux, f.uz]; p.ramps.push({ x: p.cx + x, z: p.cz + z, fx: dx, fz: dz, length: run + 0.12, width: w * 2 + 0.1, rise: F * (run + 0.12) / run, base: 0 }); }
    f.way(u0 - 0.7, mid); f.way(u0 + run / 2, mid, F / 2); f.way(L - 0.8, mid, F);
    f.way(L - 0.8, CD + 0.8, F); f.way(0.9, CD + 0.8, F); f.way(L / 2, CD + 0.8, F);
    if (T.both) { f.way(L - 0.8, V - CD - 0.8, F); f.way(0.9, V - CD - 0.8, F); f.way(L / 2, V - CD - 0.8, F); }
    f.guard([[1.4, CD + 0.8, F], [L - 0.8, CD + 0.8, F], ...(T.both ? [[L - 0.8, V - CD - 0.8, F], [1.4, V - CD - 0.8, F], [L - 0.8, V - CD - 0.8, F]] : [])], { kind: 'officer', y: F });
  }
  // ground floor: along both rows
  const rows = T.both ? [CD + 1.1, V - CD - 1.1] : [CD + 1.1, V - 1];
  for (const v of rows) { f.way(1.3, v); f.way(L / 2, v); f.way(foot - 0.9, v); f.way(L - 1, v); }
  for (const u of [-1.8, 1.2]) f.way(u, mid);
  for (let i = 0; i < T.cells; i++) for (const far of T.both ? [0, 1] : [0]) for (let y = 0; y < T.floors; y++) f.way(i * CW + CW - 0.6, far ? V - CD + 0.7 : CD - 0.7, y * F);
  f.guard([[1.3, rows[0]], [foot - 0.9, rows[0]], [foot - 0.9, rows[1]], [1.3, rows[1]]], { kind: 'officer', carries: true });
  // the others who live here
  for (let k = 0; k < Math.round(T.cells * T.floors * (T.both ? 1.1 : 0.7)); k++) {
    const i = Math.floor(p.random() * T.cells), far = T.both && p.random() < 0.5, y = Math.floor(p.random() * T.floors);
    if (i === mine && !far && y === up) continue;
    p.inmate(...f.at(i * CW + 1.5, far ? V - 1.9 : 1.9), p.random() * 6.28, y * F);
  }
  p.inmate(...f.at(4.6, mid + 1.35), f.yaw(0, -1), 0, 'talk'); p.inmate(...f.at(8, rows[0] + 0.3), f.yaw(1, 0.4));
  p.mark(...f.at(L / 2, V / 2), f.turned ? V : L, f.turned ? L : V, 'CELL HOUSE', 'room');
  return { L, V, H, mid, mine, up, two, foot, g1 };
}

// the long low building with everything else in it: one room after another off the yard
const WIDE = { mess: 11, laundry: 8.4, workshop: 8.4, infirmary: 7.6, staff: 7, security: 5.6 };
function service(p, f, T, rooms, has) {
  const D = 8.4, H = 3.4; let u = 0; const made = {};
  for (const [k, kind] of rooms.entries()) {
    const w = WIDE[kind], a = u, b = u + w, door = a + 1.5, shut = (kind === 'staff' || kind === 'security'), out = shut || kind === 'workshop';
    made[kind] = { a, b, door };
    f.ground(a, 0, b, D, kind === 'mess' || kind === 'infirmary' ? 'lino' : 'slab', 0.006);
    // the wall to the yard: door, and a barred window
    f.wall(a, 0, door - 0.55, 0, H); f.wall(door + 0.55, 0, a + 3.4, 0, H); f.wall(door - 0.55, 0, door + 0.55, 0, H - 2.2, 2.2);
    f.wall(a + 3.4, 0, b - 0.8, 0, 1.1); f.wall(a + 3.4, 0, b - 0.8, 0, H - 2.3, 2.3); f.wall(b - 0.8, 0, b, 0, H);
    f.bars(a + 3.4, 0, b - 0.8, 0, 1.2, 1.1);
    for (const s of [-1, 1]) f.box(0.07, 2.2, 0.26, 0x4b545c, door + s * 0.55, 0, 0, 'shine');
    if (kind === 'staff' && T.floors > 1) {
      const [x0, z0] = f.at(door - 0.52, 0), [x1, z1] = f.at(door + 0.52, 0);
      p.lock('staffroom', x0, z0, x1, z1, { h: 2.18, color: 0x40566a });
      f.point(door, -0.75, { do: 'open', door: 'staffroom', need: 'card', time: 1.5, clip: 'work_mid', opens: 'card', label: (run) => (run.have.card ? 'Swipe the keycard' : 'Staff only: it wants a keycard') });
      f.point(door, 0.8, { do: 'open', door: 'staffroom', time: 0.8, clip: 'work_mid', label: 'Open it from the inside' });
    } else f.box(0.95, 2.12, 0.06, 0x5d7079, door + 1.05, 0, -0.16, 'shine');
    if (k) f.wall(a, 0, a, D, H, 0, 0.16);
    f.wall(a, D, b, D, H);
    const [sx, sz] = f.at(door, -0.13);
    p.signs.push({ x: sx, z: sz, y: 2.5, yaw: f.yaw(0, -1), w: 1.5, h: 0.3, style: 'plate', lines: [{ mess: 'MESS HALL', laundry: 'LAUNDRY', workshop: 'WORKSHOP', infirmary: 'INFIRMARY', staff: 'STAFF ONLY', security: 'CONTROL ROOM' }[kind]] });
    strip(f, (a + b) / 2 - 1.5, 3, H - 0.05); strip(f, (a + b) / 2 + 1.5, 3, H - 0.05); strip(f, (a + b) / 2, 6, H - 0.05);
    f.lamp((a + b) / 2, 4, 2.9, 8, 0xe9edf2);
    f.way(door, -1); f.way(door, 1.1); f.way((a + b) / 2, 1.1);
    f.zone(out ? 'restricted' : 'open_to', a, 0, b, D);
    ROOM[kind](p, f, a, b, D, has, T);
    p.mark(...f.at((a + b) / 2, D / 2), f.turned ? D : w, f.turned ? w : D, { mess: 'MESS', laundry: 'LAUNDRY', workshop: 'WORKSHOP', infirmary: 'INFIRMARY', staff: 'STAFF', security: 'CONTROL' }[kind], 'room');
    u = b;
  }
  f.wall(0, 0, 0, D, H); f.wall(u, 0, u, D, H);
  f.box(u + 0.6, 0.24, D + 0.6, 0x8d8b84, u / 2, H, D / 2);
  f.zone('floors', -0.3, -0.3, u + 0.3, D + 0.3, H + 0.24);
  f.zone('lids', 0, 0, u, D, H, 0); f.zone('roofs', 0, 0, u, D);
  for (let k = 0; k < 4; k++) f.model('roofvent', 3 + k * (u - 5) / 3, 4.5, 0, -1, { y: H + 0.24, solid: false });
  return { made, length: u, D, H };
}

const ROOM = {
  mess(p, f, a, b, D, has) {
    for (const u of [a + 3.4, a + 7.4]) for (const v of [2.4, 4.4]) f.model('foodtable', u, v, 0, -1, { same: 'mess' });
    f.box(b - a - 2.2, 0.92, 0.7, 0xb5babd, (a + b) / 2 + 0.6, 0, 6.3, 'shine'); f.hold(a + 1.7, 5.95, b - 0.5, 5.95, 0.95); f.hold(a + 1.7, 5.95, a + 1.7, 6.65, 0.95);
    for (let k = 0; k < 5; k++) { f.box(0.6, 0.07, 0.42, 0x8f9498, a + 3 + k * 1.3, 0.92, 6.3, 'shine'); f.box(0.52, 0.02, 0.34, p.pick([0xa9772f, 0xc9b06a, 0x6f7f3a, 0xb8b09a, 0x8a3d26]), a + 3 + k * 1.3, 0.985, 6.3); }
    f.model('stove', a + 3.2, D - 0.5, 0, -1); f.model('hood', a + 3.2, D - 0.5, 0, -1, { solid: false }); f.model('fridge', a + 5, D - 0.5, 0, -1); f.model('fridge', a + 6, D - 0.5, 0, -1);
    // trays, and the tub of cutlery
    for (let k = 0; k < 6; k++) f.box(0.42, 0.018, 0.32, 0x8d6f4c, a + 2.2, 0.93 + k * 0.02, 6.28);
    const [x, z] = f.at(a + 2.25, 5.98);
    const spoons = p.thing('spoon', x - 0.06, 0.965, z - 0.02, 0, [1, 2, 3, 4].map((k) => ['spoon', k * 0.034, 0, 0, k * 0.09]));
    if (has.vent) f.point(a + 2.25, 5.45, { label: 'Slip a spoon up your sleeve', do: 'take', key: 'spoon', piece: spoons, time: 1.2, clip: 'work_mid' });
    p.inmate(...f.at(a + 7.4, 3.2), f.yaw(0, 1), 0, 'talk');
  },
  laundry(p, f, a, b, D, has) {
    for (let k = 0; k < 4; k++) f.model(k < 2 ? 'washer' : 'dryerbank', a + 1.4 + k * 1.75, D - 0.5, 0, -1, { same: k < 2 ? 'w' : 'd' });
    f.model('laundrycart', a + 5.8, 3.4, 1, 0.2); f.model('laundrycart', a + 3.9, 5, 0.3, 1);
    f.box(3, 0.05, 1, 0xb5babd, a + 3.6, 0.86, 2.6, 'shine'); f.hold(a + 2.1, 2.6, a + 5.1, 2.6, 0.9);
    for (const u of [a + 2.3, a + 4.9]) f.box(0.06, 0.86, 0.8, 0x6a7278, u, 0, 2.6, 'shine');
    for (let k = 0; k < 4; k++) f.box(0.42, 0.07 + p.random() * 0.12, 0.34, p.pick([0xe07a2c, 0xdedbd0, 0xd8692a]), a + 2.6 + k * 0.62, 0.91, 2.6, 'cloth');
    f.point(a + 3.6, 1.75, { label: 'Work a laundry shift', do: 'laundry', time: 8, clip: 'work_table' });
    const [x, z] = f.at(b - 1, 5.9);
    if (has.van) { const s = p.thing('laundrysack', x, 0, z, 0.3, [['laundrysack', 0.52, 0, 0.12, 2.1]]); f.point(b - 1, 5.2, { label: 'Take a laundry sack', do: 'take', key: 'sack', piece: s, time: 2, clip: 'work_low' }); }
    if (has.roof) { const [sx, sz] = f.at(b - 0.5, 2.2), s = p.thing('sheetrope', sx, 0.9, sz, 0.4); f.box(0.6, 0.9, 0.5, 0x7d858b, b - 0.5, 0, 2.2, 'shine'); f.point(b - 1.2, 2.2, { label: 'Knot sheets into a rope', do: 'take', key: 'rope', piece: s, time: 7, clip: 'work_table', sly: true }); }
  },
  workshop(p, f, a, b, D, has) {
    for (const u of [a + 3.2, a + 6.2]) {
      f.box(2.1, 0.07, 0.9, 0x7a5636, u, 0.84, 4.2, 'wood'); f.hold(u - 1.05, 4.2, u + 1.05, 4.2, 0.9);
      for (const s of [-0.95, 0.95]) for (const q of [-0.36, 0.36]) f.box(0.08, 0.84, 0.08, 0x5b626a, u + s, 0, 4.2 + q, 'shine');
      f.box(0.2, 0.16, 0.26, 0x2f5a78, u + 0.7, 0.91, 4.1, 'shine');
    }
    // the board of tools, each with its outline
    f.box(3.6, 1.1, 0.04, 0xb09a72, a + 4.4, 1.2, D - 0.13);
    for (let k = 0; k < 12; k++) f.box(0.05 + p.random() * 0.05, 0.22 + p.random() * 0.26, 0.03, p.pick([0x8f959b, 0x40444a, 0xa03a2c, 0x2f4a6a]), a + 2.8 + k * 0.29, 1.4 + p.random() * 0.3, D - 0.17, 'shine');
    f.model('drums', a + 1.2, D - 1, 0, -1); f.model('pallets', b - 1.2, D - 1.1, 0, -1);
    const [x, z] = f.at(a + 6, 4.1);
    if (has.fence) { const s = p.thing('cutters', x, 0.92, z, 0.5); f.point(a + 6, 3.4, { label: 'Take the bolt cutters', do: 'take', key: 'cutters', piece: s, time: 2, clip: 'work_mid' }); }
    f.guard([[a + 1.6, 1.4], [b - 1, 1.4], [b - 1, 2.6]], { kind: 'officer', slow: true });
  },
  infirmary(p, f, a, b, D) {
    for (const v of [2.6, 5]) { f.model('hospitalbed', b - 1.3, v, -1, 0, { same: 'i' }); f.model('ivstand', b - 0.5, v + 0.9, -1, 0, { solid: false }); f.model('privacyscreen', b - 2.9, v + 1.1, 0, -1, { solid: false }); }
    f.model('medtrolley', a + 1.2, 5.5, 1, 0); f.model('basin', a + 0.5, 3.4, 1, 0); f.model('filing', a + 0.6, D - 0.6, 0, -1);
    f.point(a + 1.9, 5.5, { label: 'Get patched up', do: 'heal', time: 5, clip: 'waiting' });
  },
  staff(p, f, a, b, D, has) {
    for (let k = 0; k < 3; k++) f.model('lockers', a + 1.4 + k * 1.7, D - 0.4, 0, -1, { same: 's' });
    f.model('roundtable', a + 4.2, 3.4, 0, -1); f.model('watercooler', b - 0.5, 1.6, -1, 0); f.model('sofa', b - 0.7, 4.2, -1, 0);
    const [x, z] = f.at(a + 2.6, D - 1.1);
    if (has.uniform) { const s = p.thing('uniform', x, 0.46, z, 0.1); f.box(1.6, 0.46, 0.4, 0x8a6a44, a + 2.6, 0, D - 1.1, 'wood'); f.point(a + 2.6, D - 1.9, { label: 'Put on an officer’s uniform', do: 'uniform', piece: s, time: 5, clip: 'work_mid' }); }
  },
  security(p, f, a, b, D, has, T) {
    f.model('desk', a + 3.2, D - 1.4, 0, -1); f.model('officechair', a + 3.2, D - 2.4, 0, 1, { solid: false }); f.model('serverrack', b - 0.6, D - 0.6, 0, -1);
    for (let k = 0; k < 6; k++) { const u = a + 1.9 + (k % 3) * 0.92, y = 1.35 + Math.floor(k / 3) * 0.58; f.box(0.86, 0.52, 0.06, 0x17191c, u, y, D - 0.16, 'shine'); f.box(0.8, 0.45, 0.01, p.pick([0x3b4b52, 0x33424a, 0x46565a]), u, y + 0.035, D - 0.2, 'glow'); }
    if (T.eyes) f.point(a + 2.2, D - 2, { label: 'Shut the cameras down', do: 'cameras', time: 4, clip: 'work_table' });
  },
};

// one ring of wire or wall round everything, with a gate in the front of it
function ring(p, W, D, off, kind, h, open, cut = null) {
  const x0 = -W / 2 - off, x1 = W / 2 + off, z0 = -off, z1 = D + off;
  const side = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, wire = kind !== 'wall';
    const bit = (s0, s1) => {
      const q = [ax + dx * s0, az + dz * s0, ax + dx * s1, az + dz * s1];
      if (wire) p.fence(...q, h); else {
        p.add(new THREE.BoxGeometry(Math.abs(q[2] - q[0]) + 0.5, h, Math.abs(q[3] - q[1]) + 0.5), 0xb3aea2, (q[0] + q[2]) / 2, h / 2, (q[1] + q[3]) / 2, 0, 'block');
        p.box(Math.abs(q[2] - q[0]) + 0.7, 0.16, Math.abs(q[3] - q[1]) + 0.7, 0x9c978b, (q[0] + q[2]) / 2, h, (q[1] + q[3]) / 2);
        p.stop(...q, h + 2, 0);
      }
      coil(p, ...q, h + (wire ? 0.42 : 0.4));
    };
    // the gap for a gate or a cut
    const holes = [];
    if (az === z0 && bz === z0) for (const o of open) { const s = (o.x - ax) * dx; holes.push([s - o.w / 2, s + o.w / 2]); }
    if (cut && Math.abs((cut[0] - ax) * dz - (cut[1] - az) * dx) < 0.1) { const s = (cut[0] - ax) * dx + (cut[1] - az) * dz; if (s > 1 && s < len - 1) holes.push([s - 0.75, s + 0.75]); }
    let s = 0;
    for (const [a, b] of holes.sort((q, w) => q[0] - w[0])) { bit(s, a); s = b; }
    bit(s, len);
  };
  side(x0, z0, x1, z0); side(x1, z0, x1, z1); side(x1, z1, x0, z1); side(x0, z1, x0, z0);
}

// a roll of razor wire along the top
const HOOP = new THREE.TorusGeometry(0.3, 0.011, 3, 11);
function coil(p, x0, z0, x1, z1, y) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.36), yaw = Math.atan2(-(z1 - z0), x1 - x0) + Math.PI / 2;
  for (let i = 0; i < n; i++) { const g = HOOP.clone(); g.rotateY(0.42 * (i % 2 ? 1 : -1)); p.add(g, 0xb4bac0, x0 + (x1 - x0) * (i + 0.5) / n, y, z0 + (z1 - z0) * (i + 0.5) / n, yaw, 'shine'); }
}

function tower(p, x, z, h) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(0.22, h, 0.22, 0x8d9094, x + sx, 0, z + sz, 0, 'shine');
  for (let y = 1.6; y < h - 0.5; y += 2.1) for (const s of [-1, 1]) { p.box(2.1, 0.08, 0.08, 0x7d8185, x, y, z + s, 0, 'shine'); p.box(0.08, 0.08, 2.1, 0x7d8185, x + s, y, z, 0, 'shine'); }
  p.box(3.4, 0.2, 3.4, 0x8d8b84, x, h, z); p.box(2.5, 1.05, 2.5, 0x9da19d, x, h + 0.2, z);
  for (const sx of [-1.2, 1.2]) for (const sz of [-1.2, 1.2]) p.box(0.1, 1.1, 0.1, 0x5a6167, x + sx, h + 1.25, z + sz, 0, 'shine');
  p.box(2.36, 0.95, 2.36, 0x31434b, x, h + 1.32, z, 0, 'shine');
  p.box(3.3, 0.16, 3.3, 0x4d5459, x, h + 2.35, z); p.solid(x, z, 2.3, 2.3, h);
}

// ---- the whole of it ----

export function prison(tier, seed, { south = true } = {}) {
  const T = TIERS[tier], [W, D] = T.size;
  return { size: [W, D], open: true, seed, prison: T, build(p) {
    const r = p.random, flip = r() < 0.5 ? -1 : 1;
    for (const k of ['floors', 'lids', 'ramps', 'uppers']) p[k] = [];
    p.lists.block = [];
    p.stop = (x0, z0, x1, z1, top, base = 0, thin = false) => p.uppers.push([p.cx + x0, p.cz + z0, p.cx + x1, p.cz + z1, top, base, thin]);
    p.node = (x, z, y = 0) => { p.nodes.push({ x: p.cx + x, z: p.cz + z, y }); return p.nodes.length - 1; };
    p.zone = (list, x0, z0, x1, z1, ...more) => p[list].push([p.cx + x0, p.cz + z0, p.cx + x1, p.cz + z1, ...more]);
    p.inmate = (x, z, yaw, y = 0, role = null) => {
      p.crowd.push({ x: p.cx + x, z: p.cz + z, y, yaw, clips: [p.pick(['waiting', 'look_around', 'phone', 'waiting']), 'waiting', 'look_around'].filter((c) => c !== 'phone'), tint: 'inmate' });
      if (role === 'talk') p.point(x, z, { label: 'Ask how a man gets out of here', do: 'talk', y });
    };
    p.lamp = (x, z, y, rr, tint) => p.pools.push([x, z, rr, tint, y]);

    // which ways out there are
    const has = {}, ways = shuffled(T.routes, r).slice(0, T.ways);
    for (const k of ways) has[k] = true;
    p.ways = ways;

    // the land about it: grass, the road in, pines
    p.ground(-260, -220, 260, D + 260, 'grass', -0.02);
    p.ground(-4, -90, 4, 0, 'tarmac', 0.002); p.ground(-200, -98, 200, -88, 'tarmac', 0.003);
    p.ground(-W / 2, 0, W / 2, D, 'yard', 0.001);
    for (const sx of [-1, 1]) p.box(0.12, 0.012, 88, 0xc9c4b4, sx * 3.7, 0, -45);
    for (let k = 0; k < 44; k++) {
      const a = k / 44 * 6.283 + r() * 0.2, d = 1 + r() * r() * 1.2, x = Math.cos(a) * (W / 2 + 34) * d, z = D / 2 + Math.sin(a) * (D / 2 + 36) * d;
      if (Math.abs(x) < 14 && z < 0) continue;
      p.model(south ? 'tallpine' : 'magnolia', x, z, r() * 6.28, { solid: false, same: k % 3, k: 0.85 + r() * 0.4 });
    }

    // the cell house against one side, the long building against another
    const L = T.cells * CW, V = T.both ? CD * 2 + 7.4 : CD + 6.2, form = Math.floor(r() * 3), edge = 3.2;
    const rooms = shuffled(T.rooms, r), long = rooms.reduce((s, k) => s + WIDE[k], 0), SD = 8.4;
    let house, block;
    if (form === 0) {          // along the back; the other down the side
      house = new Frame(p, -flip * (W / 2 - edge - 5), D - edge, [flip, 0], [0, -1]);
      block = long < D - V - 9 ? new Frame(p, flip * (W / 2 - edge - SD), 4.5, [0, 1], [flip, 0]) : new Frame(p, -flip * (W / 2 - edge), 4.2 + SD, [flip, 0], [0, -1]);
    } else if (form === 1) {   // down the side; the other along the back
      house = new Frame(p, -flip * (W / 2 - edge), D - edge - L - 0.2, [0, 1], [flip, 0]);
      block = new Frame(p, flip * (W / 2 - edge), D - edge - SD, [-flip, 0], [0, 1]);
    } else {                   // the two facing each other over the yard
      house = new Frame(p, -flip * (W / 2 - edge), D - edge - L - 0.2, [0, 1], [flip, 0]);
      block = new Frame(p, flip * (W / 2 - edge - SD), D - edge - long, [0, 1], [flip, 0]);
    }
    p.house = house; p.block = block;
    const H = cellhouse(p, house, T, { vent: has.vent }), S = service(p, block, T, rooms, has);

    // ---- the ways out ----
    if (has.vent) {
      // the grille at the back of his cell, the pipe space behind it, the drain at the end
      const u = (H.mine) * CW + CW / 2 - 0.1, y = 0;
      const [gx, gz] = house.at(u, 0.14), grille = p.piece(() => { for (let k = 0; k < 7; k++) p.box(house.turned ? 0.03 : 0.56, 0.03, house.turned ? 0.56 : 0.03, 0x7d858b, gx, 0.16 + k * 0.075, gz, 0, 'shine'); });
      house.box(0.62, 0.6, 0.03, 0x0c0d0e, u, 0.1, 0.125);
      for (const s of [-1, 1]) house.box(0.05, 0.68, 0.05, 0x656c72, u + s * 0.32, 0.06, 0.15, 'shine');
      house.point(u, 0.75, { do: 'dig', piece: grille, time: 6, clip: 'crouch', y, need: 'spoon', all: T.dig, sly: true, label: (run) => run.digging() });
      house.point(u, 0.72, { do: 'through', to: [...house.at(u, -0.75), 0], time: 1.6, clip: 'crouch', y, when: (run) => run.have.dug, sly: true, label: 'Crawl into the pipe space' });
      house.point(u, -0.75, { do: 'through', to: [...house.at(u, 0.85), 0], time: 1.6, clip: 'crouch', y, label: 'Crawl back to your cell' });
      const e0 = -1.45;
      house.wall(-0.1, e0, H.L + 0.1, e0, 2.6); house.wall(-0.1, e0, -0.1, 0, 2.6); house.wall(H.L + 0.1, e0, H.L + 0.1, 0, 2.6);
      house.box(H.L + 0.3, 0.12, 1.6, 0x7f7d76, H.L / 2, 2.6, e0 / 2); house.zone('lids', 0, e0, H.L, 0, 2.6, 0); house.zone('roofs', 0, e0, H.L, 0); house.ground(0, e0, H.L, 0, 'slab', 0.007);
      for (const [k, [yy, rr, c]] of [[2.25, 0.09, 0x8a8f94], [1.95, 0.05, 0xa8703c], [2.4, 0.04, 0x9b4a34], [1.7, 0.035, 0x7a8288]].entries()) { const [x, z] = house.at(H.L / 2, e0 + 0.18 + k * 0.05), g = new THREE.CylinderGeometry(rr, rr, H.L, 10); g.rotateZ(Math.PI / 2); if (house.turned) g.rotateY(Math.PI / 2); p.add(g, c, x, yy, z, 0, 'shine'); }
      house.lamp(H.L * 0.5, -0.7, 2.2, 7, 0xffb35a);
      const away = H.mine > T.cells / 2 ? 0.9 : H.L - 0.9;
      house.rod(0.42, 0.02, 0x3a3e42, away, 0.008, -0.72, 'shine', 24); house.rod(0.46, 0.012, 0x6b7076, away, 0.007, -0.72, 'shine', 24);
      house.point(away, -0.75, { do: 'escape', way: 'drain', time: 3, clip: 'work_low', label: 'Climb down into the storm drain', from: 'You crawled out of a storm drain' });
      house.way(away, -0.72); house.way(H.L / 2, -0.72);
      if (tier > 2) house.guard([[1, -0.72], [H.L - 1, -0.72]], { kind: 'officer', slow: true, range: 8 });
    }
    if (has.roof) {
      // the caged ladder at the end of the gallery, over the roof, down the far side
      const u = H.L - 0.32, v = H.two ? CD + 0.85 : H.V - 1, y = H.two ? F : 0, top = H.H + 0.24;
      for (const s of [-0.2, 0.2]) house.box(0.05, top - y + 0.6, 0.05, 0xb39b3c, u, y, v + s, 'shine');
      for (let q = y + 0.3; q < top; q += 0.3) house.box(0.03, 0.03, 0.4, 0xb39b3c, u, q, v, 'shine');
      house.box(1, 0.05, 1, 0x596a72, u - 0.35, H.H - 0.06, v, 'shine');
      house.point(u - 0.55, v, { do: 'climb', to: [...house.at(u - 1.1, v), top], y, need: 'rope', time: 4, clip: 'work_high', sly: true, label: (run) => (run.have.rope ? 'Up the ladder and out of the hatch' : 'The roof hatch: no way down the far side without a rope') });
      house.box(0.95, 0.35, 0.95, 0x6a747b, u - 0.3, top, v, 'shine');
      // the corner nearest the wire
      const spots = [[1, 0.6], [H.L - 1, 0.6], [1, H.V - 0.6], [H.L - 1, H.V - 0.6]].map((s) => [s, house.at(...s)]).map(([s, [x, z]]) => [Math.min(W / 2 - Math.abs(x), D - z), s]).sort((q, w) => q[0] - w[0]);
      const [cu, cv] = spots[0][1];
      house.box(0.5, 0.5, 0.5, 0x7d858b, cu, top, cv, 'shine');
      house.point(cu + (cu < 2 ? 0.8 : -0.8), cv, { do: 'escape', way: 'over', y: top, time: 5, clip: 'work_low', label: 'Tie the rope off and go over the wire', from: 'You came down on the far side of the wall' });
      for (const q of [0.2, 0.5, 0.8]) house.model('roofvent', H.L * q, H.V * 0.14, 0, -1, { y: top, solid: false });
      for (const [a, b, c, d] of [[-0.2, -0.2, H.L + 0.2, -0.2], [H.L + 0.2, -0.2, H.L + 0.2, H.V + 0.2], [H.L + 0.2, H.V + 0.2, -0.2, H.V + 0.2], [-0.2, H.V + 0.2, -0.2, -0.2]]) { house.hold(a, b, c, d, top + 1.2, top - 0.1, true); }
      for (const v2 of [-0.2, H.V + 0.2]) house.box(H.L + 0.6, 0.35, 0.16, 0xa9a69c, H.L / 2, top, v2);
      for (const u2 of [-0.2, H.L + 0.2]) house.box(0.16, 0.35, H.V + 0.4, 0xa9a69c, u2, top, H.V / 2);
      house.zone('restricted', -0.3, -0.3, H.L + 0.3, H.V + 0.3, top - 0.5);
      if (tier > 2) house.guard([[2, 2, top], [H.L - 2, 2, top]], { kind: 'officer', y: top, range: 11 }), house.way(2, 2, top), house.way(H.L - 2, 2, top);
    }
    // the gates at the front: the big one, and the small one for staff
    const gx = clear(p, W), sx = gx + (gx > 0 ? -7 : 7), open = [{ x: gx, w: 4.4 }], double = T.ring === 'double' || tier === 4, offs = double ? [0, 5] : [0];
    if (has.uniform) open.push({ x: sx, w: 1.5 });
    // the wire is cut where the yard comes nearest to it
    let cut = null;
    if (has.fence) cut = [0.25, 0.5, 0.75].map((k) => [-W / 2, D * k]).concat([0.25, 0.5, 0.75].map((k) => [W / 2, D * k]))
      .map((c) => [c, Math.min(...[house, block].map((f, i) => { const [ax, az] = f.at(0, 0), [bx, bz] = f.at(i ? S.length : H.L, i ? SD : H.V); return Math.hypot(Math.max(Math.min(ax, bx) - c[0], 0, c[0] - Math.max(ax, bx)), Math.max(Math.min(az, bz) - c[1], 0, c[1] - Math.max(az, bz))); }))])
      .sort((a, b) => b[1] - a[1])[0][0];
    for (const [k, off] of offs.entries()) {
      const kind = T.ring === 'wall' && k === offs.length - 1 ? 'wall' : 'fence', h = kind === 'wall' ? T.high : Math.min(4, T.high), c = cut && [cut[0] + Math.sign(cut[0]) * off, cut[1]];
      ring(p, W, D, off, kind, h, open, c);
      // the big gate: a frame of bars on a rail
      const id = `gate${k}`, z = -off;
      p.lock(id, gx - 2.2, z, gx + 2.2, z, { h: Math.min(4, h), color: 0x7d858b, wire: true });
      if (has.gate) p.point(gx, z + 0.95, { do: 'open', door: id, need: 'gate', time: 3, clip: 'door_push', label: (run) => (run.have.gate ? 'Unlock the gate' : 'The front gate: locked') });
      if (has.uniform) { p.lock(`staff${k}`, sx - 0.75, z, sx + 0.75, z, { h: 2.6, color: 0x596a72, wire: true }); p.point(sx, z + 0.95, { do: 'open', door: `staff${k}`, need: 'card', opens: 'card', time: 1.5, clip: 'work_mid', label: (run) => (run.have.card ? 'Swipe out of the staff gate' : 'The staff gate: it wants a keycard') }); }
      if (cut) {
        const [x, zz] = c, s = Math.sign(x);
        const piece = p.piece(() => p.bars(x, zz - 0.75, x, zz + 0.75, h, 0x8d949c, 0.09)); p.walls.length -= 5;
        p.doors.push({ id: `cut${k}`, piece, x: p.cx + x, z: p.cz + zz, walls: [p.cx + x, p.cz + zz - 0.75, p.cx + x, p.cz + zz + 0.75, h] });
        p.point(x - s * 0.8, zz, { do: 'open', door: `cut${k}`, need: 'cutters', time: 6 + tier * 2, clip: 'work_mid', sly: true, label: (run) => (run.have.cutters ? 'Cut the wire' : 'The wire: no way through by hand') });
        if (k === offs.length - 1) p.point(x + s * 1.6, zz, { do: 'escape', way: 'fence', label: 'Run for the trees', from: 'You are out through the wire' });
      }
    }
    const last = offs[offs.length - 1];
    if (cut) { const s = Math.sign(cut[0]); p.model('lightmast', cut[0] - s * 2.4, cut[1] + 2.2, 0, { solid: false }); p.node(cut[0] - s * 1.2, cut[1]); }
    if (has.gate) p.point(gx, -last - 1.6, { do: 'escape', way: 'gateway', label: 'Walk out', from: 'You walked out of the front gate' });
    if (has.uniform) p.point(sx, -last - 1.6, { do: 'escape', way: 'staffgate', label: 'Walk out like you work here', from: 'You walked out in their own uniform' });
    p.zone('restricted', -W / 2 - 8, -last - 6, W / 2 + 8, 3.1); p.zone('restricted', -W / 2 - 9, 0, -W / 2 + 1.6, D + 8); p.zone('restricted', W / 2 - 1.6, 0, W / 2 + 9, D + 8);
    if (offs.length > 1) for (const q of [-1, 1]) p.ground(q > 0 ? W / 2 : -W / 2 - 5, -5, q > 0 ? W / 2 + 5 : -W / 2, D + 5, 'gravel', 0.004);
    p.ground(gx - 3, -last - 8, gx + 3, 6, 'tarmac', 0.005);
    // the gatehouse
    p.model('shed', gx + (gx > 0 ? 5.5 : -5.5), 2.6, Math.PI, { solid: true });
    p.guard([[gx - 3.4, 2.4], [gx + 3.4, 2.4], [gx + 3, 5], [gx - 3, 5]], { kind: 'officer', keys: has.gate ? 'gate' : null, hint: 'the gate keys' });

    // the van, backed up to the laundry between the hours it calls
    if (has.van) {
      const m = S.made.laundry, u = (m.a + m.b) / 2 + 1.4, [x, z] = block.at(u, -4.15), yaw = block.yaw(0, -1);
      p.cars.push({ kind: 'hauler', x, z, yaw, hours: [[9, 11], [15, 18]], tag: 'van' });
      block.point(u, -0.7, { do: 'escape', way: 'ride', need: 'sack', time: 4, clip: 'work_low', sly: true, when: (run) => run.vanIn(), label: (run) => (run.have.sack ? 'Climb in under the laundry' : 'The laundry van: they would see you in the back'), from: 'The van dropped its laundry, and you' });
    }

    // the yard: what is left in the middle
    const free = (x, z, m) => [[house, H.L, H.V], [block, S.length, SD]].every(([f, l, v]) => { const [ax, az] = f.at(0, 0), [bx, bz] = f.at(l, v); return x < Math.min(ax, bx) - m || x > Math.max(ax, bx) + m || z < Math.min(az, bz) - m || z > Math.max(az, bz) + m; }) && Math.abs(x) < W / 2 - 3 && z > 6.5 && z < D - 3;
    const spots = []; for (let x = -W / 2 + 4; x < W / 2 - 3; x += 1.5) for (let z = 7.5; z < D - 3; z += 1.5) if (free(x, z, 3.4)) spots.push([x, z]);
    const taken = [], find = (m) => { const q = shuffled(spots, r).find(([x, z]) => taken.every(([a, b, k]) => Math.hypot(a - x, b - z) > k + m)); if (q) taken.push([...q, m]); return q; };
    let q;
    if ((q = find(3.6))) { p.model('hoop', q[0], q[1], r() * 6.28); }
    for (let k = 0; k < 2 + tier; k++) if ((q = find(2))) { p.model('picnictable', q[0], q[1], r() < 0.5 ? 0 : Math.PI / 2, { same: 'y' }); p.inmate(q[0] + 1.5, q[1] + 0.4, r() * 6.28); if (k < 3) p.inmate(q[0] - 1.5, q[1] - 0.5, r() * 6.28, 0, k === 0 ? 'talk' : null); }
    if ((q = find(3))) {
      p.model('benchpress', q[0], q[1], 0); p.model('squatrack', q[0] + 2.3, q[1], 0); p.model('dumbbells', q[0] - 2, q[1], 0);
      p.point(q[0], q[1] - 1.3, { label: 'Work out', do: 'lift', time: 6, clip: 'stretch' }); p.inmate(q[0] + 2.4, q[1] - 1.5, 0);
    }
    for (let k = 0; k < 2; k++) if ((q = find(1.6))) p.model('bench', q[0], q[1], r() * 6.28);
    const walk = []; for (let k = 0; k < 4 + tier; k++) { q = shuffled(spots, r)[0]; if (q) { walk.push(q); p.node(q[0], q[1]); } }
    for (const [x, z] of spots.filter((s, i) => i % 9 === 0)) p.node(x, z);
    // the corners of both buildings, so that whoever walks can get round them
    for (const [f, l, v] of [[house, H.L, H.V], [block, S.length, SD]]) for (const [a, b] of [[-1.7, -1.9], [l + 1.7, -1.9], [-1.7, v + 1.7], [l + 1.7, v + 1.7], [l / 2, -1.9], [-1.7, v / 2]]) { const [x, z] = f.at(a, b); if (Math.abs(x) < W / 2 - 0.6 && z > 0.6 && z < D - 0.6) p.node(x, z); }
    p.zone('open_to', -W / 2 + 1.6, 3.1, W / 2 - 1.6, D - 0.5);

    // everyone else on the staff: round the yard, and along the wire
    const done = p.guards.length, wire = [[-W / 2 + 1.2, 1.4], [W / 2 - 1.2, 1.4], [W / 2 - 1.2, D - 1.2], [-W / 2 + 1.2, D - 1.2]];
    for (const [x, z] of wire) p.node(x, z);
    for (let k = done; k < Math.max(T.staff, done + 1); k++) {
      if (k % 2) p.guard(k % 4 === 1 ? wire : wire.slice().reverse(), { kind: 'officer', range: 13 });
      else if (walk.length > 1) p.guard(shuffled(walk, r).slice(0, 4), { kind: 'officer', range: 13 });
    }
    // one of them has the card, one of them the keys
    if (has.uniform) { const g = p.guards.find((s) => s.carries); if (g) Object.assign(g, { keys: 'card', hint: 'a keycard' }); }

    for (const [k, [x, z, yaw]] of [[-W / 2 - 2.2, -2.2, 0.78], [W / 2 + 2.2, D + 2.2, -2.36], [W / 2 + 2.2, -2.2, -0.78], [-W / 2 - 2.2, D + 2.2, 2.36]].slice(0, T.towers || 0).entries()) {
      tower(p, x, z, T.high + 2.4);
      p.eye(x + Math.sin(yaw) * 3.2, z + Math.cos(yaw) * 3.2, yaw, { sweep: 0.75, range: 19 + tier, night: true });
    }
    for (let k = 0; k < (T.eyes || 0); k++) { const u = 2 + k * (S.length - 4) / Math.max(1, T.eyes - 1), [x, z] = block.at(u, -0.35); p.eye(x, z, block.yaw(0.5 * (k % 2 ? 1 : -1), -1), { sweep: 0.7, range: 11 }); }
    if (T.beams) for (const s of [-1, 1]) p.beam(s * (W / 2 - 2), 5, s * (W / 2 - 2), D - 4, 0.5, 5, 0.62, s > 0 ? 0 : 2.4);
    // floodlights round the yard
    for (const [x, z] of [[-W / 2 + 2, 5], [W / 2 - 2, 5], [W / 2 - 2, D - 2], [-W / 2 + 2, D - 2], [0, D / 2]]) p.lamp(x, z, 7, 15, 0xffd9a0);
    const [dx, dz] = house.at(-0.16, H.mid);
    p.signs.push({ x: dx, z: dz, y: 2.75, yaw: house.yaw(-1, 0), w: 2.2, h: 0.42, style: 'plate', lines: ['CELL HOUSE A'] });
    p.signs.push({ x: gx, z: -last - 0.4, y: Math.min(4, T.high) + 1.2, yaw: Math.PI, w: 6.4, h: 1, style: 'plate', lines: [(T.name[south ? 0 : 1]).toUpperCase(), T.level] });

    const at = p.home;
    p.spawn = [at.at[0], at.at[1], at.yaw, at.y];
    p.exit = null;
  } };
}

// where along the front the gate goes: as near the middle as the building behind it allows
function clear(p, W) { return (p.random() < 0.5 ? -1 : 1) * W * 0.08; }
