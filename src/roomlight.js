// The light in a room. On the way in the furniture is turned into coarse
// blocks, and light is followed about between them: out of the ceiling lamps
// and the windows, off the floor and the walls and whatever stands there, three
// times over. What reaches each point of a loose grid, from each of six sides, goes
// into one small picture that every material reads (shade.js). It takes some
// tens of milliseconds, once, behind the fade.
import * as THREE from 'three';
import { AIR, SHARED, set } from './shade.js';

const RAYS = 72, LAMP = 21, FAR = 14, SKY = 2.4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// the same spread of directions from every point
const WAYS = new Float32Array(RAYS * 3);
for (let i = 0; i < RAYS; i++) {
  const y = 1 - (i + 0.5) / RAYS * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  WAYS[i * 3] = Math.cos(a) * r; WAYS[i * 3 + 1] = y; WAYS[i * 3 + 2] = Math.sin(a) * r;
}

class Blocks {
  constructor(room) {
    const { w, d, tall } = room;
    this.s = clamp(Math.cbrt(w * d * tall / 70000), 0.17, 0.6);
    this.nx = Math.ceil(w / this.s); this.ny = Math.ceil(tall / this.s); this.nz = Math.ceil(d / this.s);
    this.full = new Uint8Array(this.nx * this.ny * this.nz);
    this.skin = new Float32Array(this.full.length * 3);
    this.x0 = room.cx - w / 2; this.z0 = room.cz;
    this.room = room;
    for (const p of room.parts) this.#fill(p);
  }

  #fill([x0, y0, z0, x1, y1, z1, r, g, b, glow]) {
    const { s, nx, ny, nz } = this;
    x0 -= this.x0; x1 -= this.x0; z0 -= this.z0; z1 -= this.z0;
    const i1 = Math.min(nx - 1, Math.floor(x1 / s)), j1 = Math.min(ny - 1, Math.floor(y1 / s)), k1 = Math.min(nz - 1, Math.floor(z1 / s));
    for (let i = Math.max(0, Math.floor(x0 / s)); i <= i1; i++) {
      const a = (Math.min(x1, (i + 1) * s) - Math.max(x0, i * s)) / s > 0.5;
      for (let j = Math.max(0, Math.floor(y0 / s)); j <= j1; j++) {
        const b2 = (Math.min(y1, (j + 1) * s) - Math.max(y0, j * s)) / s > 0.5;
        for (let k = Math.max(0, Math.floor(z0 / s)); k <= k1; k++) {
          const c = (Math.min(z1, (k + 1) * s) - Math.max(z0, k * s)) / s > 0.5;
          // it has to fill the block in two directions to stop light
          if (a + b2 + c < 2) continue;
          if (glow) continue;
          const at = (i * ny + j) * nz + k, to = this.skin;
          this.full[at] = 1;
          to[at * 3] = r; to[at * 3 + 1] = g; to[at * 3 + 2] = b;
        }
      }
    }
  }

  solid(x, y, z) {
    const { s, nx, ny, nz } = this, i = Math.floor(x / s), j = Math.floor(y / s), k = Math.floor(z / s);
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz || this.full[(i * ny + j) * nz + k] === 1;
  }

  // along a ray until it meets something. Answers in `hit`: what it was
  // (a block, or -1 to -6 for a side of the room) and the axis it came in by
  march(x, y, z, dx, dy, dz, most, hit) {
    const { s, nx, ny, nz, full } = this;
    let i = Math.floor(x / s), j = Math.floor(y / s), k = Math.floor(z / s);
    const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1;
    const ax = Math.abs(dx) < 1e-6 ? 1e9 : s / Math.abs(dx), ay = Math.abs(dy) < 1e-6 ? 1e9 : s / Math.abs(dy), az = Math.abs(dz) < 1e-6 ? 1e9 : s / Math.abs(dz);
    let tx = ax > 1e8 ? 1e9 : ((dx > 0 ? (i + 1) * s - x : x - i * s) / Math.abs(dx));
    let ty = ay > 1e8 ? 1e9 : ((dy > 0 ? (j + 1) * s - y : y - j * s) / Math.abs(dy));
    let tz = az > 1e8 ? 1e9 : ((dz > 0 ? (k + 1) * s - z : z - k * s) / Math.abs(dz));
    for (;;) {
      let t, axis;
      if (tx < ty && tx < tz) { t = tx; i += si; tx += ax; axis = dx > 0 ? 1 : 0; } else if (ty < tz) { t = ty; j += sj; ty += ay; axis = dy > 0 ? 3 : 2; } else { t = tz; k += sk; tz += az; axis = dz > 0 ? 5 : 4; }
      if (t > most) return false;
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) { hit.what = -1 - (axis ^ 1); hit.axis = axis; hit.t = t; return true; }
      const at = (i * ny + j) * nz + k;
      if (full[at]) { hit.what = at; hit.axis = axis; hit.t = t; return true; }
    }
  }
}


