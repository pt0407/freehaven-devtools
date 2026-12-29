// The maps that are not the city: the jail and the places that get robbed. Each
// is laid out with the same kit as the rooms, in its own metres with the way in
// at (0, 0) and +z leading away from it, and is built only while he is there.
import * as THREE from 'three';
import { surface, measured, span } from './surfaces.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Plan, floorMap, finishes, CEILING } from './interiors.js';
import { shipyard, YARD } from './shipyard.js';
import { NIGHT } from './world.js';
import { masonry } from './prison/masonry.js';
import { containers, BOX } from './yardkit.js';

export class Layout extends Plan {
  constructor(cx, cz, w, d, seed) {
    super(cx, cz, w, d, seed);
    Object.assign(this, { guards: [], cameras: [], lasers: [], doors: [], nodes: [], crowd: [], pieces: [], grounds: [], restricted: [], open_to: [], roofs: [], loud: [], pools: [], signs: [], fences: [], welds: [], cars: [], marks: [], low: [], stacks: [], movers: [] });
    this.lists.keep = [];             // ready-made models, in their own colours
  }

  // whatever is big enough to show on a map is remembered
  box(w, h, d, color, x, y, z, yaw = 0, finish = 'matte') {
    if (h >= 0.8 && w * d >= 1.2 && y + h > 0.6 && finish !== 'glow') (this.shapes ||= []).push([this.cx + x, this.cz + z, w, d, yaw, color, y + h]);
    super.box(w, h, d, color, x, y, z, yaw, finish);
  }

