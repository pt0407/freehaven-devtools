// From open-city-streets (github.com/rami-maalouf/open-city-streets), Copyright (c) 2026
// Rami Maalouf, MIT licence: see LICENSE.txt in this folder. Changed for this game.
// the light of the sky, worked out from the air itself.
//
// sunlight loses its blue on the way down, and the air sends that blue back from every
// side. haze does the same without a colour, and mostly forwards. ozone keeps the zenith
// blue after sunset. the method and its numbers follow hillaire, "a scalable and
// production ready sky and atmosphere rendering technique" (2020). it runs on the
// processor, a small piece in each frame while the sun moves, and leaves a small table. a
// pixel reads that table, for the dome as well as for the air in front of a far tower.
//
// lengths are metres. up to createSky the sun above the air counts as one.

// the size of the table, and the heights over which haze and mist thin out.
export const columns = 48, rows = 40, hazeHeight = 1200, mistHeight = 130;
const ground = 6360000, top = 6460000;
const rayleigh = [5.802e-6, 13.558e-6, 33.1e-6];
const ozone = [0.65e-6, 1.881e-6, 0.085e-6];
// haze keeps only a small part of the light that it meets.
const sends = 0.93;
const { cos, exp, sqrt, max, min, abs, PI } = Math;

// how much air, haze and ozone lie between a height and space, towards a direction with
// this sine above the horizon.
function depths(h, rise, steps = 24) {
  const r = ground + h, b = r * rise, far = -b + sqrt(max(0, b * b - r * r + top * top));
  let air = 0, haze = 0, layer = 0, last = 0;
  for (let i = 1; i <= steps; i++) {
    // short steps near the eye, where the air is thick.
    const t = far * (i / steps) ** 2, dt = t - last, m = (t + last) / 2;
    last = t;
    const y = sqrt(r * r + m * m + 2 * r * m * rise) - ground;
    air += exp(-y / 8000) * dt;
    haze += exp(-y / hazeHeight) * dt;
    layer += max(0, 1 - abs(y - 25000) / 15000) * dt;
  }
  return [air, haze, layer];
}

