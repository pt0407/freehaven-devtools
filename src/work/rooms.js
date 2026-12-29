// The rooms work is done in: drawn on the same board as every other room
// (interiors.js), each with one place that is really worked at: `p.bench`.
import { addRoom } from '../interiors.js';

const IN = 0, OUT = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;
// where he stands and the way he looks; what stands in front of him stops the light
function station(p, x, z, yaw = 0, block = null) {
  p.bench = { x: p.cx + x, z: p.cz + z, yaw };
  if (!block) return;
  const [x0, z0, x1, z1, top, r = 0.3, g = 0.32, b = 0.33] = block, c = -Math.cos(yaw), s = -Math.sin(yaw), at = (u, w) => [p.bench.x + u * c + w * s, p.bench.z + w * c - u * s], [ax, az] = at(x0, z0), [bx, bz] = at(x1, z1);
  p.parts.push([Math.min(ax, bx), 0, Math.min(az, bz), Math.max(ax, bx), top, Math.max(az, bz), r, g, b, 0]);
}

// a strip of light over the work: `k` how strong (roomlight.js)
function worklight(p, x, y, z, long = 1.6, k = 1, colour = 0xfff3dc) { p.box(long + 0.06, 0.05, 0.2, 0xd8dadc, x, y + 0.012, z); p.box(long, 0.014, 0.15, colour, x, y, z, 0, 'glow'); p.parts.at(-1).push(k); }

addRoom('work_shop', {
  size: [13.5, 15], tall: 3.7, finish: ['tiles', [0xe6e4dc]], look: { floor: ['terrazzo_tiles'], paint: 0xb9b2a6, fit: 'troffer', tile: 1.5 },
  make(p) {
    const { w, d } = p, names = ['1  CEREAL · RICE', '2  SOUP · SAUCE', '3  SNACKS', '4  HOME · PAPER'], sorts = ['dry', 'tins', 'sweets', 'home', 'beauty'];
    station(p, 0.9, 3.1, 0, [-1.47, -0.98, 1.18, -0.28, 0.9]);
    [-5.4, -3.0, -0.6, 1.8, 4.2].forEach((x, i) => {
      p.model('gondola', x, 9.6, EAST, { words: `4.4 1.75 ${sorts[i]}` });
      p.model('endcap', x, 7.05, OUT, { words: i % 2 ? 'drinks' : 'sweets' });
      if (i < 4) p.hang(names[i], '#ffffff', 0x1f5a3a, x + 1.2, 2.75, 7.4, 1.5, 0.3);
    });
    let x = -w / 2 + 0.4;
    for (const [n, wide, sort] of [[5, 3.6, 'drinks'], [4, 2.88, 'cold'], [5, 3.6, 'cold']]) { p.model('cooler', x + wide / 2, d - 0.42, OUT, { words: `${n} ${sort}` }); x += wide + 0.02; }
    p.label('MILK  ·  EGGS  ·  COLD DRINKS', '#f4fff4', 0x1f5a3a, 0, 3.02, d - 0.02, OUT, 7, 0.5);
    // the next till along, with someone on it, and fruit by the wall
    p.model('counter', -3.2, 3.9, OUT, { words: '2.2 till' });
    p.stand(-3.2, 3.0, 0, ['work_table', 'waiting'], 'any');
    p.stand(-3.1, 4.9, OUT, ['waiting', 'phone'], 'any');
    p.stand(-1.7, 8.6, EAST, ['look_around', 'waiting'], 'any');
    p.stand(3.1, 10.2, WEST, ['look_around', 'waiting'], 'any');
    for (const z of [6.2, 8.1]) p.model('producebin', w / 2 - 0.9, z, WEST, { words: '3' });
    p.model('breadrack', w / 2 - 0.3, 10.6, WEST, { words: '1.5', solid: false });
    p.model('cardrack', -0.95, 4.3, IN);
    p.model('trolley', -5.6, 1.6, EAST, { words: 'row' });
    p.model('baskets', 3.6, 0.7, IN);
    p.model('wallclock', w / 2 - 0.01, 4.6, WEST, { y: 2.4 });
  },
});

