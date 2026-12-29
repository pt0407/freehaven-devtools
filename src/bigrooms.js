// The bigger rooms: a two-storey mall, a department store, and the insides of
// the famous places. Same drawing board as interiors.js, with lettering.
import * as THREE from 'three';

// which way a model looks, by the wall behind it
const IN = 0, OUT = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;

const GOODS = [0xc8452f, 0xe3a233, 0x3f7cc0, 0x4f9a53, 0xe9e4d8, 0x8a4f9e, 0xd96c8c, 0x2f8f8a];

export const BIG_SIZES = { mall: [28, 30], store: [24, 24], tech: [14, 18], gems: [10, 11], toys: [14, 16], books: [14, 17], show: [17, 21], deli: [12, 15], pizza: [9, 11], sweets: [9, 10], market: [20, 24] };
export const BIG_HEIGHTS = { mall: 7.4, store: 6.2, tech: 5, books: 5, show: 6, market: 5.4, deli: 4, toys: 4.6, gems: 3.8 };
export const BIG_SHELL = {
  mall: ['tiles', [0xe6e2da]], store: ['tiles', [0xe9e3d6]], tech: ['tiles', [0xe4e6e8]], gems: ['carpet', [0xcfe3e0]], toys: ['boards', [0xd4dcec]],
  books: ['boards', [0xb9a98c]], show: ['carpet', [0x3a1c22]], deli: ['checks', [0xd9caa6]], pizza: ['checks', [0xe2d8c4]], sweets: ['checks', [0xe9d5dc]], market: ['boards', [0x9a5a44]],
};

// ---- things on the floor ----

function pillar(p, x, z, tall, colour, cap = 0xc9a35a) {
  p.box(0.62, tall, 0.62, colour, x, 0, z);
  p.box(0.74, 0.3, 0.74, cap, x, 0, z, 0, 'shine');
  p.box(0.74, 0.2, 0.74, cap, x, tall - 0.55, z, 0, 'shine');
  p.solid(x, z, 0.7, 0.7, tall);
}
const bench = (p, x, z, alongZ) => p.model('gallerybench', x, z, alongZ ? EAST : IN, { words: '1.7', same: 'bench' });
// goes up away from the door
const escalator = (p, x, z0, rise) => p.model('escalator', x, z0, IN, { words: rise.toFixed(2), same: 'stairs' });

// ---- a shop off the side of a hall ----

