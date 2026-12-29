// Buildings made for one purpose: a car wash, a repair shop and a filling
// station, each on a real low lot of the survey (found by its city number), and
// the fittings that tell the other places apart at their doors.
//
// A lot is measured from its street front: u across (metres, 0 in the middle),
// d back into the lot, y up.
import * as THREE from 'three';
import { once } from './pace.js';
import { atlas } from './street/atlas.js';
import { Mesher, tint } from './street/kit.js';
import { wear } from './street/ground.js';

export const LOTS = [
  { id: 'wash', bin: '1081926', front: 1 },
  { id: 'garage', bin: '1005771', front: 2 },
  { id: 'gas', bin: '1004989', front: 5 },
];

// ---- pictures ----

function canvasTexture(width, height, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  draw(c.getContext('2d'), width, height);
  const t = once(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const noise = (g, w, h, n, a = 0.18) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.6})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
};
// courses of brick or block, `cols` by `rows` of them to the square
const courses = (cols, rows, mortar, shade) => (g, w, h) => {
  g.fillStyle = mortar;
  g.fillRect(0, 0, w, h);
  const bw = w / cols, bh = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      g.fillStyle = shade();
      g.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 3, bh - 3);
    }
  }
  noise(g, w, h, 1400);
};

// [x, y, width, height] on the sheet of signs
const SIGN = {
  washName: [0, 0, 512, 150], washPrices: [512, 0, 256, 340], washPylon: [768, 0, 256, 256], vacuum: [768, 260, 256, 80],
  flatfix: [0, 160, 180, 180], attendant: [190, 160, 200, 60], menu: [400, 160, 100, 180], listings: [190, 230, 200, 110],
  teo: [0, 350, 768, 110], banner: [896, 350, 128, 270],
  gasName: [0, 470, 768, 90], mart: [0, 570, 512, 110], neon: [520, 570, 240, 90], atm: [770, 570, 120, 90],
  gasPrice: [0, 700, 300, 320], aisle: [310, 700, 512, 256], cross: [830, 700, 190, 190],
  diner: [310, 958, 512, 64],
};

