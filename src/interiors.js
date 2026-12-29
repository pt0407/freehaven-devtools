// The rooms behind the doors. One is built when he walks in and thrown away when
// he leaves, from boxes and cylinders merged by finish, so a furnished room is
// only four draws.
import * as THREE from 'three';
import { once } from './pace.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { shell, LOOKS } from './shell.js';
import { Fitout } from './forge/fitout.js';
import { BIG_ROOMS, BIG_SIZES, BIG_HEIGHTS, BIG_SHELL } from './bigrooms.js';

export const CEILING = 3.3;

function seeded(n) {
  let s = (n * 2654435761) % 2147483647 || 1;
  if (s < 0) s += 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// boards, tiles or carpet, drawn once each
const FLOORS = {};
export function floorMap(kind) {
  if (FLOORS[kind]) return FLOORS[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const random = seeded(kind.length * 977);
  if (kind === 'boards') {
    for (let i = 0; i < 8; i++) {
      for (let y = -random() * 200; y < 256; y += 110 + random() * 90) {
        const v = 92 + random() * 45;
        g.fillStyle = `rgb(${v + 38},${v},${v - 34})`;
        g.fillRect(i * 32 + 1, y + 1, 30, 200);
      }
    }
  } else if (kind === 'checks' || kind === 'tiles') {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const v = kind === 'checks' ? ((i + j) % 2 ? 40 : 215) : 196 + random() * 18;
        g.fillStyle = `rgb(${v},${v},${v - 4})`;
        g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
      }
    }
  } else {
    g.fillStyle = kind === 'rubber' ? '#2f3033' : '#6c6f78';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,255,255'},0.08)`;
      g.fillRect(random() * 256, random() * 256, 2, 2);
    }
  }
  const map = once(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return (FLOORS[kind] = map);
}