// `sx` is which side; `a` runs along the hall and `b` back into the shop
function stall(p, sx, z0, len, deep, { kind, name, colour, spot, label, sort = 'cheese' }) {
  const inner = p.w / 2 - deep, mid = z0 + len / 2, face = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
  const X = (b) => sx * (inner + b);
  const B = (along, h, back, c, a, y, b, f) => p.box(back, h, along, c, X(b), y, mid + a, 0, f);
  const solid = (along, back, a, b, top) => p.solid(X(b), mid + a, back, along, top);
  const tone = new THREE.Color(colour).lerp(new THREE.Color(0xf2efe8), 0.72).getHex();
  B(len - 0.16, 0.02, deep, 0xcfc6b6, 0, 0, deep / 2);
  B(len - 0.16, 3.4, 0.06, tone, 0, 0, deep - 0.05);
  for (const e of [-1, 1]) { B(0.16, 3.5, deep, 0xf0ede6, e * len / 2, 0, deep / 2); solid(0.16, deep, e * len / 2, deep / 2, 3.5); }
  B(len, 0.8, 0.2, colour, 0, 2.72, 0.05);
  p.label(name, '#fff8e8', colour, X(-0.07), 3.12, mid, face, Math.min(len - 0.5, 5.2), 0.66);
  // two lines of light: a number after its colour makes a thing a lamp (roomlight.js)
  for (const k of [0.55, 0.22]) { B(len - 1, 0.03, 0.24, 0xfff3d8, 0, 3.44, deep * k, 'glow'); p.parts.at(-1).push(p.tall > 6 ? 0.95 : 0.6); }
  // the till at the back corner, and who is on it
  const ta = len / 2 - 1.5, tb = deep - 1.5;
  const M = (what, a, b, turn = 0, o = undefined) => p.model(what, X(b), mid + a, face + turn, o);
  M('counter', ta, tb, 0, { words: '1.9 till' });
  p.stand(X(tb + 0.75), mid + ta, face, ['waiting', 'listen', 'look_around', 'work_table']);
  p.spot(spot || kind, X(tb - 0.9), mid + ta, label || name);

  if (kind === 'clothes') {
    for (const a of [-len / 2 + 1.1, -0.2]) M('clothesrail', a, 1.35, 0, { words: '1.6' });
    M('clothesrail', -len / 2 + 1.5, deep - 0.5, 0, { words: '2.2' });
    M('foldtable', -0.9, deep / 2 + 0.2, 0, { words: '1.5 0.9' });
    M('clothesrail', -len / 2 + 0.5, deep / 2 + 0.4, Math.PI / 2, { words: '2' });
    M('mannequin', len / 2 - 0.8, 0.6, 0, { words: 'she' }); M('mannequin', len / 2 - 1.7, 0.6, 0, { words: 'he' });
    M('mirror', 0.6, deep - 0.1, 0, { y: 1.1, words: '0.7 1.8' });
  } else if (kind === 'tech') {
    for (const a of [-1.7, 0.5]) M('gadgets', a, 1.9, 0, { words: '1.9 0.9' });
    for (let a = -len / 2 + 1; a < 0.6; a += 1.5) M('tvwall', a, deep - 0.09, 0, { y: 1.3, words: '1.3 0.76' });
    M('wallshelf', -len / 2 + 0.35, deep - 2, Math.PI / 2 * sx, { words: '1.8 1.9 tech' });
  } else if (kind === 'sport') {
    M('shoewall', -1.3, deep - 0.25, 0, { words: `${(len - 3).toFixed(1)} 2.1` });
    M('clothesrail', -1.6, 1.4, 0, { words: '1.9' }); M('clothesrail', -1.6, 2.9, 0, { words: '1.9' });
    M('mannequin', 1.5, 0.6, 0, { words: 'he' }); M('mannequin', 2.4, 0.6, 0, { words: 'she' });
    M('dumbbells', 0.9, 3, 0, { words: '1.5' });
    for (let i = 0; i < 7; i++) p.ball(0.12, p.pick([0xb8642a, 0xe0e0dc, 0x2f6a3a]), X(1.8) + (i % 3) * 0.26, 0.12 + Math.floor(i / 3) * 0.2, mid + 0.6 + (i % 2) * 0.2);
  } else if (kind === 'beauty') {
    for (const a of [-1.9, 0.2]) M('gondola', a, 1.7, 0, { words: '1.5 1.3 beauty' });
    M('wallshelf', -1.3, deep - 0.28, 0, { words: `${(len - 3).toFixed(1)} 2.1 beauty` });
    M('mirror', len / 2 - 0.6, deep - 0.1, 0, { y: 1.4, words: '0.6 1' });
  } else if (kind === 'books') {
    M('wallshelf', 0, deep - 0.28, 0, { words: `${(len - 0.5).toFixed(1)} 2.4 books` });
    M('booktable', -1.2, 1.5, 0, { words: '1.8 0.9' });
    M('gondola', -1.6, 3.2, 0, { words: '2.4 1.5 books' });
    M('armchair', -len / 2 + 0.7, 4.6, 0);
  } else if (kind === 'food') {
    // a counter right along the front, the kitchen behind it, the menu over it
    M('delicase', -2.3, 1.4, 0, { words: `${((len - 3) / 2 + 0.2).toFixed(1)} ${/COFFEE/.test(name) ? 'cake' : 'pizza'}` });
    M('counter', -0.1, 1.4, 0, { words: '2 till' });
    M('grillline', -2.2, deep - 0.5, 0, { words: '2.4' }); M('hood', -2.2, deep - 0.6, 0, { y: 2.15, words: '2.6' });
    M('kitchen', 0, deep - 0.42, 0, { words: '1.8 low' }); M('espresso', 0.4, deep - 0.42, 0, { y: 0.92 });
    for (const a of [-0.4, 0.95]) M('menuboard', a, deep - 0.09, 0, { y: 1.75, words: '1.25 0.8', same: 'menu' });
    p.stand(X(2.4), mid - 1.6, face, ['work_table', 'work_mid', 'waiting']);
  } else if (kind === 'produce') {
    for (const a of [-len / 2 + 1, -len / 2 + 2.8]) M('producebin', a, 0.95, 0, { words: '3' });
    M('producebin', -1.4, 2.9, 0, { words: '3' });
    M('wallshelf', -1.4, deep - 0.28, 0, { words: `${(len - 3).toFixed(1)} 2.1 dry` });
  } else if (kind === 'counter') {
    // cheese, fish or bread under glass
    M('delicase', -1.4, 1.35, 0, { words: `${(len - 3).toFixed(1)} ${sort}` });
    if (sort === 'bread') { M('breadrack', -2.4, deep - 0.33, 0, { words: '1.6' }); M('breadrack', -0.6, deep - 0.33, 0, { words: '1.6' }); }
    else { M('kitchen', -1.4, deep - 0.42, 0, { words: `${(len - 3.4).toFixed(1)} low` }); M('hams', -1.4, deep - 0.8, 0, { y: 2.5, words: (len - 3.4).toFixed(1), solid: false }); }
    M('menuboard', 1.1, deep - 0.09, 0, { y: 1.75, words: '1.2 0.8' });
    p.stand(X(2.35), mid - 1.6, face, ['work_table', 'waiting', 'listen']);
  }
}
const shoppers = (p, list) => { for (const [x, z, yaw] of list) p.stand(x, z, yaw, ['waiting', 'look_around', 'phone', 'listen', 'talk'], 'any'); };

