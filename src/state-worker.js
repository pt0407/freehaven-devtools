// Decodes a square of the state map off the main thread and hands back ready
// buffers. The format is written by tools/city_pipeline/state_build.py.
import { Router, coarser } from './giga/gps.js';
import { noise, lie } from './giga/land.js';
import { onSite } from './sites.js';
import { WIDE, HIGH, raised, fast } from './scale.js';
import { M } from './bldgen/layers.js';
import { cut } from './bldgen/lots.js';
import { Soup, block, boxed } from './bldgen/stand.js';
import * as giga from './giga/tile.js';

// LaGuardia, Kennedy and Newark, as [x, z, reach]
const AIRFIELDS = [[21770, -13450, 3400], [41200, 22740, 6200], [-39100, 9870, 5200]];
const PIECES = 6;          // a near square is cut into this many pieces a side
const CELLS = 8;           // a far square into the near squares it covers
const TALL = 15;           // metres: what still shows from a distance
const WALLS = [[140, 128, 115], [173, 168, 153], [115, 71, 56], [128, 140, 148], [189, 173, 140], [92, 97, 102]];
const ROAD_WIDTH = [[24, 13, 7.5, 3.5], [75, 42], [260]];
const GROUND = [[36, 38, 42], [96, 94, 89], [30, 54, 74], [66, 64, 60]];   // road, sidewalk, water, lot

const linear = (c) => Math.pow(c / 255, 2.2);
const shade = (rgb) => [linear(rgb[0]), linear(rgb[1]), linear(rgb[2])];

async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