export class RoomLight {
  constructor(game) {
    this.game = game;
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
    this.eye = new THREE.CubeCamera(0.12, 90, this.cube);
    this.pmrem = null;
    this.env = null;
    this.room = null;
  }

  // ---- the way in ----

  // what is outside the window, taken from the street before leaving it
  outside(door, high) {
    const { renderer, scene, world, player } = this.game;
    this.street ||= new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const eye = (this.spy ||= new THREE.PerspectiveCamera(90, 2, 0.4, 4000));
    eye.position.set(door.x + door.nx * 0.7, world.floorAt(door.x + door.nx, door.z + door.nz) + 1.6 + high, door.z + door.nz * 0.7);
    eye.lookAt(eye.position.x + door.nx, eye.position.y, eye.position.z + door.nz);
    eye.updateMatrixWorld();
    const him = player.person?.root, was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    if (him) him.visible = false;
    renderer.shadowMap.autoUpdate = false;
    this.#take(eye, 1024, 512, this.street);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = auto;
    if (him) him.visible = true;
  }

  // what `eye` sees, in full range, into `target`
  #take(eye, w, h, target, face = 0) {
    const { renderer, scene } = this.game;
    renderer.setRenderTarget(target, face);
    renderer.render(scene, eye);
  }

  enter(room, door = null) {
    this.room = room;
    this.door = door;
    // nobody leaves the lights on in a flat by day
    room.lit ??= !(room.upstairs && this.game.look.night < 0.2);
    const start = performance.now();
    this.#survey(room);
    this.#trace(room);
    this.#solve(room);
    this.took = performance.now() - start;
    this.outdoors ||= { map: SHARED.shadeMap.value };
    SHARED.shadeMap.value = this.map;
    this.#rows();
  }

  leave() {
    if (!this.room) return;
    this.room = null;
    if (this.outdoors) SHARED.shadeMap.value = this.outdoors.map;
    this.outdoors = null;
    AIR[45] = 0;
  }

  #rows() {
    const { room } = this;
    set(10, room.cx - room.w / 2, room.cz, 1 / room.w, 1 / room.d);
    set(11, room.tall, this.ny, this.nx, this.nz);
    set(12, room.cx, Math.min(1.7, room.tall / 2), room.cz + room.d / 2, 1 / Math.max(0.05, this.mean));
  }

  // where light comes from, and where it is to be measured
  #survey(room) {
    const { w, d, tall } = room;
    this.blocks = new Blocks({ ...room, parts: room.parts.filter((p) => !this.#lamp(p, room)) });
    // lamps, cut up so that none is much bigger than a metre
    this.lamps = [];
    for (const p of room.parts) {
      if (!this.#lamp(p, room)) continue;
      const lx = p[3] - p[0], lz = p[5] - p[2], a = Math.ceil(lx / 1.1), b = Math.ceil(lz / 1.1);
      for (let i = 0; i < a; i++) for (let k = 0; k < b; k++) {
        this.lamps.push([p[0] + lx * (i + 0.5) / a - room.cx + w / 2, Math.min(p[1], tall) - 0.02, p[2] + lz * (k + 0.5) / b - room.cz, lx * lz / a / b, ...[6, 7, 8].map((c) => p[c] * (p[10] || 1))]);
      }
    }
    this.screens = [];
    for (const p of room.parts) {
      if (!p[9] || this.#lamp(p, room)) continue;
      const size = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], thin = size.indexOf(Math.min(...size)), wide = size[(thin + 1) % 3] * size[(thin + 2) % 3];
      if (wide < 0.004) continue;
      const at = [(p[0] + p[3]) / 2 - room.cx + w / 2, (p[1] + p[4]) / 2, (p[2] + p[5]) / 2 - room.cz];
      // it faces whichever way it is not backed up against something
      const free = [1, -1].map((s) => { const q = [...at]; q[thin] += s * this.blocks.s * 1.3; return this.blocks.solid(q[0], q[1], q[2]) ? 0 : 1; });
      const power = 0.7 * (p[10] || 1);
      this.screens.push([at[0], at[1], at[2], wide, p[6] * power, p[7] * power, p[8] * power, thin, free[0] === free[1] ? 0 : free[0] ? 1 : -1]);
    }
    let step = 0.52;
    const count = () => Math.max(6, Math.round(w / step)) * Math.max(6, Math.round(d / step)) * clamp(Math.round(tall / 0.68), 4, 9);
    while (count() > 3600) step *= 1.08;
    this.nx = Math.max(6, Math.round(w / step)); this.nz = Math.max(6, Math.round(d / step)); this.ny = clamp(Math.round(tall / 0.68), 4, 9);
    this.n = this.nx * this.ny * this.nz;
  }

  // a glowing thing up by the ceiling is a lamp; lower down it is a screen or a sign
  #lamp(p, room) { return p[10] > 0 || p[9] && p[1] > room.tall * 0.62 && (p[3] - p[0]) * (p[5] - p[2]) > 0.008 && p[4] - p[1] < 0.35; }

  #point(i, j, k, out) {
    const { room } = this;
    out[0] = (i + 0.5) / this.nx * room.w; out[1] = (j + 0.5) / this.ny * room.tall; out[2] = (k + 0.5) / this.nz * room.d;
  }

  // every ray from every point, once: what it met is kept
  #trace(room) {
    const { n, nx, ny, nz, blocks } = this, hit = { what: 0, axis: 0, t: 0 }, p = [0, 0, 0];
    this.what = new Int32Array(n * RAYS);
    this.look = new Int32Array(n * RAYS);       // the point nearest where it struck, and the side struck
    this.spot = new Float32Array(n * RAYS * 3);
    this.good = new Uint8Array(n);
    const cell = (v, size, count) => clamp(Math.floor(v / size * count), 0, count - 1);
    for (let i = 0, at = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++, at++) {
      this.#point(i, j, k, p);
      const b = (Math.min(blocks.nx - 1, Math.floor(p[0] / blocks.s)) * blocks.ny + Math.min(blocks.ny - 1, Math.floor(p[1] / blocks.s))) * blocks.nz + Math.min(blocks.nz - 1, Math.floor(p[2] / blocks.s));
      if (blocks.full[b] === 1) continue;
      this.good[at] = 1;
      for (let r = 0; r < RAYS; r++) {
        const dx = WAYS[r * 3], dy = WAYS[r * 3 + 1], dz = WAYS[r * 3 + 2], m = at * RAYS + r;
        blocks.march(p[0], p[1], p[2], dx, dy, dz, 1e8, hit);
        const x = p[0] + dx * hit.t, y = p[1] + dy * hit.t, z = p[2] + dz * hit.t, back = 0.12;
        this.what[m] = hit.what;
        this.spot[m * 3] = x; this.spot[m * 3 + 1] = y; this.spot[m * 3 + 2] = z;
        const c = (cell(x - dx * back, room.w, nx) * ny + cell(y - dy * back, room.tall, ny)) * nz + cell(z - dz * back, room.d, nz);
        this.look[m] = c * 6 + hit.axis;
      }
    }
  }

  // light in from outside, by how far up it comes from
  #sky(up, out) {
    const k = clamp(up * 2.2 + 0.25, 0, 1), g = this.day, { zenith, skyline } = this.game.look.sky;
    for (let c = 0; c < 3; c++) out[c] = (zenith[c] * 0.4 + skyline[c] * 0.6) * SKY * k * g + (AIR[16 + c] * 0.12 + skyline[c] * SKY * 0.12) * (1 - k) * g;
  }

  // the light itself, over what the rays found. Quick: done again when the day moves on or a switch is thrown
  #solve(room) {
    const { n, nx, ny, nz, blocks, what, look, spot, good } = this;
    const { w, d } = room, windows = room.windows || [], p = [0, 0, 0], hit = { what: 0, axis: 0, t: 0 }, sky = [0, 0, 0];
    this.day = room.upstairs ? 11 : 4;
    const first = new Float32Array(n * 18), sum = new Float32Array(n * 18);
    const put = (at, x, y, z, r, g, b) => {
      // onto the three sides of the point it falls on
      for (const [side, k] of [[x > 0 ? 0 : 1, Math.abs(x)], [y > 0 ? 2 : 3, Math.abs(y)], [z > 0 ? 4 : 5, Math.abs(z)]]) {
        const o = at * 18 + side * 3;
        first[o] += r * k; first[o + 1] += g * k; first[o + 2] += b * k;
      }
    };
    // what glows, cut out of the walls
    const panes = [];
    for (const v of windows) {
      if (!room.view && !v.open) continue;
      const a = Math.max(1, Math.ceil(v.w / 1.1)), b = Math.max(1, Math.ceil(v.h / 1.1));
      for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) panes.push([v.x + w / 2 + v.w * ((i + 0.5) / a - 0.5), v.y + v.h * (j + 0.5) / b, v.far ? d - 0.02 : 0.02, v.w * v.h / a / b, v.far ? 1 : -1]);
    }
    const sun = this.#sunlight(room);
    for (let i = 0, at = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++, at++) {
      if (!good[at]) continue;
      this.#point(i, j, k, p);
      if (room.lit) for (const l of this.lamps) {
        const x = l[0] - p[0], y = l[1] - p[1], z = l[2] - p[2], r2 = x * x + y * y + z * z;
        if (r2 > FAR * FAR || y <= 0.02) continue;
        const r = Math.sqrt(r2), e = LAMP * l[3] * (y / r) / Math.max(r2, 0.2) * (1 - r2 / (FAR * FAR));
        if (e < 0.003 || blocks.march(p[0], p[1], p[2], x / r, y / r, z / r, r - blocks.s, hit)) continue;
        put(at, x / r, y / r, z / r, l[4] * e, l[5] * e, l[6] * e);
      }
      for (const l of this.screens) {
        const to = [l[0] - p[0], l[1] - p[1], l[2] - p[2]], r2 = to[0] * to[0] + to[1] * to[1] + to[2] * to[2], r = Math.sqrt(r2);
        const e = l[3] * (l[8] ? Math.max(0, -to[l[7]] * l[8]) : Math.abs(to[l[7]])) / r / Math.max(r2, 0.15);
        if (e < 0.002 || (r > blocks.s * 2 && blocks.march(p[0], p[1], p[2], to[0] / r, to[1] / r, to[2] / r, r - blocks.s * 1.5, hit))) continue;
        put(at, to[0] / r, to[1] / r, to[2] / r, l[4] * e, l[5] * e, l[6] * e);
      }
      for (const v of panes) {
        const x = v[0] - p[0], y = v[1] - p[1], z = v[2] - p[2], r2 = x * x + y * y + z * z, r = Math.sqrt(r2);
        const e = v[3] * Math.max(0, z * v[4]) / r / Math.max(r2, 0.2);
        if (e < 0.002 || blocks.march(p[0], p[1], p[2], x / r, y / r, z / r, r - blocks.s, hit)) continue;
        this.#sky(y / r, sky);
        put(at, x / r, y / r, z / r, sky[0] * e, sky[1] * e, sky[2] * e);
      }
    }
    // where the sun lies on something
    const bright = sun ? new Uint8Array(what.length) : null;
    if (sun) for (let m = 0; m < what.length; m++) {
      const at = Math.floor(m / RAYS);
      if (!good[at] || what[m] < -6) continue;
      const side = look[m] % 6, facing = [sun.x, -sun.x, sun.y, -sun.y, sun.z, -sun.z][side];
      if (facing > 0.02) bright[m] = this.#sunned(spot[m * 3], spot[m * 3 + 1], spot[m * 3 + 2], side, sun, room, hit) ? 1 + Math.round(facing * 200) : 0;
    }
    // round it goes: what each ray sees is a surface lit by the pass before
    const sides = [room.skins.wall, room.skins.wall, room.skins.ceiling, room.skins.floor, room.skins.wall, room.skins.wall];
    const weigh = 4 * Math.PI / RAYS;
    for (let pass = 0; pass < 3; pass++) {
      const from = pass ? sum.map((v, i) => v + first[i]) : first;
      if (pass) sum.fill(0);
      for (let at = 0; at < n; at++) {
        if (!good[at]) continue;
        for (let r = 0; r < RAYS; r++) {
          const m = at * RAYS + r, thing = what[m], o = look[m] * 3;
          let cr, cg, cb;
          if (thing >= 0) {
            const s3 = thing * 3;
            cr = blocks.skin[s3]; cg = blocks.skin[s3 + 1]; cb = blocks.skin[s3 + 2];
          } else {
            const side = -1 - thing, c = sides[side];
            // through the glass there is nothing to light
            if (side > 3 && this.#pane(windows, side, spot[m * 3] - w / 2, spot[m * 3 + 1])) continue;
            cr = c[0]; cg = c[1]; cb = c[2];
          }
          let ir = from[o], ig = from[o + 1], ib = from[o + 2];
          if (bright && bright[m]) { const k = (bright[m] - 1) / 200; ir += sun.r * k; ig += sun.g * k; ib += sun.b * k; }
          const lr = cr * ir / Math.PI * weigh, lg = cg * ig / Math.PI * weigh, lb = cb * ib / Math.PI * weigh;
          const x = WAYS[r * 3], y = WAYS[r * 3 + 1], z = WAYS[r * 3 + 2], q = at * 18;
          const a = q + (x > 0 ? 0 : 3), b = q + (y > 0 ? 6 : 9), c2 = q + (z > 0 ? 12 : 15), ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
          sum[a] += lr * ax; sum[a + 1] += lg * ax; sum[a + 2] += lb * ax;
          sum[b] += lr * ay; sum[b + 1] += lg * ay; sum[b + 2] += lb * ay;
          sum[c2] += lr * az; sum[c2 + 1] += lg * az; sum[c2 + 2] += lb * az;
        }
      }
    }
    this.#smooth(sum);
    for (let i = 0; i < sum.length; i++) sum[i] += first[i];
    // the eye opens or closes to it, most of the way
    const cast = [0, 0, 0];
    let many = 0;
    for (let at = 0; at < n; at++) if (good[at]) { many++; for (let side = 0; side < 6; side++) for (let c = 0; c < 3; c++) cast[c] += sum[at * 18 + side * 3 + c] / 6; }
    for (let c = 0; c < 3; c++) cast[c] = Math.max(1e-4, cast[c] / Math.max(1, many));
    const mean = (cast[0] + cast[1] + cast[2]) / 3;
    this.raw = mean;
    this.gain = clamp((1.65 / mean) ** 0.86, 0.12, 6);
    // and stops noticing most of what colour the lamps are
    const plain = cast.map((v) => (mean / v) ** 0.62);
    for (let i = 0; i < sum.length; i++) sum[i] *= plain[i % 3];
    this.mean = mean * this.gain;
    this.#store(sum);
  }

  // what comes off the walls is soft, so what is left of the single rays is blurred away
  #smooth(sum) {
    const { nx, ny, nz, good } = this;
    for (const [step, count, at] of [[ny * nz, nx, 0], [1, nz, 2], [nz, ny, 1]]) {
      const was = sum.slice();
      for (let i = 0, q = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++, q++) {
        if (!good[q]) continue;
        const here = at === 0 ? i : at === 1 ? j : k, a = here > 0 && good[q - step] ? q - step : q, b = here < count - 1 && good[q + step] ? q + step : q;
        for (let c = 0; c < 18; c++) sum[q * 18 + c] = was[q * 18 + c] * 0.4 + (was[a * 18 + c] + was[b * 18 + c]) * 0.3;
      }
    }
  }

  #pane(windows, side, x, y) {
    for (const v of windows) if ((side === 4) === !!v.far && Math.abs(x - v.x) < v.w / 2 && y > v.y && y < v.y + v.h) return true;
    return false;
  }

  #sunned(x, y, z, side, sun, room, hit) {
    const { blocks } = this, s = blocks.s * 0.6;
    x += side === 0 ? s : side === 1 ? -s : 0; y += side === 2 ? s : side === 3 ? -s : 0; z += side === 4 ? s : side === 5 ? -s : 0;
    x = clamp(x, 0.01, room.w - 0.01); y = clamp(y, 0.01, room.tall - 0.01); z = clamp(z, 0.01, room.d - 0.01);
    if (!blocks.march(x, y, z, sun.x, sun.y, sun.z, 1e8, hit) || hit.what >= 0) return false;
    const out = -1 - hit.what;
    return out > 3 && this.#pane(room.windows, out, x + sun.x * hit.t - room.w / 2, y + sun.y * hit.t);
  }

  // which way the sun is from in here, if it gets in at all
  #sunlight(room) {
    this.sun = null;
    const { door } = this, { look } = this.game;
    if (!door || !room.windows?.length || !look) return null;
    const s = look.way, { r, g, b } = look.sky.sunlight, bright = { r: r * Math.PI, g: g * Math.PI, b: b * Math.PI }, clear = this.game.weather?.now.sun ?? 1;
    const out = s.x * door.nx + s.z * door.nz, right = -s.x * door.nz + s.z * door.nx, far = !!room.windows[0].far;
    if (s.y < 0.16 || out < 0.12 || clear < 0.2) return null;
    const v = new THREE.Vector3(far ? -right : right, s.y, far ? out : -out).normalize();
    return (this.sun = Object.assign(v, { r: bright.r * clear * 2.2, g: bright.g * clear * 2.2, b: bright.b * clear * 2.2 }));
  }

  // points inside the furniture take what their neighbours have
  #store(sum) {
    const { n, nx, ny, nz, good, gain } = this, wide = nx * ny, high = nz * 6;
    const data = new Uint16Array(wide * high * 4), half = THREE.DataUtils.toHalfFloat, mix = [0, 0, 0];
    for (let i = 0, at = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++, at++) {
      for (let side = 0; side < 6; side++) {
        let a = 1;
        const o = at * 18 + side * 3, to = ((side * nz + k) * wide + j * nx + i) * 4;
        if (good[at]) { mix[0] = sum[o]; mix[1] = sum[o + 1]; mix[2] = sum[o + 2]; } else {
          mix.fill(0);
          let many = 0;
          for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) {
            const u = i + x, v = j + y, t = k + z;
            if (u < 0 || v < 0 || t < 0 || u >= nx || v >= ny || t >= nz) continue;
            const q = (u * ny + v) * nz + t;
            if (good[q]) { many++; for (let c = 0; c < 3; c++) mix[c] += sum[q * 18 + side * 3 + c]; }
          }
          if (many) for (let c = 0; c < 3; c++) mix[c] /= many;
          a = many ? 0.03 : 0.001;
        }
        for (let c = 0; c < 3; c++) data[to + c] = half(Math.min(60000, mix[c] * gain * a));
        data[to + 3] = half(a);
      }
    }
    if (!this.map || this.map.image.width !== wide || this.map.image.height !== high) {
      this.map?.dispose();
      this.map = new THREE.DataTexture(data, wide, high, THREE.RGBAFormat, THREE.HalfFloatType);
      this.map.magFilter = this.map.minFilter = THREE.LinearFilter;
    } else this.map.image.data = data;
    this.map.needsUpdate = true;
    if (this.outdoors) SHARED.shadeMap.value = this.map;
  }

  // ---- while he is in there ----

  // the day moving on outside the window, or a switch
  again() {
    if (!this.room) return;
    this.#solve(this.room);
    this.#rows();
    this.reflect();
  }

  // both kinds of picture once, while the game loads, for the shaders they need themselves
  warm(at) {
    const { renderer } = this.game, auto = renderer.shadowMap.autoUpdate;
    this.outside({ x: at.x, z: at.z, nx: 0, nz: 1 }, 0);
    renderer.shadowMap.autoUpdate = false;
    this.eye.updateMatrixWorld();
    this.#take(this.eye.children[0], 128, 128, this.cube, 0);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = auto;
    this.pmrem ||= new THREE.PMREMGenerator(renderer);
    this.cube.texture.needsPMREMUpdate = true;
    this.env = this.pmrem.fromCubemap(this.cube.texture, this.env);
  }

  // what polished things see: the room itself, from the middle of it
  reflect() {
    const { renderer, scene } = this.game, { room } = this;
    this.pmrem ||= new THREE.PMREMGenerator(renderer);
    this.eye.position.set(AIR[48], AIR[49], AIR[50]);
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, him = this.game.player.person?.root;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    if (him) him.visible = false;
    // the lamps are far brighter than the picture shows them
    room.glow?.color.multiplyScalar(4);
    this.eye.updateMatrixWorld();
    if (this.eye.coordinateSystem !== renderer.coordinateSystem) { this.eye.coordinateSystem = renderer.coordinateSystem; this.eye.updateCoordinateSystem(); }
    for (const [face, eye] of this.eye.children.entries()) { this.#take(eye, 128, 128, this.cube, face); renderer.shadowMap.needsUpdate = false; }
    renderer.setRenderTarget(was);
    this.cube.texture.needsPMREMUpdate = true;
    room.glow?.color.multiplyScalar(0.25);
    this.env = this.pmrem.fromCubemap(this.cube.texture, this.env);
    if (him) him.visible = true;
    renderer.shadowMap.autoUpdate = auto;
    scene.environment = this.env.texture;
  }
}
