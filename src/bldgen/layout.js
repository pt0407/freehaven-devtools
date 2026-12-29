// What each building is, from its record, and how its front is divided. Both the
// detailed model and the far stand-in read this, so their windows line up.
import { rng, clamp } from '../util.js';
import { M } from './layers.js';

const lin = (r, g, b) => [r ** 2.2, g ** 2.2, b ** 2.2];
const pick = (list, r) => list[Math.floor(r() * list.length) % list.length];

// paint for woodwork, iron and pressed metal
const FRAMES = [lin(0.9, 0.89, 0.85), lin(0.12, 0.12, 0.13), lin(0.2, 0.29, 0.24), lin(0.38, 0.13, 0.11), lin(0.55, 0.57, 0.58), lin(0.86, 0.83, 0.72)];
const IRONS = [lin(0.09, 0.09, 0.095), lin(0.3, 0.1, 0.07), lin(0.1, 0.16, 0.13), lin(0.28, 0.29, 0.3)];
const CORNICES = [lin(0.3, 0.19, 0.13), lin(0.17, 0.25, 0.21), lin(0.72, 0.68, 0.57), lin(0.16, 0.13, 0.12), lin(0.45, 0.16, 0.12), lin(0.5, 0.47, 0.4)];
const STONES = [lin(0.78, 0.73, 0.62), lin(0.7, 0.68, 0.63), lin(0.66, 0.55, 0.44), lin(0.82, 0.8, 0.74)];

// bay: window spacing; winW, winH, sill: the window; lintel and crown: what
// sits over a window and over the building
const TYPES = {
  tenement: { layer: M.BRICK, bay: 2.2, winW: 1.05, winH: 1.9, sill: 0.75, lintels: ['hood', 'flat', 'arch', 'hood'], crown: 'bracket', recess: 0.2 },
  newlaw: { layer: M.BRICK, bay: 2.3, winW: 1.1, winH: 1.85, sill: 0.75, lintels: ['keystone', 'flat', 'arch'], crown: 'modillion', recess: 0.2, bands: true },
  brownstone: { layer: M.ASHLAR, bay: 2.3, winW: 1.15, winH: 2.2, sill: 0.6, lintels: ['hood', 'pediment'], crown: 'bracket', recess: 0.26, stoop: true },
  rowhouse: { layer: M.BRICK, bay: 2.25, winW: 1.1, winH: 2.0, sill: 0.65, lintels: ['flat'], crown: 'modillion', recess: 0.2, stoop: true },
  prewar: { layer: M.ASHLAR, bay: 2.6, winW: 1.3, winH: 2.05, sill: 0.75, lintels: ['pediment', 'keystone'], crown: 'modillion', recess: 0.3, bands: true, quoins: true, rustic: true },
  castiron: { layer: M.PAINT, bay: 2.0, winW: 1.45, winH: 2.6, sill: 0.45, lintels: ['bow'], crown: 'bracket', recess: 0.32, columns: true, bands: true },
  loft: { layer: M.BRICK, bay: 3.0, winW: 2.25, winH: 2.45, sill: 0.65, lintels: ['arch', 'flat'], crown: 'corbel', recess: 0.28, piers: true, panes: 3 },
  postwar: { layer: M.GLAZED, bay: 3.1, winW: 1.9, winH: 1.4, sill: 0.9, lintels: ['none'], crown: 'coping', recess: 0.12, panes: 3, sliding: true },
  modern: { layer: M.PAINT, bay: 2.9, winW: 2.45, winH: 2.3, sill: 0.35, lintels: ['none'], crown: 'coping', recess: 0.14, panes: 2 },
  glass: { layer: M.PAINT, bay: 1.6, winW: 1.5, winH: 2.6, sill: 0.45, lintels: ['none'], crown: 'coping', recess: 0.04, curtain: true },
  // flats with the sea in front of them: glass from floor to ceiling and a balcony to each
  condo: { layer: M.PAINT, bay: 3.7, winW: 3.2, winH: 2.45, sill: 0.08, lintels: ['none'], crown: 'coping', recess: 0.08, panes: 3, balcony: true },
  church: { layer: M.ASHLAR, bay: 3.3, winW: 1.3, winH: 3.8, sill: 1.1, lintels: ['bow'], crown: 'modillion', recess: 0.4, stained: true, gable: true },
  school: { layer: M.BRICK, bay: 2.3, winW: 1.75, winH: 2.4, sill: 0.85, lintels: ['flat'], crown: 'modillion', recess: 0.2, panes: 3, bands: true },
  garage: { layer: M.PAINTED, bay: 4.2, winW: 2.6, winH: 1.3, sill: 1.3, lintels: ['flat'], crown: 'coping', recess: 0.15, panes: 3, garage: true },
};
export const KINDS = Object.keys(TYPES);

export function kindOf(b) {
  const house = /^[AB]/.test(b.class || ''), year = b.year || 1900;
  switch (b.style) {
    case 'brownstone': return house || b.height <= 17 ? 'brownstone' : 'tenement';
    case 'limestone': return 'prewar';
    case 'castiron': return 'castiron';
    case 'warehouse': return 'loft';
    case 'postwar': case 'modern': case 'glass': case 'church': case 'school': case 'garage': case 'condo': return b.style;
    default:
      if (house && b.height <= 17 && year < 1920) return 'rowhouse';
      return year >= 1901 ? 'newlaw' : 'tenement';
  }
}