export const BIG_ROOMS = {
  mall(p) {
    const { w, d } = p, deep = 6.5, line = w / 2 - deep, up = 3.66;
    const names = p.pick([
      [['THREADLINE', 0x2b3550], ['VOLT & CO', 0x1d1f24], ['PEAK SPORT', 0xb5331f], ['NOODLE YARD', 0xc9761c], ['ROSEMARY & RYE', 0xa04f6c], ['PAGE ONE BOOKS', 0x2f5a40]],
      [['OLD WHARF CLOTHING', 0x33506b], ['CIRCUIT ROW', 0x9c1f26], ['FULL COURT', 0x26282d], ['BURGER BLOCK', 0xb02a25], ['GLOWHOUSE', 0x8a5a9a], ['CORNER BOOKS', 0x5b3a26]],
    ]);
    const kinds = ['clothes', 'tech', 'sport', 'food', 'beauty', 'books'];
    kinds.forEach((kind, i) => {
      const sx = i < 3 ? -1 : 1, z0 = 4 + (i % 3) * 7.6;
      stall(p, sx, z0, 7.4, deep, { kind, name: names[i][0], colour: names[i][1] });
      // the gallery over it: a floor, a glass rail and the shops upstairs
      const mid = z0 + 3.7;
      p.box(deep + 0.7, 0.2, 7.6, 0xe9e6df, sx * (line + deep / 2 - 0.35), 3.52, mid);
      p.box(0.04, 0.95, 7.5, 0xa9c4cc, sx * (line - 0.62), up, mid, 0, 'shine');
      p.box(0.09, 0.06, 7.6, 0xd9dbde, sx * (line - 0.62), up + 0.95, mid, 0, 'shine');
      p.box(0.1, 2.9, 7.2, 0x3a342e, sx * (line + 2.6), up, mid);
      for (const e of [-1.8, 1.8]) { p.box(0.04, 2.0, 2.9, 0xffe6b8, sx * (line + 2.53), up + 0.15, mid + e, 0, 'glow'); p.model('mannequin', sx * (line + 2.1), mid + e, sx > 0 ? WEST : EAST, { y: up, words: e < 0 ? 'she' : 'he', solid: false }); }
      p.label(p.pick(['SHOE LOFT', 'KITCHEN & CO', 'LUMEN', 'MR. BUTTON', 'TOYBOX', 'SILVER THREAD', 'EYES OPEN', 'HOME GOODS']), '#ffffff', p.pick([0x26282d, 0x5a2a33, 0x23423a, 0x33426b]),
        sx * (line + 2.5), up + 2.5, mid, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 3.6, 0.5);
    });
    for (const z of [4, 11.6, 19.2, 26.8]) for (const sx of [-1, 1]) pillar(p, sx * (line - 0.35), z, 7.4, 0xd9d4c9, 0xb9bcc2);
    // a fountain in the middle of it, and green in tubs
    p.model('fountain', 0, 9.5, IN, { k: 0.56 });
    for (const [x, z] of [[-3.4, 6], [3.4, 6], [-3.4, 13.2], [3.4, 13.2]]) { p.block(1.2, 0.55, 1.2, 0x8a8478, x, z); p.box(1.08, 0.02, 1.08, 0x2a1d14, x, 0.55, z); p.model('houseplant', x, z, IN, { y: 0.42, words: '2.3', solid: false }); }
    bench(p, 0, 6.2); bench(p, 0, 12.8); bench(p, -4.6, 16.4, true); bench(p, 4.6, 16.4, true);
    escalator(p, -1.1, 19.2, up);
    escalator(p, 1.1, 19.2, up);
    p.box(w - deep * 2 + 1.4, 0.2, 4, 0xe9e6df, 0, 3.52, d - 2);
    p.box(w - deep * 2, 2.6, 0.08, 0x2b2f38, 0, up, d - 0.1);
    p.label('DINING  ·  CINEMA  ·  PARKING', '#ffe3a0', 0x2b2f38, 0, up + 1.4, d - 0.2, Math.PI, 8, 0.8);
    p.model('infokiosk', 4.6, 4.2, OUT);
    for (const [x, z] of [[-4.4, 14.6], [4.4, 7.4]]) p.model('litterbin', x, z, IN);
    // tables by the food counter
    for (const [x, z] of [[4.9, 21], [4.9, 23.4], [3.2, 25.6]]) {
      p.model('cafetable', x, z, IN, { words: '0.8 0.8 laid', same: 'court' });
      p.model('chair', x - 0.72, z, EAST, { same: 'court' }); p.model('chair', x + 0.72, z, WEST, { same: 'court' });
      p.seat(x - 0.72, z, Math.PI / 2, 0.45);
    }
    // daylight down the middle
    for (let z = 5; z < d - 5; z += 4.2) p.box(5.5, 0.05, 3.2, 0xdcecff, 0, 7.3, z, 0, 'glow');
    shoppers(p, [[-2.6, 8.2, 1.2], [2.9, 11, -2], [-3.6, 17.6, 2.4], [2.2, 15.4, 0.4], [-8.6, 9, -1.4], [9.2, 17, 1.6]]);
  },

  store(p) {
    const { w, d } = p, tall = 6.2;
    for (const x of [-6, 6]) for (const z of [5.5, 11.5, 17.5]) pillar(p, x, z, tall, 0xf1ece0);
    // islands of glass counters
    const island = (x, z, goods, name) => {
      p.model('gemcase', x, z - 0.74, OUT, { words: '3.2', same: 'case', solid: false }); p.model('gemcase', x, z + 0.74, IN, { words: '3.2', same: 'case', solid: false });
      if (goods) p.model('gondola', x, z, IN, { words: '2.4 1.45 beauty', solid: false }); else p.model('gemcase', x, z, IN, { words: '2.4', solid: false });
      p.solid(x, z, 3.2, 2, 1.3);
      for (const s of [-0.7, 0.7]) p.rod(0.012, 1.4, 0xd9b45a, x + s, 1.2, z, 'shine');
      for (const yaw of [0, Math.PI]) p.label(name, '#2a2418', 0xf4efe2, x, 2.55, z + (yaw ? -0.05 : 0.05), yaw, 1.9, 0.34);
    };
    island(-2.6, 6, true, 'FRAGRANCE');
    island(2.6, 6, true, 'COSMETICS');
    island(-2.6, 11.4, false, 'WATCHES');
    p.spot('beauty', 0, 6, 'Beauty counter');
    p.stand(0, 7.6, Math.PI, ['waiting', 'listen', 'look_around']);
    // jewellery, under glass and worth breaking
    island(2.6, 11.4, false, 'JEWELLERY');
    p.spot('case', 2.6, 9.9, 'Jewellery case');
    p.stand(4.8, 11.4, -Math.PI / 2, ['waiting', 'look_around'], 'security_male_01');
    // clothes down both sides
    for (const sx of [-1, 1]) {
      for (const z of [5, 8.4, 11.8, 15.2]) { p.model('clothesrail', sx * (w / 2 - 1.2), z, EAST, { words: '2.6' }); p.model('clothesrail', sx * (w / 2 - 0.4), z + 0.6, EAST, { words: '2.2' }); if (z < 15) p.model('foldtable', sx * (w / 2 - 3.2), z + 0.4, EAST, { words: '1.5 0.95' }); }
      for (const z of [3.2, 6.8, 13.6]) p.model('mannequin', sx * (w / 2 - 2.6), z, -sx * Math.PI / 2, { words: sx < 0 ? 'he' : 'she' });
      p.label(sx < 0 ? 'MEN' : 'WOMEN', '#2a2418', 0xf4efe2, sx * (w / 2 - 0.08), 3.3, 10, -sx * Math.PI / 2, 3, 0.7);
      p.box(0.05, 0.5, d - 6, 0xfff1d6, sx * (w / 2 - 0.1), 2.6, d / 2, 0, 'glow');
    }
    p.model('counter', -w / 2 + 4.6, d - 3.2, OUT, { words: '2.4 till' });
    p.model('mirror', -w / 2 + 2.2, d - 0.02, OUT, { y: 1.15, words: '0.9 2' }); p.model('clothesrail', -w / 2 + 5, d - 0.45, OUT, { words: '2.4' });
    p.stand(-w / 2 + 4.6, d - 2.4, Math.PI, ['waiting', 'listen', 'work_table']);
    p.spot('clothes', -w / 2 + 4.6, d - 4.2, 'Fashion till');
    // the wall of shoes
    for (const x of [-3, 0, 3]) p.model('shoewall', w / 2 - 4.6 + x * 0.68, d - 0.2, OUT, { words: '2 2.1' });
    p.label('SHOES', '#2a2418', 0xf4efe2, w / 2 - 4.6, 3, d - 0.12, Math.PI, 2.4, 0.6);
    bench(p, w / 2 - 4.6, d - 2.6);
    escalator(p, -0.8, 14.6, 3.7); escalator(p, 0.8, 14.6, 3.7);
    p.box(7, 0.2, 3, 0xefe9dc, 0, 3.6, d - 1.5);
    p.box(7, 0.9, 0.04, 0xa9c4cc, 0, 3.8, d - 3, 0, 'shine');
    // chandeliers
    for (const z of [6, 11.5]) for (const [r, y] of [[0.9, 4.9], [0.55, 4.55]]) for (let i = 0; i < 14; i++) p.ball(0.07, 0xffe9b8, Math.cos(i / 14 * 6.283) * r, y, z + Math.sin(i / 14 * 6.283) * r, 'glow');
    shoppers(p, [[-0.8, 3.6, 0.6], [-4.8, 8.6, -1.2], [5.6, 14, 2.2], [0.4, 12.8, 3], [-8.2, 13.4, 1]]);
  },

  tech(p) {
    const { w, d } = p;
    for (const x of [-3.2, 3.2]) for (const z of [4.6, 8.2, 11.8]) {
      p.model('gadgets', x, z, x < 0 ? EAST : WEST, { words: '2.7 1.3' });
    }
    for (const sx of [-1, 1]) for (const z of [4, 7.6, 11.2]) p.model('tvwall', sx * (w / 2 - 0.01), z, sx < 0 ? EAST : WEST, { y: 1.4, words: '2.8 1.5' });
    p.model('counter', -1.6, d - 2.2, OUT, { words: '2.9 till', same: 'desk' }); p.model('counter', 1.5, d - 2.2, OUT, { words: '2.9 bare', same: 'desk' });
    p.model('wallshelf', -w / 2 + 0.24, d - 3.4, EAST, { words: '3 2.1 tech' }); p.model('wallshelf', w / 2 - 0.24, d - 3.4, WEST, { words: '3 2.1 tech' });
    p.stand(-1.4, d - 1.4, Math.PI, ['waiting', 'listen', 'work_table']);
    p.stand(1.6, d - 1.4, Math.PI, ['listen', 'phone', 'waiting']);
    p.spot('tech', -1.4, d - 3.1, 'Counter');
    for (const x of [-2.5, 0, 2.5]) p.model('tvwall', x, d - 0.01, OUT, { y: 2.0, words: '2.4 1.35' });
    for (let z = 3; z < d - 2; z += 2.2) p.box(w - 2, 0.03, 0.3, 0xffffff, 0, 4.9, z, 0, 'glow');
    for (const s of [-1, 1]) p.model('houseplant', s * (w / 2 - 0.7), 1.2, IN, { words: '1.9' });
    shoppers(p, [[-1.9, 5, -1.5], [1.9, 8.6, 1.5], [-4.6, 11, 1.4], [4.6, 5.4, -1.4]]);
  },

  gems(p) {
    const { w, d } = p;
    for (const s of [-1, 1]) for (const z of [3.7, 6.3]) p.model('gemcase', s * (w / 2 - 1), z, s < 0 ? EAST : WEST, { words: '2.5', same: 'case' });
    for (const x of [-1.15, 1.15]) p.model('gemcase', x, d - 2.4, OUT, { words: '2.2', same: 'case' });
    p.model('safe', w / 2 - 0.5, d - 0.4, OUT); p.model('mirror', 0, d - 0.02, OUT, { y: 1.7, words: '1.6 1' });
    for (const s of [-1, 1]) { p.model('picture', s * (w / 2 - 0.01), 5, s < 0 ? EAST : WEST, { y: 1.9, words: '1.3 0.8' }); p.model('houseplant', s * (w / 2 - 0.5), 0.6, IN, { words: '1.5' }); }
    p.stand(0, d - 1.4, Math.PI, ['waiting', 'listen', 'look_around'], 'business_male_01');
    p.stand(1.6, 1.3, 0, ['waiting', 'look_around'], 'security_male_01');
    p.spot('case', -w / 2 + 2, 5, 'The cases');
    p.spot('gems', 0, d - 3.4, 'Counter');
    for (let i = 0; i < 18; i++) p.ball(0.06, 0xffeec8, Math.cos(i / 18 * 6.283) * 0.8, 3, 5 + Math.sin(i / 18 * 6.283) * 0.8, 'glow');
    p.model('rug', 0, 5, IN, { words: '3 5' });
    shoppers(p, [[-w / 2 + 2, 3.4, -1.5]]);
  },

  toys(p) {
    const { w, d } = p;
    for (const z of [5, 7.6]) for (const x of [-w / 2 + 2.4, w / 2 - 2.4]) p.model('gondola', x, z, IN, { words: '3 1.5 toys' });
    for (const s of [-1, 1]) { p.model('wallshelf', s * (w / 2 - 0.24), 3, s < 0 ? EAST : WEST, { words: '3 2.1 toys' }); p.model('wallshelf', s * (w / 2 - 0.24), 11, s < 0 ? EAST : WEST, { words: '3 2.1 toys' }); p.model('endcap', s * 2.6, 6.3, s < 0 ? EAST : WEST, { words: 'toys' }); }
    // a bear as tall as a man, and soldiers either side of the door
    p.model('teddy', 0, d - 1.9, OUT, { k: 2.2 });
    // the piano on the floor that is played with the feet
    p.box(6, 0.05, 1.7, 0x141418, 0, 0, 10.6);
    for (let i = 0; i < 15; i++) { p.box(0.36, 0.03, 1.5, 0xf6f4ee, -2.73 + i * 0.39, 0.05, 10.6); if (![2, 6, 9, 13].includes(i) && i < 14) p.box(0.2, 0.02, 0.85, 0x18181c, -2.53 + i * 0.39, 0.08, 10.94); }
    p.spot('piano', 0, 10.6, 'Floor piano');
    p.model('counter', -w / 2 + 2, d - 2.4, OUT, { words: '2.4 till' });
    for (const [x, z] of [[2.6, d - 1.2], [3.5, d - 1.6], [4.6, d - 1]]) p.model('teddy', x, z, OUT, { k: 0.9 + p.random() * 0.5, solid: false });
    p.stand(-w / 2 + 2, d - 1.6, Math.PI, ['waiting', 'laugh', 'listen']);
    p.spot('toys', -w / 2 + 2, d - 3.4, 'Till');
    for (let i = 0; i < 34; i++) p.ball(0.1 + p.random() * 0.1, p.pick(GOODS), (p.random() - 0.5) * (w - 1), 3.9 + p.random() * 0.5, 2 + p.random() * (d - 3));
    shoppers(p, [[-1.6, 5.6, 1], [2, 8.4, 2.6], [3.2, 12.8, -1.4]]);
  },

  books(p) {
    const { w, d } = p;
    for (const s of [-1, 1]) for (const z of [5.9, 12.1]) { const yaw = s < 0 ? EAST : WEST; p.model('wallshelf', s * (w / 2 - 0.24), z, yaw, { words: '6 2.4 books' }); p.model('wallshelf', s * (w / 2 - 0.24), z, yaw, { y: 2.42, words: '6 1.4 books', solid: false }); }
    for (const z of [9.6, 12]) p.model('gondola', -2.4, z, IN, { words: '4.4 2.1 books' });
    for (const x of [-2.6, 1.4]) p.model('booktable', x, 5.2, IN, { words: '2.2 1.2' });
    // the ladder on its rail, and somewhere to sit
    for (const s of [-0.2, 0.2]) p.add(new THREE.BoxGeometry(0.05, 3.6, 0.05).rotateZ(0.2), 0x7a5230, w / 2 - 0.95, 1.8, 9 + s);
    for (let y = 0.4; y < 3.4; y += 0.36) p.box(0.05, 0.04, 0.4, 0x7a5230, w / 2 - 0.6 - y * 0.2, y, 9);
    p.model('rug', 3.6, 12.4, IN, { words: '2.6 2' }); p.model('armchair', 3.6, 12.7, OUT); p.model('floorlamp', 2.8, 13.2, OUT); p.model('coffeetable', 3.6, 11.5, IN, { k: 0.8, solid: false }); p.seat(3.6, 12.6, Math.PI, 0.44);
    p.spot('read', 4.8, 12, 'Reading chair');
    p.model('counter', 3.4, 2.4, OUT, { words: '2.6 till' }); p.model('cardrack', 1.6, 2.2, IN); p.model('bookcase', -3.4, d - 0.2, OUT, { words: '1.2' });
    p.stand(3.4, 3.2, Math.PI, ['waiting', 'documents', 'listen']);
    p.spot('books', 3.4, 1.4, 'Till');
    p.label('11 MILES OF BOOKS', '#fff5df', 0xb0151c, 0, 4.3, d - 0.08, Math.PI, 5.4, 0.7);
    shoppers(p, [[-4.8, 7.6, -1.5], [-0.4, 4, 0], [0.8, 10.8, -2.6], [4.9, 8, 1.5]]);
  },

  show(p) {
    const { w, d } = p;
    // the stage, its curtain and lights
    p.block(w - 4, 0.7, 4, 0x2a1a12, 0, d - 2.2);
    p.box(w - 3.8, 0.05, 4.1, 0x6a4128, 0, 0.7, d - 2.2);
    for (let x = -w / 2 + 2; x < w / 2 - 1.8; x += 0.3) p.rod(0.16, 4.4, 0x7c1220, x, 0.72, d - 0.4, 'cloth', 7);
    for (let x = -w / 2 + 2.2; x < w / 2 - 1.8; x += 0.5) p.box(0.14, 0.06, 0.1, 0xffe0a0, x, 0.68, d - 4.25, 0, 'glow');
    for (const [x, c] of [[-4, 0xff9a5a], [-1.5, 0xffe9c0], [1.5, 0x9fd0ff], [4, 0xff7ab8]]) { p.model('stagelight', x, d - 5, IN, { y: 5.2, k: 1.2, same: 'lights' }); p.rod(0.11, 0.02, c, x, 4.98, d - 5, 'glow'); p.parts.at(-1).push(150); }
    p.rod(0.02, 1.45, 0xb9bcc2, 0, 0.75, d - 2.9, 'shine', 6); p.ball(0.05, 0x1a1a1c, 0, 2.24, d - 2.9, 'shine');
    p.model('piano', 4.2, d - 1.5, OUT, { y: 0.75 }); for (const s of [-1, 1]) p.model('speaker', s * (w / 2 - 2.7), d - 3.4, OUT, { y: 0.75, same: 'pa' });
    p.decks.push({ x0: p.cx - w / 2 + 2, x1: p.cx + w / 2 - 2, z0: p.cz + d - 4.2, z1: p.cz + d - 0.2, y: 0.75 });
    p.stands.push({ x: p.cx, z: p.cz + d - 2.4, yaw: Math.PI, clips: ['talk_excited', 'explain', 'laugh', 'talk'], who: null });
    // rows of seats
    for (let row = 0; row < 6; row++) {
      const z = 5.6 + row * 1.4;
      p.model('theatreseat', -1, z, IN, { words: '15', same: 'seats' });
      for (let i = 0; i < 15; i++) if (p.random() < 0.18 && p.seats.length < 16) p.seat(-1 + (i - 7) * 0.56, z, 0, 0.46);
    }
    p.spot('show', 4, 4.4, 'Box office');
    p.model('bar', w / 2 - 1.85, 8, WEST, { words: '5' }); p.model('backbar', w / 2 - 0.26, 8, WEST, { words: '5' });
    for (const z of [6.6, 7.4, 8.8, 9.6]) p.model('stool', w / 2 - 2.65, z, EAST, { words: '0.75', same: 'bar', solid: false });
    for (const z of [2.4, 4]) p.model('picture', -w / 2 + 0.01, z, EAST, { y: 1.9, words: '0.8 1.2' });
    p.stand(w / 2 - 1, 8, -Math.PI / 2, ['waiting', 'work_table', 'listen']);
    p.spot('bar', w / 2 - 2.7, 8, 'Bar');
    shoppers(p, [[w / 2 - 2.8, 6.2, Math.PI / 2], [w / 2 - 2.8, 9.8, Math.PI / 2]]);
  },

  deli(p) {
    const { w, d } = p;
    // the long counter, the men carving behind it and the salamis over it
    for (const [z, L, what] of [[4.8, 4, 'meat'], [8.5, 3.2, 'cheese'], [11.8, 3.2, 'meat']]) p.model('delicase', w / 2 - 2.2, z, WEST, { words: `${L} ${what}` });
    p.model('hams', w / 2 - 1.2, 5.6, WEST, { y: 3.3, words: '5', solid: false }); p.model('hams', w / 2 - 1.2, 10.8, WEST, { y: 3.3, words: '5', solid: false });
    for (const z of [2.95, 13.3]) for (const y of [3.3]) p.rod(0.006, 0.7, 0x8a8d90, w / 2 - 1.2, y, z, 'shine');
    p.model('kitchen', w / 2 - 0.34, 4.4, WEST, { words: '3 low' }); p.model('grillline', w / 2 - 0.42, 7.4, WEST, { words: '2.4' }); p.model('hood', w / 2 - 0.52, 7.4, WEST, { y: 2.1, words: '2.6' });
    p.model('breadrack', w / 2 - 0.3, 9.6, WEST, { words: '1.5' }); p.model('fridge', w / 2 - 0.4, 11.2, WEST); p.model('kitchen', w / 2 - 0.34, 12.7, WEST, { words: '1.8 low' });
    p.model('till', w / 2 - 2.2, 3.3, WEST, { y: 1.27 });
    p.model('cooler', -w / 2 + 1.6, d - 0.42, OUT, { words: '4 drinks' });
    for (const z of [5, 8, 11]) p.stand(w / 2 - 1.1, z, -Math.PI / 2, ['work_table', 'work_mid', 'listen']);
    p.spot('deli', w / 2 - 3.4, 5, 'Cutter’s counter');
    // tables, all of them full of somebody's lunch
    for (const z of [3.6, 6.4, 9.2, 12]) for (const x of [-w / 2 + 1.5, -w / 2 + 4.4]) {
      p.model('cafetable', x, z, IN, { words: '1.5 0.8 laid', same: 'table' });
      for (const s of [-1, 1]) for (const k of [-0.4, 0.4]) { p.model('chair', x + k, z + s * 0.72, s > 0 ? OUT : IN, { same: 'table' }); if (p.random() < 0.28 && p.seats.length < 9) p.seat(x + k, z + s * 0.72, s > 0 ? Math.PI : 0, 0.46); }
    }
    // a hundred and thirty years of customers, framed
    for (let i = 0; i < 26; i++) p.model('picture', -w / 2 + 0.01, 1.9 + (i / 3 | 0) * 1.4 + (i % 3) * 0.12, EAST, { y: 1.55 + (i % 3) * 0.55, words: i % 4 ? '0.44 0.4' : '0.4 0.48' });
    p.label('CUT TO ORDER  ·  TAKE A TICKET', '#ffe9b0', 0x8e1b1b, 0, 3.2, d - 0.08, Math.PI, 6, 0.56);
    shoppers(p, [[w / 2 - 3.6, 7.6, Math.PI / 2], [w / 2 - 3.6, 9.4, Math.PI / 2]]);
  },

  pizza(p) {
    const { w, d } = p;
    p.model('delicase', -2, d - 3.2, OUT, { words: '4.2 pizza' }); p.model('counter', 1.25, d - 3.2, OUT, { words: '2 till' });
    for (const x of [-3.2, -1.5, 0.2]) p.model('pizzaoven', x, d - 0.6, OUT, { same: 'oven' });
    p.model('kitchen', 2.6, d - 0.36, OUT, { words: '2.4 low' });
    p.model('cooler', w / 2 - 0.42, 7, WEST, { words: '2 drinks' });
    for (const [s, z] of [[-1, 2.4], [-1, 4.6], [1, 2.6], [1, 4.4]]) p.model('picture', s * (w / 2 - 0.01), z, s < 0 ? EAST : WEST, { y: 1.95, words: '0.7 0.55' });
    p.stand(-0.8, d - 2.2, Math.PI, ['work_table', 'work_mid', 'waiting']);
    p.spot('pizza', -0.8, d - 4.2, 'Counter');
    for (const [x, z] of [[-2.8, 2.6], [2.8, 2.6], [-2.8, 5], [2.8, 5]]) { p.model('roundtable', x, z, IN, { words: '0.52', k: 1.42, same: 'stand' }); p.model('stool', x + Math.sign(x) * 0.62, z, x < 0 ? EAST : WEST, { words: '0.75', same: 'stand', solid: false }); }
    p.label('CHEESE 3.50   ·   PEPPERONI 4.25   ·   WHITE 4.50', '#ffffff', 0xb02a25, -0.6, 2.75, d - 0.08, Math.PI, 6.4, 0.42);
    shoppers(p, [[-2.1, 2.8, -1.5], [2.1, 5, 1.5], [0.6, 5.6, 0]]);
  },

  sweets(p) {
    const { w, d } = p;
    for (const s of [-1, 1]) for (const z of [3, 5.9]) p.model('sweetjars', s * (w / 2 - 0.24), z, s < 0 ? EAST : WEST, { words: '2.8' });
    p.model('delicase', -0.7, d - 2.6, OUT, { words: '3.2 cake' }); p.model('counter', 1.65, d - 2.6, OUT, { words: '1.4 till' });
    p.model('sweetjars', -1.6, d - 0.24, OUT, { words: '2.4' }); p.model('kitchen', 1.4, d - 0.36, OUT, { words: '2.4 low' });
    p.stand(0, d - 1.5, Math.PI, ['waiting', 'laugh', 'listen']);
    p.spot('sweets', 0, d - 3.6, 'Counter');
    p.label('SWEETS BY THE POUND', '#ffffff', 0xc7446f, 0, 2.7, d - 0.08, Math.PI, 4.6, 0.5);
    p.model('gondola', 0, 3.4, IN, { words: '1.8 1.3 sweets' });
    shoppers(p, [[-2.6, 3.4, -1.5], [2.6, 5.6, 1.5]]);
  },

  market(p) {
    const { w, d } = p, deep = 5.2, line = w / 2 - deep;
    const list = [['produce', 'GREENS & ROOTS', 0x2f6b34], ['counter', 'CURDS & RIND', 0xb9802c], ['food', 'HOT PLATE', 0xb02a25], ['counter', 'HARBOR FISH', 0x23506b], ['counter', 'STONE HEARTH BREAD', 0x7a5230], ['food', 'COFFEE & PASTRY', 0x3a2a20]];
    list.forEach(([kind, name, colour], i) => stall(p, i < 3 ? -1 : 1, 3 + (i % 3) * 6.8, 6.6, deep, { kind, name, colour, spot: kind === 'food' ? 'food' : 'groceries', sort: name.includes('FISH') ? 'fish' : name.includes('BREAD') ? 'bread' : 'cheese' }));
    for (const z of [3, 9.8, 16.6]) for (const sx of [-1, 1]) { p.box(0.3, 5.2, 0.3, 0x3a3c40, sx * (line - 0.3), 0, z); p.solid(sx * (line - 0.3), z, 0.3, 0.3, 5); }
    for (let z = 3; z < d; z += 3.4) p.box(w, 0.3, 0.16, 0x3a3c40, 0, 4.9, z);
    for (let z = 3.5; z < d - 2; z += 2.2) for (const x of [-1.6, 1.6]) { p.rod(0.012, 1.4, 0x1a1a1c, x, 3.9, z, 'matte', 4); p.ball(0.12, 0xffd9a0, x, 3.85, z, 'glow'); }
    for (const z of [7, 13.4]) { p.model('diningtable', 0, z, IN, { words: '0.9 2.6' }); for (const s of [-0.8, 0.8]) for (const k of [-0.7, 0.7]) { p.model('chair', s, z + k, s < 0 ? EAST : WEST, { same: 'hall' }); if (p.random() < 0.6) p.seat(s, z + k, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0.45); } }
    shoppers(p, [[-3.6, 6, -1.5], [3.6, 9.4, 1.5], [-3.4, 15, -1.2], [2.4, 18.4, 0.5]]);
  },
};
