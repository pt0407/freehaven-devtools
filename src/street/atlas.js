// Every painted thing on the street on one canvas: iron covers, signs, road
// words, litter, patches. One texture, so a block's details are a few draws.
import * as THREE from 'three';
import { once } from '../pace.js';
import { rng } from '../util.js';

export const SIZE = 1024;
// name: [x, y, w, h] in pixels
export const R = {};
const put = (name, x, y, w, h) => (R[name] = [x, y, w, h]);
put('white', 0, 0, 32, 32);
for (let i = 0; i < 4; i++) put(`cover${i}`, i * 128, 40, 128, 128);
put('grate', 512, 40, 64, 128); put('plate', 576, 40, 128, 128); put('pad', 704, 40, 128, 96); put('stairs', 832, 40, 128, 192);
for (let i = 0; i < 4; i++) put(`park${i}`, i * 96, 240, 96, 128);
put('oneway', 384, 240, 192, 64); put('oneway2', 384, 306, 192, 64); put('busstop', 576, 240, 96, 128);
for (let i = 0; i < 3; i++) put(`ad${i}`, 672 + i * 112, 240, 112, 176);
put('soil', 0, 380, 128, 128);
for (let i = 0; i < 3; i++) put(`patch${i}`, 128 + i * 128, 380, 128, 128);
put('tar', 512, 430, 256, 32); put('oil', 0, 520, 128, 128); put('grime', 128, 520, 256, 64);
for (let i = 0; i < 6; i++) put(`litter${i}`, 128 + i * 64, 596, 64, 64);
put('red', 512, 520, 128, 128); put('green', 640, 520, 128, 128); put('hatch', 768, 520, 64, 128); put('paint', 840, 520, 32, 128);
put('busonly', 0, 680, 256, 192); put('bikemark', 256, 680, 128, 192);
put('ahead', 384, 680, 96, 192); put('left', 480, 680, 96, 192); put('right', 576, 680, 96, 192);
put('hand', 672, 680, 64, 64); put('walk', 736, 680, 64, 64);
put('hoarding', 0, 890, 512, 128); put('chalk', 512, 890, 96, 128); put('screen', 608, 890, 96, 128);
put('subway', 704, 890, 192, 48); put('news', 896, 890, 96, 128);

let made = null;
// one sheet, shared by everything that draws from it
export function atlas() { return (made ||= paintSheet()); }

function paintSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d');
  const random = rng(4111);
  const fill = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(x, y, w, h); };
  const text = (words, x, y, size, colour = '#fff', width, weight = 800) => {
    g.fillStyle = colour;
    g.font = `${weight} ${size}px "Arial Narrow", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(words, x, y, width);
  };
  const disc = (x, y, r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const speckle = (x, y, w, h, n, dark, light) => {
    for (let i = 0; i < n; i++) fill(x + random() * (w - 3), y + random() * (h - 3), 1 + random() * 2, 1 + random() * 2, random() < 0.5 ? dark : light);
  };
  const at = (name, draw) => { const [x, y, w, h] = R[name]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };

  at('white', (w, h) => fill(0, 0, w, h, '#fff'));

  // iron covers: power, sewer, water, telephone
  ['ST EDSON', 'SEWER', 'D·E·P WATER', 'TELEPHONE'].forEach((word, i) => at(`cover${i}`, (w) => {
    const c = w / 2;
    disc(c, c, 63, '#2b2a27'); disc(c, c, 57, '#55524b'); disc(c, c, 52, '#3d3b36');
    g.strokeStyle = '#69655c';
    g.lineWidth = 4;
    if (i === 1) {
      for (let k = -40; k <= 40; k += 16) { g.beginPath(); g.moveTo(c + k, c - 40); g.lineTo(c + k, c + 40); g.moveTo(c - 40, c + k); g.lineTo(c + 40, c + k); g.stroke(); }
    } else {
      for (let ring = 14; ring <= 44; ring += 10) for (let a = 0; a < 6.28; a += 9 / ring) disc(c + Math.cos(a) * ring, c + Math.sin(a) * ring, 2.6, '#69655c');
    }
    fill(c - 38, c - 9, 76, 18, '#3d3b36');
    text(word, c, c, 15, '#8d877a', 72);
    disc(c, c - 46, 3, '#151412'); disc(c, c + 46, 3, '#151412');
    speckle(8, 8, 112, 112, 240, 'rgba(0,0,0,.35)', 'rgba(150,130,100,.25)');
  }));

  at('grate', (w, h) => {
    fill(0, 0, w, h, '#4a4741');
    for (let y = 10; y < h - 8; y += 14) fill(8, y, w - 16, 8, '#0b0b0a');
    fill(w / 2 - 3, 6, 6, h - 12, '#4a4741');
  });
  at('plate', (w, h) => {
    fill(0, 0, w, h, '#6d7074');
    for (let y = 0; y < h; y += 14) for (let x = 0; x < w; x += 14) {
      g.save(); g.translate(x + 7, y + 7); g.rotate(((x + y) / 14) % 2 ? 0.8 : -0.8); fill(-5, -1.5, 10, 3, '#a2a6aa'); g.restore();
    }
    g.strokeStyle = '#2c2d2f'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    fill(w / 2 - 2, 4, 4, h - 8, '#2c2d2f');
    speckle(0, 0, w, h, 300, 'rgba(60,40,20,.35)', 'rgba(255,255,255,.12)');
  });
  at('pad', (w, h) => {
    fill(0, 0, w, h, '#9e3b30');
    for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { disc(x, y + 1, 5, '#5e1f19'); disc(x, y - 1, 4.5, '#b75246'); }
    speckle(0, 0, w, h, 260, 'rgba(30,20,15,.35)', 'rgba(255,220,200,.15)');
  });
  // steps going down into the dark
  at('stairs', (w, h) => {
    for (let i = 0; i < 12; i++) {
      const y = h - (i + 1) * 16, shade = Math.max(8, 118 - i * 10);
      fill(0, y, w, 16, `rgb(${shade},${shade},${shade - 4})`);
      fill(0, y + 13, w, 3, '#c9a21c');
    }
  });

  const parking = [
    [['NO PARKING', '8:30AM-10AM', 'TUE & FRI'], '#b3171b', true],
    [['NO STANDING', 'ANYTIME', '←→'], '#b3171b', false],
    [['NO PARKING', '11:30AM-1PM', 'MON & THU'], '#b3171b', true],
    [['2 HOUR', 'METERED PARKING', '9AM-7PM'], '#0a6b32', false],
  ];
  parking.forEach(([lines, ink, broom], i) => at(`park${i}`, (w, h) => {
    fill(0, 0, w, h, '#f4f4ee');
    g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
    if (broom) {
      disc(w / 2, 28, 17, ink); disc(w / 2, 28, 13, '#f4f4ee'); text('P', w / 2, 29, 20, ink);
      g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2 - 13, 40); g.lineTo(w / 2 + 13, 16); g.stroke();
    } else text(lines[0], w / 2, 28, 18, ink, w - 14);
    text(broom ? lines[0] : lines[1], w / 2, 60, 18, ink, w - 14);
    text(broom ? lines[1] : lines[2], w / 2, 84, 17, ink, w - 14);
    text(broom ? lines[2] : '', w / 2, 108, 17, ink, w - 14);
  }));
  for (const [name, way] of [['oneway', 1], ['oneway2', -1]]) {
    at(name, (w, h) => {
      fill(0, 0, w, h, '#0c0c0d');
      g.fillStyle = '#fff';
      g.save(); g.translate(w / 2, h / 2); g.scale(way, 1);
      g.beginPath();
      for (const [i, p] of [[-86, -14], [44, -14], [44, -26], [88, 0], [44, 26], [44, 14], [-86, 14]].entries()) g[i ? 'lineTo' : 'moveTo'](...p);
      g.fill(); g.restore();
      text('ONE WAY', w / 2 - way * 14, h / 2 + 1, 21, '#0c0c0d', 110);
    });
  }
  at('busstop', (w, h) => {
    fill(0, 0, w, h, '#f4f4ee'); fill(0, 0, w, 38, '#12479c');
    text('BUS STOP', w / 2, 20, 21, '#fff', w - 10);
    text('M14A', w / 2, 62, 30, '#12479c'); text('M15', w / 2, 92, 30, '#12479c');
    text('EVERY 8 MIN', w / 2, 116, 13, '#333', w - 10);
  });
  [['STARBREW', 'WINTER ROAST', '#0b6e58', '#f4ecd8'], ['VESELA', 'PIEROGI ALL NIGHT', '#f4eedc', '#a82e24'], ['CITYDOC', 'WALK IN TODAY', '#1d5fbf', '#ffffff']]
    .forEach(([big, small, back, ink], i) => at(`ad${i}`, (w, h) => {
      fill(0, 0, w, h, '#2a2c30'); fill(6, 6, w - 12, h - 12, back);
      disc(w / 2, 66, 34, ink); disc(w / 2, 66, 26, back);
      text(big, w / 2, 124, 26, ink, w - 20); text(small, w / 2, 150, 14, ink, w - 20, 700);
    }));

  at('soil', (w, h) => {
    fill(0, 0, w, h, '#3b2d20');
    speckle(0, 0, w, h, 1400, '#241a11', '#5a4a36');
    for (let i = 0; i < 40; i++) fill(random() * w, random() * h, 5, 3, random() < 0.5 ? '#7a6420' : '#55611f');
  });
  // newer, older and dug-up asphalt, each edged with tar
  ['rgba(30,31,34,.82)', 'rgba(128,128,128,.55)', 'rgba(72,68,64,.75)'].forEach((colour, i) => at(`patch${i}`, (w, h) => {
    fill(2, 2, w - 4, h - 4, colour);
    speckle(2, 2, w - 4, h - 4, 900, 'rgba(0,0,0,.3)', 'rgba(255,255,255,.13)');
    g.strokeStyle = 'rgba(8,8,9,.85)'; g.lineWidth = 3; g.strokeRect(2.5, 2.5, w - 5, h - 5);
  }));
  at('tar', (w, h) => {
    g.strokeStyle = 'rgba(6,6,7,.85)'; g.lineCap = 'round';
    let y = h / 2;
    for (let x = 4; x < w - 4; x += 9) {
      const next = Math.max(6, Math.min(h - 6, y + (random() - 0.5) * 11));
      g.lineWidth = 2 + random() * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, next); g.stroke();
      y = next;
    }
  });
  at('oil', (w) => {
    for (let i = 0; i < 16; i++) {
      const x = w / 2 + (random() - 0.5) * 60, y = w / 2 + (random() - 0.5) * 60, r = 6 + random() * 24;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(6,5,4,.42)'); grad.addColorStop(1, 'rgba(6,5,4,0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, w);
    }
  });
  // the dirt that collects against the kerb, densest at the kerb side (top)
  at('grime', (w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(28,22,15,.62)'); grad.addColorStop(1, 'rgba(28,22,15,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) fill(random() * w, random() * random() * h, 1 + random() * 2.5, 1 + random() * 2, ['rgba(16,12,6,.8)', 'rgba(62,50,28,.65)', 'rgba(96,92,82,.45)', 'rgba(48,54,26,.6)'][i % 4]);
  });
  // litter: a cup, a wrapper, newspaper, cigarette ends, a leaf, a napkin
  at('litter0', () => { disc(20, 32, 13, '#efece4'); fill(20, 21, 30, 22, '#efece4'); fill(30, 21, 10, 22, '#0b6e58'); disc(50, 32, 9, '#d8d4ca'); });
  at('litter1', () => { g.fillStyle = '#d63a2a'; g.beginPath(); for (const [x, y] of [[8, 20], [46, 10], [58, 40], [30, 54], [12, 44]]) g.lineTo(x, y); g.fill(); fill(20, 28, 26, 8, '#f2c230'); });
  at('litter2', () => { fill(6, 12, 52, 40, '#cfcbc0'); for (let y = 18; y < 48; y += 5) fill(10, y, 40 * (0.6 + random() * 0.4), 2, '#5a574f'); });
  at('litter3', () => { for (const [x, y, a] of [[14, 20, 0.4], [34, 40, -0.9], [46, 18, 1.6]]) { g.save(); g.translate(x, y); g.rotate(a); fill(-9, -2.5, 13, 5, '#e8e4da'); fill(4, -2.5, 6, 5, '#c47a3a'); g.restore(); } });
  at('litter4', () => { g.fillStyle = '#c29a1e'; g.beginPath(); g.ellipse(32, 32, 26, 16, 0.6, 0, 7); g.fill(); g.strokeStyle = '#7a5c12'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, 18); g.lineTo(54, 46); g.stroke(); });
  at('litter5', () => { g.fillStyle = '#e9e7e0'; g.beginPath(); for (const [x, y] of [[14, 10], [52, 16], [46, 50], [10, 44]]) g.lineTo(x, y); g.fill(); fill(20, 24, 20, 3, '#bcb8ad'); });

  for (const [name, colour] of [['red', 'rgba(138,38,28,.86)'], ['green', 'rgba(34,112,68,.88)']]) {
    at(name, (w, h) => { fill(0, 0, w, h, colour); speckle(0, 0, w, h, 1100, 'rgba(20,20,22,.5)', 'rgba(255,255,255,.09)'); });
  }
  const worn = (w, h, n) => { g.globalCompositeOperation = 'destination-out'; speckle(0, 0, w, h, n, 'rgba(0,0,0,.55)', 'rgba(0,0,0,.35)'); g.globalCompositeOperation = 'source-over'; };
  const PAINT = '#dcdbd2';
  at('hatch', (w, h) => { g.strokeStyle = PAINT; g.lineWidth = 9; for (let y = -w; y < h + w; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w); g.stroke(); } fill(0, 0, 5, h, PAINT); fill(w - 5, 0, 5, h, PAINT); worn(w, h, 500); });
  at('paint', (w, h) => { fill(0, 0, w, h, PAINT); worn(w, h, 220); });
  const long = (words, x, y, width, tall, size) => { g.save(); g.translate(x, y); g.scale(1, tall); text(words, 0, 0, size, PAINT, width, 900); g.restore(); };
  // read from the near end: BUS, then ONLY beyond it
  at('busonly', (w, h) => { long('ONLY', w / 2, 46, w - 16, 1.7, 52); long('BUS', w / 2, 146, w - 16, 1.7, 52); worn(w, h, 900); });
  at('bikemark', (w, h) => {
    g.strokeStyle = PAINT; g.lineWidth = 8;
    for (const y of [146, 62]) { g.beginPath(); g.ellipse(w / 2, y, 22, 32, 0, 0, 7); g.stroke(); }
    g.beginPath(); for (const [i, p] of [[64, 146], [46, 104], [64, 62], [82, 104], [64, 146], [64, 92]].entries()) g[i ? 'lineTo' : 'moveTo'](...p); g.stroke();
    disc(64, 24, 9, PAINT); worn(w, h, 500);
  });
  const arrow = (name, turn) => at(name, (w, h) => {
    g.fillStyle = PAINT; g.strokeStyle = PAINT; g.lineWidth = 14;
    const c = w / 2;
    g.beginPath(); g.moveTo(c, h - 8); g.lineTo(c, turn ? 84 : 56); if (turn) g.lineTo(c + turn * 14, 66); g.stroke();
    g.beginPath();
    if (turn) for (const p of [[c + turn * 46, 56], [c + turn * 8, 36], [c + turn * 12, 82]]) g.lineTo(...p);
    else for (const p of [[c, 6], [c + 28, 62], [c - 28, 62]]) g.lineTo(...p);
    g.fill(); worn(w, h, 350);
  });
  arrow('ahead', 0); arrow('left', -1); arrow('right', 1);

  at('hand', (w, h) => {
    fill(0, 0, w, h, '#0b0b0b');
    g.fillStyle = '#ff7a18';
    g.fillRect(20, 28, 26, 24);
    for (const [x, y] of [[20, 14], [27, 10], [34, 11], [41, 16]]) g.fillRect(x, y, 5, 24);
    g.save(); g.translate(18, 38); g.rotate(-0.7); g.fillRect(-4, -8, 6, 18); g.restore();
  });
  at('walk', (w, h) => {
    fill(0, 0, w, h, '#0b0b0b');
    disc(34, 12, 6, '#eef4ff');
    g.strokeStyle = '#eef4ff'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(33, 22); g.lineTo(30, 38); g.lineTo(20, 56); g.moveTo(30, 38); g.lineTo(41, 46); g.lineTo(43, 57); g.moveTo(32, 25); g.lineTo(46, 33); g.moveTo(32, 25); g.lineTo(21, 34); g.stroke();
  });
  at('hoarding', (w, h) => {
    fill(0, 0, w, h, '#1f5a3c');
    for (let x = 0; x < w; x += 64) fill(x, 0, 2, h, '#143f2a');
    text('POST NO BILLS', 70, 20, 17, '#e8e8e0', 120);
    const bills = [['#f2d13a', 'LIVE TONIGHT'], ['#e0445a', 'MOVE OUT SALE'], ['#3a8ee0', 'THE PALE ONES'], ['#f4f1e8', 'YOGA $5'], ['#111111', 'OPEN MIC']];
    for (let i = 0; i < 11; i++) {
      const x = 120 + i * 36 + random() * 6, y = 22 + random() * 18, [colour, words] = bills[i % bills.length];
      fill(x, y, 34, 74, colour);
      text(words, x + 17, y + 24, 13, i % 5 === 4 ? '#fff' : '#161616', 30);
      text('THIS WEEK', x + 17, y + 56, 9, i % 5 === 4 ? '#fff' : '#161616', 30);
    }
  });
  at('chalk', (w, h) => {
    fill(0, 0, w, h, '#8a6038'); fill(7, 7, w - 14, h - 14, '#1e231f');
    text('TODAY', w / 2, 28, 22, '#f0e6b0'); text('soup + half', w / 2, 58, 16, '#e8ece8', 80, 600);
    text('$9', w / 2, 82, 24, '#f4a0a0'); text('happy hour 4-7', w / 2, 108, 13, '#a8d8f0', 80, 600);
  });
  at('screen', (w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#10336b'); grad.addColorStop(1, '#3a1760');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    text('LinkHub', w / 2, 20, 18); text('FREE Wi-Fi', w / 2, 44, 13, '#9fe8ff', 84);
    text('41°', w / 2, 80, 34); text('East Village', w / 2, 108, 13, '#d8d0f0', 84);
  });
  at('subway', (w, h) => { fill(0, 0, w, h, '#0c0c0d'); fill(0, 4, w, 3, '#fff'); text('SUBWAY', w / 2, h / 2 + 5, 30, '#fff', w - 12); });
  at('news', (w, h) => {
    fill(0, 0, w, h, '#ffffff'); fill(10, 14, w - 20, 62, '#20242a'); fill(16, 20, w - 32, 50, '#e8e4d8');
    text('THE VILLAGE', w / 2, 32, 12, '#111', 60); for (let y = 44; y < 66; y += 5) fill(22, y, 50, 2, '#666');
    text('FREE', w / 2, 100, 22, '#111');
  });

  const texture = once(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