function signSheet() {
  return canvasTexture(1024, 1024, (g) => {
    const box = (name, back, draw) => {
      const [x, y, w, h] = SIGN[name];
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
      g.fillStyle = back; g.fillRect(0, 0, w, h);
      draw(w, h);
      g.restore();
    };
    const say = (words, x, y, size, colour, width, weight = 800) => {
      g.fillStyle = colour;
      g.font = `${weight} ${size}px "Arial Narrow", Arial, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(words, x, y, width);
    };
    const bubbles = (w, h, n) => {
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
      for (let i = 0; i < n; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 12, 0, 7); g.stroke(); }
    };
    box('diner', '#f4eedc', (w) => say('VESELA DINER', w / 2, 34, 50, '#a82e24', 490));
    box('washName', '#0b62c4', (w) => { bubbles(w, 150, 26); say('SUDS', w / 2, 56, 92, '#ffffff', 470); say('CAR WASH · HAND FINISH', w / 2, 118, 34, '#ffe14d', 480); });
    box('washPrices', '#f7f7f2', (w) => {
      g.fillStyle = '#0b62c4'; g.fillRect(0, 0, w, 54); say('WASH MENU', w / 2, 28, 32, '#fff', 230);
      [['BASIC', '$15'], ['DELUXE', '$22'], ['THE WORKS', '$30'], ['INTERIOR', '$18'], ['WAX', '$12']].forEach(([a, b], i) => {
        say(a, 88, 88 + i * 46, 27, '#14233d', 150); say(b, 208, 88 + i * 46, 30, '#c4161c');
      });
      say('UNLIMITED $29/MONTH', w / 2, 316, 22, '#0b62c4', 230);
    });
    box('washPylon', '#0b62c4', (w, h) => { bubbles(w, h, 30); say('SUDS', w / 2, 90, 90, '#fff', 230); say('CAR WASH', w / 2, 165, 46, '#ffe14d', 230); say('OPEN 7 DAYS', w / 2, 218, 28, '#fff', 230); });
    box('vacuum', '#ffe14d', (w) => { say('VACUUMS $1', w / 2, 42, 42, '#14233d', w - 16); });
    box('flatfix', '#111214', (w) => { say('FLAT FIX', w / 2, 56, 44, '#ffd21f', 165); say('$25', w / 2, 112, 56, '#fff'); say('WHILE U WAIT', w / 2, 158, 24, '#fff', 160); });
    box('attendant', '#14233d', (w) => say('ATTENDANT', w / 2, 32, 36, '#fff', w - 14));
    box('menu', '#1d211e', (w) => {
      say('MENU', w / 2, 22, 28, '#f0e6b0');
      ['eggs any style  $8', 'pierogi  $11', 'borscht  $7', 'challah toast  $9', 'coffee  $2', 'pie  $5'].forEach((t, i) => say(t, w / 2, 52 + i * 22, 15, '#eef', 90, 600));
    });
    box('listings', '#f4f1e8', (w) => {
      for (let i = 0; i < 8; i++) {
        const x = 6 + (i % 4) * 49, y = 6 + Math.floor(i / 4) * 52;
        g.fillStyle = ['#8a9bb0', '#b59a7a', '#7f8f76', '#a7a2a0'][i % 4]; g.fillRect(x, y, 43, 28);
        say(['$2,400', '$3,100', '$1,950', '$4,200'][(i * 3) % 4], x + 21, y + 40, 14, '#1b1b1d', 44, 700);
      }
    });
    box('teo', '#f2b21c', (w) => { say('TEO’S REPAIR', w / 2, 40, 62, '#14161a', 740); say('FLATS  ·  BRAKES  ·  INSPECTION  ·  BODY WORK', w / 2, 88, 28, '#14161a', 740); });
    box('banner', '#151515', (w, h) => { say('IRON', w / 2, 52, 48, '#facc15', 116); say('WORKS', w / 2, 100, 40, '#facc15', 116); say('GYM', w / 2, 150, 46, '#fff', 116); say('OPEN 24H', w / 2, 224, 24, '#fff', 116); g.fillStyle = '#facc15'; g.fillRect(16, 182, w - 32, 8); });
    box('gasName', '#0d2f6e', (w) => { g.fillStyle = '#f7b915'; g.fillRect(0, 66, w, 24); g.beginPath(); g.arc(70, 40, 28, 0, 7); g.fill(); say('SOLARCO', w / 2, 36, 62, '#fff', 560, 900); });
    box('mart', '#c4161c', (w) => { say('SOLARCO MART', w / 2, 44, 56, '#fff', 490); say('OPEN 24 HOURS  ·  ATM  ·  ICE', w / 2, 88, 26, '#ffe14d', 490); });
    box('neon', '#120d16', (w) => { g.shadowColor = '#ff3d7f'; g.shadowBlur = 18; say('OPEN 24 HRS', w / 2, 46, 40, '#ffb3cf', 220); });
    box('atm', '#12479c', (w) => { say('ATM', w / 2, 36, 48, '#fff'); say('no fee for members', w / 2, 72, 13, '#cfe0ff', 112, 600); });
    box('gasPrice', '#0d2f6e', (w) => {
      say('SOLARCO', w / 2, 34, 46, '#fff', 270, 900);
      [['REGULAR', '3.49'], ['PLUS', '3.89'], ['PREMIUM', '4.19'], ['DIESEL', '4.29']].forEach(([a, b], i) => {
        const y = 96 + i * 58;
        say(a, 80, y, 26, '#fff', 140);
        g.fillStyle = '#050608'; g.fillRect(166, y - 24, 118, 48);
        say(`${b}⁹`, 225, y + 2, 40, '#ff5a36', 110);
      });
    });
    // the shop seen through its windows: strip lights, shelves, a drinks case
    box('aisle', '#c9d2d4', (w, h) => {
      g.fillStyle = '#f4fbff'; for (let x = 30; x < w; x += 130) g.fillRect(x, 10, 90, 9);
      for (let x = 8; x < w - 140; x += 92) {
        g.fillStyle = '#6f757c'; g.fillRect(x, 70, 78, 170);
        for (let y = 82; y < 230; y += 34) {
          for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(${(x + y * 3 + i * 67) % 360} 70% 52%)`; g.fillRect(x + 4 + i * 12, y, 10, 24); }
          g.fillStyle = '#2c3035'; g.fillRect(x, y + 25, 78, 4);
        }
      }
      g.fillStyle = '#1d2a36'; g.fillRect(w - 138, 46, 130, 200);
      for (let y = 60; y < 230; y += 36) for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${(y * 5 + i * 47) % 360} 65% 55%)`; g.fillRect(w - 130 + i * 15, y, 9, 28); }
    });
    box('cross', '#f8fafc', (w) => { g.fillStyle = '#d5222a'; g.fillRect(w / 2 - 28, 24, 56, 142); g.fillRect(24, w / 2 - 28, 142, 56); });
  });
}

// ---- a lot ----

class Lot {
  constructor(polygon, front, base) {
    const a = polygon[front], e = polygon[(front + 1) % polygon.length];
    this.w = Math.hypot(e[0] - a[0], e[1] - a[1]);
    let nx = -(e[1] - a[1]) / this.w, nz = (e[0] - a[0]) / this.w;
    const cx = polygon.reduce((s, p) => s + p[0], 0) / polygon.length, cz = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;
    this.mx = (a[0] + e[0]) / 2; this.mz = (a[1] + e[1]) / 2;
    if ((cx - this.mx) * nx + (cz - this.mz) * nz > 0) { nx = -nx; nz = -nz; }
    this.nx = nx; this.nz = nz;
    this.yaw = Math.atan2(nx, nz);                    // facing the street
    this.polygon = polygon;
    this.base = base;
    this.d = Math.max(...polygon.map(([x, z]) => -(x - this.mx) * nx - (z - this.mz) * nz));
    this.walls = [];
  }

  // across is (nz, -nx)
  xz(u, d) { return [this.mx + this.nz * u - this.nx * d, this.mz - this.nx * u - this.nz * d]; }
  at(u, d, y) { const [x, z] = this.xz(u, d); return [x, this.base + y, z]; }
  uOf(p) { return (p[0] - this.mx) * this.nz - (p[1] - this.mz) * this.nx; }

  // a line he cannot walk or drive through
  wall(u0, d0, u1, d1, top = 3) {
    const [ax, az] = this.xz(u0, d0), [bx, bz] = this.xz(u1, d1);
    this.walls.push(ax, az, bx, bz, this.base + top);
  }
  fence(u0, d0, u1, d1, top) { this.wall(u0, d0, u1, d0, top); this.wall(u1, d0, u1, d1, top); this.wall(u1, d1, u0, d1, top); this.wall(u0, d1, u0, d0, top); }

  box(m, u, d, y, w, h, deep, colour) { const [x, py, z] = this.at(u, d, y); m.box(x, py, z, w, h, deep, this.yaw, colour); }
  post(m, u, d, y, h, r, colour, sides) { const [x, py, z] = this.at(u, d, y); m.post(x, py, z, h, r, colour, sides); }
  tube(m, a, b, r, colour, sides) { m.tube(this.at(...a), this.at(...b), r, colour, sides, r, true); }

  // an upright surface between two points of the plan, its texture in metres
  face(m, u0, d0, u1, d1, y0, y1, scale = 2) {
    const len = Math.hypot(u1 - u0, d1 - d0);
    m.quad(this.at(u0, d0, y0), this.at(u1, d1, y0), this.at(u1, d1, y1), this.at(u0, d0, y1),
      [[0, y0 / scale], [len / scale, y0 / scale], [len / scale, y1 / scale], [0, y1 / scale]]);
  }

  // a sign from the sheet, `w` by `h`, facing the street turned by `turn`
  sign(m, name, u, d, y, w, h, turn = 0) {
    const [x, y0, ww, hh] = SIGN[name];
    const yaw = this.yaw + turn, [px, py, pz] = this.at(u, d, y);
    const sx = Math.cos(yaw) * w / 2, sz = -Math.sin(yaw) * w / 2;
    const u0 = x / 1024, u1 = (x + ww) / 1024, v0 = 1 - (y0 + hh) / 1024, v1 = 1 - y0 / 1024;
    m.quad([px - sx, py, pz - sz], [px + sx, py, pz + sz], [px + sx, py + h, pz + sz], [px - sx, py + h, pz - sz],
      [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  }
}

const meshers = () => ({ solid: new Mesher(), glow: new Mesher(), sign: new Mesher(), brick: new Mesher(), block: new Mesher(), tile: new Mesher(), slats: new Mesher() });

export class Venues {
  constructor(world, lots, night) {
    this.world = world;
    this.night = night;
    this.group = new THREE.Group();
    this.byId = {};
    this.fronts = [];            // kept clear of parked cars
    const map = atlas(), signs = signSheet();
    const brick = canvasTexture(256, 256, courses(8, 24, '#8d8276', () => `hsl(${12 + Math.random() * 8} ${38 + Math.random() * 14}% ${27 + Math.random() * 12}%)`), true);
    const block = canvasTexture(256, 256, courses(5, 10, '#77797a', () => `hsl(205 8% ${60 + Math.random() * 8}%)`), true);
    const tile = canvasTexture(256, 256, courses(12, 24, '#8fa3ad', () => `hsl(196 22% ${82 + Math.random() * 10}%)`), true);
    const slats = canvasTexture(64, 256, (g, w, h) => {
      for (let y = 0; y < h; y += 16) { g.fillStyle = '#8b9096'; g.fillRect(0, y, w, 16); g.fillStyle = '#b6bbc0'; g.fillRect(0, y + 2, w, 4); g.fillStyle = '#4d5258'; g.fillRect(0, y + 13, w, 3); }
      noise(g, w, h, 500);
    }, true);
    const textured = (t, extra) => new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85, ...extra });
    this.materials = {
      solid: new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.55, metalness: 0.2 }),
      glow: new THREE.MeshStandardMaterial({ map, vertexColors: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.6 }),
      sign: new THREE.MeshStandardMaterial({ map: signs, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.25, roughness: 0.45 }),
      brick: textured(brick), block: textured(block), tile: textured(tile, { roughness: 0.3 }), slats: textured(slats, { metalness: 0.5, roughness: 0.45 }),
    };
    this.paving = new THREE.MeshStandardMaterial({ color: 0x62605b, roughness: 0.92 });
    wear(this.paving, 'tarmac');
    for (const lot of lots) {
      const [x, z] = lot.polygon[lot.front];
      const site = new Lot(lot.polygon, lot.front, Math.max(0.02, world.heightAt(x, z)));
      const m = meshers();
      this.#pave(site);
      const bay = { wash: () => this.#wash(site, m), garage: () => this.#garage(site, m), gas: () => this.#station(site, m) }[lot.id]();
      this.#raise(m);
      world.addWalls(`venue:${lot.id}`, site.walls);
      this.byId[lot.id] = { bay, site };
      for (let u = -site.w / 2; u <= site.w / 2; u += 5) { const [fx, fz] = site.xz(u, -2); this.fronts.push({ x: fx, z: fz }); }
    }
    this.door = meshers();
  }

  #raise(m) {
    for (const [name, mesher] of Object.entries(m)) {
      if (mesher.empty) continue;
      const mesh = new THREE.Mesh(mesher.geometry(), this.materials[name]);
      mesh.castShadow = name !== 'sign' && name !== 'glow';
      mesh.receiveShadow = name !== 'glow';
      this.group.add(mesh);
    }
  }

  // the lot's own concrete, to its surveyed outline
  #pave(site) {
    const ring = site.polygon.map(([x, z]) => new THREE.Vector2(x, z));
    const pos = [];
    for (const tri of THREE.ShapeUtils.triangulateShape(ring, [])) {
      let [a, b, c] = tri.map((i) => ring[i]);
      // wound to face the sky
      if ((b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) < 0) [b, c] = [c, b];
      for (const p of [a, b, c]) pos.push(p.x, site.base + 0.012, p.y);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mesh = new THREE.Mesh(g, this.paving);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  // ---- the car wash ----

  #wash(s, m) {
    // the open side of the corner lot takes the vacuums; the tunnel takes the other
    const next = s.polygon[(LOTS[0].front + 2) % s.polygon.length];
    const side = Math.sign(s.uOf(next)) || 1;
    const mid = -side * (s.w / 2 - 2.6), half = 2.15, front = 6, back = Math.min(19, s.d - 5);
    const outer = mid + side * half, inner = mid - side * half;

    // walls: tiled inside, painted block out; the open side has windows
    for (const [u, away] of [[inner, -side], [outer, side]]) {
      const windows = away === side;
      for (const [shift, mesher] of [[0, m.tile], [away * 0.18, m.block]]) {
        if (!windows) { s.face(mesher, u + shift, front, u + shift, back, 0, 3.7); continue; }
        s.face(mesher, u + shift, front, u + shift, back, 0, 1.2);
        s.face(mesher, u + shift, front, u + shift, back, 2.4, 3.7);
        for (let d = front; d < back; d += 3.25) s.face(mesher, u + shift, d, u + shift, Math.min(back, d + 1.1), 1.2, 2.4);
      }
      s.wall(u + away * 0.09, front, u + away * 0.09, back, 3.7);
      // yellow posts guard the way in
      s.post(m.solid, u, front - 0.45, 0, 1.0, 0.11, '#e8b21a', 8);
    }
    s.box(m.solid, mid, (front + back) / 2, 3.7, half * 2 + 0.5, 0.26, back - front + 0.2, '#31363d');
    s.box(m.solid, mid, front - 0.02, 3.05, half * 2 + 0.5, 1.75, 0.16, '#0b62c4');
    s.sign(m.sign, 'washName', mid, front - 0.12, 3.2, half * 2 + 0.2, (half * 2 + 0.2) * 150 / 512);
    // a run of coloured lamps round the way in
    const bulbs = ['#ff3b30', '#ffd60a', '#32d74b', '#64d2ff'];
    for (let i = 0; i <= 10; i++) s.box(m.glow, mid - half + i * half * 0.2, front - 0.14, 3.06, 0.12, 0.09, 0.05, tint(bulbs[i % 4]));
    for (let y = 0.5; y < 2.9; y += 0.3) for (const u of [inner, outer]) s.box(m.glow, u, front - 0.04, y, 0.08, 0.14, 0.05, tint(bulbs[Math.round(y * 3) % 4]));
    // the conveyor, the hanging cloths, the spray arch, the dryer
    for (const u of [mid - 0.82, mid + 0.82]) s.box(m.solid, u, (front + back) / 2, 0, 0.34, 0.05, back - front, '#22252a');
    for (let u = mid - half + 0.14, i = 0; u < mid + half - 0.1; u += 0.22, i++) {
      s.box(m.solid, u, front + 2.2 + (i % 2) * 0.12, 1.55 + (i % 3) * 0.08, 0.2, 1.75, 0.03, ['#1f6fc4', '#c7303a', '#e8c11d'][Math.floor(i / 3) % 3]);
    }
    s.tube(m.solid, [mid - half, front + 2.2, 3.35], [mid + half, front + 2.2, 3.35], 0.06, '#8d949c');
    const arch = front + 8;
    for (const u of [mid - half + 0.3, mid + half - 0.3]) s.tube(m.solid, [u, arch, 0], [u, arch, 3.0], 0.05, '#c9ced3');
    s.tube(m.solid, [mid - half + 0.3, arch, 3.0], [mid + half - 0.3, arch, 3.0], 0.05, '#c9ced3');
    for (let u = mid - 1.5; u <= mid + 1.5; u += 0.5) s.tube(m.solid, [u, arch, 2.98], [u, arch, 2.78], 0.035, '#b8862c', 5);
    const dry = back - 1.4;
    s.box(m.solid, mid, dry, 2.75, half * 2 - 0.4, 0.55, 0.9, '#c7303a');
    for (const u of [mid - 0.9, mid + 0.9]) s.tube(m.solid, [u, dry, 2.75], [u, dry, 2.35], 0.27, '#2b2f35', 10);
    for (const d of [front + 1, front + 5.5, front + 10]) if (d < back) s.box(m.glow, mid, d, 3.66, 1.4, 0.03, 0.18, tint('#dff1ff'));

    // the two brushes that turn
    const brushes = [];
    for (const [k, u] of [[0, mid - 1.62], [1, mid + 1.62]]) {
      const b = new Mesher();
      b.post(0, -1.1, 0, 2.25, 0.07, '#9aa0a8', 8);
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * Math.PI * 2;
        b.box(Math.sin(a) * 0.3, -1.0, Math.cos(a) * 0.3, 0.035, 2.0, 0.46, a, ['#1f6fc4', '#e8c11d', '#1f6fc4', '#c7303a'][(i + k) % 4]);
      }
      const mesh = new THREE.Mesh(b.geometry(), this.materials.solid);
      mesh.position.set(...s.at(u, front + 5, 1.3));
      mesh.castShadow = true;
      this.group.add(mesh);
      brushes.push(mesh);
    }

    // the forecourt: prices, the pay post, the sign on its pole
    s.post(m.solid, mid + side * 3.0, 1.6, 0, 1.0, 0.06, '#3a3f45', 6);
    s.box(m.solid, mid + side * 3.0, 1.6, 0.9, 1.16, 1.52, 0.08, '#14233d');
    s.sign(m.sign, 'washPrices', mid + side * 3.0, 1.54, 0.93, 1.1, 1.46);
    s.wall(mid + side * 3.0 - 0.5, 1.6, mid + side * 3.0 + 0.5, 1.6, 2.4);
    s.box(m.solid, outer + side * 0.45, front - 1.8, 0, 0.36, 1.35, 0.3, '#3a3f45');
    s.box(m.glow, outer + side * 0.45, front - 1.96, 0.95, 0.26, 0.22, 0.02, tint('#7fd4ff'));
    const pylon = side * (s.w / 2 - 0.5);
    s.post(m.solid, pylon, 0.7, 0, 3.6, 0.09, '#8d949c', 8);
    for (const turn of [0, Math.PI]) s.sign(m.sign, 'washPylon', pylon, 0.7 - Math.cos(turn) * 0.09, 3.5, 1.5, 1.5, turn);
    s.box(m.solid, pylon, 0.7, 3.48, 1.52, 1.54, 0.14, '#0b62c4');
    s.wall(pylon - 0.1, 0.7, pylon + 0.1, 0.7, 4);
    // vacuum posts along the open side
    for (let d = front + 1.5; d < back; d += 3.4) {
      const u = side * (s.w / 2 - 0.9);
      s.box(m.solid, u, d, 0, 0.46, 1.25, 0.46, '#c7303a');
      s.post(m.solid, u, d, 1.25, 0.3, 0.2, '#c9ced3', 10);
      for (const [a, b] of [[[u, d, 1.45], [u - side * 0.45, d + 0.1, 1.15]], [[u - side * 0.45, d + 0.1, 1.15], [u - side * 0.55, d + 0.35, 0.45]]]) s.tube(m.solid, a, b, 0.035, '#1c1d20', 5);
      s.post(m.solid, u, d, 1.5, 1.0, 0.03, '#8d949c', 5);
      s.sign(m.sign, 'vacuum', u - side * 0.02, d, 2.4, 1.0, 0.31, -side * Math.PI / 2);
      s.wall(u, d - 0.24, u, d + 0.24, 1.3);
    }
    // the attendant's booth and the yard wall
    const booth = side * (s.w / 2 - 2.4), bd = back + 2;
    s.box(m.solid, booth, bd, 0, 2.2, 2.6, 2.0, '#dfe2e4');
    s.box(m.solid, booth, bd, 2.6, 2.4, 0.14, 2.2, '#0b62c4');
    s.box(m.glow, booth - 0.3, bd - 1.01, 1.05, 1.1, 0.85, 0.02, tint('#8fb8cf'));
    s.box(m.solid, booth + 0.72, bd - 1.01, 0, 0.62, 2.05, 0.03, '#39414b');
    s.sign(m.sign, 'attendant', booth - 0.3, bd - 1.03, 2.05, 1.2, 0.36);
    s.fence(booth - 1.1, bd - 1.0, booth + 1.1, bd + 1.0, 2.6);
    s.face(m.brick, -s.w / 2, s.d - 0.15, s.w / 2, s.d - 0.15, 0, 3.2);
    s.wall(-s.w / 2, s.d - 0.15, s.w / 2, s.d - 0.15, 3.2);

    const [x, z] = s.xz(mid, front + 5);
    return { x, z, y: s.base, yaw: s.yaw + Math.PI, brushes };
  }

  // ---- the repair shop ----

  #garage(s, m) {
    const front = 7, back = s.d - 0.15, edge = s.w / 2 - 0.1, high = 5;
    const unit = (s.w - 0.2) / 3;
    // two bays and the office, left to right
    const openings = [[-edge + 0.45, -edge + unit * 1.18, 3.6], [-edge + unit * 1.36, -edge + unit * 2.34, 3.6], [edge - 2.7, edge - 1.55, 2.4]];
    let u = -edge;
    for (const [a, b, h] of openings) {
      s.face(m.brick, u, front, a, front, 0, high);
      s.face(m.brick, a, front, b, front, h, high);
      s.wall(u, front, a, front, high);
      s.box(m.solid, (a + b) / 2, front - 0.02, h, b - a + 0.2, 0.16, 0.16, '#5a5e63');
      u = b;
    }
    s.face(m.brick, u, front, edge, front, 0, high);
    s.wall(u, front, edge, front, high);
    for (const side of [-edge, edge]) { s.face(m.brick, side, front, side, back, 0, high); s.wall(side, front, side, back, high); }
    s.face(m.brick, -edge, back, edge, back, 0, high);
    s.wall(-edge, back, edge, back, high);
    s.box(m.solid, 0, (front + back) / 2, high, s.w - 0.1, 0.18, back - front, '#2d2f33');
    s.box(m.solid, 0, front, high + 0.15, s.w, 0.22, 0.34, '#8f8a80');
    s.sign(m.sign, 'teo', (openings[0][0] + openings[1][1]) / 2, front - 0.06, 3.86, openings[1][1] - openings[0][0], 1.05);

    // inside the open bay: the lift, the chests, the rack of tyres
    const [a, b] = openings[0], mid = (a + b) / 2, deep = front + 5.6;
    s.face(m.block, b + 0.25, front, b + 0.25, back, 0, high);
    s.wall(b + 0.25, front, b + 0.25, back, high);
    s.face(m.block, -edge + 0.05, back - 0.05, b + 0.25, back - 0.05, 0, high);
    for (const off of [-1.32, 1.32]) {
      s.box(m.solid, mid + off, deep, 0, 0.3, 2.9, 0.34, '#c42f26');
      s.box(m.solid, mid + off * 0.72, deep, 1.42, 0.72, 0.1, 0.22, '#c42f26');
      s.wall(mid + off, deep - 0.17, mid + off, deep + 0.17, 2.9);
    }
    s.box(m.solid, mid - 1.0, back - 0.55, 0, 1.3, 1.05, 0.55, '#b3261e');
    for (let y = 0.15; y < 1.0; y += 0.2) s.box(m.solid, mid - 1.0, back - 0.84, y, 1.15, 0.025, 0.02, '#c9ced3');
    s.box(m.solid, mid + 0.8, back - 0.5, 0.85, 1.6, 0.08, 0.6, '#6b4a2c');
    for (const off of [0.1, 1.5]) s.box(m.solid, mid + off, back - 0.5, 0, 0.08, 0.85, 0.5, '#33363b');
    for (const y of [2.1, 2.85]) for (let k = 0; k < 5; k++) this.#tyre(s, m.solid, mid - 1.4 + k * 0.7, back - 0.3, y, true);
    s.box(m.glow, mid, deep, 4.2, 1.6, 0.05, 0.2, tint('#fff3cf'));
    // the other door is down
    const [c, e] = openings[1];
    s.face(m.slats, c, front + 0.05, e, front + 0.05, 0, 3.6);
    s.wall(c, front, e, front, high);
    // the office: a lit window and the door
    const [f, g] = openings[2];
    s.box(m.solid, (f + g) / 2, front + 0.08, 0, g - f, 2.4, 0.06, '#4a2b1d');
    s.box(m.glow, edge - 0.85, front - 0.03, 1.1, 1.0, 1.1, 0.03, tint('#e7c987'));
    s.wall(f, front, g, front, high);

    // on the forecourt
    for (const [tu, td, n] of [[-edge + 0.5, front - 0.7, 5], [-edge + 1.25, front - 0.6, 3], [edge - 0.6, front - 1.2, 4]]) {
      for (let k = 0; k < n; k++) this.#tyre(s, m.solid, tu, td, 0.1 + k * 0.21);
      s.fence(tu - 0.3, td - 0.3, tu + 0.3, td + 0.3, 1);
    }
    for (const [du, dd, colour] of [[edge - 0.6, front - 2.2, '#1d4f9e'], [edge - 0.65, front - 2.9, '#23633f']]) {
      s.post(m.solid, du, dd, 0, 0.9, 0.3, colour, 12);
      for (const y of [0.25, 0.62]) s.post(m.solid, du, dd, y, 0.04, 0.315, '#2b2e33', 12);
      s.wall(du - 0.3, dd, du + 0.3, dd, 0.9);
    }
    s.box(m.solid, edge - 3.4, 0.9, 0, 0.66, 0.86, 0.08, '#2b2e33');
    s.sign(m.sign, 'flatfix', edge - 3.4, 0.85, 0.18, 0.62, 0.62);
    const [x, z] = s.xz((c + e) / 2, 3.6);
    const [lx, lz] = s.xz(mid, deep);
    return { x, z, y: s.base, yaw: s.yaw + Math.PI, brushes: [], lift: { x: lx, y: s.base + 1.5, z: lz, yaw: s.yaw + Math.PI } };
  }

  // a ring of rubber, lying flat or stood in a rack
  #tyre(s, m, u, d, y, stood = false) {
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, b = (i + 1) / 12 * Math.PI * 2;
      const p = (t) => (stood ? [u + Math.cos(t) * 0.24, d, y + Math.sin(t) * 0.24] : [u + Math.cos(t) * 0.24, d + Math.sin(t) * 0.24, y]);
      s.tube(m, p(a), p(b), 0.1, '#141416', 6);
    }
  }

  // ---- the filling station ----

  #station(s, m) {
    const cu = 4, cd = 9, half = 8;
    for (const u of [cu - half + 1.6, cu + half - 1.6]) {
      for (const d of [cd - 2.6, cd + 2.6]) { s.post(m.solid, u, d, 0, 4.6, 0.17, '#e6e8ea', 10); s.fence(u - 0.17, d - 0.17, u + 0.17, d + 0.17, 4.6); }
    }
    s.box(m.solid, cu, cd, 4.6, half * 2, 0.75, 8.4, '#0d2f6e');
    s.box(m.solid, cu, cd, 4.56, half * 2 + 0.06, 0.14, 8.46, '#f7b915');
    s.sign(m.sign, 'gasName', cu, cd - 4.24, 4.72, 5.4, 5.4 * 90 / 768);
    s.sign(m.sign, 'gasName', cu, cd + 4.24, 4.72, 5.4, 5.4 * 90 / 768, Math.PI);
    for (const u of [cu - 4.5, cu, cu + 4.5]) for (const d of [cd - 2, cd + 2]) s.box(m.glow, u, d, 4.54, 0.8, 0.03, 0.8, tint('#fffbe8'));
    // two islands, two pumps on each
    for (const u of [cu - 3.4, cu + 3.4]) {
      s.box(m.solid, u, cd, 0, 0.95, 0.16, 4.6, '#b9b5ab');
      for (const d of [cd - 2.55, cd + 2.55]) s.post(m.solid, u, d, 0, 0.95, 0.1, '#e8b21a', 8);
      for (const d of [cd - 1.1, cd + 1.1]) {
        s.box(m.solid, u, d, 0.16, 0.56, 1.55, 0.72, '#e6e8ea');
        s.box(m.solid, u, d, 1.71, 0.62, 0.34, 0.78, '#0d2f6e');
        for (const side of [-1, 1]) {
          s.box(m.glow, u + side * 0.29, d, 1.2, 0.02, 0.3, 0.42, tint('#9fe8b0'));
          s.box(m.solid, u + side * 0.3, d, 0.75, 0.04, 0.28, 0.44, '#23262b');
          s.tube(m.solid, [u + side * 0.3, d - 0.3, 1.5], [u + side * 0.52, d - 0.34, 0.75], 0.025, '#111214', 5);
          s.tube(m.solid, [u + side * 0.52, d - 0.34, 0.75], [u + side * 0.34, d + 0.2, 1.0], 0.025, '#111214', 5);
        }
        s.fence(u - 0.3, d - 0.38, u + 0.3, d + 0.38, 2);
      }
    }
    // the shop, in the deeper end of the lot
    const su = -14.5, sd = 19, w = 10, deep = 7, high = 3.4;
    for (const [a, da, b, db] of [[su - w / 2, sd, su - w / 2, sd + deep], [su + w / 2, sd, su + w / 2, sd + deep], [su - w / 2, sd + deep, su + w / 2, sd + deep]]) s.face(m.block, a, da, b, db, 0, high);
    s.face(m.block, su - w / 2, sd, su + w / 2, sd, 0, 0.45);
    s.face(m.block, su - w / 2, sd, su + w / 2, sd, 2.75, high);
    s.sign(m.sign, 'aisle', su - 1.1, sd + 0.04, 0.45, w - 2.4, 2.3);
    s.sign(m.sign, 'aisle', su + w / 2 - 1.1, sd + 0.04, 0.45, 2.0, 2.3);
    for (let u = su - w / 2; u <= su + w / 2 + 0.01; u += w / 5) s.box(m.solid, u, sd - 0.02, 0.45, 0.09, 2.3, 0.08, '#3a3f45');
    s.box(m.solid, su + w / 2 - 1.1, sd - 0.05, 0, 0.05, 2.75, 0.06, '#c9ced3');
    s.box(m.solid, su, sd + deep / 2, high, w + 0.2, 0.2, deep + 0.2, '#2d2f33');
    s.box(m.solid, su, sd - 0.08, 2.8, w, 1.2, 0.12, '#c4161c');
    s.sign(m.sign, 'mart', su, sd - 0.16, 2.86, 5.4, 5.4 * 110 / 512);
    s.fence(su - w / 2, sd, su + w / 2, sd + deep, high);
    // ice chest, gas bottle cage
    s.box(m.solid, su - 3.6, sd - 0.55, 0, 1.5, 1.3, 0.75, '#e8ecef');
    s.box(m.solid, su - 3.6, sd - 0.94, 0.75, 1.0, 0.3, 0.02, '#1d5fbf');
    for (let k = 0; k < 4; k++) { s.post(m.solid, su - 2.2 + k * 0.34, sd - 0.4, 0.1, 0.45, 0.15, '#d9dde0', 10); }
    for (let u = su - 2.4; u <= su - 0.9; u += 0.25) s.post(m.solid, u, sd - 0.65, 0, 1.1, 0.012, '#8d949c', 4);
    s.fence(su - 4.4, sd - 1, su - 0.9, sd, 1.3);
    // the prices, high on the corner
    const pu = s.w / 2 - 2.6;
    for (const off of [-0.8, 0.8]) s.post(m.solid, pu + off, 1.4, 0, 2.6, 0.09, '#8d949c', 8);
    s.box(m.solid, pu, 1.4, 2.6, 2.3, 2.45, 0.24, '#0d2f6e');
    for (const turn of [0, Math.PI]) s.sign(m.sign, 'gasPrice', pu, 1.4 - Math.cos(turn) * 0.14, 2.64, 2.2, 2.34, turn);
    s.wall(pu - 0.9, 1.4, pu + 0.9, 1.4, 3);
    // air and water
    s.box(m.solid, cu + half + 2.5, cd + 3, 0, 0.5, 1.3, 0.35, '#c7303a');
    s.tube(m.solid, [cu + half + 2.5, cd + 2.8, 1.2], [cu + half + 2.1, cd + 2.5, 0.2], 0.022, '#111214', 5);
    s.wall(cu + half + 2.3, cd + 3, cu + half + 2.7, cd + 3, 1.3);
    // the back fence of the yard
    s.face(m.brick, -s.w / 2, s.d - 0.15, -8.6, s.d - 0.15, 0, 2.4);
    s.face(m.brick, -8.4, 21.8, s.w / 2, 21.8, 0, 2.4);
    s.wall(-s.w / 2, s.d - 0.15, -8.6, s.d - 0.15, 2.4);
    s.wall(-8.4, 21.8, s.w / 2, 21.8, 2.4);

    const [x, z] = s.xz(cu, cd);
    return { x, z, y: s.base, yaw: s.yaw + Math.PI / 2, brushes: [] };
  }

  // ---- what tells the other places apart at their doors ----

  dress(id, door) {
    const out = door.out ?? 0.75;
    // a little lot of its own: the wall the door is in is its front, turned out
    const s = Object.create(Lot.prototype);
    Object.assign(s, { mx: door.x - door.nx * out, mz: door.z - door.nz * out, nx: door.nx, nz: door.nz,
      yaw: Math.atan2(door.nx, door.nz), base: this.world.heightAt(door.x, door.z), walls: [] });
    const m = this.door;
    // d is negative: out in front of the wall
    if (id === 'grocery') {
      for (const side of [-1, 1]) {
        for (let row = 0; row < 3; row++) {
          const u = side * (1.45 + row * 0.02), d = -0.28 - row * 0.26, y = 0.82 - row * 0.2;
          s.box(m.solid, u, d, 0, 1.3, y - 0.12, 0.26, '#6b4a2c');
          s.box(m.solid, u, d, y - 0.12, 1.34, 0.08, 0.27, '#1f6b3a');
          const fruit = ['#e2620c', '#b3261e', '#7cae3a', '#f0c31c', '#6b2a6e'][(row * 2 + (side > 0 ? 1 : 0)) % 5];
          for (let k = 0; k < 9; k++) m.solid.blob(...s.at(u - 0.55 + k * 0.138, d + (k % 2) * 0.05 - 0.02, y + 0.02), 0.068, 0.068, 0.068, fruit, k, true);
        }
      }
      for (let k = 0; k < 6; k++) {
        const u = -2.6 - (k % 3) * 0.24, d = -0.25 - Math.floor(k / 3) * 0.28;
        s.post(m.solid, u, d, 0, 0.34, 0.1, '#2b2e33', 8);
        s.post(m.solid, u, d, 0.34, 0.2, 0.13, ['#d9486f', '#f2d13a', '#f4f4ee', '#9a5ac4'][k % 4], 7);
      }
      s.box(m.solid, 0, -0.45, 2.85, 4.6, 0.1, 0.95, '#1f6b3a');
      s.box(m.solid, 0, -0.91, 2.62, 4.6, 0.25, 0.03, '#f4f1e8');
    } else if (id === 'office') {
      for (const u of [-1.35, 1.35]) {
        s.box(m.solid, u, -0.24, 0, 0.56, 0.28, 0.5, '#b9b3a5');
        s.post(m.solid, u, -0.24, 0.28, 2.75, 0.17, '#d8d3c6', 14);
        s.box(m.solid, u, -0.24, 3.03, 0.52, 0.22, 0.46, '#c9c3b4');
      }
      s.box(m.solid, 0, -0.22, 3.25, 3.5, 0.45, 0.46, '#c9c3b4');
      s.box(m.solid, 2.35, -0.14, 0, 0.8, 1.9, 0.28, '#d9dde0');
      s.box(m.glow, 2.35, -0.29, 1.05, 0.46, 0.34, 0.02, tint('#7fd4ff'));
      s.sign(m.sign, 'atm', 2.35, -0.3, 1.45, 0.56, 0.42);
    } else if (id === 'clinic') {
      s.box(m.solid, 1.5, -0.5, 3.0, 0.1, 0.66, 0.66, '#d9dde0');
      for (const turn of [-1, 1]) s.sign(m.sign, 'cross', 1.5 + turn * 0.06, -0.5, 3.03, 0.6, 0.6, turn * Math.PI / 2);
      s.box(m.solid, 1.5, -0.12, 3.6, 0.07, 0.05, 0.4, '#8d949c');
    } else if (id === 'gym') {
      s.box(m.solid, 1.9, -0.06, 0.9, 0.84, 1.78, 0.04, '#151515');
      s.sign(m.sign, 'banner', 1.9, -0.09, 0.93, 0.8, 1.7);
      for (let k = 0; k < 4; k++) s.tube(m.solid, [-2.3, -0.35, 0.14 + k * 0.001], [-1.4, -0.35, 0.14], 0.02, '#8d949c', 6);
      for (const u of [-2.3, -1.4]) s.tube(m.solid, [u - 0.03, -0.35, 0.14], [u + 0.03, -0.35, 0.14], 0.14, '#17181b', 14);
    } else if (id === 'diner') {
      // neon hangs in the window, under the building's own name board
      s.sign(m.sign, 'neon', 2.7, -0.12, 1.85, 1.2, 0.45);
      // the name over the window, a hair proud of the building's own board
      s.sign(m.sign, 'diner', 2.0, -0.16, 3.1, 3.0, 0.55);
      s.box(m.solid, 1.5, -0.5, 0, 0.06, 0.9, 0.06, '#33363b');
      s.box(m.solid, 1.5, -0.5, 0.9, 0.56, 0.96, 0.05, '#33363b');
      s.sign(m.sign, 'menu', 1.5, -0.53, 0.93, 0.5, 0.9);
      for (const y of [0.9, 1.05]) s.box(m.solid, 2.0, -0.03, y, 2.6, 0.05, 0.04, '#d6dade');
    } else if (id === 'rental') {
      s.box(m.solid, -1.5, -0.05, 0.95, 1.14, 0.66, 0.05, '#2b2e33');
      s.sign(m.sign, 'listings', -1.5, -0.085, 0.98, 1.08, 0.6);
    }
  }

  // once every door is dressed
  finish() {
    this.#raise(this.door);
    this.door = meshers();
  }

  update() {
    const night = this.night.value;
    if (!this.materials) return;
    this.materials.sign.emissiveIntensity = 0.22 + night * 0.85;
    this.materials.glow.emissiveIntensity = 0.45 + night * 1.2;
  }
}