// One material for everything solid. What each part is made of rides along with
// it: grain down the length of anything wooden, weave on cloth, brushing on steel.
const WOOD = 1, CLOTH = 2, STEEL = 3, PLAIN = 0;
function solidMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 stuff;\nattribute vec3 grain;\nvarying vec4 vStuff;\nvarying vec3 vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStuff = stuff; vGrain = grain;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vStuff; varying vec3 vGrain;
float fnHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fnNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fnHash(i), fnHash(i + vec2(1.0, 0.0)), f.x), mix(fnHash(i + vec2(0.0, 1.0)), fnHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fnBump = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
int what = int(vStuff.x + 0.5);
float seed = vStuff.w * 37.0, wear = fnNoise(vGrain.xy * 5.0 + seed) * 0.6 + fnNoise(vGrain.zy * 13.0 + seed) * 0.4;
// each pattern is let go before it gets finer than the picture can show
if (what == ${WOOD}) {
  vec2 q = vec2(vGrain.x, vGrain.y + vGrain.z * 1.3) + seed;
  float bend = fnNoise(q * vec2(1.1, 5.0)) * 0.16, fine = clamp(1.3 - fwidth(q.y) * 90.0, 0.0, 1.0);
  float ring = 0.5 + 0.5 * sin((q.y + bend) * 105.0), pores = fnNoise(q * vec2(9.0, 330.0));
  float figure = fnNoise((q + bend) * vec2(1.6, 17.0));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.74, 0.68), (figure * 0.75 + ring * 0.25 * fine) * 0.85) * (1.0 - 0.22 * fine * smoothstep(0.62, 0.9, pores)) * 1.12;
  fnBump = (pores * 0.4 + ring * 0.25) * fine * 0.00016;
} else if (what == ${CLOTH}) {
  vec2 q = vGrain.xy + vGrain.zx * vec2(0.71, 0.93);
  float fine = clamp(1.4 - max(fwidth(q.x), fwidth(q.y)) * 420.0, 0.0, 1.0);
  float over = sin(q.x * 1250.0) * sin(q.y * 1250.0);
  diffuseColor.rgb *= 0.92 + 0.16 * wear + fine * over * 0.10;
  fnBump = over * fine * 0.00022 + fnNoise(q * 22.0) * 0.0006;
} else if (what == ${STEEL}) {
  float lines = fnNoise(vec2(vGrain.x * 3.0, (vGrain.y + vGrain.z) * 420.0) + seed);
  diffuseColor.rgb *= 0.95 + 0.08 * lines * clamp(1.3 - fwidth(vGrain.y) * 160.0, 0.0, 1.0);
} else diffuseColor.rgb *= 0.965 + 0.06 * wear;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (vStuff.y > 0.0) roughnessFactor = clamp(vStuff.y * (0.82 + 0.36 * wear), 0.05, 1.0);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vStuff.y > 0.0) metalnessFactor = vStuff.z;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (fnBump != 0.0) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
  float det = dot(px, r1);
  vec3 lean = sign(det) * (dFdx(fnBump) * r1 + dFdy(fnBump) * r2);
  normal = normalize(abs(det) * normal - lean);
}`);
  };
  m.customProgramCacheKey = () => 'room-solid';
  return m;
}

let FINISH = null;
export const finishes = () => {
  if (!FINISH) {
    const solid = solidMaterial();
    FINISH = { matte: solid, shine: solid, glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  }
  return FINISH;
};

// a box with its edges eased: the faces keep their own light and the narrow
// strips between them turn from one to the next, as if rounded over
export function eased(w, h, d, ease = 0.012) {
  const e = Math.min(ease, w * 0.3, h * 0.3, d * 0.3), x = w / 2, y = h / 2, z = d / 2;
  const pos = [], nor = [], at = {}, index = [];
  for (let axis = 0; axis < 3; axis++) for (const s of [1, -1]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const p = [0, 0, 0], n = [0, 0, 0], big = [x, y, z], u = (axis + 1) % 3, v = (axis + 2) % 3;
    n[axis] = s; p[axis] = s * big[axis]; p[u] = a * (big[u] - e); p[v] = b * (big[v] - e);
    const sign = [0, 0, 0];
    sign[axis] = s; sign[u] = a; sign[v] = b;
    at[`${axis}${sign.join()}`] = pos.length / 3;
    pos.push(...p); nor.push(...n);
  }
  const id = (axis, sx, sy, sz) => at[`${axis}${[sx, sy, sz].join()}`];
  const tri = (a, b, c) => {
    // wound to face outward, whichever way round they came
    const A = pos.slice(a * 3, a * 3 + 3), B = pos.slice(b * 3, b * 3 + 3), C = pos.slice(c * 3, c * 3 + 3);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const out = (uy * vz - uz * vy) * (A[0] + B[0] + C[0]) + (uz * vx - ux * vz) * (A[1] + B[1] + C[1]) + (ux * vy - uy * vx) * (A[2] + B[2] + C[2]);
    if (out >= 0) index.push(a, b, c); else index.push(a, c, b);
  };
  const quad = (a, b, c, d2) => { tri(a, b, c); tri(b, d2, c); };
  for (const s of [1, -1]) {
    quad(id(0, s, -1, -1), id(0, s, 1, -1), id(0, s, -1, 1), id(0, s, 1, 1));
    quad(id(1, -1, s, -1), id(1, 1, s, -1), id(1, -1, s, 1), id(1, 1, s, 1));
    quad(id(2, -1, -1, s), id(2, 1, -1, s), id(2, -1, 1, s), id(2, 1, 1, s));
    for (const t of [1, -1]) {
      quad(id(0, s, t, -1), id(0, s, t, 1), id(1, s, t, -1), id(1, s, t, 1));
      quad(id(1, -1, s, t), id(1, 1, s, t), id(2, -1, s, t), id(2, 1, s, t));
      quad(id(0, s, -1, t), id(0, s, 1, t), id(2, s, -1, t), id(2, s, 1, t));
      for (const r of [1, -1]) tri(id(0, s, t, r), id(1, s, t, r), id(2, s, t, r));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return g;
}

const hsl = {};
// what a part is made of, told from its colour and how it was asked for
function make(finish, c) {
  c.getHSL(hsl);
  if (finish === 'wood') return [WOOD, 0.52, 0];
  if (finish === 'cloth') return [CLOTH, 0.95, 0];
  if (finish === 'shine') {
    if (hsl.s > 0.24) return hsl.h > 0.09 && hsl.h < 0.16 && hsl.l > 0.2 ? [STEEL, 0.28, 0.95] : [PLAIN, 0.22, 0];    // brass, or gloss paint
    if (hsl.l > 0.62) return [PLAIN, 0.2, 0];            // enamel
    if (hsl.l < 0.045) return [PLAIN, 0.34, 0];          // black plastic
    return [STEEL, 0.32, 0.92];
  }
  if (hsl.h > 0.035 && hsl.h < 0.13 && hsl.s > 0.28 && hsl.l > 0.02 && hsl.l < 0.42) return [WOOD, 0.55, 0];
  return [PLAIN, 0.74, 0];
}

const colour = new THREE.Color();

// the drawing board: x across (0 in the middle), z in from the door, y up
export class Plan {
  constructor(cx, cz, w, d, seed) {
    Object.assign(this, { cx, cz, w, d, random: seeded(seed) });
    this.lists = { matte: [], shine: [], glow: [] };
    this.walls = [];          // collision: five numbers each
    this.seats = [];          // { x, z, yaw, height }
    this.stands = [];         // { x, z, yaw, clips, who }
    this.spots = [];          // { x, z, kind, label }
    this.labels = [];         // lettering: see label()
    this.decks = [];          // floors above the floor, as a stage
    this.parts = [];          // the space each part takes up and its colour, for the light: roomlight.js
    this.windows = [];        // { x, y, w, h, far }
  }

  pick(list) { return list[Math.floor(this.random() * list.length)]; }

  // a made model, from the same generator as the street's: see forge/fitout.js
  model(kind, x, z, yaw = 0, o = undefined) { return (this.fit ||= new Fitout(this)).stand(kind, x, z, yaw, o); }

  // an inner wall from one point to another, from `low` up to the ceiling
  partition(x0, z0, x1, z1, low = 0) {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), t = 0.1, tall = this.tall || CEILING, x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = along ? Math.abs(x1 - x0) : t, d = along ? t : Math.abs(z1 - z0);
    this.box(w, tall - low, d, this.paint ?? 0xd8d2c4, x, low, z);
    if (low) { this.box(along ? w + 0.12 : t + 0.04, 0.07, along ? t + 0.04 : d + 0.12, 0xe6e1d6, x, low - 0.02, z); return; }
    this.box(w + (along ? 0 : 0.024), 0.1, d + (along ? 0.024 : 0), 0xe6e1d6, x, 0, z);
    this.solid(x, z, w, d, tall);
  }

  // a board on two wires, read from both sides
  hang(text, ink, back, x, y, z, w, h) {
    this.box(w + 0.04, h + 0.04, 0.03, back, x, y - h / 2 - 0.02, z);
    for (const yaw of [0, Math.PI]) this.label(text, ink, back, x, y, z + (yaw ? -0.018 : 0.018), yaw, w, h);
    for (const s of [-1, 1]) this.rod(0.004, (this.tall || CEILING) - y - h / 2, 0x55585c, x + s * w * 0.42, y + h / 2, z, 'shine', 5);
  }

  add(geometry, color, x, y, z, yaw = 0, finish = 'matte') {
    const g = geometry, n = g.attributes.position.count;
    for (const name in g.attributes) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (!g.index) g.setIndex([...Array(n).keys()]);
    colour.set(color);
    const [kind, rough, metal] = make(finish, colour), list = finish === 'glow' ? 'glow' : finish === 'shine' ? 'shine' : 'matte';
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colour.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (list !== 'glow') {
      // where each corner is in the part itself, the longest way first: the grain runs along it
      g.computeBoundingBox();
      const size = g.boundingBox.getSize(new THREE.Vector3()), p = g.attributes.position;
      const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2, own = new Float32Array(n * 3), what = new Float32Array(n * 4), seed = this.random ? (this.odd = ((this.odd || 0) * 1.37 + 0.618) % 1) : 0;
      for (let i = 0; i < n; i++) {
        own[i * 3] = p.getComponent(i, long); own[i * 3 + 1] = p.getComponent(i, (long + 1) % 3); own[i * 3 + 2] = p.getComponent(i, (long + 2) % 3);
        what[i * 4] = kind; what[i * 4 + 1] = rough; what[i * 4 + 2] = metal; what[i * 4 + 3] = seed;
      }
      g.setAttribute('grain', new THREE.BufferAttribute(own, 3));
      g.setAttribute('stuff', new THREE.BufferAttribute(what, 4));
    }
    if (yaw) g.rotateY(yaw);
    g.translate(this.cx + x, y, this.cz + z);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    this.parts.push([min.x, min.y, min.z, max.x, max.y, max.z, colour.r, colour.g, colour.b, finish === 'glow' ? 1 : 0]);
    this.lists[list].push(g);
  }

  // a box standing on height y
  box(w, h, d, color, x, y, z, yaw = 0, finish = 'matte') {
    this.add(finish === 'glow' ? new THREE.BoxGeometry(w, h, d) : eased(w, h, d), color, x, y + h / 2, z, yaw, finish);
  }

  rod(r, h, color, x, y, z, finish = 'matte', sides = 10) {
    if (r > 0.02) sides = Math.max(sides, r > 0.12 ? 28 : 18);
    this.add(new THREE.CylinderGeometry(r, r, h, sides), color, x, y + h / 2, z, 0, finish);
  }

  ball(r, color, x, y, z, finish = 'matte') {
    this.add(new THREE.SphereGeometry(r, 16, 11), color, x, y, z, 0, finish);
  }

  // something not to be walked through
  solid(x, z, w, d, top) {
    const x0 = this.cx + x - w / 2, x1 = this.cx + x + w / 2, z0 = this.cz + z - d / 2, z1 = this.cz + z + d / 2;
    this.walls.push(x0, z0, x1, z0, top, x1, z0, x1, z1, top, x1, z1, x0, z1, top, x0, z1, x0, z0, top);
  }

  block(w, h, d, color, x, z, finish = 'matte') {
    this.box(w, h, d, color, x, 0, z, 0, finish);
    this.solid(x, z, w, d, h);
  }

  spot(kind, x, z, label) { this.spots.push({ kind, x: this.cx + x, z: this.cz + z, label }); }

  stand(x, z, yaw, clips, who = null) { this.stands.push({ x: this.cx + x, z: this.cz + z, yaw, clips, who }); }

  seat(x, z, yaw, height = 0.48) { this.seats.push({ x: this.cx + x, z: this.cz + z, yaw, height }); }

  // ---- furniture ----

  table(x, z, w = 1.4, d = 0.8, color = 0x8a5a34, h = 0.74) {
    this.box(w, 0.05, d, color, x, h, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(0.06, h, 0.06, 0x3a3a3c, x + sx * (w / 2 - 0.08), 0, z + sz * (d / 2 - 0.08), 0, 'shine');
    this.solid(x, z, w, d, h);
  }

  // facing `yaw`: 0 looks away from the door
  chair(x, z, yaw, color = 0x3d4a5c) {
    const back = { x: -Math.sin(yaw) * 0.22, z: -Math.cos(yaw) * 0.22 };
    this.box(0.46, 0.065, 0.46, color, x, 0.42, z, yaw, 'cloth');
    this.box(0.46, 0.5, 0.05, color, x + back.x, 0.46, z + back.z, yaw, 'cloth');
    this.rod(0.03, 0.42, 0x2a2a2c, x, 0, z, 'shine', 6);
    this.box(0.42, 0.04, 0.42, 0x2a2a2c, x, 0, z, yaw, 'shine');
  }

  plant(x, z, big = 1) {
    const pot = new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.13, 0.02], [0.17, 0.3], [0.185, 0.3], [0.185, 0.34], [0.16, 0.34], [0.155, 0.3], [0, 0.29]].map(([r, y]) => new THREE.Vector2(r * big, y * big)), 26);
    this.add(pot, this.pick([0x9a4f32, 0xd8d3c8, 0x3a3f45]), x, 0, z, 0, 'shine');
    this.rod(0.15 * big, 0.01, 0x2a1d14, x, 0.29 * big, z);
    // long blades arching out, or broad leaves on stalks
    const tall = this.random() < 0.5, many = tall ? 17 : 22;
    for (let i = 0; i < many; i++) {
      const a = i * 2.4 + this.random(), len = (tall ? 0.6 + this.random() * 0.55 : 0.34 + this.random() * 0.2) * big, wide = (tall ? 0.034 : 0.085) * big;
      const lift = tall ? 0.95 + this.random() * 0.5 : 0.35 + this.random() * 0.4, from = tall ? 0.3 * big : (0.35 + (i / many) * 0.62) * big, pos = [], index = [];
      const rows = 6;
      for (let k = 0; k <= rows; k++) {
        const t = k / rows, out = len * t * Math.cos(lift * (1 - t * 0.9)), up = len * (Math.sin(lift) * t - (tall ? 0.62 : 0.8) * t * t * Math.sin(lift) * 0.8);
        const half = wide * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)) ** (tall ? 0.6 : 0.8);
        for (const s of [-1, 0, 1]) pos.push(out, up + Math.abs(s) * half * 0.35, s * half);
        if (k < rows) for (const c of [0, 1]) { const q = k * 3 + c; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q, q + 3, q + 1, q + 1, q + 3, q + 4); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index.slice());
      // both faces take the light from above
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, j) => (j % 3 === 1 ? 0.94 : j % 3 === 0 ? 0.34 : 0)), 3));
      this.add(g, this.pick(tall ? [0x2c5a30, 0x3a6b38, 0x4a7a42] : [0x23552a, 0x2f6b34, 0x3c8040]), x, from, z, a, 'shine');
      if (!tall) this.rod(0.006 * big, from, 0x3a5a2c, x, 0, z, 'matte', 5);
    }
    this.solid(x, z, 0.4 * big, 0.4 * big, 1);
  }

  // shelves along x, filled with goods on both faces
  shelves(x, z, length, goods, height = 1.7, both = true) {
    this.box(length, height, 0.06, 0xd9d6cf, x, 0, z);
    for (const side of both ? [-1, 1] : [1]) {
      for (let level = 0; level < 4; level++) {
        const y = 0.12 + level * (height - 0.3) / 3.4;
        this.box(length, 0.03, 0.34, 0xbfbcb4, x, y, z + side * 0.2);
        for (let at = -length / 2 + 0.08; at < length / 2 - 0.08;) {
          const w = 0.08 + this.random() * 0.14, h = 0.13 + this.random() * 0.2;
          if (this.random() < 0.9) this.box(w * 0.92, h, 0.2, this.pick(goods), x + at + w / 2, y + 0.03, z + side * 0.24);
          at += w + 0.012;
        }
      }
    }
    this.solid(x, z, length, both ? 0.76 : 0.42, height);
  }

  counter(x, z, w, color = 0x6a4a34) {
    this.block(w, 1.02, 0.62, color, x, z);
    this.box(w + 0.08, 0.05, 0.7, 0xd8d5cd, x, 1.02, z, 0, 'shine');
  }

  register(x, z) {
    this.box(0.34, 0.12, 0.34, 0x222428, x, 1.07, z, 0, 'shine');
    this.box(0.3, 0.2, 0.03, 0x1a1c20, x, 1.19, z + 0.08, 0, 'shine');
    this.box(0.26, 0.16, 0.005, 0x6fd0ff, x, 1.21, z + 0.1, 0, 'glow');
  }

  screen(x, y, z, w, h, yaw = 0, color = 0x5aa7e0) {
    this.box(w, h, 0.04, 0x141518, x, y, z, yaw, 'shine');
    this.box(w - 0.05, h - 0.05, 0.005, color, x - Math.sin(yaw) * 0.024, y + 0.025, z - Math.cos(yaw) * 0.024, yaw, 'glow');
  }

  picture(x, y, z, yaw, w = 0.7, h = 0.5) {
    this.box(w, h, 0.03, 0x2b211a, x, y, z, yaw);
    const off = (k, out) => [x - Math.sin(yaw) * out + Math.cos(yaw) * k, z - Math.cos(yaw) * out - Math.sin(yaw) * k];
    for (let i = 0; i < 4; i++) {
      const [px, pz] = off((this.random() - 0.5) * w * 0.5, 0.018 + i * 0.001);
      this.box(w * (0.2 + this.random() * 0.45), h * (0.15 + this.random() * 0.4), 0.004, this.pick([0xd9a05b, 0x4f7f9f, 0xc65b4a, 0xe8e1d0, 0x5f7a4a]),
        px, y + h * (0.08 + this.random() * 0.4), pz, yaw);
    }
  }

  // words on a board, looking the way `yaw` does; all of a room's share one sheet
  label(text, ink, back, x, y, z, yaw, w, h) { this.labels.push({ text, ink, back, x: this.cx + x, y, z: this.cz + z, yaw, w, h }); }

  // a sign on the far wall, in blocks of light
  banner(y, z, w, color) { this.box(w, 0.36, 0.04, color, 0, y, z, 0, 'glow'); }
}

// ---- the rooms ----

// Which way a model looks, by the wall behind it: IN is away from the door, OUT back
// towards it, EAST from the left wall, WEST from the right one.
const IN = 0, OUT = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;

const ROOMS = {
  // a studio flat: a bathroom walled off beside the door, a bed under the window
  home(p) {
    const { w, d, tall } = p, left = -w / 2, right = w / 2;
    p.partition(left, 2.05, left + 2.12, 2.05);
    p.partition(left + 2.98, 2.05, left + 3.12, 2.05);
    p.partition(left + 3.12, 0, left + 3.12, 2.1);
    p.partition(left + 2.12, 2.05, left + 2.98, 2.05, 2.08);
    p.model('shower', left + 0.47, 0.47, IN, { solid: false, words: 'tiled' });
    p.model('toilet', left + 1.72, 0.4, IN);
    p.model('basin', left + 2.55, 0.28, IN, { wide: 0.8 });
    p.model('mirror', left + 2.55, 0.02, IN, { y: 1.55, words: '0.55 0.75' });
    p.model('rug', left + 1.5, 1.35, IN, { words: '0.85 0.55' });
    // the bed, and what is beside it
    p.model('bed', left + 1.05, d - 1.15, OUT, { words: 'queen' });
    p.model('nightstand', left + 2.3, d - 0.24, OUT);
    p.spot('bed', left + 2.3, d - 1.5, 'Bed');
    p.model('wardrobe', left + 0.33, 4.02, EAST);
    p.model('bookcase', left + 0.17, 2.66, EAST, { words: '0.9' });
    // somewhere to sit
    p.model('rug', right - 1.95, 2.6, EAST, { words: '2.2 3' });
    p.model('sofa', right - 0.52, 2.6, WEST, { words: '3' });
    p.model('coffeetable', right - 1.75, 2.6, EAST, { solid: false });
    p.model('tvstand', right - 3.66, 2.6, EAST, { words: 'bare 1.7 0.5' });
    p.screen(right - 3.6, 0.55, 2.6, 1.25, 0.72, WEST);
    p.model('floorlamp', right - 0.4, 1.12, WEST);
    p.model('picture', right - 0.01, 2.6, WEST, { y: 1.7, words: '1.2 0.75' });
    // kitchen along the back: sink, stove, the end of the counter, and the fridge that opens (home.js)
    p.model('kitchen', right - 2.25, d - 0.33, OUT, { words: '1.42', same: 'kitchen' });
    p.model('stove', right - 1.15, d - 0.36, OUT);
    p.model('rangehood', right - 1.15, d - 0.2, OUT, { y: 1.62 });
    p.model('kitchen', right - 0.41, d - 0.33, OUT, { words: '0.7 dry', same: 'kitchen' });
    p.model('microwave', right - 0.42, d - 0.34, OUT, { y: 0.92, solid: false });
    p.solid(right - 3.35, d - 0.4, 0.75, 0.7, 1.9);
    p.spot('fridge', right - 3.35, d - 1.3, 'Fridge');
    // a table to eat at, under its own light
    p.model('diningtable', 0.2, d - 2.1, IN, { words: '1.15 0.8' });
    p.model('chair', 0.2, d - 2.72, IN, { same: 'table' });
    p.model('chair', 0.2, d - 1.48, OUT, { same: 'table' });
    p.model('pendant', 0.2, d - 2.1, IN, { y: tall - 1.2, words: '1' });
    p.model('houseplant', right - 0.45, 0.45, IN, { words: '1.25' });
    p.model('rug', 0, 0.62, IN, { words: '0.9 0.6' });
    p.model('picture', left + 3.18, 1.2, EAST, { y: 1.55, words: '0.5 0.7' });
    p.model('picture', left + 0.01, d - 1.15, EAST, { y: 1.75, words: '0.9 0.65' });
    p.model('wallclock', right - 3.35, d - 0.01, OUT, { y: 2.2 });
  },

  // a corner grocery: fruit at the door, three aisles, cold cases along the back
  grocery(p) {
    const { w, d } = p, aisles = [['CEREAL  ·  RICE', 'dry', 'tins'], ['SOUP  ·  SAUCE', 'tins', 'sweets'], ['SOAP  ·  PAPER', 'home', 'beauty']];
    [3.6, 5.8, 8].forEach((z, i) => {
      for (const s of [-1, 1]) {
        p.model('gondola', s * (w / 2 - 2.6), z, IN, { words: `3.2 1.7 ${aisles[i][s < 0 ? 1 : 2]}` });
        p.model('endcap', s * 1.02, z, s < 0 ? EAST : WEST, { words: s < 0 ? 'drinks' : 'sweets' });
        p.hang(aisles[i][0], '#ffffff', 0x1f5a3a, s * (w / 2 - 2.6), 2.5, z, 1.7, 0.3);
      }
    });
    let x = -w / 2 + 0.3;
    for (const [n, wide, sort] of [[5, 3.6, 'drinks'], [4, 2.88, 'cold'], [5, 3.6, 'cold']]) { p.model('cooler', x + wide / 2, d - 0.42, OUT, { words: `${n} ${sort}` }); x += wide + 0.02; }
    p.model('producebin', -w / 2 + 1.0, 1.2, IN, { words: '3' });
    p.model('producebin', -w / 2 + 2.85, 1.2, IN, { words: '3' });
    p.model('breadrack', w / 2 - 0.3, 3.9, WEST, { words: '0.9', solid: false });
    p.model('baskets', -1.15, 0.5, IN);
    p.model('trolley', 1.25, 0.75, WEST, { words: 'row' });
    p.model('counter', w / 2 - 1.3, 1.9, OUT, { words: '1.9 till' });
    p.model('cardrack', w / 2 - 2.65, 1.6, IN);
    p.model('wallshelf', w / 2 - 0.22, 2.1, WEST, { words: '1.5 2.1 spirits' });
    p.stand(w / 2 - 1.3, 2.6, Math.PI, ['waiting', 'listen', 'look_around']);
    p.spot('till', w / 2 - 1.3, 1.1, 'Checkout');
    p.stand(0, 4.7, Math.PI / 2, ['waiting', 'look_around', 'phone'], 'any');
    p.stand(-1.2, 6.9, -Math.PI / 2, ['look_around', 'waiting'], 'any');
    p.label('FRESH  ·  COLD DRINKS  ·  DAIRY', '#f4fff4', 0x1f5a3a, 0, 2.62, d - 0.02, Math.PI, 5.6, 0.42);
    p.model('wallclock', w / 2 - 0.01, 5.6, WEST, { y: 2.3 });
  },

  // booths down one side, stools at a long bar, the grill behind it
  diner(p) {
    const { w, d, tall } = p, x = -w / 2 + 0.75;
    for (let z = 2; z < d - 2.2; z += 2.1) {
      for (const [dz, yaw] of [[-0.68, 0], [0.68, Math.PI]]) {
        p.model('booth', x, z + dz, yaw, { words: '1.3', same: 'booth' });
        if (p.random() < 0.55) p.seat(x, z + dz * 0.92, yaw, 0.46);
      }
      p.model('cafetable', x, z, IN, { words: '1.2 0.62 laid', same: 'booth' });
      p.model('pendant', x, z, IN, { y: tall - 1.35, words: '1.15', same: 'booth' });
      p.model('picture', -w / 2 + 0.01, z, EAST, { y: 1.75, words: '0.62 0.5' });
    }
    p.model('bar', w / 2 - 1.9, 4.5, WEST, { words: '5.5' });
    for (let z = 2.1; z < d - 1.8; z += 0.68) p.model('stool', w / 2 - 2.72, z, EAST, { words: '0.75', same: 'bar', solid: false });
    p.model('till', w / 2 - 1.86, d / 2 - 0.62, WEST, { y: 1.08 });
    p.model('kitchen', w / 2 - 0.33, d / 2 - 1.7, WEST, { words: '2 low' });
    p.model('espresso', w / 2 - 0.34, d / 2 - 1.35, WEST, { y: 0.92 });
    p.model('grillline', w / 2 - 0.42, d / 2 + 0.6, WEST, { words: '2.4' });
    p.model('hood', w / 2 - 0.52, d / 2 + 0.6, WEST, { y: 2.0, words: '2.6' });
    p.model('fridge', w / 2 - 0.4, d / 2 + 2.4, WEST);
    for (const z of [-2.2, -0.85]) p.model('menuboard', w / 2 - 0.02, d / 2 + z, WEST, { y: 1.72, words: '1.25 0.75', same: 'menu' });
    p.model('jukebox', -w / 2 + 2.6, d - 0.36, OUT);
    p.model('houseplant', -w / 2 + 0.5, d - 0.55, IN, { words: '1.4' });
    p.model('cashmachine', 1.35, 0.36, IN);
    p.stand(w / 2 - 1.15, d / 2 - 0.6, -Math.PI / 2, ['waiting', 'listen', 'work_table']);
    p.stand(w / 2 - 1.15, d / 2 + 1.4, -Math.PI / 2, ['work_table', 'look_around']);
    p.spot('till', w / 2 - 2.9, d / 2 - 0.6, 'Counter');
    p.label('EGGS  ·  PANCAKES  ·  PIE  ·  COFFEE', '#fff0d8', 0x8a2a24, 0.6, 2.66, d - 0.02, Math.PI, 4.6, 0.4);
  },

  college(p) {
    const { w, d } = p;
    p.model('whiteboard', 0, d - 0.01, OUT, { y: 0.95, words: '6.2 1.3 chalk' });
    p.model('desk', 1.6, d - 1.6, IN, { words: '1.5 0.7 set' });
    p.model('officechair', 1.6, d - 0.85, OUT, { solid: false });
    p.model('lectern', -0.4, d - 1.7, OUT);
    p.stand(-0.4, d - 1.1, Math.PI, ['talk', 'explain', 'documents', 'listen']);
    for (let row = 0; row < 4; row++) {
      for (const x of [-3.2, -1.9, -0.6, 0.6, 1.9, 3.2]) {
        const z = 2.3 + row * 1.45;
        p.model('schooldesk', x, z + 0.36, IN, { words: String((row * 3 + Math.round(x)) & 1), same: `desk ${(row + Math.round(x * 2)) & 3}`, solid: false });
        p.model('schoolchair', x, z - 0.12, IN, { same: 'class' });
        if (p.random() < 0.5 && !(row === 0 && x === -0.6)) p.seat(x, z - 0.12, 0, 0.45);
      }
    }
    p.spot('desk', -0.6, 1.4, 'Your desk');
    p.model('bookcase', -w / 2 + 0.17, d / 2 + 0.6, EAST, { words: '1.2' });
    p.model('bookcase', -w / 2 + 0.17, d / 2 - 0.65, EAST, { words: '1.2' });
    p.model('filing', w / 2 - 0.36, d - 0.5, WEST);
    p.model('globe', w / 2 - 0.36, d - 0.5, WEST, { y: 1.34, k: 0.9 });
    p.model('wallclock', 0, d - 0.01, OUT, { y: 2.65 });
    p.model('picture', -w / 2 + 0.01, 1.9, EAST, { y: 1.65, words: '1.2 0.8' });
    p.model('picture', w / 2 - 0.01, d / 2 - 2, WEST, { y: 1.65, words: '1.2 0.8' });
    p.model('picture', w / 2 - 0.01, d / 2, WEST, { y: 1.65, words: '0.8 1.1' });
    p.model('picture', w / 2 - 0.01, d / 2 + 2, WEST, { y: 1.65, words: '1.2 0.8' });
    p.model('houseplant', w / 2 - 0.45, 0.5, IN, { words: '1.3' });
  },

  office(p) {
    const { w, d } = p;
    for (const z of [3, 5.4]) {
      for (const x of [-3.2, -1.2, 1.2, 3.2]) {
        p.model('desk', x, z, OUT, { words: '1.45 0.75 set', same: 'desk ' + ((x > 0) + (z > 4) * 2) });
        p.model('officechair', x, z - 0.72, IN, { same: 'desk', solid: false });
        if (p.random() < 0.55) p.seat(x, z - 0.72, 0, 0.45);
        p.model('cubicle', x, z + 0.43, IN, { words: '1.5 1.25', same: 'desk' });
      }
      for (const x of [-2.2, 0, 2.2]) p.model('cubicle', x, z - 0.22, EAST, { words: '1.3 1.25', same: 'desk', solid: false });
    }
    p.model('diningtable', 0, d - 1.55, IN, { words: '3 1.1' });
    for (const x of [-1, 0, 1]) { p.model('officechair', x, d - 0.72, OUT, { same: 'meet', solid: false }); p.model('officechair', x, d - 2.36, IN, { same: 'meet', solid: false }); }
    p.model('watercooler', w / 2 - 0.25, 1.4, WEST);
    p.model('copier', w / 2 - 0.42, 2.5, WEST);
    for (let i = 0; i < 4; i++) p.model('filing', -w / 2 + 0.34, 1.6 + i * 0.48, EAST, { same: 'files' });
    p.model('houseplant', -w / 2 + 0.5, 0.7, IN, { words: '1.6' });
    p.model('houseplant', w / 2 - 0.5, d - 0.6, IN, { words: '1.6' });
    p.model('tvwall', 0, d - 0.01, OUT, { y: 1.3, words: '1.8 1' });
    p.model('whiteboard', -w / 2 + 0.01, d - 1.9, EAST, { y: 0.95, words: '2 1.1 white' });
    p.model('serverrack', -w / 2 + 0.5, d - 0.42, EAST);
    p.model('picture', w / 2 - 0.01, 4.4, WEST, { y: 1.65, words: '1.1 0.75' });
    p.model('wallclock', w / 2 - 0.01, 6, WEST, { y: 2.2 });
    p.stand(2.4, d - 2.3, -Math.PI / 2, ['talk', 'documents', 'listen']);
    p.spot('work', 1.2, 1.5, 'Your desk');
  },

  clinic(p) {
    const { w, d } = p;
    p.model('counter', -w / 2 + 1.6, 2.4, OUT, { words: '2.2 till' });
    p.stand(-w / 2 + 1.6, 3.1, Math.PI, ['documents', 'listen', 'waiting'], 'medical_female_01');
    p.spot('till', -w / 2 + 1.6, 1.6, 'Reception');
    p.model('filing', -w / 2 + 0.34, 3.4, EAST, { same: 'files' });
    p.model('filing', -w / 2 + 0.34, 3.88, EAST, { same: 'files' });
    for (let x = w / 2 - 0.5; x > 1; x -= 0.62) { p.model('schoolchair', x, 0.62, IN, { same: 'wait' }); if (p.random() < 0.4) p.seat(x, 0.62, 0, 0.45); }
    p.model('watercooler', w / 2 - 0.25, 1.6, WEST);
    for (const [i, x] of [-w / 2 + 1.3, 0, w / 2 - 1.3].entries()) {
      p.model('hospitalbed', x, d - 1.12, OUT, { same: 'bed' });
      p.model('vitals', x - 0.8, d - 0.45, OUT, { same: 'bed' });
      p.model('ivstand', x + 0.75, d - 0.5, OUT);
      if (i < 2) p.model('privacyscreen', x + 1.35, d - 1.15, EAST, { words: '2', same: 'bed' });
    }
    p.model('medtrolley', 2.3, 4.1, WEST);
    p.model('picture', w / 2 - 0.01, 3.2, WEST, { y: 1.6, words: '0.6 0.85' });
    p.model('picture', w / 2 - 0.01, 4.2, WEST, { y: 1.6, words: '0.6 0.85' });
    p.model('wallclock', -w / 2 + 0.01, 2.4, EAST, { y: 2.2 });
    p.model('houseplant', -w / 2 + 0.45, 0.5, IN, { words: '1.3' });
    p.stand(1.3, d - 2.6, 0, ['waiting', 'documents'], 'medical_female_01');
    p.label('+  URGENT CARE', '#ffffff', 0xb8322c, 0, 2.6, d - 0.02, Math.PI, 2.6, 0.4);
  },

  gym(p) {
    const { w, d } = p;
    for (const x of [-3.7, -2.4, -1.1, 0.2]) p.model('treadmill', x, d - 1.35, IN, { same: 'line' });
    for (const x of [-3.05, -0.45]) p.model('tvwall', x, d - 0.01, OUT, { y: 1.95, words: '1.2 0.68' });
    p.model('mirror', w / 4 + 0.2, d - 0.01, OUT, { y: 1.25, words: '3.9 2' });
    p.model('mirror', w / 2 - 0.01, 3.6, WEST, { y: 1.25, words: '4.4 2' });
    for (const z of [2.5, 4.7]) p.model('benchpress', w / 2 - 1.55, z, IN, { same: 'bench' });
    p.model('squatrack', 2.3, d - 1.15, OUT);
    p.model('cablemachine', w / 2 - 0.75, d - 0.6, OUT);
    p.model('dumbbells', -w / 2 + 0.36, 3.3, EAST, { words: '3' });
    p.model('kettlebells', -w / 2 + 0.5, 5.35, EAST);
    p.model('punchbag', -w / 2 + 0.9, 1.0, IN);
    p.model('mats', -2.2, 1.35, IN);
    p.model('exercisebike', 1.75, 1.0, IN, { same: 'bike' });
    p.model('exercisebike', 2.65, 1.0, IN, { same: 'bike' });
    p.model('watercooler', w / 2 - 0.25, 0.6, WEST);
    p.model('wallclock', 0.9, d - 0.01, OUT, { y: 2.5 });
    p.stand(-1, 3.4, Math.PI / 2, ['waiting', 'look_around', 'scratch_head'], 'any');
    p.stand(1.2, 5.2, Math.PI, ['talk', 'waiting', 'drink'], 'any');
    p.spot('train', 0, 2.2, 'Training floor');
  },

  laundry(p) {
    const { w, d } = p;
    for (let i = 0; i < 5; i++) p.model('washer', -w / 2 + 0.5 + i * 0.78, d - 0.46, OUT, { words: 'coin', same: 'wash' });
    p.model('dryerbank', w / 2 - 1.72, d - 0.52, OUT, { words: '4' });
    for (let x = -1.65; x < 1.7; x += 0.78) { p.model('washer', x, 3.6, OUT, { words: 'coin', same: 'wash' }); p.model('washer', x, 4.34, IN, { words: 'coin', same: 'wash' }); }
    for (const x of [-2.2, -1.62, -1.04]) { p.model('schoolchair', x, 0.6, IN, { same: 'wait' }); if (p.random() < 0.4) p.seat(x, 0.6, 0, 0.45); }
    p.model('foldtable', w / 2 - 1.1, 1.8, OUT, { words: '1.4 0.7' });
    p.model('laundrycart', -w / 2 + 0.6, 2.6, EAST);
    p.model('laundrycart', w / 2 - 0.55, 3.7, WEST);
    p.model('vending', -w / 2 + 0.5, 1.3, EAST);
    p.model('wallclock', -w / 2 + 0.01, 3.6, EAST, { y: 2.2 });
    p.model('menuboard', w / 2 - 0.01, 2, WEST, { y: 1.5, words: '1 0.7' });
    p.stand(w / 2 - 1.1, 2.5, Math.PI, ['work_table', 'waiting', 'phone'], 'any');
    p.spot('till', w / 2 - 2.4, 1.9, 'Washers');
    p.label('WASH  ·  DRY  ·  FOLD', '#ffffff', 0x2a6a9a, 0, 2.6, d - 0.02, Math.PI, 3.6, 0.42);
  },

  barber(p) {
    const { w, d } = p;
    for (const [i, z] of [1.7, 3.4, 5.1].entries()) {
      p.model('barberstation', -w / 2 + 0.2, z, EAST, { words: '1.15', same: 'station' });
      p.model('barberchair', -w / 2 + 1.3, z, WEST, { same: 'station' });
      if (i < 2) p.stand(-w / 2 + 1.25, z + 0.72, Math.PI, ['work_table', 'talk', 'listen'], 'any');
    }
    for (const z of [1.5, 2.12, 2.74]) { p.model('chair', w / 2 - 0.4, z, WEST, { same: 'wait' }); if (p.random() < 0.5) p.seat(w / 2 - 0.4, z, -Math.PI / 2, 0.45); }
    p.model('coffeetable', w / 2 - 1.2, 2.1, EAST, { k: 0.8, solid: false });
    p.model('counter', w / 2 - 1.1, d - 1.5, OUT, { words: '1.3 till' });
    p.model('hooddryer', w / 2 - 0.45, 4.1, WEST);
    p.model('houseplant', w / 2 - 0.5, d - 0.45, IN, { words: '1.5' });
    p.model('picture', w / 2 - 0.01, 2.1, WEST, { y: 1.7, words: '1.1 0.75' });
    p.model('picture', w / 2 - 0.01, 4.9, WEST, { y: 1.7, words: '0.55 0.75' });
    p.model('wallclock', 0, d - 0.01, OUT, { y: 2.2 });
    p.spot('till', 0.2, d - 2, 'Barber chair');
    p.label('CUTS  ·  SHAVES  ·  FADES', '#fff4e0', 0x6a1f1c, -0.2, 2.72, d - 0.02, Math.PI, 3.6, 0.4);
  },

  rental(p) {
    const { w, d } = p;
    p.model('rug', 0, d - 2.3, IN, { words: '3.4 2.4' });
    p.model('desk', 0, d - 2, IN, { words: '1.8 0.85 set' });
    p.model('officechair', 0, d - 1.15, OUT, { solid: false });
    for (const x of [-0.45, 0.45]) p.model('chair', x, d - 2.8, IN, { same: 'desk' });
    p.stand(0, d - 1.2, Math.PI, ['documents', 'listen', 'talk']);
    p.spot('till', 0, d - 3.4, 'Rental desk');
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p.model('picture', s * (w / 2 - 0.01), 1.4 + i * 1.3, s < 0 ? EAST : WEST, { y: 1.65, words: '0.9 0.65' });
    p.model('filing', w / 2 - 0.34, d - 0.5, WEST, { same: 'files' });
    p.model('filing', w / 2 - 0.34, d - 1, WEST, { same: 'files' });
    p.model('sofa', -w / 2 + 0.5, 2.5, EAST, { words: '2' });
    p.model('coffeetable', -w / 2 + 1.55, 2.5, EAST, { solid: false });
    p.model('watercooler', w / 2 - 0.25, 1, WEST);
    p.model('bookcase', -1.9, d - 0.17, OUT, { words: '1.1' });
    p.model('houseplant', -w / 2 + 0.5, d - 0.6, IN, { words: '1.5' });
    p.model('houseplant', w / 2 - 0.5, 0.5, IN, { words: '1.2' });
    p.label('FIND YOUR NEXT HOME', '#ffffff', 0x24476a, 0.4, 2.62, d - 0.02, Math.PI, 3.4, 0.42);
  },
};

// every word in the room on one texture, one draw
function lettering(list) {
  const c = document.createElement('canvas'), row = 72, cols = 2, rows = Math.ceil(list.length / cols);
  c.width = 1024; c.height = rows * row;
  const g = c.getContext('2d'), parts = [];
  list.forEach((l, i) => {
    const cw = 1024 / cols, x = (i % cols) * cw, y = Math.floor(i / cols) * row;
    g.fillStyle = `#${new THREE.Color(l.back).getHexString()}`;
    g.fillRect(x, y, cw, row);
    g.fillStyle = l.ink;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // drawn squeezed or stretched so that it comes out right on its board
    const k = (l.w / l.h) / (cw / row);
    g.save(); g.translate(x + cw / 2, y + row / 2 + 2); g.scale(1 / k, 1);
    g.font = '700 44px Arial, sans-serif';
    g.fillText(l.text, 0, 0, cw * k * 0.92);
    g.restore();
    const plane = new THREE.PlaneGeometry(l.w, l.h), uv = plane.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (x + 2 + uv.getX(v) * (cw - 4)) / c.width, 1 - (y + 2 + (1 - uv.getY(v)) * (row - 4)) / c.height);
    parts.push(plane.rotateY(l.yaw).translate(l.x, l.y, l.z));
  });
  const map = once(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map }));
  for (const g2 of parts) g2.dispose();
  return mesh;
}