async function tile({ level, ix, iz, size, city, surveyed, edge, joined, giga: plant }) {
  const [buffer, surveys] = await Promise.all([read(`/state/L${level}/${ix}_${iz}.bin`),
    surveyed ? fetch(`/state/roads/${ix}_${iz}.json`).then((r) => (r.ok ? r.json() : [])) : []]);
  const view = new DataView(buffer), bytes = new Uint8Array(buffer);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'ST02') throw new Error('not a state tile');
  const grid = view.getUint16(4, true), tex = view.getUint16(6, true);
  let at = 8;
  const heights = new Float32Array(grid * grid);
  for (let i = 0; i < grid * grid; i++, at += 2) heights[i] = view.getInt16(at, true) * 0.1;
  const colour = bytes.subarray(at, at + tex * tex * 3);
  at += tex * tex * 3;

  const half = size / 2, unit = size / 60000;
  // where the survey stops the country round it takes over: the ground meets at the line
  if (edge) giga.join(heights, grid, ix, iz, size, edge);
  if (joined) giga.bank(heights, grid, ix, iz, size);
  const ox = ix * size + half, oz = iz * size + half;          // the square's middle
  const inCity = (x, z) => Math.abs(x + ox) < city.ground && Math.abs(z + oz) < city.ground;
  const sample = (x, z) => {
    const c = Math.min(grid - 1.001, Math.max(0, (x + half) / size * (grid - 1)));
    const r = Math.min(grid - 1.001, Math.max(0, (z + half) / size * (grid - 1)));
    return lie(heights, grid, c, r);
  };

  const split = level === 0 ? PIECES : CELLS;
  const side = size / split;
  const full = Array.from({ length: split * split }, () => new Soup());
  const far = level === 0 ? Array.from({ length: split * split }, () => new Soup()) : null;
  const walls = level === 0 ? Array.from({ length: split * split }, () => []) : null;
  const records = level === 0 ? Array.from({ length: split * split }, () => []) : null;
  const cellOf = (x, z) => Math.min(split - 1, Math.max(0, Math.floor((z + half) / side))) * split
    + Math.min(split - 1, Math.max(0, Math.floor((x + half) / side)));

  // roads, laid on the ground
  const roads = view.getUint32(at, true);
  at += 4;
  const tarmac = { colour: shade([66, 68, 72]), layer: M.PAINT };
  // streets by 100 m squares, to know which way each building faces
  const streets = new Map();
  // and where nothing may grow: along them, and round every building
  const busy = level === 0 && plant ? new Uint8Array(256 * 256) : null;
  const keep = (x, z, r) => { if (!busy) return; const c = (x + half) / size * 256, d = (z + half) / size * 256; for (let j = Math.max(0, Math.floor(d - r)); j <= Math.min(255, d + r); j++) for (let i = Math.max(0, Math.floor(c - r)); i <= Math.min(255, c + r); i++) busy[j * 256 + i] = 1; };
  const street = (ax, az, bx, bz) => {
    if (busy) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 20); for (let i = 0; i <= n; i++) keep(ax + (bx - ax) * i / n, az + (bz - az) * i / n, 1.6); }
    for (let i = Math.floor((Math.min(ax, bx) - 60) / 100); i <= Math.floor((Math.max(ax, bx) + 60) / 100); i++) {
      for (let j = Math.floor((Math.min(az, bz) - 60) / 100); j <= Math.floor((Math.max(az, bz) + 60) / 100); j++) {
        const k = i * 10000 + j;
        if (!streets.has(k)) streets.set(k, []);
        streets.get(k).push([ax, az, bx, bz]);
      }
    }
  };
  for (const [, , , name, line] of surveys) {
    if (fast(name)) continue;
    for (let i = 2; i < line.length; i += 2) street(line[i - 2] * WIDE - ox, line[i - 1] * WIDE - oz, line[i] * WIDE - ox, line[i + 1] * WIDE - oz);
  }
  for (let r = 0; r < roads; r++) {
    const kind = view.getUint8(at), n = view.getUint16(at + 1, true);
    at += 3;
    const width = ROAD_WIDTH[level]?.[kind] * WIDE;
    if (width) {
      let px = 0, pz = 0;
      for (let i = 0; i < n; i++) {
        const x = view.getInt16(at + i * 4, true) * unit, z = view.getInt16(at + i * 4 + 2, true) * unit;
        if (i && !inCity(x, z) && !inCity(px, pz)) {
          const length = Math.hypot(x - px, z - pz) || 1;
          const sx = -(z - pz) / length * width / 2, sz = (x - px) / length * width / 2;
          const lift = level === 0 ? 0.12 - kind * 0.02 : 1.5;
          const a = [px + sx, pz + sz], b = [px - sx, pz - sz], c = [x + sx, z + sz], d = [x - sx, z - sz];
          const out = full[cellOf((x + px) / 2, (z + pz) / 2)];
          for (const p of [a, c, d, b]) out.vertex(p[0], sample(p[0], p[1]) + lift, p[1], 0, 1, 0, 0, 0, tarmac);
          out.quad();
        }
        if (i && level === 0 && kind < 3) street(px, pz, x, z);
        px = x; pz = z;
      }
    }
    at += n * 4;
  }

  // the nearest street: which way it runs, and where from here
  const toStreet = (x, z) => {
    let best = null, far = 90 * 90;
    for (const [ax, az, bx, bz] of streets.get(Math.floor(x / 100) * 10000 + Math.floor(z / 100)) || []) {
      const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
      const gx = ax + dx * t - x, gz = az + dz * t - z, d = gx * gx + gz * gz;
      if (d < far) { far = d; const r = Math.sqrt(l), g = Math.sqrt(d) || 1; best = { along: [dx / r, dz / r], to: [gx / g, gz / g], far: g }; }
    }
    return best;
  };
  const onStreet = (x, z, nx, nz) => { const s = toStreet(x + nx, z + nz); return !!s && s.far < 48 && s.to[0] * nx + s.to[1] * nz > 0.7; };

  // buildings
  const total = view.getUint32(at, true);
  at += 4;
  let drawn = 0;
  for (let b = 0; b < total; b++) {
    const height = view.getUint16(at, true) * 0.1 * HIGH, n = view.getUint16(at + 2, true);
    const style = view.getUint8(at + 5);
    const rgb = [view.getUint8(at + 6), view.getUint8(at + 7), view.getUint8(at + 8)];
    at += 9;
    const ring = [];
    for (let i = 0; i < n; i++, at += 4) ring.push([view.getInt16(at, true) * unit, view.getInt16(at + 2, true) * unit]);
    if (n < 3) continue;
    const [x, z] = ring[0];
    // the hand-made city stands here
    if (Math.abs(x + ox) < city.x && Math.abs(z + oz) < city.z) continue;
    // and a modelled landmark here
    let mx = 0, mz = 0;
    for (const p of ring) { mx += p[0] / n; mz += p[1] / n; }
    if (onSite(mx + ox, mz + oz)) continue;
    for (const p of ring) keep(p[0], p[1], 1.2);
    const seed = Math.abs(Math.trunc(x * 3.7 + z * 11.3));
    const floor = inCity(x, z) ? 0 : sample(x, z);
    const top = floor + height, cell = cellOf(x, z), stories = raised(view.getUint8(at - n * 4 - 5));
    // outside the city nobody recorded what they are: houses of brick, and blocks of flats
    const kind = style === 255 ? (height > 24 ? 6 : seed % 2) : style, paint = style === 255 ? WALLS[seed % WALLS.length] : rgb;
    const whole = { ring, height, floors: style === 255 ? Math.max(1, Math.round(height / 3.3)) : stories, style: kind, rgb: paint, seed };
    if (level === 0) {
      // inside the city the record is good enough to make the whole building from
      const known = style !== 255 && height < 90 * HIGH && n <= 40;
      const lots = known ? cut(whole, toStreet(mx, mz)?.along) : [whole];
      lots.forEach((lot, i) => {
        const before = lots[i - 1], after = lots[i + 1];
        if (lot.left && before?.right?.[2] === lot.left[2]) lot.leftTop = floor + before.height + 0.55;
        if (lot.right && after?.left?.[2] === lot.right[2]) lot.rightTop = floor + after.height + 0.55;
      });
      for (const lot of lots) {
        let home;
        if (known) {
          let cx = 0, cz = 0;
          for (const p of lot.ring) { cx += p[0]; cz += p[1]; }
          cx = cx / lot.ring.length + ox; cz = cz / lot.ring.length + oz;
          home = [Math.floor(cx / 64), Math.floor(cz / 64)];
          records[cell].push(home[0], home[1], lot.height, lot.floors, lot.style, ...lot.rgb, lot.seed, lot.ring.length);
          for (const p of lot.ring) records[cell].push(p[0] + ox, p[1] + oz);
        }
        block(full[cell], lot, floor - 1, floor, home, onStreet);
      }
      if (height >= TALL * HIGH) block(far[cell], { ...whole, ring: boxed(ring) }, floor - 1, floor, known ? [Math.floor((mx + ox) / 64), Math.floor((mz + oz) / 64)] : undefined, null);
    } else block(full[cell], { ...whole, ring: boxed(ring) }, floor - 1, floor, undefined, null);
    drawn++;
    if (level === 0) {
      const list = walls[cell];
      for (let i = 0; i < n; i++) {
        const a = ring[i], e = ring[(i + 1) % n];
        list.push(a[0] + ox, a[1] + oz, e[0] + ox, e[1] + oz, top);
      }
    }
  }

  // what is underfoot, where the city was surveyed
  const cover = view.getUint16(at, true);
  at += 2;
  const pixels = cover ? 512 : 256;
  const image = new Uint8Array(pixels * pixels * 4);
  const water = new Uint8Array(pixels * pixels);
  const under = cover ? bytes.subarray(at, at + cover * cover * 4) : null;
  for (let j = 0; j < pixels; j++) {
    for (let i = 0; i < pixels; i++) {
      const o = (j * pixels + i) * 4;
      const t = (Math.floor(j * tex / pixels) * tex + Math.floor(i * tex / pixels)) * 3;
      let r = colour[t], g = colour[t + 1], b = colour[t + 2];
      if (under) {
        const u = (Math.floor(j * cover / pixels) * cover + Math.floor(i * cover / pixels)) * 4;
        for (let k = 0; k < 4; k++) {
          const share = under[u + [3, 1, 0, 2][k]] / 255;
          if (!share) continue;
          const paint = GROUND[[3, 1, 0, 2][k]];
          r += (paint[0] - r) * share; g += (paint[1] - g) * share; b += (paint[2] - b) * share;
        }
        if (under[u + 2] > 140 && under[u] < 80) water[j * pixels + i] = 1;
      } else if (b > r + 30 && b > g + 10) water[j * pixels + i] = 1;
      const grain = ((i * 73 + j * 151) % 13) - 6;
      image[o] = r + grain; image[o + 1] = g + grain; image[o + 2] = b + grain; image[o + 3] = 255;
    }
  }

  // the ground, lowered where the hand-made city covers it
  const position = new Float32Array(grid * grid * 3), uv = new Float32Array(grid * grid * 2);
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      const k = j * grid + i;
      const x = -half + i * size / (grid - 1), z = -half + j * size / (grid - 1);
      let y = heights[k];
      if (inCity(x, z)) y = Math.min(y, -1.6);
      position.set([x, y, z], k * 3);
      uv.set([i / (grid - 1), j / (grid - 1)], k * 2);
    }
  }

  // open land with nothing on it grows wild, in patches, but not on the airfields
  let woods = null;
  if (busy) {
    woods = new Uint8Array(256 * 256);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const x = -half + (i + 0.5) / 256 * size, z = -half + (j + 0.5) / 256 * size, wx = x + ox, wz = z + oz, k = Math.floor(j * pixels / 256) * pixels + Math.floor(i * pixels / 256);
      if (busy[j * 256 + i] || water[k] || sample(x, z) < 0.8 || inCity(x, z) || AIRFIELDS.some(([ax, az, r]) => Math.hypot(wx - ax, wz - az) < r)) continue;
      const o = k * 4, green = image[o + 1] > image[o] * 0.98 && image[o + 1] > image[o + 2];
      woods[j * 256 + i] = 255 * Math.max(0, Math.min(1, (noise(wx / 900, wz / 900, 61) * 0.6 + noise(wx / 210, wz / 210, 62) * 0.4 + 0.32) * (green ? 1.25 : 0.6)));
    }
  }

  const bitmap = level === 0 ? await createImageBitmap(new ImageData(new Uint8ClampedArray(image.slice().buffer), pixels, pixels)) : null;
  return { level, ix, iz, size, grid, heights, position, uv, image, pixels, water, bitmap, woods, buildings: drawn,
    full: full.map((s) => s.done()), far: far?.map((s) => s.done()), walls: walls?.map((w) => new Float64Array(w)), records: records?.map((r) => new Float32Array(r)) };
}

