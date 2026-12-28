// How each sort of dog is put together: size, long, deep in the chest, leg,
// muzzle, ears, tail, coats. Read by the one who models them and by the street,
// which hangs the legs on and swings them.
export const DOGS = [
  { size: 1, long: 1, deep: 1, leg: 1, nose: 1, ear: 'flop', tail: 'otter', coats: [['#c89a5c', '#dcb880'], ['#1c1a19', '#1c1a19'], ['#5c3a24', '#5c3a24']] },
  { size: 1.06, long: 1.08, deep: 1, leg: 1.02, nose: 1.15, ear: 'up', tail: 'brush', coats: [['#8a6238', '#241c18'], ['#6a5238', '#1a1716']] },
  { size: 0.55, long: 1.02, deep: 1.05, leg: 0.8, nose: 0.75, ear: 'up', tail: 'up', coats: [['#e8e2d6', '#c8a070'], ['#a87a48', '#7a5230'], ['#8a8680', '#5a5854']] },
  { size: 0.6, long: 1.12, deep: 1.25, leg: 0.68, nose: 0.42, ear: 'bat', tail: 'none', coats: [['#c8a272', '#3a2c24'], ['#2a2827', '#e4ded2'], ['#7a7570', '#4a4642']] },
  { size: 0.92, long: 0.92, deep: 0.92, leg: 1.08, nose: 1.1, ear: 'flop', tail: 'up', curl: true, coats: [['#d8c8a8', '#d8c8a8'], ['#3a2a22', '#3a2a22'], ['#b8b2a8', '#b8b2a8']] },
  { size: 0.5, long: 1.5, deep: 1.1, leg: 0.52, nose: 1.15, ear: 'flop', tail: 'otter', coats: [['#7a3f22', '#a8683a'], ['#1c1a19', '#8a5a34']] },
];
// how high the legs hang from, and where: [x, z, a fore one]
export const hip = (b) => 0.45 * b.leg * b.size;
export const legs = (b) => [[-0.06, 0.17, 1], [0.06, 0.17, 1], [-0.058, -0.23, 0], [0.058, -0.23, 0]].map(([x, z, fore]) => [x * b.size, z * b.long * b.size, fore]);
