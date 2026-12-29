// Shop signs: the made-up chains have house colours, close cousins of the ones
// people know, and everyone else gets a painted board.
const lin = (hex) => [16, 8, 0].map((k) => (((hex >> k) & 255) / 255) ** 2.2);

// [name starts with, board, lettering, second awning colour]
const BRANDS = [
  ['starbrew', '#0b6e58', '#ffffff'], ["dunkers", '#fff8ee', '#f26b21', '#d6247a'], ['pursuit bank', '#1a6fb8', '#ffffff'],
  ['cvx', '#b81414', '#ffffff'], ['duke reed', '#143a82', '#ffffff'], ["mcdougal", '#2b2420', '#ffbe1f'],
  ["trader jim", '#efe4cf', '#a51c33'], ['whole harvest', '#14604a', '#ffffff'], ['sweetleaf', '#f1f0e2', '#0c4a38'],
  ['wells cargo', '#c4232c', '#ffd24f'], ['tg bank', '#48a84a', '#ffffff'], ['santerra', '#d8140f', '#ffffff'],
  ["chilango", '#4d1d0a', '#ffffff'], ["ace's high", '#c40f3a', '#ffffff'], ["poppy's bayou", '#e8620e', '#ffffff'],
  ['cityline', '#0d629c', '#ffffff'], ['denizens', '#0c6e4c', '#ffffff'], ['dfc', '#cf0a2c', '#ffffff'],
  ['ihob', '#1562ad', '#ffffff'], ['five fellas', '#cf261d', '#ffffff'], ['metro by v', '#4b2d80', '#ffffff'],
  ['v-mobile', '#cf1272', '#ffffff'], ['key feast', '#b5122c', '#ffffff'], ['sephira', '#0b0b0b', '#ffffff'],
  ['taco belfry', '#642a86', '#ffffff'], ['submarine', '#0b7a22', '#ffcf1a'], ['vesela', '#f4eedc', '#a82e24'],
  ["mcsurly", '#21302a', '#d0ab55'], ['braid book', '#bb1530', '#ffffff'], ["venieri", '#244a3c', '#eedfbc'],
];
const BOARDS = [['#7a1f1f', '#f4e9d2'], ['#123b2c', '#e8d9a0'], ['#111111', '#ffcf3f'], ['#1d3461', '#ffffff'], ['#e9e3d5', '#222222'],
  ['#5a2a57', '#f7e7ff'], ['#0d4f5c', '#f2efe6'], ['#c4461f', '#fff6e8'], ['#f2c230', '#1c1c1c'], ['#2b2b2e', '#d9b45a'], ['#f7f7f2', '#1d3461']];
const FACES = ['800 40px "Arial Narrow", Arial, sans-serif', '700 37px Georgia, serif', 'italic 700 39px Georgia, serif',
  '900 37px Impact, "Arial Black", sans-serif', '600 35px "Courier New", monospace', '700 37px "Trebuchet MS", sans-serif'];

const hash = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const brandOf = (name) => BRANDS.find(([start]) => name.toLowerCase().startsWith(start));

export function awningColours(shop, r) {
  const brand = shop.name && brandOf(shop.name);
  const main = brand ? brand[1] : BOARDS[(shop.name ? hash(shop.name) : Math.floor(r() * 99)) % BOARDS.length][0];
  const colour = lin(parseInt(main.slice(1), 16));
  return [colour, r() < 0.4 && !brand ? [0.62, 0.58, 0.47] : colour];
}

export const SIGN_W = 512, SIGN_H = 64;

export function paintSign(g, x, y, shop) {
  const h = hash(shop.name), brand = brandOf(shop.name);
  const [board, ink, second] = brand ? brand.slice(1) : BOARDS[h % BOARDS.length];
  g.fillStyle = board;
  g.fillRect(x, y, SIGN_W, SIGN_H);
  if (!brand) {
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.strokeRect(x + 5, y + 5, SIGN_W - 10, SIGN_H - 10);
  }
  if (second) { g.fillStyle = second; g.fillRect(x, y + SIGN_H - 7, SIGN_W, 7); }
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = brand ? FACES[5] : FACES[(h >>> 3) % FACES.length];
  g.fillText(brand ? shop.name : shop.name.toUpperCase(), x + SIGN_W / 2, y + SIGN_H / 2 + 2, SIGN_W - 36);
}