// a diner seen from its kitchen, over the pass
addRoom('work_kitchen', {
  size: [12, 13], tall: 3.4, finish: ['checks', [0xd8c9a8]], look: { floor: 'checks', fit: 'pendant', tile: 1.1, tint: 0xdfe9e2 },
  make(p) {
    const { w, d } = p;
    station(p, 0.4, 3.0, 0, [-1.35, -0.95, 1.2, -0.25, 0.9, 0.6, 0.6, 0.62]);
    worklight(p, 0.4, 2.42, 3.55, 2.2, 0.75); worklight(p, 0.4, 2.5, 2.5, 2.2, 0.45);
    for (const s of [-1, 1]) p.partition(s * 3.6 + 0.4 * (s < 0 ? 1 : 1), 4.3, s < 0 ? -w / 2 : w / 2, 4.3);
    p.model('fridge', -3.4, 1.2, EAST); p.model('grillline', 3.9, 0.6, IN, { words: '1.8' });
    for (const z of [6.9, 8.9, 10.9]) for (const s of [-1, 1]) {
      p.model('booth', s * (w / 2 - 1.5), z - 0.78, IN, { words: '1.3', same: 'booth' }); p.model('booth', s * (w / 2 - 1.5), z + 0.78, OUT, { words: '1.3', same: 'booth' });
      p.model('diningtable', s * (w / 2 - 1.5), z, IN, { words: '1.2 0.7', same: 'table' });
    }
    p.model('cafetable', -0.6, 8.4, IN); p.model('cafetable', 1.4, 10.3, IN);
    p.model('menuboard', 0, d - 0.03, OUT, { y: 1.5, words: '2.4 1.1' }); p.model('jukebox', -3.2, d - 0.45, OUT); p.model('wallclock', w / 2 - 0.01, 6, WEST, { y: 2.2 });
    p.stand(-2.4, 8.3, EAST, ['waiting', 'look_around'], 'any'); p.stand(2.9, 11.4, WEST, ['talk', 'waiting', 'phone'], 'any'); p.stand(1.9, 11.4, EAST, ['listen', 'waiting'], 'any');
  },
});

// a coffee shop: the counter near the door, tables to the back wall
addRoom('work_cafe', {
  size: [10.5, 12], tall: 3.5, finish: ['boards', [0x46585a]], look: { floor: ['wood_floor'], fit: 'pendant', tile: 1.0 },
  make(p) {
    const { w, d, tall } = p;
    station(p, 0.3, 2.6, 0, [-1.36, -1.02, 1.36, -0.24, 0.92, 0.3, 0.24, 0.2]);
    worklight(p, 0.3, 2.55, 3.05, 2.4, 0.55, 0xffe2b8); worklight(p, 0.3, 2.6, 2.1, 2.2, 0.35, 0xffe8c8);
    for (const s of [-1, 1]) for (const z of [6.2, 8.2, 10.2]) { p.model('cafetable', s * (w / 2 - 1.5), z, IN); p.model('pendant', s * (w / 2 - 1.5), z, IN, { y: tall - 1.35, words: '1.15', same: 'lamp' }); }
    for (const z of [7.4, 9.7]) p.model('cafetable', 0.2, z, IN);
    p.model('delicase', w / 2 - 1.0, 3.2, OUT, { words: '1.5' });
    for (const x of [-1.5, 0.1, 1.7]) p.model('menuboard', x, d - 0.03, OUT, { y: 1.6, words: '1.25 0.75', same: 'menu' });
    p.model('bookcase', -w / 2 + 0.25, 4.4, EAST); p.model('houseplant', w / 2 - 0.5, d - 0.6, IN, { words: '1.6' }); p.model('houseplant', -w / 2 + 0.5, d - 0.6, IN, { words: '1.3' });
    for (const z of [6.2, 8.2]) p.model('picture', -w / 2 + 0.01, z, EAST, { y: 1.75, words: '0.62 0.5' });
    p.model('wallclock', w / 2 - 0.01, 6, WEST, { y: 2.3 });
    p.stand(-2.5, 6.6, EAST, ['waiting', 'phone'], 'any'); p.stand(1.3, 8.2, WEST, ['talk', 'waiting'], 'any'); p.stand(-0.7, 8.6, EAST, ['listen', 'waiting'], 'any'); p.stand(2.6, 10.6, OUT, ['phone', 'waiting'], 'any');
  },
});