// a way by road from anywhere to anywhere: giga/gps.js
let router = null;
const way = async ({ from, to, yaw }) => {
  router ||= (async () => {
    await giga.ready();
    const { towns, links, decks } = giga.plan(), [meets, streets] = await Promise.all([fetch('/giga/meets.json').then((r) => r.json()), fetch('/giga/gps-city.bin').then((r) => (r.ok ? r.arrayBuffer() : null))]), r = new Router(towns, meets, links.length, decks);
    if (streets) r.open(streets);
    return r;
  })();
  const route = (await router).find(from, to, yaw);
  if (route) route.levels = coarser(route.line);
  return route;
};

// what the page would otherwise stop to work out: which way the ground faces at
// each of its points, and how big each piece of building is
function facing(p, grid) {
  const out = new Float32Array(p.length);
  const face = (a, b, c) => {
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { out[k] += x; out[k + 1] += y; out[k + 2] += z; }
  };
  for (let j = 0; j < grid - 1; j++) for (let i = 0; i < grid - 1; i++) {
    const a = (j * grid + i) * 3, d = a + grid * 3;
    face(a, d, a + 3); face(a + 3, d, d + 3);
  }
  for (let k = 0; k < out.length; k += 3) { const l = Math.hypot(out[k], out[k + 1], out[k + 2]) || 1; out[k] /= l; out[k + 1] /= l; out[k + 2] /= l; }
  return out;
}
function bounds({ position: p }) {
  const b = new Float32Array([1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0]);
  for (let k = 0; k < p.length; k++) { const a = k % 3; if (p[k] < b[a]) b[a] = p[k]; if (p[k] > b[a + 3]) b[a + 3] = p[k]; }
  const x = (b[0] + b[3]) / 2, y = (b[1] + b[4]) / 2, z = (b[2] + b[5]) / 2;
  let r = 0;
  for (let k = 0; k < p.length; k += 3) r = Math.max(r, (p[k] - x) ** 2 + (p[k + 1] - y) ** 2 + (p[k + 2] - z) ** 2);
  b[6] = Math.sqrt(r);
  return b;
}

