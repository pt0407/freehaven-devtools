// Harbor Point Shipyard, on the East River bank off East 10th Street: a ship
// repair yard that works through the night. One gate on the road side, a guard
// in the gatehouse, container lanes, a welding shed, a hull up on keel blocks,
// the night office where Kessler sits, and the bonded store by the water.
// x runs from the gate to the river, z along the shore (+z is south).
import * as THREE from 'three';
import { container, sack, skip } from './maps.js';
import { BOX, bollard, barrel, tyre, hull, craneBase, craneTop, forklift } from './yardkit.js';
import { WIDE, GROW } from './scale.js';

// by the survey's own figures, so that it stays on the river whatever the city's size
export const YARD = { x: 1062 * WIDE + 71 * GROW, z: 507.3 * WIDE, length: 176, half: 52, cut: 31.5, road: 1062 * WIDE };
// the pier off the quay, in the yard's own metres
export const PIER = { x0: 176, x1: 236, z: -36, half: 6 };
export const FORKLIFT = [[62, 5], [100, 5], [100, 24], [62, 24]];

const STEEL = 0x3f4650, RUST = 0x5b4a41, TIN = 0x6c757d, TIMBER = 0x7a6347, YELLOW = 0xd9a43a, BRICK = 0x7a6a5c, DARK = 0x23262b;
const COLOURS = [0x9a3b2e, 0x2f5d80, 0x3f6e4a, 0xb07a2a, 0x6a6f76, 0x7d5a86];