// a corner pizzeria: checked floor, tables, the counter with its oven
addRoom('work_pizza', {
  size: [10.5, 11.5], tall: 3.4, finish: ['checks', [0x8a2a24]], look: { floor: 'checks', fit: 'pendant', tile: 1.4 },
  make(p) {
    const { w, d, tall } = p;
    station(p, 0.3, 2.6, 0, [-1.36, -1.02, 1.36, -0.24, 0.92, 0.4, 0.2, 0.18]);
    worklight(p, 0.3, 2.5, 3.05, 2.4, 0.6, 0xffe2b8); worklight(p, 0.3, 2.55, 2.1, 2.2, 0.4, 0xffe8c8);
    for (const s of [-1, 1]) for (const z of [6.4, 8.4]) { p.model('booth', s * (w / 2 - 1.3), z - 0.78, IN, { words: '1.3', same: 'booth' }); p.model('booth', s * (w / 2 - 1.3), z + 0.78, OUT, { words: '1.3', same: 'booth' }); p.model('cafetable', s * (w / 2 - 1.3), z, IN, { words: '1.2 0.62 laid', same: 'booth' }); p.model('pendant', s * (w / 2 - 1.3), z, IN, { y: tall - 1.35, words: '1.15', same: 'booth' }); }
    for (const x of [-1.0, 1.2]) p.model('cafetable', x, 9.2, IN);
    for (const x of [-1.5, 0.1, 1.7]) p.model('menuboard', x, d - 0.03, OUT, { y: 1.65, words: '1.25 0.75', same: 'menu' });
    p.model('cooler', w / 2 - 0.42, 3.8, WEST, { words: '2 drinks' }); p.model('houseplant', -w / 2 + 0.5, d - 0.6, IN, { words: '1.5' });
    for (const z of [6.4, 8.4]) p.model('picture', -w / 2 + 0.01, z, EAST, { y: 1.75, words: '0.62 0.5' });
    p.stand(-1.8, 8.6, EAST, ['waiting', 'phone'], 'any'); p.stand(1.9, 8.2, WEST, ['talk', 'waiting'], 'any'); p.stand(0.6, 8.4, EAST, ['listen', 'waiting'], 'any');
  },
});

// a clothes shop: rails, tables of jeans, dummies, the counter near the door
addRoom('work_store', {
  size: [12, 13], tall: 3.6, finish: ['boards', [0xd9cdb6]], look: { floor: ['laminate_floor_02'], fit: 'spots' },
  make(p) {
    const { w, d } = p;
    station(p, 0.3, 2.7, 0, [-1.36, -1.02, 1.36, -0.24, 0.92, 0.5, 0.42, 0.32]);
    worklight(p, 0.3, 2.7, 3.15, 2.4, 0.7, 0xfff0d8); worklight(p, 0.3, 2.75, 2.2, 2.2, 0.45, 0xfff0d8);
    for (const x of [-3.6, 0, 3.4]) for (const z of [7.2, 9.6]) p.model('clothesrail', x, z, x ? EAST : IN, { words: '1.6' });
    for (const x of [-1.8, 1.8]) p.model('foldtable', x, 8.4, IN, { words: '1.4 0.85' });
    for (const [x, z] of [[-4.6, 5.2], [4.7, 5.4], [0.2, 11.4]]) p.model('mannequin', x, z, OUT);
    p.model('shoewall', w / 2 - 0.25, 8.6, WEST, { words: '2.6 2.1' }); p.model('mirror', -w / 2 + 0.03, 7.4, EAST); p.model('mirror', -w / 2 + 0.03, 9.4, EAST);
    p.label('NORTH & PIKE', '#f6f1e6', 0x24272b, 0, 2.75, d - 0.02, OUT, 4.4, 0.6); p.model('houseplant', w / 2 - 0.5, d - 0.6, IN, { words: '1.6' });
    p.stand(-2.7, 7.0, EAST, ['look_around', 'waiting'], 'any'); p.stand(2.5, 9.9, WEST, ['look_around', 'phone'], 'any'); p.stand(-0.7, 10.6, OUT, ['waiting', 'talk'], 'any');
  },
});