  // a wall from one point to another, thick enough to see
  wall(x0, z0, x1, z1, h = CEILING, color = 0xcfc8b8, thick = 0.2) {
    const dx = x1 - x0, dz = z1 - z0;
    this.box(Math.hypot(dx, dz) + thick, h, thick, color, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-dz, dx));
    this.walls.push(this.cx + x0, this.cz + z0, this.cx + x1, this.cz + z1, h);
  }

  // upright bars, or wire: it stops him and bullets, and is seen through
  bars(x0, z0, x1, z1, h = 2.6, color = 0x565b60, gap = 0.16) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
    for (let s = 0; s <= len; s += gap) this.rod(0.016, h, color, x0 + dx * s / len, 0, z0 + dz * s / len, 'shine', 5);
    for (const y of [0.12, h * 0.55, h]) this.box(len, 0.05, 0.05, color, (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2, yaw, 'shine');
    this.walls.push(this.cx + x0, this.cz + z0, this.cx + x1, this.cz + z1, h);
  }

  // chain-link on posts, barbed wire leaning out over it
  fence(x0, z0, x1, z1, h = 3) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
    const posts = Math.max(1, Math.round(len / 3));
    for (let i = 0; i <= posts; i++) {
      const x = x0 + dx * i / posts, z = z0 + dz * i / posts;
      this.rod(0.04, h + 0.35, 0x767d86, x, 0, z, 'shine', 6);
    }
    this.box(len, 0.05, 0.05, 0x767d86, (x0 + x1) / 2, h - 0.05, (z0 + z1) / 2, yaw, 'shine');
    for (const y of [0.14, 0.24, 0.34]) this.box(len, 0.015, 0.015, 0x9aa0a8, (x0 + x1) / 2, h + y, (z0 + z1) / 2, yaw, 'shine');
    this.fences.push({ x0, z0, x1, z1, h });
    this.walls.push(this.cx + x0, this.cz + z0, this.cx + x1, this.cz + z1, h);
  }

  // a model with colours of its own, or one to be tinted like any other part
  add(geometry, color, x, y, z, yaw = 0, finish = 'matte') {
    if (finish === 'block') {
      const was = this.lists.matte;
      this.lists.matte = this.lists.block;
      super.add(geometry, color, x, y, z, yaw);
      this.lists.matte = was;
      return;
    }
    if (finish !== 'keep') return super.add(geometry, color, x, y, z, yaw, finish);
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    // its own colours, plain: nothing more is known about what it is made of
    const n = g.attributes.position.count, own = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) own[i * 4 + 1] = 0.55;
    g.setAttribute('stuff', new THREE.BufferAttribute(own, 4));
    if (yaw) g.rotateY(yaw);
    g.translate(this.cx + x, y, this.cz + z);
    this.lists.keep.push(g);
  }

  // something that moves: a mesh of its own, by name
  mover(name, geometry, x, y, z) { this.movers.push({ name, geometry, x: this.cx + x, y, z: this.cz + z }); }

  // a name and a shape for the map
  mark(x, z, w, d, label, kind = 'area', under = false) { this.marks.push({ x: this.cx + x, z: this.cz + z, w, d, label, kind, under }); }

  // something that can be taken away later: its own mesh
  piece(draw) {
    const keep = this.lists;
    this.lists = { matte: [], shine: [], glow: [] };
    draw();
    this.pieces.push(this.lists);
    this.lists = keep;
    return this.pieces.length - 1;
  }

  // the same, but a model from the forge: ops.js stands it there
  thing(kind, x, y, z, yaw = 0, more = []) {
    const piece = this.piece(() => {});
    for (const [k, dx, dy, dz, turn] of [[kind, 0, 0, 0, yaw], ...more]) (this.things ||= []).push({ piece, kind: k, x: this.cx + x + dx, y: y + dy, z: this.cz + z + dz, yaw: turn });
    return piece;
  }

  // a door that wants something before it opens
  lock(id, x0, z0, x1, z1, { h = 2.6, color = 0x5d6670, wire = false } = {}) {
    const piece = this.piece(() => {
      if (wire) this.bars(x0, z0, x1, z1, h, color);
      else {
        const dx = x1 - x0, dz = z1 - z0;
        this.box(Math.hypot(dx, dz), h, 0.16, color, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-dz, dx), 'shine');
        this.ball(0.09, 0xc9a94a, (x0 + x1) / 2 + Math.abs(dz) * 0.04, 1.1, (z0 + z1) / 2 - 0.1, 'shine');
      }
    });
    if (wire) this.walls.length -= 5;       // the door brings its own collision
    this.doors.push({ id, piece, x: this.cx + (x0 + x1) / 2, z: this.cz + (z0 + z1) / 2,
      walls: [this.cx + x0, this.cz + z0, this.cx + x1, this.cz + z1, h] });
  }

  // something to do with E. `what.label` may be a function of the run
  point(x, z, what) {
    const to = what.to && [this.cx + what.to[0], this.cz + what.to[1], what.to[2] || 0];
    this.spots.push({ ...what, to, x: this.cx + x, z: this.cz + z });
  }

  guard(path, what = {}) {
    const routine = what.routine?.map((r) => ({ ...r, at: [this.cx + r.at[0], this.cz + r.at[1]] }));
    this.guards.push({ ...what, path: path.map(([x, z, y = 0]) => [this.cx + x, this.cz + z, y]), routine });
  }

  eye(x, z, yaw, { sweep = 0.7, range = 10, night = false } = {}) {
    this.cameras.push({ x: this.cx + x, z: this.cz + z, yaw, sweep, range, night });
    if (!night) {
      this.box(0.26, 0.18, 0.34, 0x26282c, x, 2.75, z, yaw, 'shine');
      this.ball(0.05, 0xff3b30, x + Math.sin(yaw) * 0.19, 2.84, z + Math.cos(yaw) * 0.19, 'glow');
    }
  }

  beam(x0, z0, x1, z1, y, period, share, phase = 0) {
    this.lasers.push({ x0: this.cx + x0, z0: this.cz + z0, x1: this.cx + x1, z1: this.cz + z1, y, period, share, phase });
    for (const [x, z] of [[x0, z0], [x1, z1]]) this.box(0.1, 0.16, 0.1, 0x2a2c30, x, y - 0.08, z, 0, 'shine');
  }

  pool(x, z, r, color) { this.pools.push([x, z, r, color]); }

  way(...points) { for (const [x, z] of points) this.nodes.push({ x: this.cx + x, z: this.cz + z }); }
  zone(list, x0, z0, x1, z1) { this[list].push([this.cx + x0, this.cz + z0, this.cx + x1, this.cz + z1]); }

  // a floor of its own over the plain one
  ground(x0, z0, x1, z1, kind, y = 0.003) { this.grounds.push({ x0, z0, x1, z1, kind, y }); }

  // a four-walled interior with a gap for the way in
  shell(paint, floor) {
    const { w, d } = this;
    this.wall(-w / 2, 0, -0.9, 0, CEILING, paint);
    this.wall(0.9, 0, w / 2, 0, CEILING, paint);
    this.box(1.8, CEILING - 2.35, 0.2, paint, 0, 2.35, 0);
    this.box(1.7, 2.3, 0.08, 0x3b2a1e, 0, 0, -0.1);
    this.walls.push(this.cx - 0.9, this.cz - 0.06, this.cx + 0.9, this.cz - 0.06, CEILING);
    this.wall(-w / 2, 0, -w / 2, d, CEILING, paint);
    this.wall(w / 2, 0, w / 2, d, CEILING, paint);
    this.wall(-w / 2, d, w / 2, d, CEILING, paint);
    for (let x = -w / 2 + 2.5; x < w / 2 - 1; x += 4) for (let z = 2.5; z < d - 1; z += 4) this.box(1, 0.03, 0.5, 0xfff4dc, x, CEILING - 0.04, z, 0, 'glow');
    this.ground(-w / 2, 0, w / 2, d, floor);
    this.ceiling = true;
  }

  // bundles of notes on a trolley
  cash(x, z) {
    return this.piece(() => {
      for (let i = 0; i < 18; i++) this.box(0.26, 0.09, 0.13, i % 5 ? 0x6f9a62 : 0x87b078, x - 0.28 + (i % 3) * 0.28, 0.66 + Math.floor(i / 6) * 0.095, z - 0.1 + (Math.floor(i / 3) % 2) * 0.18);
    });
  }

  trolley(x, z) {
    this.box(1, 0.06, 0.55, 0x8b9096, x, 0.6, z, 0, 'shine');
    this.box(1, 0.04, 0.55, 0x8b9096, x, 0.2, z, 0, 'shine');
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.22, 0.22]) this.rod(0.025, 0.6, 0x555a60, x + sx, 0, z + sz, 'shine', 6);
    this.solid(x, z, 1, 0.55, 0.62);
  }
}