// everything about one building that the two models share
export function spec(b, kind = kindOf(b)) {
  const type = TYPES[kind];
  const r = rng((b.seed || 1) * 7 + 13);
  const own = b.color || [0.5, 0.3, 0.22];
  let wall = lin(...own);
  if (kind === 'castiron') wall = pick([lin(0.82, 0.79, 0.7), lin(0.62, 0.6, 0.55), lin(0.24, 0.25, 0.26), lin(0.5, 0.2, 0.15)], r);
  const h = Math.max(3.5, b.height);
  const frame = kind === 'postwar' || kind === 'glass' || kind === 'modern' || kind === 'condo' ? pick([FRAMES[1], FRAMES[4]], r) : pick(FRAMES, r);
  const dark = kind === 'brownstone';
  const trim = dark ? wall.map((v) => v * 0.8) : pick(STONES, r);
  const s = {
    ...type, kind, wall, trim, frame, h,
    iron: pick(IRONS, r), cornice: dark ? wall.map((v) => v * 0.55) : pick(CORNICES, r),
    lintel: pick(type.lintels, r), panes: type.panes || (r() < 0.45 ? 2 : 1),
    paint: pick([lin(0.1, 0.11, 0.12), lin(0.13, 0.27, 0.2), lin(0.42, 0.1, 0.1), lin(0.12, 0.18, 0.36), lin(0.72, 0.68, 0.55)], r),
    escapes: !!b.escapes && !type.curtain, retail: !!b.retail, dry: !!b.dry,
    seed: b.seed || 1,
  };
  if (kind === 'castiron') s.trim = wall.map((v) => Math.min(1, v * 1.15));
  return s;
}

// silver coating, felt, tar or, now and then, red gravel: the same from the air as from the roof
const ROOFS = [[0.4, 0.41, 0.41], [0.3, 0.3, 0.31], [0.21, 0.21, 0.22], [0.15, 0.15, 0.155], [0.1, 0.1, 0.105], [0.17, 0.095, 0.07]];
export function roofOf(s) {
  const v = Math.sin(s.seed * 12.9898 + 4.1) * 43758.5453, roll = v - Math.floor(v);
  return ROOFS[Math.min(5, Math.floor(roll * 5.4))];
}

// the storeys: a ground floor, then `floors` of equal height under the roofline
export function storeys(s, shops, records) {
  const stoop = s.stoop && !shops && s.h > 8.5;
  let ground = shops ? 4.2 : stoop ? 1.35 : 3.8;
  if (s.h < 6.5) return { ...s, stoop: false, ground: s.h, floors: 0, floorH: 3.2, shops };
  const usable = s.h - ground - 0.7;
  let floors = records > 1 ? records - (stoop ? 0 : 1) : Math.round(usable / 3.3);
  floors = clamp(floors, 1, Math.max(1, Math.floor(usable / 2.7)));
  const floorH = usable / floors;
  const sill = Math.min(s.sill, floorH * 0.26);
  const winH = Math.min(s.winH, floorH - sill - 0.42);
  return { ...s, stoop, ground, floors, floorH, sill, winH, shops };
}

// bays along a wall: `n` of them, `bw` wide, starting a quarter metre in
export function bays(s, len) {
  if (len < s.winW + 0.7) return { n: 0, bw: 0, winW: 0 };
  const room = len - 0.5;
  const n = Math.max(1, Math.round(room / s.bay));
  const bw = room / n;
  return { n, bw, winW: Math.min(s.winW, bw - 0.3) };
}

// the ground floor of a street wall: the way in, and each shop's stretch.
// `list` is the real businesses on this wall, each with `u` along it.
export function front(s, len, list, entrance) {
  const door = entrance ? (s.stoop && len >= 4.4 ? 1.15 : len / 2) : null;
  const keep = entrance && !s.stoop && s.floors > 0 && len > 7 ? 0.95 : 0;
  const spans = keep ? [[0.3, len / 2 - keep], [len / 2 + keep, len - 0.3]] : [[0.3, len - 0.3]];
  const units = [];
  if (!s.shops) return { door, units };
  const left = [...list];
  for (const [from, to] of spans) {
    const wide = to - from;
    if (wide < 1.8) continue;
    const here = [];
    for (let i = 0; i < left.length && here.length < Math.floor(wide / 2.5); i++) {
      if (left[i].u >= from - 1.5 && left[i].u <= to + 1.5) here.push(...left.splice(i--, 1));
    }
    here.sort((a, b) => a.u - b.u);
    // with nobody on record the stretch is a shop to let, shuttered
    const count = here.length || Math.max(1, Math.round(wide / 4.6));
    for (let i = 0; i < count; i++) {
      const u0 = from + (wide * i) / count, u1 = from + (wide * (i + 1)) / count;
      units.push({ u0, u1, shop: here[i] || null, door: u0 + 0.72 });
    }
  }
  return { door: keep || !units.length ? door : null, units };
}