self.onmessage = async ({ data }) => {
  if (data.recipes) { giga.recipes(data.recipes); return; }
  if (data.way) { way(data).then((route) => self.postMessage({ way: data.way, route }, route ? [route.line.buffer] : []), (error) => { console.warn(error); self.postMessage({ way: data.way, route: null }); }); return; }
  try {
    if (data.giga) await giga.ready();
    const out = data.giga && !data.real ? await giga.tile(data, tile) : await tile(data);
    out.normal = facing(out.position, out.grid);
    for (const s of [...out.full, ...(out.far || [])]) if (s) s.bounds = bounds(s);
    const move = [out.heights.buffer, out.position.buffer, out.normal.buffer, out.uv.buffer, out.image.buffer, out.water.buffer];
    if (out.bitmap) move.push(out.bitmap);
    for (const s of [...out.full, ...(out.far || [])]) if (s) for (const list of Object.values(s)) move.push(list.buffer);
    for (const r of out.records || []) move.push(r.buffer);
    for (const w of out.walls || []) move.push(w.buffer);
    for (const l of out.lots || []) move.push(l.buffer);
    if (out.woods) move.push(out.woods.buffer);
    if (out.trees) move.push(out.trees.buffer);
    for (const c of out.viaducts || []) move.push(...Object.values(c.road).map((l) => l.buffer), ...Object.values(c.stone).map((l) => l.buffer), c.walls.buffer, c.strips.buffer);
    if (out.pond) move.push(out.pond.position.buffer, out.pond.index.buffer);
    self.postMessage({ key: data.key, era: data.era, out }, move);
  } catch (error) {
    self.postMessage({ key: data.key, era: data.era, error: String(error.stack || error) });
  }
};
