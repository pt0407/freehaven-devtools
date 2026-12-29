// What a room is before anything is put in it: scanned floor and walls at their
// true size, a ceiling with the fittings such a place would have, windows that
// are really open to the street outside, and the switch by the door.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, measured, span } from './surfaces.js';

const NOTHING = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
NOTHING.needsUpdate = true;

// floor, the colour it is brought to, wall, tiles up the wall to this height, fittings, windows
export const LOOKS = {
  home: { floor: ['herringbone_parquet', 'wood_floor', 'laminate_floor_02'], fit: 'dome', far: true },
  grocery: { floor: ['terrazzo_tiles'], paint: 0xb9b2a6, fit: 'troffer', tile: 1.5 },
  diner: { floor: 'checks', fit: 'pendant', tile: 1.1, tint: 0xdfe9e2 },
  college: { floor: ['laminate_floor_02'], fit: 'troffer' },
  office: { floor: ['dirty_carpet'], paint: 0x4a5058, fit: 'troffer' },
  clinic: { floor: ['interior_tiles'], paint: 0xc9d2d2, fit: 'troffer' },
  gym: { floor: ['concrete_floor_02'], paint: 0x3c3e42, fit: 'troffer' },
  rental: { floor: ['wood_floor'], fit: 'dome' },
  laundry: { floor: 'checks', fit: 'troffer', tile: 1.4, tint: 0xd8e6ea },
  barber: { floor: ['wood_floor'], fit: 'pendant', tile: 1.0 },
  mall: { floor: ['marble_tiles'], paint: 0xcfc6b6, fit: 'spots' },
  store: { floor: ['marble_01'], paint: 0xd9cdb6, fit: 'spots' },
  tech: { floor: ['floor_tiles_06'], paint: 0xb9babb, fit: 'spots' },
  gems: { floor: ['dirty_carpet'], paint: 0x5f7f7c, fit: 'spots', shut: true },
  toys: { floor: ['laminate_floor_02'], fit: 'spots' },
  books: { floor: ['wood_floor'], fit: 'pendant' },
  show: { floor: ['dirty_carpet'], paint: 0x6a1a22, fit: 'spots', shut: true },
  deli: { floor: 'checks', fit: 'pendant', tile: 1.6 },
  pizza: { floor: 'checks', fit: 'pendant', tile: 1.4 },
  sweets: { floor: 'checks', fit: 'spots', tile: 1.0, tint: 0xf0d7de },
  market: { floor: ['concrete_floor_02'], fit: 'pendant' },
};
const DEEP = 0.17;

let GLASS = null;
export const glass = () => (GLASS ||= new THREE.MeshStandardMaterial({ color: 0x9fb2b8, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 1.4 }));

// a wall `long` with openings in it: [from, to, bottom, top], along it from its left end
function pierced(long, tall, holes, tile) {
  const parts = [], cuts = [0, long];
  for (const h of holes) cuts.push(h[0], h[1]);
  cuts.sort((a, b) => a - b);
  const put = (a, b, low, high) => { if (b - a > 0.001 && high - low > 0.001) parts.push(new THREE.BoxGeometry(b - a, high - low, DEEP).translate((a + b) / 2, (low + high) / 2, 0)); };
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2, hole = holes.find((h) => mid > h[0] && mid < h[1]);
    if (!hole) put(a, b, 0, tall);
    else { put(a, b, 0, hole[2]); put(a, b, hole[3], tall); }
  }
  return parts.map((g) => measured(g, tile));
}

// folds of cloth hung from a rail
function curtain(w, h) {
  const g = new THREE.PlaneGeometry(w, h, Math.round(w * 60), 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), k = 0.5 - p.getY(i) / h;                   // 0 at the rail
    p.setZ(i, Math.sin(x * 46 + Math.sin(x * 9) * 1.6) * (0.022 + 0.022 * k) + Math.sin(x * 17 + 2) * 0.012 * k);
    p.setX(i, x * (1 - 0.06 * Math.sin(k * 3)));
  }
  g.computeVertexNormals();
  return g;
}