export function shipyard(p) {
  p.spawn = [2, 10, Math.PI / 2];
  const rects = [];                                   // what a route has to go round
  const taken = (x, z, w, d) => rects.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const run = (x0, z0, x1, z1, h, colour = TIN, thick = 0.25) => {
    p.wall(x0, z0, x1, z1, h, colour, thick);
    taken((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + thick, Math.abs(z1 - z0) + thick);
  };
  const block = (x, z, w, d, h, colour, finish = 'matte') => { p.block(w, h, d, colour, x, z, finish); taken(x, z, w, d); };
  const crate = (x, z, s = 1.1) => block(x, z, s, s, s * 0.85, TIMBER);
  const lying = (r, len, colour, x, y, z, alongX = true) => {
    const g = new THREE.CylinderGeometry(r, r, len, 10);
    if (alongX) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2);
    p.add(g, colour, x, y, z, 0, 'shine');
  };
  const sign = (x, y, z, yaw, w, h, lines, style = 'warn') => {
    p.signs.push({ x, y, z, yaw, w, h, lines, style });
    p.box(w + 0.1, h + 0.1, 0.04, DARK, x - Math.sin(yaw) * 0.04, y - h / 2 - 0.05, z - Math.cos(yaw) * 0.04, yaw);
  };

  // ---- the ground, the quay and the road in ----
  p.ground(0, -52, 176, 52, 'concrete', 0.012);
  p.box(176, 1.4, 104, 0x4a4842, 88, -1.42, 0);
  for (let x = 120; x <= 176; x += 8) for (const z of [-52.4, 52.4]) p.rod(0.35, 4, 0x2f261d, x, -4, z, 'matte', 8);
  for (let z = -48; z <= 48; z += 8) p.rod(0.35, 4, 0x2f261d, 176.4, -4, z, 'matte', 8);
  // the road from the end of East 10th, and the pull-in by the gate
  p.ground(YARD.road - YARD.x, -4.5, -6, 4.5, 'tarmac', 0.016);
  p.ground(-22, -8, 0, 36, 'tarmac', 0.014);
  p.ground(0, -4, 100, 4, 'tarmac', 0.02);
  for (let x = 4; x < 98; x += 5) p.box(2.4, 0.006, 0.14, 0xd9c24a, x, 0.022, 0);
  p.ground(2, 36, 38, 50, 'gravel', 0.022);
  p.zone('loud', 2, 36, 38, 50);
  p.ground(104, -12, 150, 12, 'metal', 0.024);
  p.zone('loud', 104, -12, 150, -7);
  p.zone('loud', 104, 7, 150, 12);

  // ---- the perimeter ----
  const fence = (x0, z0, x1, z1) => { p.fence(x0, z0, x1, z1, 3); taken((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.2, Math.abs(z1 - z0) + 0.2); };
  fence(0, -52, 0, -5);
  fence(0, 5, 0, YARD.cut - 1.6);
  fence(0, YARD.cut + 1.6, 0, 52);
  fence(0, -52, 128, -52);
  fence(0, 52, 128, 52);
  p.bars(128, -52, 176, -52, 1.1, STEEL, 1.6);
  p.bars(128, 52, 176, 52, 1.1, STEEL, 1.6);
  p.bars(176, -52, 176, PIER.z - PIER.half, 1.1, STEEL, 1.6);
  p.bars(176, PIER.z + PIER.half, 176, 52, 1.1, STEEL, 1.6);
  for (let z = -48; z <= 48; z += 8) if (Math.abs(z - PIER.z) > PIER.half + 1) p.add(bollard(), YELLOW, 174.8, 0, z, 0, 'shine');
  // the cut: the wire peeled back, and a path worn to it
  p.box(0.05, 1.4, 1.5, 0x8d949c, -0.8, 0, YARD.cut - 1.7, 0.6, 'shine');
  p.box(0.05, 0.9, 1.1, 0x8d949c, -0.45, 0, YARD.cut + 1.7, -0.7, 'shine');
  p.ground(-6, YARD.cut - 1, 4, YARD.cut + 1, 'gravel', 0.026);

  // the gate: two leaves that only the gatehouse opens
  for (const z of [-5.2, 5.2]) { p.box(0.5, 5.2, 0.5, 0x2b3037, 0, 0, z); p.ball(0.22, 0xffc861, 0, 5.4, z, 'glow'); }
  p.lock('gate', 0, -5, 0, 5, { h: 2.9, color: 0x2b3037, wire: true });
  taken(0, 0, 0.3, 10);
  p.box(0.3, 1.1, 10.9, 0x14264a, 0, 4.2, 0);
  sign(-0.2, 4.75, 0, -Math.PI / 2, 10, 1, ['HARBOR POINT SHIPYARD', 'DRY DOCK  ·  SHIP REPAIR'], 'name');
  sign(0.2, 4.75, 0, Math.PI / 2, 10, 1, ['HARBOR POINT SHIPYARD', 'DRIVE SAFELY'], 'name');
  sign(-0.18, 1.7, -7.2, -Math.PI / 2, 2.6, 1.3, ['NO TRESPASSING', 'VIOLATORS WILL BE PROSECUTED'], 'stop');
  sign(-0.18, 1.7, 7.2, -Math.PI / 2, 2.6, 1.3, ['PRIVATE PROPERTY', 'AUTHORIZED PERSONNEL ONLY', 'CCTV IN USE 24 HOURS'], 'warn');
  for (const z of [-38, -20, 18, 43]) sign(-0.18, 1.7, z, -Math.PI / 2, 2, 0.9, ['NO TRESPASSING', 'HARBOR POINT MARINE'], 'stop');
  for (const x of [30, 80]) { sign(x, 1.7, -52.18, Math.PI, 2, 0.9, ['NO TRESPASSING'], 'stop'); sign(x, 1.7, 52.18, 0, 2, 0.9, ['NO TRESPASSING'], 'stop'); }
  p.rod(0.06, 2.4, 0x8d949c, -17, 0, 6.2, 'shine', 8);
  sign(-17, 2.6, 6.2, -Math.PI / 2, 2.4, 1, ['PRIVATE ROAD', 'NO PUBLIC ACCESS  ·  10 MPH'], 'info');
  // a barrier, left up
  p.box(0.35, 1.1, 0.35, YELLOW, 4.5, 0, -5.4);
  for (let i = 0; i < 8; i++) p.box(0.12, 0.42, 0.12, i % 2 ? 0xc8342b : 0xf2f0e8, 4.5, 1.1 + i * 0.42, -5.4);

  // ---- the gatehouse ----
  run(6, -14, 12, -14, 2.7, 0x7d8578);
  run(6, -14, 6, -8, 2.7, 0x7d8578);
  run(12, -14, 12, -8, 1.05, 0x7d8578);              // windows: seen over
  run(6, -8, 7.6, -8, 2.7, 0x7d8578);
  run(9.2, -8, 12, -8, 1.05, 0x7d8578);
  p.box(6.4, 0.16, 6.4, 0x33383d, 9, 2.7, -11);
  for (const [x, z, w, d] of [[12, -11, 0.05, 5.8], [10.6, -8, 2.8, 0.05]]) p.box(w, 1.3, d, 0x8fb8cc, x, 1.1, z, 0, 'shine');
  p.box(0.6, 0.05, 0.4, 0xfff1c4, 9, 2.64, -11, 0, 'glow');
  p.table(10.6, -12.2, 2, 0.8);
  p.box(0.5, 0.36, 0.05, 0x9fd6e8, 10.4, 0.8, -12.4, 0, 'glow');
  p.chair(10.2, -11.2, Math.PI);
  p.box(0.9, 0.7, 0.04, 0xd8d3c4, 7.2, 1.3, -13.84);
  p.point(7.2, -13.1, { label: 'Read the duty board', do: 'board' });
  p.point(6.8, -10, { label: 'Take the night stick', do: 'arm', weapon: 'bat' });
  p.point(11.2, -9.2, { label: 'Open the main gate', do: 'open', door: 'gate', time: 1.5, noise: 9 });
  sign(9, 2.35, -7.82, 0, 3, 0.45, ['GATEHOUSE  ·  VISITORS SIGN IN'], 'info');
  p.zone('roofs', 6, -14, 12, -8);

  // staff parking
  for (let k = 0; k < 4; k++) p.box(0.12, 0.006, 4.4, 0xe8e6df, 8 + k * 3.6, 0.03, 19);
  p.cars.push({ kind: 'sentinel', x: 9.8, z: 19, yaw: 0 }, { kind: 'hauler', x: 17, z: 19.4, yaw: Math.PI });
  p.solid(9.8, 19, 2, 4.6, 1.5); taken(9.8, 19, 2, 4.6);
  p.solid(17, 19.4, 2.3, 5.6, 2.3); taken(17, 19.4, 2.3, 5.6);
  sign(8, 1.3, 22.5, Math.PI, 1.8, 0.5, ['STAFF PARKING'], 'info');

  // ---- the container blocks: lanes between, three high in places ----
  const stack = (x, z, high) => {
    for (let level = 0; level < high; level++) container(p, x + (p.random() - 0.5) * 0.12 * level, z, true, Math.floor(p.random() * 6), level);
    p.solid(x, z, BOX.long, BOX.wide, BOX.high * high);
    taken(x, z, BOX.long, BOX.wide);
  };
  for (const [x, z, high] of [
    [25, -42, 2], [31.3, -42, 3], [44, -42, 2], [50.3, -42, 1], [25, -39.4, 1], [31.3, -39.4, 2], [50.3, -39.4, 2],
    [27, -31, 1], [40, -31, 3], [46.3, -31, 2], [53, -31, 1],
    [30, -12, 2], [36.3, -12, 1], [48, -12, 3], [48, -9.4, 1],
    [29, 10, 1], [42, 10, 2], [48.3, 10, 2],
    [27, 24, 3], [38.5, 24, 1], [38.5, 26.6, 2], [50, 24, 2],
    [32, 33, 2], [46, 33, 3], [52.3, 33, 1],
    // along both fences, past the dry dock
    [108, -46, 2], [114.3, -46, 2], [120.6, -46, 1], [134, -46, 3], [140.3, -46, 2],
    [104, 47.5, 1], [116, 47.5, 2], [122.3, 47.5, 3], [128.6, 47.5, 1], [142, 47.5, 2]]) stack(x, z, high);
  for (const [x, z] of [[20, -26], [21.4, -26.4], [57, -24], [34, 3.8], [47, -4.6], [55, 19], [55, 20.4], [24, -4.8]]) crate(x, z);
  for (const [x, z] of [[20, -34], [20.7, -34.5], [20.2, -35.2], [56, -44], [56.8, -44.3], [57, 12], [106, 22], [106.8, 22.3], [145, -22]]) {
    p.add(barrel(), p.pick([0x2f5d80, 0x8e2f28, 0x3b4046]), x, 0, z, 0, 'shine'); p.solid(x, z, 0.62, 0.62, 0.9); taken(x, z, 0.62, 0.62);
  }

  // ---- two jib cranes on their portals: they work all night ----
  for (const [name, x, z, load] of [['craneYard', 64, -11, 0x23557f], ['craneQuay', 164, -26, 0x8e2f28]]) {
    p.add(craneBase(), 0xffffff, x, 0, z, 0, 'keep');
    for (const dx of [-4, 4]) for (const dz of [-4, 4]) { p.solid(x + dx, z + dz, 1.5, 0.8, 3); taken(x + dx, z + dz, 1.5, 0.8); }
    p.mover(name, craneTop(load), x, 0, z);
  }
  p.mover('forklift', forklift(), FORKLIFT[0][0], 0, FORKLIFT[0][1]);

  // ---- the welding shed: open to the yard, a roof of trusses ----
  run(66, -48, 98, -48, 4.6, RUST);
  run(66, -48, 66, -34, 4.6, RUST);
  run(98, -48, 98, -34, 4.6, RUST);
  for (let x = 66; x <= 98; x += 8) {
    p.box(0.3, 5, 0.3, STEEL, x, 0, -20, 0, 'shine'); p.solid(x, -20, 0.35, 0.35, 5); taken(x, -20, 0.35, 0.35);
    p.box(0.18, 0.22, 28, STEEL, x, 5, -34, 0, 'shine');
    p.box(0.8, 0.08, 0.3, 0xfff1c4, x, 4.92, -34, 0, 'glow');
  }
  p.ground(66, -48, 98, -20, 'metal', 0.026);
  p.zone('loud', 80, -30, 92, -22);
  for (const x of [74, 88]) {
    p.table(x, -43.4, 2.6, 1, 0x4b525a, 0.9);
    taken(x, -43.4, 2.6, 1);
    p.box(1.1, 0.12, 0.5, RUST, x, 0.92, -43.4, 0, 'shine');
    p.ball(0.07, 0xbfe8ff, x + 0.1, 1.08, -43.3, 'glow');
    p.welds.push([x + 0.1, 1.08, -43.3]);
  }
  for (const [x, z] of [[70, -28], [81, -36], [93, -28]]) {
    for (let k = 0; k < 6; k++) p.box(3.4, 0.09, 1.7, k % 2 ? 0x6a5448 : 0x55433a, x, k * 0.16, z, k * 0.02, 'shine');
    p.solid(x, z, 3.4, 1.7, 1); taken(x, z, 3.4, 1.7);
  }
  for (const x of [70, 72, 94, 96]) p.rod(0.14, 1.5, x % 4 ? 0x2f6a4a : 0x8a2f28, x, 0, -46.6, 'shine', 8);
  sign(82, 4.2, -19.8, 0, 6, 0.8, ['HOT WORK AREA', 'EYE PROTECTION REQUIRED'], 'warn');

  // ---- the offices: security, and Kessler's night office ----
  const office = (x0, x1, door0, back = null) => {
    run(x0, 30, door0, 30, 2.9, BRICK);
    run(door0 + 1.6, 30, door0 + 3, 30, 2.9, BRICK);
    run(door0 + 3, 30, x1 - 1.4, 30, 1.05, BRICK);    // a long window on the yard
    run(x1 - 1.4, 30, x1, 30, 2.9, BRICK);
    // the lights are on in there: it shows from across the yard
    p.box(x1 - 1.4 - door0 - 3, 1.3, 0.02, 0x6e5c34, (door0 + 3 + x1 - 1.4) / 2, 1.1, 30.06, 0, 'glow');
    p.box(x1 - 1.4 - door0 - 3, 0.5, 0.25, BRICK, (door0 + 3 + x1 - 1.4) / 2, 2.4, 30);
    if (back === null) run(x0, 44, x1, 44, 2.9, BRICK);
    else { run(x0, 44, back, 44, 2.9, BRICK); run(back + 1.6, 44, x1, 44, 2.9, BRICK); }
    p.box(x1 - x0 + 0.5, 0.16, 14.5, 0x2f3338, (x0 + x1) / 2, 2.9, 37);
    p.ground(x0, 30, x1, 44, 'planks', 0.028);
    p.zone('roofs', x0, 30, x1, 44);
    p.box(1.2, 0.05, 0.4, 0xfff1c4, (x0 + x1) / 2, 2.84, 37, 0, 'glow');
  };
  run(68, 30, 68, 44, 2.9, BRICK);
  run(80, 30, 80, 44, 2.9, BRICK);
  run(94, 30, 94, 44, 2.9, BRICK);
  office(68, 80, 70);
  office(80, 94, 81.2, 89);
  // the security room: a wall of screens
  p.table(77.6, 36, 0.9, 3.4, 0x33383d, 0.76); taken(77.6, 36, 0.9, 3.4);
  for (let r = 0; r < 2; r++) for (let k = -1; k <= 1; k++) p.box(0.06, 0.45, 0.8, 0x6fc2e0, 79.84, 1.2 + r * 0.55, 36 + k * 0.95, 0, 'glow');
  p.chair(76.4, 36, Math.PI / 2);
  p.point(76.9, 37.4, { label: 'Kill the camera feed', do: 'cameras', time: 3, clip: 'work_table' });
  block(69, 42.6, 1.4, 1.6, 2, 0x55595f, 'shine');
  sign(73, 2.6, 29.82, Math.PI, 2.2, 0.45, ['SECURITY'], 'info');
  // Kessler's: the desk under the window, his back to the back door
  p.table(86, 32.4, 2.2, 1, 0x6a4a34, 0.76); taken(86, 32.4, 2.2, 1);
  p.chair(86, 33.6, Math.PI, 0x5a2f28);
  p.box(0.5, 0.38, 0.05, 0x9fd6e8, 85.4, 0.8, 32.1, 0, 'glow');
  p.box(0.12, 0.28, 0.12, 0x23262b, 86.8, 0.76, 32.2, 0, 'shine');
  p.ball(0.1, 0xffd9a0, 86.8, 1.14, 32.2, 'glow');
  p.box(0.34, 0.2, 0.22, 0x23262b, 86.9, 0.76, 32.7, 0.3, 'shine');
  p.shelves(92.6, 37, 4, [0x6a4a34, 0x7d8578, 0x8a2f28], 1.8, false); taken(92.6, 37, 1, 4);
  block(81.2, 42.8, 0.8, 0.8, 1.5, 0x55595f, 'shine');
  p.box(0.5, 0.6, 0.05, 0x3a3d42, 81.2, 0.55, 42.38, 0, 'shine'); p.ball(0.06, 0xc9a94a, 81.2, 0.9, 42.34, 'shine');
  p.point(81.2, 41.7, { label: 'Crack the payroll safe', do: 'loot', extra: 'payroll', words: 'The week’s payroll', worth: 3500, time: 6, clip: 'crouch' });
  block(83, 43, 1.4, 0.6, 0.9, 0x8a5a34);
  p.box(0.3, 0.36, 0.26, 0x23262b, 82.8, 0.9, 43, 0, 'shine');
  p.box(1.3, 0.9, 0.04, 0xd8d3c4, 84.5, 1.2, 43.84);
  sign(84, 2.6, 29.82, Math.PI, 2.8, 0.45, ['NIGHT OFFICE  ·  A. KESSLER'], 'info');
  // where he smokes, round the back
  p.box(0.5, 0.45, 0.5, TIMBER, 91.4, 0, 47.4);
  p.rod(0.16, 0.9, 0x55595f, 87.4, 0, 45, 'shine', 8);
  p.way([89.8, 38], [89.8, 42.6], [89.8, 45.6], [89.8, 48], [86, 36], [88, 33.8], [82, 31], [82, 27.6]);

  // ---- the dry dock: a hull up on keel blocks, room to creep under it ----
  for (let x = 108; x <= 144; x += 6) {
    block(x, 0, 1.6, 2.2, 1.1, 0x55433a);
    p.box(1.4, 1.2, 1.8, TIMBER, x, 1.1, 0);
  }
  for (let x = 111; x <= 141; x += 10) for (const z of [-4.8, 4.8]) {
    p.rod(0.14, 2.3, YELLOW, x, 0, z, 'shine', 8); p.solid(x, z, 0.3, 0.3, 2.3); taken(x, z, 0.3, 0.3);
  }
  p.zone('low', 104, -5.6, 148, 5.6);
  // the hull, up on her blocks
  p.add(hull(46, 12, { low: 1.6, high: 3.2 }), 0xffffff, 125, 2.3, 0, 0, 'keep');
  p.box(10, 3, 8, 0xe2e0d8, 111, 7.3, 0);
  p.box(6, 2.2, 6, 0xe2e0d8, 110, 10.3, 0);
  for (let k = -3; k <= 3; k += 1.2) p.box(0.05, 0.5, 0.8, 0xffdc9a, 116.03, 8.7, k, 0, 'glow');
  p.box(4.6, 1.1, 0.05, 0x1b2630, 111, 8.6, 4.03, 0, 'shine');
  p.rod(0.55, 2.6, 0x8a2f28, 108, 12.5, 0, 'shine', 10);
  p.rod(0.08, 6, 0xd8d6cc, 134, 7.3, 0, 'shine', 8);
  for (let x = 104; x <= 144; x += 2.5) for (const z of [-5.7, 5.7]) p.rod(0.025, 1, 0xd8d6cc, x, 7.3, z, 'shine', 5);
  for (const z of [-5.7, 5.7]) p.box(40, 0.05, 0.05, 0xd8d6cc, 124, 8.3, z, 0, 'shine');
  sign(130, 5.6, 6.08, 0, 7, 0.9, ['M / V  ESTHER K'], 'hull');
  sign(130, 5.6, -6.08, Math.PI, 7, 0.9, ['M / V  ESTHER K'], 'hull');
  // staging down both sides
  for (const z of [-8.4, 8.4]) {
    for (let x = 108; x <= 144; x += 6) for (const dz of [-0.6, 0.6]) p.rod(0.05, 5.6, 0x8d949c, x, 0, z + dz, 'shine', 6);
    for (let x = 108; x <= 144; x += 6) { p.solid(x, z, 0.25, 1.4, 2.6); taken(x, z, 0.25, 1.4); }
    for (const y of [2.6, 5.4]) p.box(36.4, 0.08, 1.3, TIMBER, 126, y, z);
  }
  sign(101.6, 2, -10, -Math.PI / 2, 2.6, 1.1, ['DRY DOCK 1', 'HARD HAT AREA'], 'warn');
  for (const [x, z] of [[104, -24], [105.6, -24.3], [146, 25], [120, -22], [134, 22]]) crate(x, z, 1.2);
  for (const [x, z] of [[114, -23], [138, -23], [124, 24]]) {
    for (let k = 0; k < 3; k++) lying(0.32, 6, 0x6c757d, x, 0.32, z + k * 0.66);
    lying(0.32, 6, 0x6c757d, x, 0.88, z + 0.33); lying(0.32, 6, 0x6c757d, x, 0.88, z + 0.99);
    p.solid(x, z + 0.66, 6, 2, 1.2); taken(x, z + 0.66, 6, 2);
  }
  // the gantry over it all
  for (const x of [101, 151]) for (const z of [-19, 19]) { block(x, z, 1, 1, 19, YELLOW); }
  for (const z of [-19, 19]) p.box(51, 1.2, 1.1, YELLOW, 126, 19, z, 0, 'shine');
  p.box(1.4, 1.1, 40, YELLOW, 132, 20.2, 0, 0, 'shine');
  p.box(2, 1.4, 2, 0x35393f, 132, 18.8, -10);
  p.rod(0.04, 9, 0x222428, 132, 9.8, -10);

  // ---- the bonded store, by the water ----
  p.bars(156, -10, 156, -1.2, 2.8, 0x8d949c, 0.2);
  p.bars(156, 1.2, 156, 10, 2.8, 0x8d949c, 0.2);
  p.lock('cage', 156, -1.2, 156, 1.2, { h: 2.8, color: 0x8d949c, wire: true });
  p.bars(156, -10, 170, -10, 2.8, 0x8d949c, 0.2); p.bars(156, 10, 170, 10, 2.8, 0x8d949c, 0.2); p.bars(170, -10, 170, 10, 2.8, 0x8d949c, 0.2);
  taken(156, -5.6, 0.3, 8.8); taken(156, 5.6, 0.3, 8.8); taken(163, -10, 14, 0.3); taken(163, 10, 14, 0.3); taken(170, 0, 0.3, 20);
  p.box(14.4, 0.12, 20.4, 0x33383d, 163, 2.82, 0);
  sign(155.8, 2.2, -5, -Math.PI / 2, 2.6, 0.8, ['BONDED STORE', 'KEEP OUT'], 'stop');
  p.point(155, 0, { label: (job) => (job.have.key ? 'Unlock the bonded store' : 'Locked: the night manager has the key'), do: 'open', door: 'cage', need: 'key', time: 1.6 });
  p.block(1.3, 0.8, 0.8, 0x2f3b2e, 166, 1, 'shine');
  p.box(1.32, 0.1, 0.82, 0xc9a94a, 166, 0.8, 1, 0, 'shine');
  p.point(164.8, 1, { label: 'Open the lockbox', do: 'loot', main: true, worth: 7000, time: 3, clip: 'crouch' });
  crate(160, -6); crate(161.4, -6.4); crate(159, 6, 1.3); crate(167, 7); crate(167.6, -5, 1.4);

  // ---- the scrap yard by the cut ----
  for (const [x, z] of [[14, 41], [23, 44], [31, 40]]) {
    for (let k = 0; k < 9; k++) p.box(0.3 + p.random() * 1.6, 0.12 + p.random() * 0.3, 0.3 + p.random() * 1.2, p.pick([0x5b4a41, 0x6c757d, 0x4a3a30]), x + p.random() * 2.4 - 1.2, p.random() * 0.7, z + p.random() * 2 - 1, p.random() * 3, 'shine');
    p.solid(x, z, 2.8, 2.2, 1); taken(x, z, 2.8, 2.2);
  }
  crate(35, 46.4);
  p.point(34, 46.4, { label: 'Take the crowbar', do: 'arm', weapon: 'crowbar' });
  for (const [x, z] of [[8, 47], [62, -44], [96, 24], [150, -44]]) {
    skip(p, x, z, p.pick([0x274a3b, 0x2c3f57, 0x5a3a2c]));
    taken(x, z, 1.1, 1.9);
    p.point(x, z, { label: 'Put him in the skip', do: 'dump' });
  }
  for (const [x, z, r] of [[9.6, 48.6, 0.34], [63.6, -46, 0.3], [97.6, 25.6, 0.32]]) sack(p, x, z, r);
  p.point(154, 34, { label: 'Take the fire axe', do: 'arm', weapon: 'axe' });
  p.box(0.3, 1.2, 0.8, 0xb02a22, 154.6, 0, 34, 0, 'shine');

  // ---- lights: stay out of them ----
  for (const [x, z] of [[3, -6], [3, 9], [24, -22], [45, 1], [72, 1], [62, 26], [100, -26], [130, -38], [136, 32], [163, -16], [118, 18]]) {
    p.rod(0.09, 6.4, 0x1c1e22, x, 0, z, 'shine', 8);
    p.box(0.7, 0.22, 0.45, 0xfff1cf, x, 6.4, z, 0, 'glow');
    p.solid(x, z, 0.25, 0.25, 3); taken(x, z, 0.25, 0.25);
    p.pool(x, z, 8, 0xffcf8a);
  }
  for (const [x, z, r] of [[82, -34, 13], [86, 34, 8], [87, 40, 7], [74, 36, 7], [163, 0, 8], [9, -11, 5], [89.8, 47, 5]]) p.pool(x, z, r, 0xffe3b0);

  // ---- the pier: timber on piles, sixty metres out into the river ----
  const { x0, x1, z: pz, half } = PIER;
  for (let x = x0, k = 0; x < x1 - 0.01; x += 0.75, k++) p.box(0.72, 0.16, half * 2, [0x6e5a44, 0x66523e, 0x75614a][k % 3], x + 0.375, -0.15, pz);
  for (const dz of [-half + 0.5, 0, half - 0.5]) p.box(x1 - x0, 0.32, 0.3, 0x3a2c20, (x0 + x1) / 2, -0.47, pz + dz);
  for (let x = x0 + 2; x <= x1; x += 6) {
    for (const dz of [-half + 0.3, 0, half - 0.3]) p.rod(0.24, 4.4, 0x2b2118, x, -4.6, pz + dz, 'matte', 9);
    p.box(0.3, 0.26, half * 2 + 0.2, 0x33271c, x, -0.73, pz);
    for (const s of [-1, 1]) p.box(0.08, 0.14, half * 1.25, 0x33271c, x, -1.7, pz + s * half * 0.5);
  }
  for (const dz of [-half + 0.14, half - 0.14]) p.box(x1 - x0, 0.22, 0.28, 0x4a3826, (x0 + x1) / 2, 0.01, pz + dz);
  for (let x = x0 + 5; x < x1; x += 9) for (const s of [-1, 1]) {
    p.add(bollard(), 0x1d2025, x, 0.01, pz + s * (half - 0.55), 0, 'shine');
    p.solid(x, pz + s * (half - 0.55), 0.5, 0.5, 0.6);
  }
  // tyres hung where the ship rubs
  for (let x = x0 + 3; x < x1; x += 4.4) p.add(tyre(), 0x121314, x, -0.75, pz - half - 0.1);
  // rail on the south side and across the head, and nothing walks off the north
  p.bars(x0, pz + half, x1, pz + half, 1.1, STEEL, 2.2);
  p.bars(x1, pz - half, x1, pz + half, 1.1, STEEL, 1.5);
  p.walls.push(p.cx + x0, p.cz + pz - half, p.cx + x1, p.cz + pz - half, 0.7);
  for (const x of [186, 204, 222]) {
    p.rod(0.09, 4.6, 0x1c1e22, x, 0, pz + half - 0.35, 'shine', 8);
    p.box(0.5, 0.2, 0.34, 0xfff1cf, x, 4.6, pz + half - 0.35, 0, 'glow');
    p.solid(x, pz + half - 0.35, 0.2, 0.2, 3);
    p.pool(x, pz + 1, 7, 0xffcf8a);
  }
  // cargo waiting on the planks
  for (const [x, dz, s] of [[182, 2.6, 1.2], [183.3, 2.9, 1], [196, -4.4, 1.1], [211, 2.8, 1.3], [212.4, 2.4, 1]]) crate(x, pz + dz, s);
  for (const [x, dz] of [[190, 3.4], [190.7, 3.7], [190.2, 4.2], [217, -3], [217.7, -3.3]]) {
    p.add(barrel(), 0x3f6e4a, x, 0, pz + dz, 0, 'shine'); p.solid(x, pz + dz, 0.62, 0.62, 0.9); taken(x, pz + dz, 0.62, 0.62);
  }
  for (const [x, dz] of [[193, -3.6], [207, 3.6], [224, -3.4]]) for (let k = 0; k < 3; k++) p.add(tyre().rotateX(Math.PI / 2).scale(0.9 - k * 0.12, 0.45, 0.9 - k * 0.12), 0x8a7a55, x, 0.09 + k * 0.13, pz + dz);
  // Sable's box, sealed, at the far end
  container(p, 229.5, pz + 2.6, true, 4, 0);
  p.solid(229.5, pz + 2.6, BOX.long, BOX.wide, BOX.high); taken(229.5, pz + 2.6, BOX.long, BOX.wide);
  p.point(232.8, pz + 0.9, { label: 'Cut the seal on the grey box', do: 'loot', extra: 'cargo', words: 'Customs seal cut: cash and watches', worth: 4500, time: 4, clip: 'crouch', noise: 7 });
  sign(229.5, 3.1, pz + 1.35, Math.PI, 2.6, 0.5, ['SEALED  ·  CUSTOMS HOLD'], 'stop');
  sign(177, 1.5, pz + half - 0.3, -Math.PI / 2, 1.6, 0.8, ['PIER 2', 'NO MOORING'], 'warn');

  // the coaster alongside, her boxes on deck and her house aft
  const ship = 204, side = pz - half - 5.6, deck = -2.6 + 3.8;
  p.add(hull(46, 10, { low: 1.2, high: 2.4, side: 0x233445 }), 0xffffff, ship, -2.6, side, 0, 'keep');
  p.box(7, 2.8, 8, 0xdedcd2, ship - 17, deck, side);
  p.box(5.6, 2.4, 6.6, 0xdedcd2, ship - 17.4, deck + 2.8, side);
  p.box(0.05, 0.9, 6, 0x8fd0e8, ship - 14.55, deck + 3.7, side, 0, 'shine');
  for (let k = -3; k <= 3; k += 1.5) { p.box(0.05, 0.6, 0.7, 0xffdc9a, ship - 13.47, deck + 1.2, side + k, 0, 'glow'); p.box(0.7, 0.6, 0.05, 0xffdc9a, ship - 17 + k, deck + 1.2, side + 4.03, 0, 'glow'); }
  p.rod(0.7, 2.2, 0x8a2f28, ship - 19, deck + 5.2, side, 'shine', 12);
  p.rod(0.1, 7, 0xd8d6cc, ship + 17, deck, side, 'shine', 8);
  p.ball(0.14, 0x7dff9a, ship + 17, deck + 7, side, 'glow');
  for (const [dx, dz, high] of [[-9, -1.3, 2], [-9, 1.3, 1], [-2.6, -1.3, 1], [-2.6, 1.3, 2], [3.8, -1.3, 2], [3.8, 1.3, 2], [10.2, 0, 1]]) {
    for (let level = 0; level < high; level++) container(p, ship + dx, side + dz, true, Math.floor(p.random() * 6), level, deck);
  }
  // mooring lines to the bollards
  for (const [a, b] of [[186, 183], [224, 227]]) {
    const len = Math.hypot(b - a, 2.2);
    p.add(new THREE.CylinderGeometry(0.04, 0.04, len, 5).rotateZ(Math.PI / 2).rotateY(Math.atan2(-2.2, b - a)), 0x8a7a55, (a + b) / 2, 0.5, pz - half - 0.6, 0, 'matte');
  }

  // the tug tied up further down
  p.add(hull(20, 6.4, { low: 1.1, high: 1.3, side: 0x5a2b24, keel: 0x23262b }).rotateY(-Math.PI / 2), 0xffffff, 180.4, -2.3, 22, 0, 'keep');
  p.box(3.6, 2.4, 5.6, 0xd8d6cc, 180.4, 0.2, 19.5);
  p.box(3, 1.6, 3.4, 0xd8d6cc, 180.4, 2.6, 19);
  p.rod(0.4, 2.2, 0x23262b, 180.4, 0.2, 27);
  p.box(0.05, 0.7, 4.6, 0xffdc9a, 178.56, 1.4, 19.5, 0, 'glow');
  for (let z = 14; z <= 30; z += 3.2) p.add(tyre().rotateY(Math.PI / 2), 0x121314, 177, -0.55, z);

  // pallets and pipe by the quay crane
  for (const [x, z, n] of [[150, -38, 5], [152, -38.2, 3], [150.4, 30, 4]]) {
    for (let k = 0; k < n; k++) { for (const d of [-0.45, 0, 0.45]) p.box(1.2, 0.035, 0.22, 0x9a7b52, x, 0.1 + k * 0.15, z + d, k * 0.03); for (const d of [-0.52, 0.52]) p.box(0.12, 0.09, 1.1, 0x7d6241, x + d, k * 0.15, z, k * 0.03); }
    p.solid(x, z, 1.3, 1.2, n * 0.15); taken(x, z, 1.3, 1.2);
  }

  // ---- what is on the big map ----
  for (const [x, z, w, d, label, kind, under] of [
    [0, 0, 1.4, 10, 'MAIN GATE', 'gate'], [0, YARD.cut, 1.4, 3.2, 'CUT WIRE', 'way'], [9, -11, 6, 6, 'GATEHOUSE', 'room'],
    [40, -26, 36, 36, 'CONTAINERS', 'area'], [82, -34, 32, 28, 'WELDING SHED', 'room'], [74, 37, 12, 14, 'SECURITY', 'room'],
    [87, 37, 14, 14, 'NIGHT OFFICE', 'room', true], [126, 0, 46, 12, 'DRY DOCK 1', 'ship'], [163, 0, 14, 20, 'BONDED STORE', 'room'],
    [20, 43, 36, 14, 'SCRAP YARD', 'area'], [14, 19, 16, 8, 'PARKING', 'area'], [180.4, 22, 6, 20, 'TUG', 'ship'],
    [(PIER.x0 + PIER.x1) / 2, PIER.z, PIER.x1 - PIER.x0, PIER.half * 2, 'PIER 2', 'pier'], [204, PIER.z - PIER.half - 5.6, 46, 10, 'COASTER', 'ship'],
    [64, -11, 9, 9, 'CRANE', 'room'], [164, -26, 9, 9, 'CRANE', 'room']]) p.mark(x, z, w, d, label, kind, under);

  // ---- the night shift ----
  p.guard([[13, -5], [13, 9]], { kind: 'guard' });
  p.guard([[18, -48], [60, -48], [60, -20], [18, -20]], { kind: 'guard' });
  p.guard([[21, 16], [58, 16], [58, 41], [21, 41]], { kind: 'guard' });
  p.guard([[40, 0], [96, 0]], { kind: 'guard', tag: 'centre' });
  p.guard([[100, -30], [147, -30], [147, -14], [100, -14]], { kind: 'guard' });
  p.guard([[97, 14], [147, 14], [147, 40], [97, 40]], { kind: 'guard', tag: 'south' });
  p.guard([[153, -20], [173, -16], [173, 16], [153, 20]], { kind: 'guard' });
  p.guard([[177, PIER.z + 1], [231, PIER.z - 1]], { kind: 'guard', tag: 'pier' });
  for (const x of [74, 88]) p.guard([[x, -42]], { kind: 'welder', face: Math.PI, clip: 'work_table', range: 7 });
  // the night dockers: from job to job, with no guns and short memories
  p.guard([[60, 14]], { kind: 'docker', range: 8, routine: [
    { at: [60, 14], face: Math.PI / 2, clip: 'work_mid', stay: 12 }, { at: [96, 14], face: 0, clip: 'phone', stay: 7 },
    { at: [96, -14], face: Math.PI, clip: 'work_table', stay: 14 }] });
  p.guard([[190, PIER.z]], { kind: 'docker', range: 9, routine: [
    { at: [182, PIER.z], face: -Math.PI / 2, clip: 'work_mid', stay: 10 }, { at: [224, PIER.z], face: Math.PI / 2, clip: 'drink', stay: 9 },
    { at: [205, PIER.z - 3], face: Math.PI, clip: 'work_table', stay: 12 }] });
  // at his desk, and now and then round the back for a smoke
  p.guard([[86, 33.6]], { kind: 'foreman', keys: 'key', hint: 'the store key', name: 'Kessler', range: 8,
    routine: [{ at: [86, 33.6], face: Math.PI, clip: 'sit', stay: 42 }, { at: [89.8, 48], face: 0, clip: 'drink', stay: 16 }] });
  p.eye(12.3, -7.8, -1, { sweep: 0.6, range: 12 });
  p.eye(154, -12, 0.17, { sweep: 0.8, range: 11 });

  // places to walk by, wherever nothing stands
  const open = (x, z) => !rects.some(([x0, z0, x1, z1]) => x > x0 - 0.6 && x < x1 + 0.6 && z > z0 - 0.6 && z < z1 + 0.6);
  for (let x = 4; x <= 173; x += 6.4) for (let z = -48; z <= 48; z += 6.4) if (open(x, z)) p.way([x, z]);
  for (let x = 179; x <= 233; x += 6) if (open(x, PIER.z)) p.way([x, PIER.z]);
  p.way([172, PIER.z]);
  p.way([8.4, -6.6], [8.4, -9.6], [70.8, 27.8], [70.8, 32], [-3, YARD.cut], [3, YARD.cut], [-3, 0], [3, 0], [153, 0], [158, 0], [163, 1]);
}