const SIZES = { ...BIG_SIZES, home: [8.4, 7.2], grocery: [11, 10], diner: [8.6, 9], college: [10, 9.2], office: [10, 8.4], clinic: [9, 7.6], gym: [10, 8], rental: [7, 7], laundry: [8, 6.6], barber: [6.8, 6.6] };
const SHELL = {
  ...BIG_SHELL,
  home: ['boards', [0xd9cdb8, 0xc3cfd0, 0xd8c3b8, 0xc9cdb4]],
  grocery: ['tiles', [0xe4e6e0]], diner: ['checks', [0xd8c9a8]], college: ['carpet', [0xd5d0bc]],
  office: ['carpet', [0xd4d8dc]], clinic: ['tiles', [0xdce8ea]], gym: ['rubber', [0x9aa0a8]], rental: ['boards', [0xd9d4c8]],
  laundry: ['checks', [0xc8dce4]], barber: ['boards', [0x46585a, 0x6a4a44]],
};

// build one at (cx, cz), door in the middle of the near wall
// a room drawn up somewhere else (work/rooms.js): `look` is what its shell is made of
export function addRoom(type, { size, tall, finish = ['tiles', [0xe4e6e0]], look, make }) {
  SIZES[type] = size; SHELL[type] = finish; ROOMS[type] = make;
  if (tall) BIG_HEIGHTS[type] = tall;
  LOOKS[type] = look;
}