export function shell(plan, type, tall, paint, floorMap) {
  const { w, d, cx, cz } = plan, look = LOOKS[type] || LOOKS.home, group = new THREE.Group(), own = [], solid = [];
  const add = (parts, material, shadow = true) => {
    const g = parts.length > 1 ? mergeGeometries(parts) : parts[0];
    if (parts.length > 1) for (const p of parts) p.dispose();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.position.set(cx, 0, cz);
    group.add(mesh);
    if (shadow) solid.push(mesh);
    own.push(g);
    return mesh;
  };
  const mine = (m) => { own.push(m); return m; };

  // ---- where the windows go ----
  const windows = plan.windows, holes = { near: [[w / 2 - 0.65, w / 2 + 0.65, 0, 2.3]], far: [] };
  if (look.far) {
    windows.push({ x: -w / 2 + 1.05, y: 1.12, w: 1.3, h: 1.35, far: true }, { x: -0.72, y: 0.86, w: 1.25, h: 1.6, far: true });
    for (const v of windows) holes.far.push([w / 2 - v.x - v.w / 2, w / 2 - v.x + v.w / 2, v.y, v.y + v.h]);
  } else if (!look.shut) {
    const from = 1.0, to = w / 2 - 0.4, top = Math.min(tall - 0.45, 3.1), low = 0.5;
    for (const s of [-1, 1]) {
      const v = { x: s * (from + to) / 2, y: low, w: to - from, h: top - low, far: false };
      windows.push(v);
      holes.near.push([w / 2 + v.x - v.w / 2, w / 2 + v.x + v.w / 2, low, top]);
    }
  }

  // ---- walls, floor, ceiling ----
  const plaster = mine(surface('painted_plaster_wall', paint, { bump: 0.7, even: 0.72 })), tile = span('painted_plaster_wall');
  add([
    ...pierced(w + DEEP * 2, tall, holes.near.map(([a, b, c, e]) => [a + DEEP, b + DEEP, c, e]), tile).map((g) => g.translate(-w / 2 - DEEP, 0, -DEEP / 2)),
    ...pierced(w + DEEP * 2, tall, holes.far.map(([a, b, c, e]) => [a + DEEP, b + DEEP, c, e]), tile).map((g) => g.rotateY(Math.PI).translate(w / 2 + DEEP, 0, d + DEEP / 2)),
    ...pierced(d, tall, [], tile).map((g) => g.rotateY(-Math.PI / 2).translate(-w / 2 - DEEP / 2, 0, 0)),
    ...pierced(d, tall, [], tile).map((g) => g.rotateY(-Math.PI / 2).translate(w / 2 + DEEP / 2, 0, 0)),
  ], plaster);
  if (look.tile) {
    // brick tile to the height of a hand, with a line of trim on top
    const name = 'long_white_tiles', t = span(name), high = look.tile, m = mine(surface(name, look.tint ?? 0xe9e6de));
    const strip = (len, x, z, yaw) => measured(new THREE.BoxGeometry(len, high, 0.016).translate(0, high / 2, 0).rotateY(yaw).translate(x, 0, z), t);
    const parts = [strip(d, -w / 2 + 0.008, d / 2, Math.PI / 2), strip(d, w / 2 - 0.008, d / 2, Math.PI / 2), strip(w, 0, d - 0.008, 0)];
    if (look.shut) for (const s of [-1, 1]) parts.push(strip(w / 2 - 0.65, s * (w / 4 + 0.325), 0.008, 0));
    add(parts, m, false);
    for (const [len, x, z, yaw] of [[d, -w / 2 + 0.014, d / 2, Math.PI / 2], [d, w / 2 - 0.014, d / 2, Math.PI / 2], [w, 0, d - 0.014, 0]]) plan.box(len, 0.035, 0.03, 0x23262a, x, high, z, yaw, 'shine');
  } else {
    for (const [len, x, z, yaw] of [[d, -w / 2 + 0.01, d / 2, Math.PI / 2], [d, w / 2 - 0.01, d / 2, Math.PI / 2], [w, 0, d - 0.01, 0]]) {
      plan.box(len, 0.11, 0.022, 0xe6e1d6, x, 0, z, yaw);
      plan.box(len, 0.022, 0.034, 0xe6e1d6, x, 0.11, z, yaw);
    }
  }
  let floor, bare;
  const flat = new THREE.PlaneGeometry(w + DEEP * 2, d + DEEP * 2).rotateX(-Math.PI / 2).translate(0, 0.003, d / 2);
  if (typeof look.floor === 'string') {
    const map = floorMap(look.floor);
    floor = mine(new THREE.MeshStandardMaterial({ map, roughness: 0.24 }));
    measured(flat, 1.8);
    bare = [0.34, 0.34, 0.33];
  } else {
    const name = plan.pick(look.floor);
    floor = mine(surface(name, look.paint ?? null, { rough: name === 'marble_01' || name === 'marble_tiles' ? 0.55 : name.includes('parquet') || name.includes('wood') ? 0.8 : 1 }));
    measured(flat, span(name));
    bare = floor.userData.mean;
  }
  add([flat], floor, false);
  const white = mine(surface('painted_plaster_wall', type === 'show' ? 0x1b1618 : look.fit === 'pendant' && type !== 'diner' ? 0xd2cbbd : 0xf1efe9, { bump: 0.5, even: 0.85 }));
  plaster.shadowSide = white.shadowSide = THREE.DoubleSide;       // no slivers of sun at the seams
  add([measured(new THREE.BoxGeometry(w + DEEP * 2, 0.3, d + DEEP * 2).translate(0, tall + 0.15, d / 2), tile)], white);

  // ---- fittings ----
  // nothing up here throws a shadow: the lamps are below it
  const { matte, shine } = plan.lists;
  plan.lists.matte = plan.over = [];
  plan.lists.shine = plan.over;
  const glow = (g, colour, x, y, z, power) => { plan.add(g, colour, x, y, z, 0, 'glow'); plan.parts.at(-1).push(power); };
  const spread = (gap, edge, put) => {
    const a = Math.max(1, Math.round((w - edge) / gap)), b = Math.max(1, Math.round((d - edge) / gap));
    for (let i = 0; i < a; i++) for (let k = 0; k < b; k++) put(((i + 0.5) / a - 0.5) * w, (k + 0.5) / b * d);
  };
  if (look.fit === 'troffer') {
    const grid = 0x9d9d99;
    for (let x = -Math.floor(w / 1.2) * 0.6; x < w / 2; x += 0.6) plan.box(0.022, 0.012, d, grid, x, tall - 0.012, d / 2);
    for (let z = 0.6; z < d; z += 0.6) plan.box(w, 0.012, 0.022, grid, 0, tall - 0.012, z);
    spread(2.7, 0, (x, z) => {
      const gx = Math.round(x / 0.6) * 0.6, gz = Math.round((z - 0.3) / 0.6) * 0.6 + 0.3;
      glow(new THREE.BoxGeometry(1.14, 0.012, 0.52), 0xf6f7ff, gx, tall - 0.02, gz, 1);
      for (const s of [-0.28, 0.28]) plan.box(1.2, 0.03, 0.03, 0xf2f2f0, gx, tall - 0.03, gz + s);
      plan.box(1.14, 0.014, 0.012, 0xdcdcd8, gx, tall - 0.034, gz);
    });
  } else if (look.fit === 'dome') {
    spread(3.4, 0, (x, z) => {
      plan.rod(0.2, 0.03, 0xb9a27a, x, tall - 0.03, z, 'shine');
      const bowl = new THREE.SphereGeometry(0.185, 26, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.5, 1);
      glow(bowl, 0xffe0b0, x, tall - 0.03, z, 8);
    });
  } else if (look.fit === 'pendant') {
    const hang = Math.min(tall - 0.5, 2.55);
    spread(Math.max(2.6, Math.sqrt(w * d) / 6), 0.6, (x, z) => {
      plan.rod(0.008, tall - hang - 0.16, 0x1a1a1c, x, hang + 0.16, z, 'matte', 5);
      plan.rod(0.05, 0.025, 0x1a1a1c, x, tall - 0.025, z, 'shine');
      const shade = new THREE.LatheGeometry([[0.03, 0.2], [0.05, 0.16], [0.08, 0.13], [0.19, 0.03], [0.21, 0], [0.2, 0.002], [0.18, 0.03], [0.06, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
      plan.add(shade, 0x23352f, x, hang, z, 0, 'shine');
      glow(new THREE.SphereGeometry(0.06, 14, 10), 0xffd79c, x, hang + 0.045, z, 38);
    });
  } else if (look.fit === 'spots') {
    const gap = Math.max(1.75, Math.sqrt(w * d) / 9);
    spread(gap, 0.4, (x, z) => {
      const ring = new THREE.RingGeometry(0.062, 0.085, 22).rotateX(Math.PI / 2);
      plan.add(ring, 0xf4f4f2, x, tall - 0.004, z, 0, 'shine');
      glow(new THREE.CircleGeometry(0.062, 20).rotateX(Math.PI / 2), type === 'show' ? 0xffc88a : 0xfff0d8, x, tall - 0.006, z, (type === 'show' ? 60 : 19) * (gap / 1.75) ** 2);
    });
  }

  plan.lists.matte = matte;
  plan.lists.shine = shine;

  // ---- the way out, and the switch beside it ----
  const trim = 0xe6e1d6, leaf = look.far ? 0x4a2f20 : 0x23262a;
  if (look.far) {
    plan.box(1.18, 2.24, 0.05, leaf, 0, 0, -0.1);
    for (const [y, h] of [[0.2, 0.78], [1.18, 0.86]]) for (const x of [-0.27, 0.27]) { plan.box(0.42, h, 0.02, leaf, x, y, -0.068); plan.box(0.3, h - 0.14, 0.02, leaf, x, y + 0.07, -0.056); }
    plan.ball(0.036, 0xd9b45a, 0.46, 1.02, -0.02, 'shine');
    plan.box(0.05, 0.1, 0.012, 0xd9b45a, 0.46, 1.14, -0.066, 0, 'shine');
  } else {
    // glass, in a dark metal frame, with a bar to push
    for (const x of [-0.53, 0.53]) plan.box(0.1, 2.26, 0.05, leaf, x, 0, -0.1, 0, 'shine');
    plan.box(1.18, 0.26, 0.05, leaf, 0, 0, -0.1, 0, 'shine');
    plan.box(1.18, 0.1, 0.05, leaf, 0, 2.16, -0.1, 0, 'shine');
    plan.box(0.96, 0.035, 0.03, 0xb9bec4, 0, 1.04, -0.04, 0, 'shine');
    windows.push({ x: 0, y: 0.26, w: 0.96, h: 1.9, far: false, door: true });
  }
  for (const s of [-0.7, 0.7]) plan.box(0.1, 2.34, 0.03, trim, s, 0, 0.012);
  plan.box(1.52, 0.11, 0.035, trim, 0, 2.3, 0.014);
  plan.box(0.075, 0.12, 0.01, 0xf2f0ea, 0.88, 1.1, 0.006);
  plan.box(0.022, 0.045, 0.02, 0xf8f6f0, 0.88, 1.14, 0.014);
  plan.spot('switch', 0.95, 0.5, 'Light switch');

  // ---- what the windows are made of ----
  const panes = [];
  for (const v of windows) {
    const s = v.far ? 1 : -1, z = v.far ? d + DEEP * 0.55 : -DEEP * 0.55, dark = v.far ? 0xe8e4da : 0x1d2024, how = v.far ? 'matte' : 'shine';
    panes.push(new THREE.PlaneGeometry(v.w, v.h).rotateY(v.far ? Math.PI : 0).translate(v.x, v.y + v.h / 2, z));
    if (v.door) continue;
    for (const x of [-1, 1]) plan.box(0.05, v.h, 0.07, dark, v.x + x * (v.w / 2 - 0.025), v.y, z, 0, how);
    for (const y of [v.y, v.y + v.h - 0.05]) plan.box(v.w, 0.05, 0.07, dark, v.x, y, z, 0, how);
    if (v.far) {
      // two sashes, each in four lights
      plan.box(v.w, 0.06, 0.06, dark, v.x, v.y + v.h / 2 - 0.03, z);
      plan.box(0.025, v.h, 0.035, dark, v.x, v.y, z);
      plan.box(v.w + 0.2, 0.035, 0.24, dark, v.x, v.y - 0.035, d - 0.06);
      for (const x of [-1, 1]) plan.box(0.09, v.h + 0.1, 0.022, dark, v.x + x * (v.w / 2 + 0.045), v.y - 0.02, d - 0.01);
      plan.box(v.w + 0.26, 0.11, 0.03, dark, v.x, v.y + v.h, d - 0.014);
      const rail = v.y + v.h + 0.2, long = rail - 0.06 - (v.y > 1 ? v.y - 0.25 : 0.06), cloth = plan.pick([0xcfc4ae, 0x8a9aa0, 0xb9a08a, 0x7d8a72]);
      plan.add(new THREE.CylinderGeometry(0.012, 0.012, v.w + 0.8, 10).rotateZ(Math.PI / 2), 0x2a2a2c, v.x, rail, d - 0.1, 0, 'shine');
      for (const x of [-1, 1]) {
        const g = curtain(0.44, long), back = g.clone();
        const flip = back.index.array;
        for (let i = 0; i < flip.length; i += 3) { const t = flip[i]; flip[i] = flip[i + 1]; flip[i + 1] = t; }
        for (let i = 0, n = back.attributes.normal.array; i < n.length; i++) n[i] = -n[i];
        for (const side of [g, back]) plan.add(side, cloth, v.x + x * (v.w / 2 + 0.16), rail - long / 2, d - 0.1, 0, 'cloth');
      }
    } else {
      const n = Math.max(1, Math.round(v.w / 1.5));
      for (let i = 1; i < n; i++) plan.box(0.045, v.h, 0.06, dark, v.x + (i / n - 0.5) * v.w, v.y, z, 0, how);
      plan.box(v.w + 0.04, 0.035, 0.3, 0x5b4636, v.x, v.y - 0.035, 0.08);
    }
  }
  if (panes.length) {
    const g = panes.length > 1 ? mergeGeometries(panes) : panes[0], pane = new THREE.Mesh(g, glass());
    pane.position.set(cx, 0, cz);
    pane.renderOrder = 3;
    group.add(pane);
    own.push(g);
  }
  // a steam radiator under the window, as every flat in the city has
  if (look.far) {
    const v = windows[1];
    for (let i = 0; i < 11; i++) {
      const x = v.x - 0.4 + i * 0.08;
      for (const z of [d - 0.2, d - 0.12]) plan.rod(0.021, 0.6, 0xc9c5ba, x, 0.08, z, 'shine', 10);
      plan.box(0.05, 0.05, 0.16, 0xc9c5ba, x, 0.64, d - 0.16, 0, 'shine');
      plan.box(0.05, 0.05, 0.16, 0xc9c5ba, x, 0.05, d - 0.16, 0, 'shine');
    }
    plan.rod(0.018, 0.12, 0xb08a4a, v.x + 0.52, 0, d - 0.16, 'shine');
    plan.solid(v.x, d - 0.16, 0.95, 0.24, 0.7);
  }
  // the street, or what can be seen of it from upstairs
  let view = null;
  if (windows.length) {
    view = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), mine(new THREE.MeshBasicMaterial({ color: 0x000000, map: NOTHING })));      // (with a picture from the start, or its shader would be another)
    view.position.set(cx, 1.6, look.far ? cz + d + 5 : cz - 5);
    if (look.far) view.rotation.y = Math.PI;
    own.push(view.geometry);
    group.add(view);
  }
  const c = new THREE.Color(paint);
  return {
    group, view, windows, solid, far: !!look.far,
    skins: { wall: [c.r, c.g, c.b], floor: bare, ceiling: type === 'show' ? [0.01, 0.01, 0.01] : [0.78, 0.76, 0.7] },
    dispose() { for (const o of own) o.dispose(); },
  };
}