// a garage: the bay with the lift, another car waiting, tyres, drums, the roller door
addRoom('work_garage', {
  size: [13, 13], tall: 4.6, finish: ['tiles', [0xb9b6ad]], look: { floor: ['concrete_floor_02'], paint: 0x8f9396, fit: 'troffer', tile: 1.2 },
  make(p) {
    const { w, d, tall } = p;
    station(p, 0.2, 5.6, 0);
    worklight(p, -0.6, 5.3, 3.9, 3.2, 1.0, 0xf2f6ff); worklight(p, 1.4, 6.0, 2.75, 1.4, 0.7, 0xf2f6ff); worklight(p, -1.6, 6.0, 2.75, 1.4, 0.7, 0xf2f6ff);
    p.box(5.2, 3.7, 0.08, 0x9a9da0, -0.4, 1.85, d - 0.05); for (let k = 0; k < 13; k++) p.box(5.2, 0.02, 0.03, 0x6f7275, -0.4, 0.28 + k * 0.28, d - 0.1);
    p.label('NO SMOKING · KEEP CLEAR', '#ffffff', 0xb3261e, -0.4, 4.02, d - 0.06, OUT, 2.6, 0.26);
    for (const [x, z] of [[5.6, 11.6], [5.6, 10.4], [-5.7, 11.7]]) p.model('tyres', x, z, IN); for (const x of [-5.7, -4.9]) p.model('drums', x, 9.9, IN);
    for (const z of [3.2, 5.0, 6.8]) p.model('cabinet', w / 2 - 0.35, z, WEST); p.box(0.7, 0.06, 3.2, 0x8a6236, -w / 2 + 0.4, 0.9, 4.6); p.box(0.62, 0.86, 3.0, 0x3d4146, -w / 2 + 0.36, 0.44, 4.6); p.box(0.03, 1.1, 3.2, 0xc9b184, -w / 2 + 0.03, 1.75, 4.6); for (let k = 0; k < 9; k++) p.box(0.03, 0.16 + (k * 7 % 4) * 0.07, 0.035, 0x8b8f94, -w / 2 + 0.06, 1.8 - (k % 2) * 0.1, 3.3 + k * 0.32); p.model('boxes', -5.6, 7.4, EAST); p.model('wallclock', w / 2 - 0.02, 8.6, WEST, { y: 2.6 });
    for (const x of [-3.1, 2.7]) p.box(0.09, 0.006, 7.4, 0xd8b21c, x, 0.004, 7.6);
    p.stand(-4.4, 6.6, EAST, ['work_table', 'look_around'], 'any'); void tall;
  },
});

// a clinic: the examination bed the patient sits on, screens, a second bed
addRoom('work_clinic', {
  size: [8.5, 8], tall: 3.0, finish: ['tiles', [0xe4e8e4]], look: { floor: ['terrazzo_tiles'], paint: 0xc3d2cf, fit: 'troffer', tile: 1.2 },
  make(p) {
    const { w, d } = p;
    station(p, 0.3, 3.0, 0);
    p.model('exambed', 0.3 - 0.06, 3.0 + 1.63, OUT); worklight(p, 0.1, 3.5, 2.85, 1.4, 0.9, 0xf6fbff);
    p.model('privacyscreen', -1.9, 4.6, EAST, { words: '2.2' }); p.model('hospitalbed', -3.2, 5.9, OUT); p.model('vitals', -2.5, 6.9, OUT); p.model('ivstand', -3.9, 6.9, OUT);
    p.model('vitals', 1.5, 5.4, OUT); p.model('medtrolley', w / 2 - 0.4, 4.4, WEST); p.model('cabinet', w / 2 - 0.35, 6.2, WEST); p.model('basin', w / 2 - 0.4, 2.6, WEST);
    p.box(2.2, 1.1, 0.02, 0xbfe0ee, 1.2, 1.75, d - 0.03, 0, 'glow'); p.box(2.32, 0.05, 0.05, 0xe8ebec, 1.2, 1.18, d - 0.03); p.box(2.32, 0.05, 0.05, 0xe8ebec, 1.2, 2.32, d - 0.03); p.box(0.05, 1.14, 0.05, 0xe8ebec, 1.2, 1.75, d - 0.03);
    p.label('WASH YOUR HANDS', '#ffffff', 0x2f6fb8, w / 2 - 0.02, 1.9, 2.6, WEST, 0.8, 0.16); p.model('wallclock', -0.6, d - 0.02, OUT, { y: 2.2 }); p.model('houseplant', w / 2 - 0.5, d - 0.5, WEST, { words: '1.3' });
    p.stand(-2.6, 5.4, IN, ['documents', 'look_around'], 'any');
  },
});