// an unlit canvas of grain, for concrete and tarmac out of doors
let GRAIN = null;
function grain() {
  if (GRAIN) return GRAIN;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c8c8c8';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const v = 140 + Math.random() * 110 | 0;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  g.strokeStyle = 'rgba(0,0,0,.18)';
  g.strokeRect(0, 0, 128, 128);
  GRAIN = new THREE.CanvasTexture(c);
  GRAIN.wrapS = GRAIN.wrapT = THREE.RepeatWrapping;
  GRAIN.colorSpace = THREE.SRGBColorSpace;
  GRAIN.anisotropy = 4;
  return GRAIN;
}
const OUTSIDE = { grass: [0x5f7038, 6], gravel: [0x8f8a7e, 2], concrete: [0xa7a49c, 3], tarmac: [0x55575b, 4], yard: [0x8d8a82, 2.5], water: [0x2b4a5e, 14], planks: [0x8a7560, 1.2], metal: [0x767d86, 1.3], gravel: [0x6f6760, 0.6] };

function skyline(p, x0, x1, z, away) {
  // the city across the water, as blocks
  for (let x = x0; x < x1; x += 7 + p.random() * 9) {
    const h = 8 + p.random() * 34, w = 5 + p.random() * 7;
    p.box(w, h, 6, p.pick([0x7b8796, 0x8c96a3, 0x6d7886, 0x9a9da4]), x, -1, z + away * p.random() * 14);
    if (p.random() < 0.5) for (let y = 2; y < h - 2; y += 3) p.box(w * 0.8, 0.5, 0.1, 0xdfe6ee, x, y, z - away * 3.05, 0, 'glow');
  }
}

// all of them are drawn together; `line` is whose it is, `level` how high it is stacked
export function container(p, x, z, along, line, level = 0, base = 0) {
  const y = base + level * (BOX.high + 0.01);
  p.stacks.push({ x: p.cx + x, y, z: p.cz + z, yaw: (along ? 0 : Math.PI / 2) + (p.random() < 0.5 ? Math.PI : 0), line });
  if (!level) (p.shapes ||= []).push([p.cx + x, p.cz + z, along ? BOX.long : BOX.wide, along ? BOX.wide : BOX.long, 0, 0x6a7280, y + BOX.high]);
}

// ---- the maps ----

