// The East Village from the survey data: ground, paint, curbs, buildings with
// photo facades, fire escapes, shop signs, trees and street furniture, and the
// walls everything collides with.
import * as THREE from 'three';
import { wear } from './street/ground.js';
import { WIDE, pair, spot as stretched } from './scale.js';
import { Venues, LOTS } from './venues.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp } from './util.js';
import { Buildings } from './bldgen/index.js';

export const ROAD_Y = 0.02;
export const WALK_Y = 0.15;
const CHUNK = 160;
const EDGE = 700 * WIDE;   // half width of the hand-made ground; state.js takes over past it
const CELL = 8;

// how far into the night it is: windows glass over by day and light up after dark
export const NIGHT = { value: 0 };

const NEAR_TREES = 18, FAR_TREES = 48;     // drawn at once

export class World {
  constructor() {
    this.group = new THREE.Group();
    this.culled = [];
    this.props = [];
    this.walls = new Map();      // cell -> segments
    this.blocks = [];            // building polygons
    this.ramps = [];
    this.seg = 0;
    this.tagged = new Map();
    this.outside = null;         // ground height beyond the city, when streamed
    this.decks = [];             // flat made ground out over water: { x0, x1, z0, z1, y }
  }

  async build(buildings, streets, tex, treeModel) {
    this.streets = streets;
    await this.#map(streets.map);
    this.#ground(streets, buildings.parks, tex);
    await this.#buildings(buildings.buildings);
    this.lamps = this.#lampSpots(buildings.street.lamps, streets.curbs);
    this.#furniture(buildings.street);
    this.#trees(buildings.trees, treeModel);
  }

  // ---- what is underfoot ----

