// The models of the waterfront: shipping containers, dockside cranes, a
// forklift, hulls, and what lies on a pier. Modelled from photographs of real
// boxes (corrugated walls, four locking rods, corner castings) and of the dry
// dock at Boston (lattice jib cranes on portals). Line names are invented.
import * as THREE from 'three';
import { once } from './pace.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';

export const BOX = { long: 6.06, high: 2.59, wide: 2.44 };

const flatten = (g) => {
  const out = g.index ? g.toNonIndexed() : g;
  out.deleteAttribute('uv');
  return out;
};

// every part one colour, merged into one
function paint(geometry, color) {
  const g = flatten(geometry), c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export class Kit {
  constructor() { this.parts = []; }
  add(geometry, color) { this.parts.push(paint(geometry, color)); return this; }
  box(w, h, d, color, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    return this.add(g.translate(x, y, z), color);
  }
  // a round bar from one point to another
  bar(r, color, a, b, sides = 5) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(r, r, way.length(), sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
    return this.add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color);
  }
  done() {
    const g = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    return g;
  }
}

// ---- the container ----

// a pressed steel wall: flat, slope, hollow, slope. it runs along x, standing
// at z, and faces `out` (+1 or -1)
function corrugated(x0, x1, y0, y1, z, out, depth = 0.045) {
  const at = [];
  const profile = [];
  for (let x = x0; x < x1 - 0.01; x += 0.28) {
    for (const [dx, deep] of [[0, 0], [0.1, 0], [0.14, 1], [0.24, 1]]) if (x + dx < x1) profile.push([x + dx, z - out * depth * deep]);
  }
  profile.push([x1, z]);
  for (let i = 1; i < profile.length; i++) {
    const [ax, az] = profile[i - 1], [bx, bz] = profile[i];
    const quad = [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y0, az], [bx, y1, bz], [ax, y1, az]];
    if (out < 0) quad.reverse();
    for (const p of quad) at.push(...p);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

const SHADE = 0x8c8c8c, DEEP = 0x555555;       // under the paint: hardware and shadow, tinted with the box

// the two doors at the +x end, as they hang shut
export function containerDoors(kit = new Kit()) {
  const { long, high, wide } = BOX, x = long / 2;
  for (const s of [-1, 1]) {
    kit.box(0.05, high - 0.3, wide / 2 - 0.14, 0xf0f0f0, x - 0.05, high / 2, s * (wide / 4 - 0.035));
    for (const y of [0.55, 1.3, 2.05]) kit.box(0.03, 0.14, wide / 2 - 0.22, 0xdcdcdc, x - 0.015, y, s * (wide / 4 - 0.035));
    // two locking rods a door, with their keepers and handles
    for (const z of [s * 0.22, s * 0.78]) {
      kit.bar(0.022, SHADE, [x + 0.02, 0.1, z], [x + 0.02, high - 0.1, z], 6);
      for (const y of [0.13, high - 0.13]) kit.box(0.07, 0.09, 0.12, DEEP, x, y, z);
      for (const y of [0.55, high - 0.6]) kit.box(0.05, 0.07, 0.08, DEEP, x, y, z);
      kit.box(0.035, 0.045, 0.34, SHADE, x + 0.045, 1.12 + Math.abs(z) * 0.08, z - s * 0.14);
    }
    for (const y of [0.4, 0.95, 1.6, 2.2]) kit.box(0.07, 0.14, 0.09, DEEP, x - 0.005, y, s * (wide / 2 - 0.11));
  }
  kit.box(0.02, 0.22, 0.34, 0xd9d9d9, x + 0.01, 0.75, 0.5);       // the plate
  return kit;
}

export function containerShell(kit = new Kit()) {
  const { long, high, wide } = BOX, x = long / 2, z = wide / 2;
  for (const s of [-1, 1]) {
    kit.add(corrugated(-x + 0.1, x - 0.1, 0.17, high - 0.12, s * (z - 0.02), s), 0xffffff);
    kit.box(long, 0.17, 0.08, SHADE, 0, 0.085, s * (z - 0.04));              // bottom rail
    kit.box(long, 0.12, 0.08, SHADE, 0, high - 0.06, s * (z - 0.04));         // top rail
    for (const k of [-1.05, 1.05]) kit.box(0.36, 0.11, 0.02, DEEP, k, 0.085, s * (z + 0.004));   // fork pockets
    for (const e of [-1, 1]) {
      kit.box(0.11, high, 0.11, SHADE, e * (x - 0.055), high / 2, s * (z - 0.055));
      for (const y of [0.06, high - 0.06]) {                                  // corner castings
        kit.box(0.18, 0.12, 0.17, 0x787878, e * (x - 0.088), y, s * (z - 0.083));
        kit.box(0.07, 0.05, 0.01, 0x202020, e * (x - 0.088), y, s * (z + 0.004));
      }
    }
  }
  // the blind end, the roof with its swages, the floor
  const end = corrugated(-z + 0.1, z - 0.1, 0.17, high - 0.12, x - 0.02, 1);
  kit.add(end.rotateY(-Math.PI / 2), 0xffffff);
  for (const e of [-1, 1]) for (const y of [0.085, high - 0.06]) kit.box(0.09, y < 1 ? 0.17 : 0.12, wide - 0.14, SHADE, e * (x - 0.05), y, 0);
  kit.box(long - 0.14, 0.03, wide - 0.14, 0xe2e2e2, 0, high - 0.04, 0);
  for (let k = -x + 0.5; k < x - 0.3; k += 0.62) kit.box(0.24, 0.025, wide - 0.3, 0xcfcfcf, k, high - 0.012, 0);
  kit.box(long - 0.14, 0.05, wide - 0.14, DEEP, 0, 0.14, 0);
  return kit;
}

// streaks, scuffs and rust, laid over whatever colour the box is
function grime() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), r = rng(63);
  g.fillStyle = '#e6e3de';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = 170 + r() * 85 | 0;
    g.fillStyle = `rgba(${v},${v},${v - 6},.5)`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 34; i++) {
    const x = r() * 256, y = r() * 200, long = 12 + r() * 90;
    const run = g.createLinearGradient(x, y, x, y + long);
    run.addColorStop(0, `rgba(122,66,30,${0.35 + r() * 0.4})`);
    run.addColorStop(1, 'rgba(122,66,30,0)');
    g.fillStyle = run;
    g.fillRect(x, y, 1 + r() * 3, long);
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(92,50,26,${0.25 + r() * 0.5})`;
    g.beginPath();
    g.ellipse(r() * 256, r() < 0.5 ? r() * 24 : 232 + r() * 24, 1 + r() * 6, 1 + r() * 4, 0, 0, 7);
    g.fill();
  }
  const map = once(new THREE.CanvasTexture(c));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// uv by which way each face looks, a metre and a half to the picture
function drape(g, size = 1.6) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const up = Math.abs(n.getY(i)) > 0.6, end = Math.abs(n.getX(i)) > 0.8;
    uv[i * 2] = (end ? p.getZ(i) : p.getX(i)) / size;
    uv[i * 2 + 1] = (up ? p.getZ(i) : p.getY(i)) / BOX.high;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export const LINES = [
  { name: 'NORVAL', code: 'NRVU', colour: 0x8e2f28 },
  { name: 'BALTAKA', code: 'BTKU', colour: 0x23557f },
  { name: 'HALCYON LINE', code: 'HLCU', colour: 0x2f6b52 },
  { name: 'KITE', code: 'KITU', colour: 0xc2701f },
  { name: 'OSTMARK', code: 'OSMU', colour: 0x6d737a },
  { name: 'CORVIDA', code: 'CVDU', colour: 0x54306a },
];

// the painted lettering on one side: the line's name, the box number, the weights
function livery({ name, code }, seed) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = 'rgba(238,236,228,.92)';
  g.textBaseline = 'middle';
  g.font = '700 104px system-ui, sans-serif';
  g.fillText(name, 24, 112, 500);
  g.font = '700 34px system-ui, sans-serif';
  const number = `${code} ${100000 + Math.floor(r() * 899999)}  ${Math.floor(r() * 10)}`;
  g.fillText(number, 470, 34, 290);
  g.fillText('22G1', 690, 72);
  g.font = '600 20px system-ui, sans-serif';
  ['MAX GROSS  30,480 KG', 'TARE  2,230 KG', 'PAYLOAD  28,250 KG', 'CU. CAP.  33.2 M³'].forEach((line, i) => g.fillText(line, 560, 150 + i * 24));
  const map = once(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// every box in the yard, in a handful of draws. `list`: { x, y, z, yaw, line }
export function containers(list, lit) {
  const group = new THREE.Group(), own = [];
  const kit = containerShell();
  containerDoors(kit);
  const body = drape(kit.done()), map = grime();
  const steel = lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.52, metalness: 0.38 }));
  const boxes = new THREE.InstancedMesh(body, steel, list.length);
  const at = new THREE.Object3D(), colour = new THREE.Color(), r = rng(7);
  list.forEach((c, i) => {
    at.position.set(c.x, c.y, c.z);
    at.rotation.set(0, c.yaw, 0);
    at.updateMatrix();
    boxes.setMatrixAt(i, at.matrix);
    // no two have weathered alike
    boxes.setColorAt(i, colour.set(LINES[c.line].colour).offsetHSL(0, (r() - 0.6) * 0.12, (r() - 0.5) * 0.08));
  });
  boxes.castShadow = boxes.receiveShadow = true;
  group.add(boxes);
  own.push(body, steel, map);
  // the lettering, one draw a line, on both sides
  LINES.forEach((line, k) => {
    const these = list.filter((c) => c.line === k);
    if (!these.length) return;
    const picture = livery(line, 200 + k);
    const face = (s) => new THREE.PlaneGeometry(4.6, 1.53).rotateY(s > 0 ? 0 : Math.PI).translate(0, 1.36, s * (BOX.wide / 2 - 0.012));
    const sides = [face(1), face(-1)], plane = mergeGeometries(sides);
    for (const g of sides) g.dispose();
    const ink = lit(new THREE.MeshStandardMaterial({ map: picture, transparent: true, alphaTest: 0.2, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
    const signs = new THREE.InstancedMesh(plane, ink, these.length);
    these.forEach((c, i) => {
      at.position.set(c.x, c.y, c.z);
      at.rotation.set(0, c.yaw, 0);
      at.updateMatrix();
      signs.setMatrixAt(i, at.matrix);
    });
    group.add(signs);
    own.push(plane, ink, picture);
  });
  return { group, own };
}

// ---- cranes ----

const CRANE = 0x2f6f86, CRANE_DARK = 0x23303a, HAZARD = 0xd9a43a;

// the portal it stands on, standing on the ground: 8 m square, 9 m to the ring
export function craneBase() {
  const kit = new Kit();
  for (const x of [-4, 4]) for (const z of [-4, 4]) {
    kit.bar(0.3, CRANE, [x, 0.5, z], [x * 0.55, 8.6, z * 0.55], 8);
    kit.box(1.5, 0.55, 0.7, CRANE_DARK, x, 0.55, z);
    for (const dx of [-0.45, 0.45]) kit.add(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 12).rotateX(Math.PI / 2).translate(x + dx, 0.3, z), 0x17191c);
    kit.box(1.6, 0.12, 0.75, HAZARD, x, 0.9, z);
  }
  for (const s of [-1, 1]) {
    kit.bar(0.12, CRANE, [-3.5, 2.4, s * 3.5], [2.9, 6.8, s * 2.9]);
    kit.bar(0.12, CRANE, [3.5, 2.4, s * 3.5], [-2.9, 6.8, s * 2.9]);
    kit.bar(0.12, CRANE, [s * 3.5, 2.4, -3.5], [s * 2.9, 6.8, 2.9]);
    kit.box(5, 0.45, 0.45, CRANE, 0, 8.5, s * 2.3);
    kit.box(0.45, 0.45, 5, CRANE, s * 2.3, 8.5, 0);
  }
  kit.add(new THREE.CylinderGeometry(2.3, 2.5, 0.7, 20).translate(0, 9.1, 0), CRANE_DARK);
  // the ladder up one leg
  for (let y = 0.9; y < 8.6; y += 0.35) {
    const k = 1 - 0.45 * (y - 0.5) / 8.1;
    kit.box(0.5, 0.04, 0.04, HAZARD, -4 * k, y, -4 * k - 0.36);
  }
  return kit.done();
}

// what turns: machine house, cab, the lattice jib out along +x, hoist and hook
export function craneTop(load = null) {
  const kit = new Kit();
  kit.box(6.4, 2.8, 4, 0xd8d6cc, -1.2, 10.9, 0).box(6.6, 0.2, 4.2, CRANE_DARK, -1.2, 12.4, 0).box(6.5, 0.3, 4.1, CRANE, -1.2, 9.6, 0);
  kit.box(2.4, 1.8, 3.2, CRANE_DARK, -5.2, 10.6, 0);                                  // counterweight
  kit.box(1.9, 2.1, 1.7, 0xd8d6cc, 2.6, 10.9, 2.2).box(0.05, 1.1, 1.5, 0x8fd0e8, 3.57, 11.2, 2.2).box(1.6, 1.0, 0.05, 0x8fd0e8, 2.6, 11.2, 3.07);
  // the A frame
  for (const z of [-1.2, 1.2]) {
    kit.bar(0.14, CRANE, [0.6, 12.4, z], [-1.4, 17.4, z * 0.4]);
    kit.bar(0.14, CRANE, [-3.8, 12.4, z], [-1.4, 17.4, z * 0.4]);
  }
  // the jib: four chords, laced
  const foot = new THREE.Vector3(1.8, 11.4, 0), head = new THREE.Vector3(17, 27, 0);
  const along = head.clone().sub(foot), up = new THREE.Vector3(-along.y, along.x, 0).normalize();
  const chord = (t, v, z) => {
    const deep = 0.25 + Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) * 0.95;      // fattest in the middle
    const p = foot.clone().addScaledVector(along, t).addScaledVector(up, v * deep);
    return [p.x, p.y, z * (1 - t * 0.55)];
  };
  const BAYS = 11;
  for (let i = 0; i < BAYS; i++) {
    const a = i / BAYS, b = (i + 1) / BAYS;
    for (const v of [-0.5, 0.5]) for (const z of [-0.85, 0.85]) kit.bar(0.09, CRANE, chord(a, v, z), chord(b, v, z));
    for (const z of [-0.85, 0.85]) kit.bar(0.045, CRANE, chord(a, i % 2 ? 0.5 : -0.5, z), chord(b, i % 2 ? -0.5 : 0.5, z), 4);
    for (const v of [-0.5, 0.5]) kit.bar(0.045, CRANE, chord(a, v, i % 2 ? -0.85 : 0.85), chord(b, v, i % 2 ? 0.85 : -0.85), 4);
  }
  kit.add(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 14).rotateX(Math.PI / 2).translate(head.x, head.y, 0), CRANE_DARK);
  kit.bar(0.05, 0x1b1d20, [-1.4, 17.4, 0], [head.x, head.y + 0.4, 0], 4);
  // the fall of wire, the hook block, and what hangs from it
  const drop = load ? 13 : 8;
  for (const z of [-0.18, 0.18]) kit.bar(0.03, 0x1b1d20, [head.x + 0.4, head.y, z], [head.x + 0.4, drop + 1, z], 4);
  kit.box(0.6, 0.8, 0.5, HAZARD, head.x + 0.4, drop + 0.6, 0);
  if (load) {
    for (const x of [-2.9, 2.9]) for (const z of [-1.15, 1.15]) kit.bar(0.03, 0x1b1d20, [head.x + 0.4, drop + 0.3, 0], [head.x + 0.4 + x, drop - 1.6, z], 4);
    const box = containerShell();
    containerDoors(box);
    const g = box.done().translate(head.x + 0.4, drop - 1.6 - BOX.high, 0);
    const c = g.attributes.color, tint = new THREE.Color(load);
    for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b);
    kit.parts.push(g);
  }
  kit.box(0.3, 0.3, 0.3, 0xff4030, head.x, head.y + 0.8, 0);
  return kit.done();
}

// ---- the forklift: it drives toward +z ----

export function forklift() {
  const kit = new Kit(), YELLOW = 0xe0a920, BLACK = 0x191b1e, STEEL = 0x565b62;
  kit.box(1.3, 0.62, 1.9, YELLOW, 0, 0.66, -0.25).box(1.34, 0.95, 0.55, YELLOW, 0, 0.83, -1.3);
  kit.add(new THREE.CylinderGeometry(0.3, 0.3, 1.34, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 1.3, -1.3), YELLOW);
  kit.box(1.36, 0.14, 0.4, BLACK, 0, 0.45, -1.46);
  for (const x of [-0.62, 0.62]) {
    for (const [z, r] of [[0.55, 0.36], [-1.05, 0.28]]) {
      kit.add(new THREE.CylinderGeometry(r, r, 0.3, 14).rotateZ(Math.PI / 2).translate(x * 1.08, r, z), BLACK);
      kit.add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.32, 8).rotateZ(Math.PI / 2).translate(x * 1.09, r, z), STEEL);
    }
    // the guard over the driver
    kit.bar(0.035, BLACK, [x * 0.9, 0.95, 0.45], [x * 0.85, 2.25, 0.3]);
    kit.bar(0.035, BLACK, [x * 0.9, 0.95, -0.85], [x * 0.85, 2.25, -0.75]);
    // the mast and a fork
    kit.box(0.09, 2.7, 0.12, STEEL, x * 0.62, 1.45, 0.94);
    kit.box(0.13, 0.07, 1.15, STEEL, x * 0.48, 0.16, 1.55).box(0.13, 0.75, 0.07, STEEL, x * 0.48, 0.5, 1.02);
  }
  for (let z = -0.75; z <= 0.3; z += 0.21) kit.box(1.12, 0.03, 0.05, BLACK, 0, 2.27, z);
  for (const y of [0.55, 1.5, 2.75]) kit.box(0.9, 0.1, 0.07, STEEL, 0, y, 0.94);
  kit.box(0.5, 0.35, 0.45, BLACK, 0, 1.15, -0.65).box(0.5, 0.55, 0.12, BLACK, 0, 1.45, -0.92);
  kit.bar(0.03, BLACK, [0, 0.95, 0.35], [0, 1.45, 0.05]).add(new THREE.TorusGeometry(0.17, 0.025, 6, 16).rotateX(-1.1).translate(0, 1.47, 0.03), BLACK);
  kit.box(0.16, 0.12, 0.16, 0xffa21f, 0, 2.36, -0.4);
  // what it carries: a pallet and a strapped crate
  for (const dz of [-0.45, 0, 0.45]) kit.box(1.2, 0.04, 0.22, 0x9a7b52, 0, 0.33, 1.6 + dz);
  for (const x of [-0.52, 0, 0.52]) kit.box(0.12, 0.09, 1.12, 0x7d6241, x, 0.26, 1.6);
  kit.box(1.05, 0.85, 0.95, 0x8d7049, 0, 0.78, 1.6).box(1.07, 0.87, 0.06, 0x35302a, 0, 0.78, 1.35).box(1.07, 0.87, 0.06, 0x35302a, 0, 0.78, 1.85);
  return kit.done();
}

// ---- a hull, seen from above as an outline and drawn up ----

// bow toward +x, sitting with its keel at y = 0
export function hull(length, beam, { low = 1.4, high = 3, keel = 0x7a2a22, side = 0x1d2025, deck = 0x6b5a48 } = {}) {
  const outline = (w, nose) => {
    const s = new THREE.Shape(), l = length / 2, b = beam / 2 * w;
    s.moveTo(-l, -b * 0.82);
    s.quadraticCurveTo(-l - beam * 0.14, 0, -l, b * 0.82);
    s.quadraticCurveTo(-l * 0.75, b, -l * 0.5, b);
    s.lineTo(l * 0.42, b);
    s.quadraticCurveTo(l * 0.82, b * 0.86, l * nose, 0);
    s.quadraticCurveTo(l * 0.82, -b * 0.86, l * 0.42, -b);
    s.lineTo(-l * 0.5, -b);
    s.quadraticCurveTo(-l * 0.75, -b, -l, -b * 0.82);
    return s;
  };
  const slab = (w, nose, from, depth, color) => {
    const g = new THREE.ExtrudeGeometry(outline(w, nose), { depth, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(-Math.PI / 2).translate(0, from, 0);
    return paint(g, color);
  };
  const parts = [
    slab(0.86, 0.93, 0, low * 0.45, keel), slab(0.96, 0.965, low * 0.45, low * 0.55, keel), slab(1, 0.99, low, 0.14, 0xd8d6cc),
    slab(1, 1, low + 0.14, high - 0.14, side), slab(1.03, 1.01, low + high, 0.16, 0xb9b5ab), slab(0.93, 0.93, low + high + 0.16, 0.04, deck),
  ];
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

// ---- what stands about a quay ----

// a cast iron bollard: waisted, with a mushroom head
export const bollard = () => new THREE.LatheGeometry([[0.26, 0], [0.26, 0.07], [0.15, 0.13], [0.12, 0.34], [0.14, 0.4], [0.24, 0.45], [0.22, 0.55], [0, 0.58]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
export const barrel = () => new THREE.LatheGeometry([[0, 0], [0.29, 0], [0.3, 0.03], [0.29, 0.06], [0.3, 0.3], [0.315, 0.32], [0.3, 0.34], [0.3, 0.58], [0.315, 0.6], [0.3, 0.62], [0.29, 0.86], [0.3, 0.89], [0.27, 0.9], [0, 0.89]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
export const tyre = () => new THREE.TorusGeometry(0.42, 0.17, 8, 18);