const MAPS = {
  bank: { size: [22, 24], seed: 11, build(p) {
    const MARBLE = 0xe3ded2, DARK = 0x39424e;
    p.shell(MARBLE, 'marble');
    // lobby: pillars, cash machines, the rope, the counter
    for (const x of [-6.5, 6.5]) for (const z of [2.6, 5.6]) p.block(0.55, CEILING, 0.55, 0xd2ccbc, x, z);
    for (let z = 1.4; z < 6; z += 1.5) {
      p.block(0.55, 1.6, 0.8, DARK, -10.55, z, 'shine');
      p.box(0.02, 0.3, 0.45, 0x6fd0ff, -10.26, 1.05, z, 0, 'glow');
    }
    for (let x = -3; x <= 3; x += 1.5) { p.rod(0.03, 0.95, 0xc9a94a, x, 0, 4.6, 'shine', 8); p.ball(0.05, 0xc9a94a, x, 0.98, 4.6, 'shine'); }
    p.box(6, 0.04, 0.04, 0x8a2f28, 0, 0.86, 4.6);
    p.counter(-10.2, 8, 1.5, DARK);
    p.counter(0, 8, 14.6, DARK);
    p.counter(10.2, 8, 1.5, DARK);
    p.walls.push(p.cx - 11, p.cz + 8, p.cx - 9.4, p.cz + 8, 1.05, p.cx + 9.4, p.cz + 8, p.cx + 11, p.cz + 8, 1.05);
    for (let x = -6; x <= 6; x += 3) p.register(x, 8);
    p.banner(2.7, 8, 5, 0x2f7de1);
    // the manager's office
    p.wall(-11, 11, -4, 11);
    p.wall(-4, 11, -4, 12.4);
    p.wall(-4, 14, -4, 17);
    p.table(-8, 14, 2, 0.95, 0x6a4a34);
    p.chair(-8, 15, Math.PI, 0x2b2f36);
    p.screen(-8.3, 0.79, 14.2, 0.6, 0.36, 0);
    p.plant(-10.3, 16.2);
    p.picture(-10.88, 1.3, 13, Math.PI / 2);
    const card = p.thing('keycard', -7.4, 0.79, 13.8, 0.4);
    p.point(-7.4, 12.9, { label: 'Take the manager’s keycard', do: 'take', key: 'card', piece: card });
    // security room
    p.wall(11, 11, 4, 11);
    p.wall(4, 11, 4, 12.4);
    p.wall(4, 14, 4, 17);
    p.block(3, 1, 0.7, DARK, 8, 16.2);
    for (let i = 0; i < 6; i++) p.screen(6.9 + (i % 3) * 1.1, 1.15 + Math.floor(i / 3) * 0.55, 16.7, 0.9, 0.46, 0, 0x4a6b52);
    p.point(8, 15.2, { label: 'Switch off the cameras', do: 'cameras', time: 4, clip: 'work_table' });
    // the vault
    p.wall(-11, 17, -1.3, 17, CEILING, 0x6c737c, 0.4);
    p.wall(1.3, 17, 11, 17, CEILING, 0x6c737c, 0.4);
    p.box(2.6, CEILING - 2.6, 0.4, 0x6c737c, 0, 2.6, 17);
    p.lock('vault', -1.3, 17, 1.3, 17, { h: 2.6, color: 0x9aa4b0 });
    p.point(0, 16.3, { label: (run) => (run.have.card ? 'Drill the vault' : 'Vault door: it wants a keycard'), do: 'open', door: 'vault', need: 'card', time: 18, clip: 'work_mid', noise: 9 });
    for (let x = -10.4; x <= 10.4; x += 0.62) for (let y = 0.3; y < 2.2; y += 0.34) p.box(0.56, 0.3, 0.12, 0xa8a08c, x, y, 23.85, 0, 'shine');
    for (const x of [-4, 0, 4]) {
      p.trolley(x, 21);
      p.point(x, 19.9, { label: 'Bag the cash', do: 'loot', worth: 3500, piece: p.cash(x, 21), time: 3, clip: 'work_mid' });
    }
    p.point(-8.5, 22.8, { label: 'Break open the deposit boxes', do: 'loot', worth: 1800, time: 9, clip: 'work_mid', noise: 6 });
    // who is here
    for (const x of [-2.2, 2.2]) p.block(1.5, 1.15, 0.45, 0x4a5d46, x, 2.3);
    p.guard([[-8, 3.9], [8, 3.9], [8, 6.4], [-8, 6.4]], { kind: 'guard' });
    p.guard([[0, 10], [0, 15.6]], { kind: 'guard', keys: 'card', hint: 'a keycard' });
    p.guard([[7, 13.2], [6, 12.4], [2, 10]], { kind: 'guard', slow: true });
    p.eye(10.5, 0.6, -Math.PI / 3, { sweep: 0.55, range: 11 });
    p.eye(-3.6, 16.6, Math.PI * 0.82, { sweep: 0.45, range: 8 });
    p.way([0, 2], [-9, 5], [9, 5], [-8.8, 9.2], [8.8, 9.2], [0, 10], [0, 15.6], [-5, 13.2], [-7, 12.2], [5, 13.2], [7, 13.5], [0, 16.4], [0, 19], [-4, 19], [4, 19]);
  } },

  jeweller: { size: [16, 17], seed: 23, build(p) {
    const WALLS = 0x596178;
    p.shell(WALLS, 'carpet');
    for (const [x, z] of [[-5, 3.4], [0, 3.4], [5, 3.4], [-5, 7], [0, 7], [5, 7]]) {
      p.block(1.5, 0.85, 0.8, 0x5b3a26, x, z, 'shine');
      p.box(1.5, 0.04, 0.8, 0x1b1d26, x, 0.85, z);
      for (const sx of [-0.73, 0.73]) for (const sz of [-0.38, 0.38]) p.box(0.04, 0.3, 0.04, 0xc9a94a, x + sx, 0.85, z + sz, 0, 'shine');
      p.box(1.5, 0.04, 0.04, 0xc9a94a, x, 1.15, z - 0.38, 0, 'shine');
      p.box(1.5, 0.04, 0.04, 0xc9a94a, x, 1.15, z + 0.38, 0, 'shine');
      const jewels = p.piece(() => {
        for (let i = 0; i < 12; i++) p.ball(0.028 + p.random() * 0.022, p.pick([0xbfe9ff, 0xffd75e, 0xff7a9c, 0x8dffb0, 0xffffff]), x - 0.55 + (i % 6) * 0.22, 0.93, z - 0.14 + Math.floor(i / 6) * 0.28, 'glow');
      });
      p.point(x, z - 0.85, { do: 'case', worth: 900, piece: jewels, clip: 'work_table',
        label: (run) => (run.loud() ? 'Smash the case' : 'Cut the glass') });
    }
    p.banner(2.6, p.d - 0.2, 4, 0xd9b45a);
    // the back room
    p.wall(-8, 11.5, 5, 11.5, CEILING, WALLS);
    p.wall(6.6, 11.5, 8, 11.5, CEILING, WALLS);
    p.block(1.1, 1.4, 0.9, 0x4a5058, -6.4, 16.3, 'shine');
    p.rod(0.16, 0.08, 0xc9a94a, -6.4, 0.82, 15.82, 'shine');
    p.point(-6.4, 15.2, { label: 'Crack the safe', do: 'loot', worth: 5200, time: 15, clip: 'crouch', noise: 4 });
    p.box(0.7, 0.9, 0.14, 0x8b9096, 7.8, 0.9, 15.4, Math.PI / 2, 'shine');
    p.box(0.1, 0.1, 0.02, 0x4ade80, 7.7, 1.55, 15.4, Math.PI / 2, 'glow');
    p.point(7, 15.4, { label: 'Disarm the alarm box', do: 'cameras', time: 5, clip: 'work_mid' });
    p.table(1, 15.6, 2.2, 0.9, 0x6a4a34);
    p.chair(1, 14.6, 0);
    p.guard([[-6.5, 5.2], [6.5, 5.2], [6.5, 9.4], [-6.5, 9.4]], { kind: 'guard' });
    p.guard([[4, 14], [-3, 14]], { kind: 'guard' });
    p.eye(-7.5, 0.6, Math.PI / 4, { sweep: 0.6, range: 11 });
    p.eye(7.5, 11, -Math.PI * 0.7, { sweep: 0.55, range: 10 });
    p.way([0, 1.5], [-6.5, 2], [6.5, 2], [-6.5, 9.4], [6.5, 9.4], [0, 9.4], [5.8, 10.6], [5.8, 12.8], [0, 13.4], [-6, 13.5], [-2.5, 5.2], [2.5, 5.2]);
  } },

  museum: { size: [20, 30], seed: 31, build(p) {
    const WALLS = 0xd8d2c6, RED = 0x6e2b2b;
    p.shell(WALLS, 'boards');
    const art = (x, z, yaw, worth) => {
      const piece = p.piece(() => p.picture(x, 1.1, z, yaw, 1.5, 1.05));
      p.point(x + Math.sin(yaw) * -0.9, z + Math.cos(yaw) * -0.9, { label: 'Cut the painting from its frame', do: 'loot', worth, piece, time: 5, clip: 'work_mid' });
    };
    // first gallery
    for (const [x, z] of [[-5, 5], [5, 5]]) {
      p.block(0.7, 1, 0.7, 0xf0ece2, x, z);
      p.ball(0.24, 0x8a8f94, x, 1.24, z, 'shine');
      p.box(0.2, 0.3, 0.2, 0x8a8f94, x, 1.4, z, 0.5, 'shine');
    }
    p.wall(-10, 10, -2, 10);
    p.wall(2, 10, 10, 10);
    art(-9.85, 6, -Math.PI / 2, 2400);
    art(9.85, 6, Math.PI / 2, 2400);
    // the long gallery, and its beams; a side passage holds the fuses
    p.wall(-5, 10, -5, 14);
    p.wall(-5, 16, -5, 21);
    p.wall(5, 10, 5, 21);
    p.beam(-5, 12.5, 5, 12.5, 0.45, 4, 0.55, 0);
    p.beam(-5, 15, 5, 15, 1.35, 5, 0.8, 1.3);
    p.beam(-5, 17.5, 5, 17.5, 0.45, 3.4, 0.5, 2.1);
    p.beam(-5, 19.5, 5, 19.5, 1.35, 4.4, 0.6, 0.6);
    p.box(0.14, 1, 0.8, 0x8b9096, -9.9, 0.8, 19, 0, 'shine');
    p.box(0.02, 0.1, 0.1, 0xf87171, -9.8, 1.65, 19, 0, 'glow');
    p.point(-9, 19, { label: 'Pull the laser fuse', do: 'fuse', time: 5, clip: 'work_mid' });
    for (const z of [12.5, 17.5]) p.block(1.2, 0.45, 0.5, 0x3a3a3c, -8.6, z);
    art(9.85, 16, Math.PI / 2, 3200);
    // the far room and the stone
    p.wall(-10, 21, -1.8, 21);
    p.wall(1.8, 21, 10, 21);
    p.box(5, 0.012, 5, RED, 0, 0, 26);
    p.block(0.8, 1, 0.8, 0x22242a, 0, 26, 'shine');
    const stone = p.piece(() => {
      p.ball(0.17, 0x6fd6ff, 0, 1.2, 26, 'glow');
      p.box(0.18, 0.18, 0.18, 0xbfefff, 0, 1.11, 26, 0.8, 'glow');
    });
    for (const sx of [-0.36, 0.36]) for (const sz of [-0.36, 0.36]) p.box(0.03, 0.55, 0.03, 0xc9a94a, sx, 1, 26 + sz, 0, 'shine');
    p.point(0, 25, { label: 'Lift the Halloran stone', do: 'loot', worth: 16000, piece: stone, time: 6, clip: 'work_table' });
    for (const x of [-6, 6]) { p.block(0.5, 1.1, 0.5, 0xc9a94a, x, 24, 'shine'); p.ball(0.2, 0xd9b45a, x, 1.3, 24, 'shine'); }
    for (const x of [-2.2, 2.2]) p.block(1.5, 1.15, 0.45, 0x8f8a7e, x, 2.3);
    p.guard([[-7, 4.2], [7, 4.2], [7, 8.4], [-7, 8.4]], { kind: 'guard' });
    p.guard([[-7.5, 11.5], [-7.5, 19]], { kind: 'guard' });
    p.guard([[-6, 23], [6, 23], [6, 28.6], [-6, 28.6]], { kind: 'guard', keys: 'fuse', hint: 'the fuse map' });
    p.eye(0, 29.6, Math.PI, { sweep: 0.9, range: 9 });
    p.way([0, 2], [-7, 4], [7, 4], [0, 9], [0, 11], [0, 16], [0, 20.2], [0, 22], [-7.5, 11.5], [-7.5, 15], [-3, 15], [-7.5, 19], [-6, 23], [6, 23], [-3, 26], [3, 26], [0, 28.6]);
  } },

  // the ship repair yard on the East River: in the city itself, driven to, not gone into
  shipyard: { size: [YARD.length, YARD.half * 2], open: true, field: true, seed: 41, build: (p) => shipyard(p) },
};

