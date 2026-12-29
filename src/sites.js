// Where the landmarks stand, in the surveyed city's metres: `x, z` is the middle
// of the plot, `turn` the compass bearing its `v` axis points (degrees), `ground`
// the terrain there, and `half` the plot the surveyed boxes are cleared from
// (across, along). The state map's worker reads this too: plain numbers only.
import { WIDE, HIGH } from './scale.js';

const SURVEYED = [
  { id: 'arch', name: 'Washington Square Arch', x: -930.2, z: -279.9, turn: 32.9, ground: 2.1, half: [13, 8] },
  { id: 'flatiron', name: 'Flatiron Building', x: -305, z: -1370.8, turn: 0, ground: 11.4, half: [17, 31] },
  { id: 'empire', name: 'Empire State Building', x: 34.7, z: -2194.8, turn: 29, ground: 14.6, half: [67, 31] },
  { id: 'chrysler', name: 'Chrysler Building', x: 904, z: -2551, turn: 29, ground: 12.9, half: [32, 32] },
  { id: 'wtc', name: 'One World Trade Center', x: -2286.5, z: 1749, turn: 31, ground: 7.2, half: [33, 33] },
  { id: 'liberty', name: 'Statue of Liberty', x: -4936, z: 4392, turn: 135, ground: 4.8, half: [52, 52] },
  // its middle is out over the East River; `v` runs from Manhattan to Brooklyn
  { id: 'bridge', name: 'Brooklyn Bridge', x: -914, z: 2520, turn: 135.5, ground: 0, half: [17, 860] },
];

// stretched with the city. `sx, sy, sz` are how much the model grows across, up
// and along: a building fills its stretched block, a monument keeps its shape,
// and the bridge grows along its length with the river it crosses
export const SITES = SURVEYED.map((s) => {
  const [sx, sy, sz] = s.id === 'bridge' ? [HIGH, HIGH, WIDE] : s.id === 'arch' || s.id === 'liberty' ? [HIGH, HIGH, HIGH] : [WIDE, HIGH, WIDE];
  return { ...s, x: s.x * WIDE, z: s.z * WIDE, real: [s.x, s.z], half: [s.half[0] * sx, s.half[1] * sz], sx, sy, sz };
});

const FRAMES = SITES.map((s) => ({ s, c: Math.cos(s.turn * Math.PI / 180), n: Math.sin(s.turn * Math.PI / 180) }));

// is the spot on a landmark's plot?
export function onSite(x, z) {
  return FRAMES.some(({ s, c, n }) => {
    const dx = x - s.x, dz = z - s.z;
    return Math.abs(dx * c + dz * n) < s.half[0] && Math.abs(dx * n - dz * c) < s.half[1];
  });
}