  async #map(map) {
    const bytes = Uint8Array.from(atob(map.gzip), (c) => c.charCodeAt(0));
    const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    this.cells = new Uint8Array(out);
    this.map = map;
  }

  // 0 yard, 1 road, 2 sidewalk
  surfaceAt(x, z) {
    const m = this.map;
    const c = Math.floor((x - m.x0) / m.cell);
    const r = Math.floor((z - m.z0) / m.cell);
    if (c < 0 || r < 0 || c >= m.w || r >= m.h) return 0;
    return this.cells[r * m.w + c];
  }

  // somewhere a car could be left; outside the city the streets themselves say so
  onRoad(x, z) {
    return this.outside?.(x, z) != null || this.surfaceAt(x, z) === 1;
  }

  // the deck under this spot, if any
  deckAt(x, z) { return this.decks.find((d) => x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1); }

  heightAt(x, z) {
    const deck = this.deckAt(x, z);
    if (deck) return deck.y;
    const beyond = this.outside?.(x, z);
    if (beyond != null) return beyond;
    const s = this.surfaceAt(x, z);
    return s === 1 ? ROAD_Y : s === 2 ? WALK_Y : 0;
  }

  // ---- walls ----

  addWall(ax, az, bx, bz, top) {
    const s = { ax, az, bx, bz, top, id: this.seg++ };
    for (const key of this.#cellsOf(s)) {
      if (!this.walls.has(key)) this.walls.set(key, []);
      this.walls.get(key).push(s);
    }
    return s;
  }

  *#cellsOf({ ax, az, bx, bz }) {
    const x0 = Math.floor(Math.min(ax, bx) / CELL), x1 = Math.floor(Math.max(ax, bx) / CELL);
    const z0 = Math.floor(Math.min(az, bz) / CELL), z1 = Math.floor(Math.max(az, bz) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) yield i * 100000 + j;
  }

  // five numbers a wall: ax, az, bx, bz, top
  addWalls(tag, list) {
    const added = [];
    for (let k = 0; k < list.length; k += 5) added.push(this.addWall(list[k], list[k + 1], list[k + 2], list[k + 3], list[k + 4]));
    this.tagged.set(tag, added);
  }

  dropWalls(tag) {
    this.dropSegments(this.tagged.get(tag));
    this.tagged.delete(tag);
  }

  dropSegments(list) {
    const gone = new Set(list);
    const cells = new Set();
    for (const s of gone) for (const key of this.#cellsOf(s)) cells.add(key);
    for (const key of cells) {
      const left = this.walls.get(key).filter((s) => !gone.has(s));
      if (left.length) this.walls.set(key, left);
      else this.walls.delete(key);
    }
  }

  // a car takes a post, hydrant or bin with it: returns it as a loose thing
  knock(prop) {
    prop.gone = true;
    const group = new THREE.Group();
    const none = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), box = new THREE.Box3();
    for (const { mesh, i } of prop.parts) {
      mesh.getMatrixAt(i, m);
      const piece = new THREE.Mesh(mesh.geometry, mesh.material);
      m.decompose(piece.position, piece.quaternion, piece.scale);
      piece.castShadow = true;
      group.add(piece);
      mesh.setMatrixAt(i, none);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox);
    }
    const middle = new THREE.Vector3(prop.x, this.heightAt(prop.x, prop.z) + (box.min.y + box.max.y) / 2, prop.z);
    group.position.copy(middle);
    for (const piece of group.children) piece.position.sub(middle);
    if (prop.walls) this.dropSegments(prop.walls);
    return group;
  }

  near(x, z, r, found = new Set()) {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const list = this.walls.get(i * 100000 + j);
        if (list) for (const s of list) found.add(s);
      }
    }
    return found;
  }

  // pushes a circle out of the walls; returns how far it was moved, or null
  pushCircle(p, r, y = 0) {
    let mx = 0, mz = 0;
    for (const s of this.near(p.x, p.z, r)) {
      if (y > s.top || (s.base != null && y + 1.7 < s.base)) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const t = clamp(((p.x - s.ax) * dx + (p.z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const ox = p.x - (s.ax + dx * t), oz = p.z - (s.az + dz * t);
      const d = Math.hypot(ox, oz);
      if (d < r && d > 1e-5) {
        const k = (r - d) / d;
        p.x += ox * k; p.z += oz * k;
        mx += ox * k; mz += oz * k;
      }
    }
    return mx || mz ? { x: mx, z: mz } : null;
  }

  // how far along a ray the first wall is (or max)
  // `through`: past whatever can be seen through, as bars and wire
  rayWalls(o, d, max, through = false) {
    const found = new Set();
    for (let t = 0; t <= max + 4; t += 6) this.near(o.x + d.x * Math.min(t, max), o.z + d.z * Math.min(t, max), 4, found);
    let best = max;
    this.hitWall = null;
    for (const s of found) {
      if (through && s.thin) continue;
      const ex = s.bx - s.ax, ez = s.bz - s.az;
      const cross = d.x * ez - d.z * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((s.ax - o.x) * ez - (s.az - o.z) * ex) / cross;
      const u = ((s.ax - o.x) * d.z - (s.az - o.z) * d.x) / cross;
      if (t > 0 && t < best && u >= 0 && u <= 1 && o.y + d.y * t <= s.top && !(o.y + d.y * t < s.base)) { best = t; this.hitWall = s; }
    }
    return best;
  }

  inBuilding(x, z, margin = 0) {
    for (const b of this.blocks) {
      if (x < b.x0 - margin || x > b.x1 + margin || z < b.z0 - margin || z > b.z1 + margin) continue;
      let inside = false;
      const p = b.polygon;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  }

  // ---- stunt ramps ----

  addRamp(x, z, yaw, length = 7, width = 3.6, rise = 1.7) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    this.ramps.push({ x, z, fx, fz, length, width, rise, base: this.heightAt(x, z) });
    const shape = new THREE.BufferGeometry();
    const h = width / 2, l = length;
    const v = [-h, 0, 0, h, 0, 0, h, rise, l, -h, rise, l, -h, 0, l, h, 0, l];
    shape.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    shape.setIndex([0, 2, 1, 0, 3, 2, 3, 5, 2, 3, 4, 5, 0, 4, 3, 1, 2, 5]);
    const flat = shape.toNonIndexed();
    flat.computeVertexNormals();
    const mesh = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ color: 0xd9a521, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }));
    mesh.position.set(x, this.heightAt(x, z), z);
    mesh.rotation.y = yaw;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  // the floor a car or a person stands on, ramps included
  // `y` is where whoever asks is standing: up on the railway or a stair, that is
  // the floor for them. Without it, the floor is the ground
  // `own` is the height of someone who walks the streets: an interstate over his head
  // is no floor of his, even with the player up on it
  floorAt(x, z, y = null, own = null) {
    let h = this.heightAt(x, z);
    for (const r of this.ramps) {
      const dx = x - r.x, dz = z - r.z;
      const along = dx * r.fx + dz * r.fz;
      const side = dx * r.fz - dz * r.fx;
      if (along >= 0 && along <= r.length && Math.abs(side) <= r.width / 2) h = Math.max(h, r.base + r.rise * along / r.length);
    }
    const up = y != null && this.upper ? this.upper(x, z, y) : null;
    if (up != null && up > h) h = up;
    // the bridges out in the country (giga/bridges.js): on one or under it
    const deck = this.bridge ? this.bridge(x, z, y, own) : null;
    if (deck != null && deck > h) h = deck;
    return h;
  }

  // ---- the ground ----

  #ground(streets, parks, tex) {
    const laid = (name, tint, metres, rough) => {
      const map = tex.tile(`/assets/textures/city/${name}_color.jpg`, metres);
      const normalMap = tex.tile(`/assets/textures/city/${name}_normal.jpg`, metres, false);
      return new THREE.MeshStandardMaterial({ map, normalMap, color: tint, roughness: rough });
    };
    const flat = (positions, material, order = 0) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const uv = [], normal = [];
      for (let i = 0; i < positions.length; i += 3) {
        uv.push(positions[i], -positions[i + 2]);
        normal.push(0, 1, 0);
      }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      mesh.renderOrder = order;
      this.group.add(mesh);
    };
    // a triangle wound so that it faces up
    const tri = (out, ax, az, bx, bz, cx, cz, y) => {
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) out.push(ax, y, az, cx, y, cz, bx, y, bz);
      else out.push(ax, y, az, bx, y, bz, cx, y, cz);
    };
    const surfaces = [
      ['road', ROAD_Y, laid('asphalt_02', 0x8b8e94, 4.0, 0.92)],
      ['parking', ROAD_Y + 0.003, laid('asphalt_02', 0x74757a, 3.0, 0.95)],
      ['sidewalk', WALK_Y, laid('concrete_pavement', 0xc9c8c2, 2.2, 0.88)],
      ['median', WALK_Y + 0.004, laid('concrete_pavement', 0xa9a89f, 2.2, 0.9)],
    ];
    this.ground = Object.fromEntries(surfaces.map(([name, , material]) => [name, material]));
    // the flags lie square to the numbered streets, which are not square to north
    let longest = 0, grid = 0;
    for (const road of streets.roads) {
      if (road.name !== 'East 7th Street') continue;
      const [a, b] = [road.points[0], road.points[road.points.length - 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len > longest) { longest = len; grid = Math.atan2(b[1] - a[1], b[0] - a[0]); }
    }
    for (const [name, , material] of surfaces) wear(material, name === 'sidewalk' || name === 'median' ? 'flags' : 'tarmac', grid);
    this.parks = parks;
    for (const [name, y, material] of surfaces) {
      const { v, i } = streets.surfaces[name];
      const out = [];
      for (let k = 0; k < i.length; k += 3) {
        const [a, b, c] = [i[k], i[k + 1], i[k + 2]];
        if ([a, b, c].some((n) => Math.abs(v[n * 2]) > EDGE || Math.abs(v[n * 2 + 1]) > EDGE)) continue;
        tri(out, v[a * 2], v[a * 2 + 1], v[b * 2], v[b * 2 + 1], v[c * 2], v[c * 2 + 1], y);
      }
      flat(out, material);
    }
    const base = [];
    tri(base, -EDGE, -EDGE, EDGE, -EDGE, EDGE, EDGE, -0.02);
    tri(base, -EDGE, -EDGE, EDGE, EDGE, -EDGE, EDGE, -0.02);
    flat(base, laid('concrete_pavement', 0x57554f, 3.0, 0.95));

    const grass = [];
    for (const park of parks) {
      const pts = park.polygon.map((p) => new THREE.Vector2(p[0], p[1]));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
        tri(grass, pts[a].x, pts[a].y, pts[b].x, pts[b].y, pts[c].x, pts[c].y, park.kind === 'park' ? WALK_Y + 0.012 : WALK_Y + 0.014);
      }
    }
    flat(grass, new THREE.MeshStandardMaterial({ map: tex.grass(), color: 0x9fb87f, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));

    for (const [quads, colour] of [[streets.white, 0xc9c8bf], [streets.yellow, 0xd09a18]]) {
      const out = [];
      for (let k = 0; k < quads.length; k += 8) {
        const q = quads.slice(k, k + 8);
        tri(out, q[0], q[1], q[2], q[3], q[4], q[5], 0.027);
        tri(out, q[0], q[1], q[4], q[5], q[6], q[7], 0.027);
      }
      const paint = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
      wear(paint, 'paint');
      flat(out, paint, 1);
    }

    // granite curbs: a top strip and a face down to the gutter
    const tops = [], faces = [], fn = [];
    const c = streets.curbs;
    for (let k = 0; k < c.length; k += 5) {
      const [ax, az, bx, bz, side] = [c[k], c[k + 1], c[k + 2], c[k + 3], c[k + 4]];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const ox = -(bz - az) / len * side, oz = (bx - ax) / len * side;
      const y = WALK_Y + 0.008;
      tri(tops, ax + ox * 0.03, az + oz * 0.03, bx + ox * 0.03, bz + oz * 0.03, bx - ox * 0.16, bz - oz * 0.16, y);
      tri(tops, ax + ox * 0.03, az + oz * 0.03, bx - ox * 0.16, bz - oz * 0.16, ax - ox * 0.16, az - oz * 0.16, y);
      const [px, pz, qx, qz] = [ax + ox * 0.03, az + oz * 0.03, bx + ox * 0.03, bz + oz * 0.03];
      faces.push(px, 0, pz, qx, 0, qz, qx, y, qz, px, 0, pz, qx, y, qz, px, y, pz);
      for (let n = 0; n < 6; n++) fn.push(ox, 0, oz);
    }
    flat(tops, new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.8 }));
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
    fg.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
    this.group.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x65625d, roughness: 0.9, side: THREE.DoubleSide })));
  }

  // ---- buildings ----

  async #buildings(all) {
    // a few low lots give way to the car wash, the repair shop and the pumps
    const lots = [];
    const list = all.filter((b) => {
      const lot = LOTS.find((l) => l.bin === b.bin);
      if (lot) lots.push({ ...lot, polygon: b.polygon });
      return !lot;
    });
    for (const b of list) {
      const poly = b.polygon;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const h = Math.max(3.5, b.height);
      this.blocks.push({ polygon: poly, x0, x1, z0, z1, h });
    }
    // every wall is solid, and all must be known before any is planned
    for (const b of this.blocks) {
      b.polygon.forEach((a, i) => {
        const e = b.polygon[(i + 1) % b.polygon.length];
        if (Math.hypot(e[0] - a[0], e[1] - a[1]) >= 0.05) this.addWall(a[0], a[1], e[0], e[1], b.h);
      });
    }
    const { places, docks } = await (await fetch('/src/bldgen/places.json')).json();
    places.forEach(stretched);
    docks.forEach(pair);
    this.docks = docks;
    this.buildings = new Buildings(this, list, places, NIGHT);
    this.facade = this.buildings.material;
    this.group.add(this.buildings.group);
    this.venues = new Venues(this, lots, NIGHT);
    this.group.add(this.venues.group);
  }

  // instances split by map square, so the ones behind are not drawn
  #instanced(list, geometry, material, place, shadow = true, far = 450) {
    const groups = new Map();
    for (const item of list) {
      const key = `${Math.floor(item.x / CHUNK / 2)}|${Math.floor(item.z / CHUNK / 2)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    const m = new THREE.Matrix4();
    for (const items of groups.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      items.forEach((item, i) => { place(item, m); mesh.setMatrixAt(i, m); (item.parts ||= []).push({ mesh, i }); });
      mesh.computeBoundingSphere();
      mesh.castShadow = shadow;
      this.group.add(mesh);
      this.culled.push({ mesh, far });
    }
  }

  // ---- lamps, signals, hydrants ----

  // the survey has few lamps: stand one every so often along the curbs as well
  #lampSpots(surveyed, curbs) {
    const APART = 23;
    const lamps = surveyed.map(([x, z]) => ({ x, z, yaw: 0 }));
    const grid = new Map();
    const key = (x, z) => `${Math.floor(x / APART)}|${Math.floor(z / APART)}`;
    const note = (l) => { const k = key(l.x, l.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(l); };
    const crowded = (x, z) => {
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          if (grid.get(key(x + i * APART, z + j * APART))?.some((l) => Math.hypot(l.x - x, l.z - z) < APART)) return true;
        }
      }
      return false;
    };
    lamps.forEach(note);
    for (let k = 0; k < curbs.length; k += 5) {
      const [ax, az, bx, bz, side] = [curbs[k], curbs[k + 1], curbs[k + 2], curbs[k + 3], curbs[k + 4]];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const ox = -(bz - az) / len * side, oz = (bx - ax) / len * side;      // toward the road
      for (let at = 0; at < len; at += 3) {
        const x = ax + (bx - ax) * at / len - ox * 0.55, z = az + (bz - az) * at / len - oz * 0.55;
        if (Math.abs(x) > EDGE || Math.abs(z) > EDGE || crowded(x, z) || this.inBuilding(x, z, 0.4)) continue;
        const lamp = { x, z, yaw: Math.atan2(-oz, ox) };
        lamps.push(lamp);
        note(lamp);
      }
    }
    return lamps;
  }

  #furniture(street) {
    const paint = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.6, ...extra });
    const merged = (list) => mergeGeometries(list.map((g) => g.toNonIndexed()));
    const cyl = (r0, r1, h, x, y, z) => new THREE.CylinderGeometry(r0, r1, h, 8).translate(x, y, z);
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const spot = (list) => list.map((p) => ({ x: p[0], z: p[1] }));
    const stand = (s, m) => m.makeTranslation(s.x, this.heightAt(s.x, s.z), s.z);

    const lamps = this.lamps;
    const up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const turned = (s, m) => m.compose(new THREE.Vector3(s.x, this.heightAt(s.x, s.z), s.z), new THREE.Quaternion().setFromAxisAngle(up, s.yaw), one);
    // a rod between two points in the plane of the arm
    const rod = (ax, ay, bx, by, r) => {
      const len = Math.hypot(bx - ax, by - ay);
      return new THREE.CylinderGeometry(r, r, len, 6).rotateZ(-Math.atan2(bx - ax, by - ay)).translate((ax + bx) / 2, (ay + by) / 2, 0);
    };
    // cobrahead: tapered pole on a collar, a curved arm and a flat hooded head
    const head = new THREE.SphereGeometry(0.2, 8, 5).scale(1.6, 0.55, 0.85).translate(1.25, 6.3, 0);
    this.#instanced(lamps, merged([cyl(0.17, 0.2, 0.42, 0, 0.21, 0), cyl(0.075, 0.13, 5.9, 0, 2.95, 0), rod(0, 5.75, 0.25, 6.2, 0.055),
      rod(0.25, 6.2, 0.62, 6.42, 0.05), rod(0.62, 6.42, 1.05, 6.4, 0.045), head]), paint(0x55595e), turned, true, 260);
    this.lampGlass = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffd9a0, emissiveIntensity: 0.6 });
    this.#instanced(lamps, box(0.4, 0.05, 0.2, 1.2, 6.2, 0), this.lampGlass, turned, false, 500);
    const hydrants = spot(street.hydrants), bins = spot(street.bins), benches = spot(street.benches);
    // the New York hydrant: black barrel, silver bonnet and nozzle caps
    const side = (r, h, x, y, z, axis) => { const g = new THREE.CylinderGeometry(r, r, h, 8); if (axis === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
    this.#instanced(hydrants, merged([cyl(0.19, 0.19, 0.07, 0, 0.035, 0), cyl(0.125, 0.14, 0.52, 0, 0.3, 0), cyl(0.17, 0.17, 0.07, 0, 0.58, 0), side(0.065, 0.4, 0, 0.42, 0, 'x'), side(0.09, 0.3, 0, 0.36, 0.06, 'z')]),
      paint(0x17191c), stand, true, 170);
    this.#instanced(hydrants, merged([new THREE.SphereGeometry(0.14, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.61, 0), cyl(0.028, 0.028, 0.09, 0, 0.78, 0),
      side(0.078, 0.05, -0.22, 0.42, 0, 'x'), side(0.078, 0.05, 0.22, 0.42, 0, 'x'), side(0.105, 0.05, 0, 0.36, 0.23, 'z')]), paint(0xc2c6c9, { metalness: 0.75, roughness: 0.35 }), stand, true, 120);
    const slats = [];
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      slats.push(box(0.018, 0.9, 0.018, 0, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.09)).translate(0.26, 0.47, 0).rotateY(a));
    }
    for (const [r, y] of [[0.23, 0.04], [0.26, 0.47], [0.3, 0.9]]) slats.push(new THREE.TorusGeometry(r, 0.018, 4, 18).rotateX(Math.PI / 2).translate(0, y, 0));
    slats.push(new THREE.SphereGeometry(0.21, 7, 5).scale(1, 0.9, 1).translate(0, 0.45, 0));
    this.#instanced(bins, merged(slats), paint(0x1f4d35), stand, true, 120);
    this.#instanced(benches, merged([box(1.7, 0.08, 0.5, 0, 0.46, 0), box(1.7, 0.45, 0.07, 0, 0.75, -0.25), box(0.08, 0.46, 0.45, -0.75, 0.23, 0), box(0.08, 0.46, 0.45, 0.75, 0.23, 0)]), paint(0x5b3a24, { metalness: 0.1 }), stand, true, 170);
    for (const l of lamps) {
      // a post: a tiny square of wall
      const r = 0.12;
      l.walls = [this.addWall(l.x - r, l.z - r, l.x + r, l.z - r, 6), this.addWall(l.x + r, l.z - r, l.x + r, l.z + r, 6),
        this.addWall(l.x + r, l.z + r, l.x - r, l.z + r, 6), this.addWall(l.x - r, l.z + r, l.x - r, l.z - r, 6)];
    }
    // what a fast car goes straight through
    for (const [list, kind] of [[lamps, 'post'], [hydrants, 'hydrant'], [bins, 'bin'], [benches, 'bench']]) {
      for (const item of list) this.props.push(Object.assign(item, { kind }));
    }
  }

  // the made models in place of the plain ones, once there is a workshop to ask (forge/shelf.js)
  async refit(shelf, geometry) {
    const none = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
    const [material] = shelf.loose();
    // the plain lamps reach out along x, the made ones along z
    await Promise.all([['post', 'roadlamp', '5.9 0.9', Math.PI / 2], ['hydrant', 'hydrant', '', 0], ['bin', 'wirebasket', '', 0], ['bench', 'bench', '', 0]].map(async ([kind, family, words, turn]) => {
      const model = await shelf.fetch(family, 3, words); if (!model?.out[0].solid) return;
      const shape = geometry(model.out[0].solid), seen = new Set(); if (turn) shape.rotateY(turn);
      for (const prop of this.props) if (prop.kind === kind) prop.parts.forEach(({ mesh }, i) => {
        if (seen.has(mesh)) return;
        seen.add(mesh); mesh.geometry = i ? none : shape; mesh.material = material; mesh.receiveShadow = true;
        if (i) { mesh.count = 0; mesh.visible = false; this.culled = this.culled.filter((c) => c.mesh !== mesh); } else mesh.computeBoundingSphere();
      });
    }));
  }

  // ---- trees: only those near enough are drawn ----

  #trees(list, model) {
    this.trees = list;
    this.treeParts = [];
    this.treeAt = new THREE.Vector3(1e9, 0, 0);
    this.culledAt = new THREE.Vector3(1e9, 0, 0);
    this.eye = new THREE.Vector3();
    this.treeYaw = null;
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh || /grate/i.test(o.material.name)) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const material = o.material;
      if (/leaves|twig/i.test(material.name)) { material.side = THREE.DoubleSide; material.alphaTest = 0.45; material.transparent = false; }
      // near ones throw shadows; further off they do not, and lose their twigs,
      // which are lost among the leaves at that range
      for (const near of [true, false]) {
        if (!near && /twig/i.test(material.name)) continue;
        const mesh = new THREE.InstancedMesh(geo, material, near ? NEAR_TREES : FAR_TREES);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.castShadow = near;
        mesh.userData.near = near;
        this.treeParts.push(mesh);
        this.group.add(mesh);
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    this.treeHeight = box.max.y - box.min.y || 8;
  }

  update(at, camera) {
    // which way the eye is turned; looking nearly straight down, everything counts
    let yaw = null;
    if (camera) {
      const d = camera.getWorldDirection(this.eye);
      if (Math.abs(d.y) < 0.9) yaw = Math.atan2(d.x, d.z);
    }
    const turned = yaw === null ? this.treeYaw !== null : this.treeYaw === null || Math.abs(Math.atan2(Math.sin(yaw - this.treeYaw), Math.cos(yaw - this.treeYaw))) > 0.15;
    const moved = at.distanceTo(this.treeAt) >= 4;
    if (moved || at.distanceTo(this.culledAt) >= 12) {
      this.culledAt.copy(at);
      for (const { mesh, far } of this.culled) {
        const s = mesh.boundingSphere;
        mesh.visible = Math.hypot(s.center.x - at.x, s.center.z - at.z) - s.radius < far;
      }
    }
    if (!moved && !turned) return;
    this.treeAt.copy(at);
    this.treeYaw = yaw;

    // half the picture's width as an angle, and a margin for turning
    const wide = yaw === null ? 0 : Math.tan(Math.min(1.45, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.2));
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const near = [], far = [];
    for (const t of this.trees) {
      const d = (t.x - at.x) ** 2 + (t.z - at.z) ** 2;
      if (d > 100 * 100) continue;
      if (d < 32 * 32) { near.push([d, t]); continue; }          // behind him too, for their shadows
      if (yaw !== null) {
        const dx = t.x - camera.position.x, dz = t.z - camera.position.z, ahead = dx * fx + dz * fz;
        if (ahead < -8 || Math.abs(dx * fz - dz * fx) > Math.max(0, ahead) * wide + 8) continue;
      }
      far.push([d, t]);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), size = new THREE.Vector3();
    for (const [list, isNear] of [[near, true], [far, false]]) {
      const count = Math.min(isNear ? NEAR_TREES : FAR_TREES, list.length);
      if (list.length > count) list.sort((a, b) => a[0] - b[0]);
      const parts = this.treeParts.filter((part) => part.userData.near === isNear);
      for (let i = 0; i < count; i++) {
        const t = list[i][1];
        const k = clamp(5.5 + t.dbh * 0.22, 5.5, 11) / this.treeHeight;
        m.compose(p.set(t.x, this.heightAt(t.x, t.z), t.z), q.setFromAxisAngle(up, (t.x * 13.7 + t.z * 7.1) % 6.28), size.setScalar(k));
        for (const part of parts) part.setMatrixAt(i, m);
      }
      for (const part of parts) { part.count = count; part.visible = count > 0; part.instanceMatrix.needsUpdate = true; }
    }
  }
}