// a tied black sack, lumpy and soft
export function sack(p, x, z, r) {
  const g = new THREE.SphereGeometry(r, 14, 10);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const vx = at.getX(i), vy = at.getY(i), vz = at.getZ(i);
    const lump = 1 + Math.sin(vx * 17 + z) * Math.sin(vy * 13 + x) * Math.sin(vz * 19) * 0.3;
    // sagging onto the ground, pinched at the neck
    const pinch = vy > r * 0.6 ? 0.45 : vy < 0 ? 1.15 : 1;
    at.setXYZ(i, vx * lump * pinch, Math.max(-r * 0.6, vy * lump * 0.85), vz * lump * pinch);
  }
  g.computeVertexNormals();
  p.add(g, 0x121316, x, r * 0.55, z, p.random() * 6, 'shine');
}

// a street skip with its lids
export function skip(p, x, z, colour) {
  p.box(1.1, 1.05, 1.9, colour, x, 0.14, z, 0, 'shine');
  for (const s of [-0.48, 0.48]) p.box(1.14, 0.06, 0.92, 0x17191b, x, 1.2, z + s);
  p.box(1.18, 0.07, 1.96, 0x22262a, x, 1.12, z, 0, 'shine');
  for (let k = -0.7; k <= 0.7; k += 0.35) p.box(1.13, 0.85, 0.05, 0x1f3b30, x, 0.2, z + k, 0, 'shine');
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.8, 0.8]) p.ball(0.09, 0x101114, x + sx, 0.09, z + sz);
  p.solid(x, z, 1.1, 1.9, 1.2);
}