// thick says how much light a metre of haze takes away at the ground.
export function atmosphere(thick) {
  const left = (d, c) => exp(-(rayleigh[c] * d[0] + thick * d[1] + ozone[c] * d[2]));

  // the share of the sun that reaches a height, for every angle of the sun.
  const floors = 24, angles = 80, reach = new Float32Array(floors * angles * 3);
  const lowest = (h) => -sqrt(max(0, 1 - (ground / (ground + h)) ** 2));
  for (let j = 0; j < floors; j++) {
    const h = 100000 * (j / (floors - 1)) ** 2;
    for (let i = 0; i < angles; i++) {
      const d = depths(h, min(1, lowest(h) + (1.02 - lowest(h)) * (i / (angles - 1)) ** 2));
      for (let c = 0; c < 3; c++) reach[(j * angles + i) * 3 + c] = left(d, c);
    }
  }
  const seen = [0, 0, 0];
  // the sun as seen from a height. its disc is half a degree wide, so it sets softly.
  function sunAt(h, rise) {
    const low = lowest(h), set = min(1, max(0, (rise - low + 0.0045) / 0.009));
    if (set <= 0) return seen.fill(0);
    const x = min(angles - 1.001, sqrt(max(0, (rise - low) / (1.02 - low))) * (angles - 1));
    const y = min(floors - 1.001, sqrt(h / 100000) * (floors - 1));
    const i = x | 0, j = y | 0, u = x - i, v = y - j, a = (j * angles + i) * 3, b = a + angles * 3;
    for (let c = 0; c < 3; c++) {
      seen[c] = set * ((reach[a + c] * (1 - u) + reach[a + 3 + c] * u) * (1 - v) + (reach[b + c] * (1 - u) + reach[b + 3 + c] * u) * v);
    }
    return seen;
  }

  // walk along a ray and hand every step to the caller. returns where it meets the earth.
  function walk(h, rise, steps, visit) {
    const r = ground + h, b = r * rise, inside = b * b - r * r;
    const hit = rise < 0 ? inside + ground * ground : -1;
    const far = hit >= 0 ? -b - sqrt(hit) : -b + sqrt(max(0, inside + top * top));
    const through = [1, 1, 1];
    let last = 0;
    for (let i = 1; i <= steps; i++) {
      const t = far * (i / steps) ** 2, dt = t - last, m = last + dt * 0.45;
      last = t;
      const p = sqrt(r * r + m * m + 2 * r * m * rise), y = max(0, p - ground);
      const air = exp(-y / 8000), haze = exp(-y / hazeHeight), layer = max(0, 1 - abs(y - 25000) / 15000);
      visit(m, p, y, air, haze, dt, through);
      for (let c = 0; c < 3; c++) through[c] *= exp(-(rayleigh[c] * air + thick * haze + ozone[c] * layer) * dt);
    }
    return hit >= 0 ? far : 0;
  }

  // light that has bounced in the air more than once comes from everywhere alike.
  const layers = 10, sides = 32, again = new Float32Array(layers * sides * 3);
  for (let j = 0; j < layers; j++) for (let i = 0; i < sides; i++) {
    const h = 60000 * (j / (layers - 1)) ** 2, high = -0.35 + (1.35 * i) / (sides - 1), flat = sqrt(max(0, 1 - high * high));
    const once = [0, 0, 0], kept = [0, 0, 0], rays = 6, turns = 4;
    for (let k = 0; k < rays; k++) for (let q = 0; q < turns; q++) {
      const rise = 1 - (2 * k + 1) / rays, out = sqrt(1 - rise * rise) * cos(((q + 0.5) * PI) / turns);
      let through = [1, 1, 1];
      const end = walk(h, rise, 10, (m, p, y, air, haze, dt, now) => {
        const s = sunAt(min(y, 99999), ((ground + h + m * rise) * high + m * out * flat) / p);
        for (let c = 0; c < 3; c++) {
          const share = (rayleigh[c] * air + sends * thick * haze) * dt * now[c];
          once[c] += (share * s[c]) / (4 * PI);
          kept[c] += share;
        }
        through = now;
      });
      // the earth below sends a part of its light back up.
      if (end) {
        const facing = max(0, ((ground + h + end * rise) * high + end * out * flat) / ground), s = sunAt(0, facing);
        for (let c = 0; c < 3; c++) once[c] += (through[c] * s[c] * facing * 0.22) / PI;
      }
    }
    const count = rays * turns;
    for (let c = 0; c < 3; c++) again[(j * sides + i) * 3 + c] = once[c] / count / (1 - min(0.95, kept[c] / count));
  }
  const more = [0, 0, 0];
  function bounced(h, high) {
    const y = min(layers - 1.001, sqrt(min(1, h / 60000)) * (layers - 1)), x = min(sides - 1.001, max(0, ((high + 0.35) / 1.35) * (sides - 1)));
    const i = x | 0, j = y | 0, u = x - i, v = y - j, a = (j * sides + i) * 3, b = a + sides * 3;
    for (let c = 0; c < 3; c++) more[c] = (again[a + c] * (1 - u) + again[a + 3 + c] * u) * (1 - v) + (again[b + c] * (1 - u) + again[b + 3 + c] * u) * v;
    return more;
  }

  // the sky over a place, for a sun with this sine above the horizon. columns run from the
  // side of the sun to the far side, rows from the horizon to the zenith. the fourth number
  // is the haze that lights up around the sun, still without its shape.
  function dome(high, h, table, from = 0, to = rows) {
    const flat = sqrt(max(0, 1 - high * high));
    for (let j = from; j < to; j++) {
      const rise = max(0.0008, (j / (rows - 1)) ** 2), level = sqrt(1 - rise * rise);
      for (let i = 0; i < columns; i++) {
        const side = 1 - (2 * i) / (columns - 1), towards = side * level * flat + rise * high;
        const lobe = (3 / (16 * PI)) * (1 + towards * towards), sum = [0, 0, 0];
        let glow = 0;
        walk(h, rise, 18, (m, p, y, air, haze, dt, through) => {
          const local = ((ground + h + m * rise) * high + m * level * side * flat) / p;
          const s = sunAt(min(y, 99999), local), b = bounced(y, local);
          for (let c = 0; c < 3; c++) {
            const a = rayleigh[c] * air, out = a + thick * haze;
            // what this step sends, less what it takes away on the way out of itself.
            const share = (through[c] * (1 - exp(-out * dt))) / max(out, 1e-12);
            sum[c] += share * (a * lobe * s[c] + (a + sends * thick * haze) * b[c]);
            if (c === 1) glow += share * sends * thick * haze * s[c];
          }
        });
        table.set([sum[0], sum[1], sum[2], glow], (j * columns + i) * 4);
      }
    }
    return table;
  }
  return { dome, sunAt };
}

// haze throws light forwards: a bright patch around the sun in a wide, faint glow.
const throws = (g, c) => (1 - g * g) / (4 * PI * (1 + g * g - 2 * g * c) ** 1.5);
export const lobe = (c) => 0.75 * throws(0.76, c) + 0.25 * throws(0.2, c);

// what a white matte surface sends back from this sky when it faces up, towards the side
// of the sun and away from it.
export function gather(table, high, tint) {
  const flat = sqrt(max(0, 1 - high * high)), sums = { up: [0, 0, 0], near: [0, 0, 0], far: [0, 0, 0] };
  const n = 20, m = 20, weight = (2 * PI) / (n * m) / PI;
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
    const rise = (j + 0.5) / n, level = sqrt(1 - rise * rise), side = cos(((i + 0.5) / m) * PI), x = side * level;
    const u = (0.5 - 0.5 * side) * (columns - 1), v = sqrt(rise) * (rows - 1), a = min(columns - 2, u | 0), b = min(rows - 2, v | 0);
    const s = u - a, t = v - b, k = (b * columns + a) * 4, l = k + columns * 4;
    const read = (c) => (table[k + c] * (1 - s) + table[k + 4 + c] * s) * (1 - t) + (table[l + c] * (1 - s) + table[l + 4 + c] * s) * t;
    const glow = read(3) * lobe(x * flat + rise * high);
    for (let c = 0; c < 3; c++) {
      const light = (read(c) + glow * tint[c]) * weight;
      sums.up[c] += light * rise;
      sums.near[c] += light * max(0, x);
      sums.far[c] += light * max(0, -x);
    }
  }
  return sums;
}