export function buildRoom(type, seed, cx, cz, bare = false) {
  const [w, d] = SIZES[type] || SIZES.home, tall = BIG_HEIGHTS[type] || CEILING;
  const plan = new Plan(cx, cz, w, d, seed);
  const [floor, paints] = SHELL[type] || SHELL.home;
  const paint = plan.pick(paints);
  plan.tall = tall; plan.paint = paint;
  const box = shell(plan, type, tall, paint, floorMap);
  plan.walls.push(
    cx - w / 2, cz, cx - w / 2, cz + d, tall, cx + w / 2, cz, cx + w / 2, cz + d, tall,
    cx - w / 2, cz + d, cx + w / 2, cz + d, tall, cx - w / 2, cz, cx + w / 2, cz, tall);
  (BIG_ROOMS[type] || ROOMS[type])(plan);

  const group = new THREE.Group(), mats = finishes();
  group.add(box.group);
  const glow = mats.glow.clone();
  for (const [list, material] of [[[...plan.lists.matte, ...plan.lists.shine], mats.matte], [plan.over || [], mats.matte], [plan.lists.glow, glow]]) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.receiveShadow = material !== glow;
    mesh.castShadow = mesh.receiveShadow && list !== plan.over;
    group.add(mesh);
    for (const g of list) g.dispose();
  }
  const words = plan.labels.length ? lettering(plan.labels) : null;
  if (words) group.add(words);
  // the furniture comes from the workers a moment later: whoever lets him in waits for `ready`
  const ready = plan.fit && !bare ? plan.fit.make(group).catch((e) => console.error('room:', e)) : Promise.resolve();
  const dispose = () => {
    plan.fit?.dispose();
    group.removeFromParent();
    group.traverse((o) => o.geometry?.dispose());
    box.dispose();
    glow.dispose();
    if (words) { words.material.map.dispose(); words.material.dispose(); }
  };
  return { type, group, ready, bench: plan.bench, fit: plan.fit, dispose, w, d, cx, cz, tall, glow, parts: plan.parts, windows: box.windows, skins: box.skins, view: box.view, solid: box.solid, upstairs: box.far, walls: plan.walls, seats: plan.seats, stands: plan.stands, spots: plan.spots, decks: plan.decks,
    door: { x: cx, z: cz + 0.7 } };
}