// a soft round spot, for light lying on the ground
let GLOW = null;
function glow() {
  if (GLOW) return GLOW;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.55, 'rgba(255,255,255,.4)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  GLOW = new THREE.CanvasTexture(c);
  GLOW.colorSpace = THREE.SRGBColorSpace;
  return GLOW;
}

const SIGNS = { plate: ['#22313a', '#e9ecea', '#9fb0b6'], chart: ['#dfe0da', '#1b1d20', '#dfe0da'],
  stop: ['#c8271c', '#ffffff', '#ffffff'], warn: ['#f2c31b', '#141414', '#141414'], info: ['#e9e7df', '#14264a', '#14264a'],
  name: ['#14264a', '#f4efe0', '#d9a43a'], hull: ['#23262b', '#e8e6df', '#23262b'],
};

// a painted board: the first line big, the rest under it
// every notice of a prison on one sheet, and all of them drawn at once
function atlas(p, group, own) {
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d'), put = new Map(), parts = [];
  sheet.width = sheet.height = 1024;
  let x = 0, y = 0, tall = 0;
  for (const s of p.signs) {
    const key = `${s.w}|${s.h}|${s.lines.join('/')}`;
    if (!put.has(key)) {
      const small = s.w < 0.6, map = board(s), w = small ? 96 : 480, h = Math.round(w * s.h / s.w);
      if (x + w > 1024) { x = 0; y += tall + 4; tall = 0; }
      g.drawImage(map.image, x, y, w, h);
      put.set(key, [x / 1024, 1 - (y + h) / 1024, w / 1024, h / 1024]);
      x += w + 4; tall = Math.max(tall, h);
    }
    const [u, v, w, h] = put.get(key), q = new THREE.PlaneGeometry(s.w, s.h), uv = q.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * w, v + uv.getY(i) * h);
    parts.push(q.rotateY(s.yaw).translate(p.cx + s.x, s.y, p.cz + s.z));
  }
  if (!parts.length) return;
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.55 }), mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.receiveShadow = true;
  group.add(mesh);
  own.push(material, map);
}

function board({ w, h, lines, style }) {
  const [back, ink, edge] = SIGNS[style] || SIGNS.info;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.max(32, Math.round(512 * h / w));
  const g = c.getContext('2d');
  g.fillStyle = back;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = edge;
  g.lineWidth = Math.max(3, c.height * 0.035);
  g.strokeRect(g.lineWidth, g.lineWidth, c.width - g.lineWidth * 2, c.height - g.lineWidth * 2);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const shares = lines.map((_, i) => (i ? 0.62 : 1)), total = shares.reduce((a, v) => a + v, 0);
  let y = c.height * 0.08;
  lines.forEach((words, i) => {
    const tall = c.height * 0.84 * shares[i] / total;
    g.font = `800 ${Math.round(tall * 0.78)}px "Arial Narrow", Arial, sans-serif`;
    g.fillText(words, c.width / 2, y + tall / 2, c.width * 0.9);
    y += tall;
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// one diamond of chain-link, to be repeated
let LINK = null;
function link() {
  if (LINK) return LINK;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#b9bec6';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath();
  g.stroke();
  LINK = new THREE.CanvasTexture(c);
  LINK.wrapS = LINK.wrapT = THREE.RepeatWrapping;
  LINK.colorSpace = THREE.SRGBColorSpace;
  LINK.anisotropy = 8;
  return LINK;
}

// scanned floors for the ones indoors
const SCANS = { slab: ['concrete_floor_02', 0xa3a198, { even: 0.62, bump: 0.7, rough: 0.8 }], lino: ['interior_tiles', 0xa9ada3], tiles: ['terrazzo_tiles', null], carpet: ['dirty_carpet', 0x59303a], boards: ['wood_floor', null], marble: ['marble_01', null] };

// build one at (cx, cz)
export function buildMap(id, cx, cz, spec = MAPS[id]) {
  const [w, d] = spec.size;
  const p = new Layout(cx, cz, w, d, spec.seed);
  spec.build(p);
  const group = new THREE.Group(), own = [];
  const mats = { ...finishes(), block: masonry() }, lit = (material) => material;
  mats.glow = mats.glow.clone();
  own.push(mats.glow);
  // its lamps are laid on the ground with all the others: field.js
  const lamps = p.pools.map(([x, z, r, tint, y]) => { const c = new THREE.Color(tint); return { x: cx + x, y, z: cz + z, r, colour: [c.r, c.g, c.b] }; });
  const mesh = (lists, parent) => {
    for (const [finish, list] of Object.entries(lists)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list), mats[finish === 'keep' ? 'shine' : finish]);
      m.receiveShadow = m.castShadow = finish !== 'glow';
      parent.add(m);
      for (const g of list) g.dispose();
    }
    return parent;
  };
  mesh(p.lists, group);
  if (p.stacks.length) {
    const { group: stacks, own: theirs } = containers(p.stacks, lit);
    group.add(stacks);
    own.push(...theirs);
  }
  const movers = {};
  for (const { name, geometry, x, y, z } of p.movers) {
    const m = (movers[name] = new THREE.Mesh(geometry, mats.shine));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  let floor = [0.4, 0.38, 0.35];
  const pieces = p.pieces.map((lists) => { const g = mesh(lists, new THREE.Group()); group.add(g); return g; });
  for (const { x0, z0, x1, z1, kind, y } of p.grounds) {
    const out = OUTSIDE[kind];
    if ((!spec.open || spec.prison) && SCANS[kind]) {
      const [name, tint, calm] = SCANS[kind], material = surface(name, tint, calm);
      const under = new THREE.Mesh(measured(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), span(name)), material);
      under.position.set(cx + (x0 + x1) / 2, y, cz + (z0 + z1) / 2);
      under.receiveShadow = true;
      group.add(under);
      own.push(under.geometry, material);
      floor = material.userData.mean;
      continue;
    }
    const map = (out ? grain() : floorMap(kind)).clone();
    map.needsUpdate = true;
    const metres = out ? out[1] : 2.4;
    map.repeat.set((x1 - x0) / metres, (z1 - z0) / metres);
    const material = lit(new THREE.MeshStandardMaterial({ map, color: out ? out[0] : 0xffffff, roughness: kind === 'water' ? 0.15 : kind === 'carpet' ? 0.95 : 0.7, metalness: kind === 'water' ? 0.3 : 0 }));
    const under = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), material);
    under.position.set(cx + (x0 + x1) / 2, y, cz + (z0 + z1) / 2);
    under.receiveShadow = true;
    group.add(under);
    own.push(under.geometry, material, map);
  }
  if (p.fences.length) {
    const sheets = p.fences.map(({ x0, z0, x1, z1, h }) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const g = new THREE.PlaneGeometry(len, h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.22, uv.getY(i) * h / 0.22);
      g.rotateY(Math.atan2(-(z1 - z0), x1 - x0)).translate(cx + (x0 + x1) / 2, h / 2, cz + (z0 + z1) / 2);
      return g;
    });
    const material = lit(new THREE.MeshStandardMaterial({ map: link(), alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 }));
    const wire = new THREE.Mesh(mergeGeometries(sheets), material);
    for (const g of sheets) g.dispose();
    group.add(wire);
    own.push(wire.geometry, material);
  }
  if (spec.prison) atlas(p, group, own);
  const boards = new Map();           // the same words are painted once
  if (!spec.prison) for (const spec of p.signs) {
    const key = `${spec.style}|${spec.w}|${spec.h}|${spec.lines.join('/')}`;
    if (!boards.has(key)) {
      const map = board(spec);
      const material = new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 });
      boards.set(key, material);
      own.push(material, map);
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), boards.get(key));
    mesh.position.set(cx + spec.x, spec.y, cz + spec.z);
    mesh.rotation.y = spec.yaw;
    group.add(mesh);
    own.push(mesh.geometry);
  }
  if (p.pools.length && !spec.field && !spec.prison) {
    const map = glow();
    const colour = new THREE.Color();
    const discs = p.pools.map(([x, z, r, tint]) => {
      const g = new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2).translate(cx + x, 0.035, cz + z);
      colour.set(tint);
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < g.attributes.position.count; i++) colour.toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    });
    const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
    const lit = new THREE.Mesh(mergeGeometries(discs), material);
    for (const g of discs) g.dispose();
    group.add(lit);
    own.push(lit.geometry, material);
  }
  if (p.ceiling) {
    const material = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.95 });
    const over = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), material);
    over.position.set(cx, CEILING, cz + d / 2);
    group.add(over);
    own.push(material);
  }
  p.fit?.make(group).catch((e) => console.error('map:', e));
  const dispose = () => {
    p.fit?.dispose();
    group.removeFromParent();
    group.traverse((o) => o.geometry?.dispose());
    for (const thing of own) thing.dispose();
  };
  const [sx, sz, syaw, sy = 0] = p.spawn || [0, 1.2, 0];
  return {
    id, group, pieces, dispose, movers, lamps, cx, cz, w, d, open: !!spec.open, ceiling: !!p.ceiling, tall: CEILING, glow: mats.glow,
    parts: spec.open ? null : p.parts, windows: [], skins: { wall: [0.4, 0.38, 0.35], floor, ceiling: [0.78, 0.76, 0.7] },
    things: p.things, walls: p.walls, spots: p.spots, guards: p.guards, cameras: p.cameras, lasers: p.lasers, doors: p.doors,
    nodes: p.nodes, crowd: p.crowd, restricted: p.restricted, openTo: p.open_to, roofs: p.roofs, loud: p.loud,
    field: !!spec.field, marks: p.marks, shapes: (p.shapes || []).sort((a, b) => a[6] - b[6]), cars: p.cars.map((c) => ({ ...c, x: cx + c.x, z: cz + c.z })),
    welds: p.welds.map(([x, y, z]) => [cx + x, y, cz + z]), low: p.low,
    lights: p.pools.map(([x, z, r]) => [cx + x, cz + z, r]),
    spawn: { x: cx + sx, y: sy, z: cz + sz, yaw: syaw },
    uppers: p.uppers, floors: p.floors, lids: p.lids, ramps: p.ramps, ways: p.ways, prison: spec.prison, house: p.house, block: p.block,
    door: { x: cx + sx, z: cz + sz },
    exit: p.exit === null ? null : { x: cx, z: cz + 0.8 },
  };
}
