// Cabs: what each company paints on its cars and bolts to the roof, and the
// eyes of the ones that drive themselves. All companies are made up.
import * as THREE from 'three';
import { across, LOOK, LOWER } from './shape.js';

// words: what is on the front door, big and small; ink: its colour; band: a
// stripe along the side [from, to, colour or 'checks']; board: the advert
// carried on the roof; eyes: which set of sensors; light: their colour
export const CABS = {
  taxi: { words: ['CITY CAB', '$3.00 FLAG DROP · ALL FIVE BOROUGHS'], ink: '#111111', band: [6.05, 6.45, 'checks'], sign: true, board: ['DUNKERS’', 'hot. fast. holey.', '#d9480f', '#fff3e2'] },
  cabvan: { words: ['CITY CAB', 'SIX SEATS · RAMP AT THE SIDE DOOR'], ink: '#111111', sign: true, board: ['KEY FEAST', 'the fish came in today', '#0f5c6e', '#f4efe2'] },
  cabarc: { words: ['CITY CAB', 'ALL ELECTRIC · ZERO AT THE PIPE'], ink: '#111111', sign: true, board: ['VOLT ROCKET', 'ten thrusters. two seats.', '#0b0c0f', '#e8eaee'] },
  boro: { words: ['BORO CAB', 'UPTOWN · BROOKLYN · QUEENS · BRONX'], ink: '#0f2410', sign: true },
  checker: { words: ['CHECKER', 'SINCE 1956 · RADIO CAB'], ink: '#111111', band: [6.25, 6.95, 'checks'], sign: true },
  waylo: { words: ['waylo', 'nobody at the wheel'], ink: '#12333a', face: '600', eyes: 'dome', light: 0x3fe0d0 },
  zoomi: { words: ['zoomi', 'faces both ways'], ink: '#f2f6f4', face: '800', eyes: 'corners', light: 0x9dffd8 },
  halo: { words: ['HALO', 'sit back'], ink: '#1b1a17', face: '300', eyes: 'flush', light: 0xfff0d0 },
};

// the parts of the sheet that belong to a cab: the words are where the police have theirs
export function letter(ctx, cab, { words, police, ad, number }, plate) {
  const [x, y, w, h] = police, thin = cab.eyes;
  words(cab.words[0], [x, y, w, h * 0.7], thin ? `${cab.face} 128px "Avenir Next", "Helvetica Neue", Arial, sans-serif` : '900 100px "Arial Black", Arial, sans-serif', cab.ink, thin ? (cab.face === '300' ? '34px' : '-2px') : '2px');
  words(cab.words[1], [x, y + h * 0.7, w, h * 0.26], `${thin ? 500 : 700} 27px "Helvetica Neue", Arial, sans-serif`, cab.ink, '2px');
  const [nx, ny, nw, nh] = number, id = `${plate % 10}${'ABCDEFGHJKLMNPRSTVWY'[plate % 20]}${String(plate % 97).padStart(2, '0')}`;
  words(id, [nx, ny, nw, nh], '800 82px "Helvetica Neue", Arial, sans-serif', cab.ink, '6px');
  if (!cab.board) return;
  const [ax, ay, aw, ah] = ad, [big, small, back, ink] = cab.board;
  ctx.fillStyle = back;
  ctx.fillRect(ax, ay, aw, ah);
  words(big, [ax, ay + 6, aw, ah * 0.62], '900 72px "Arial Black", Arial, sans-serif', ink, '3px');
  words(small, [ax, ay + ah * 0.62, aw, ah * 0.32], 'italic 600 30px "Helvetica Neue", Arial, sans-serif', ink, '1px');
}

// what is lit from inside after dark: the roof light and the advert
export function lit(sheet, cab, rects) {
  if (!cab?.sign) return null;
  const c = document.createElement('canvas');
  c.width = sheet.width / 2; c.height = sheet.height / 2;
  const ctx = c.getContext('2d');
  ctx.fillRect(0, 0, c.width, c.height);
  for (const [x, y, w, h] of rects) ctx.drawImage(sheet, x, y, w, h, x / 2, y / 2, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// everything on the outside of it
export function dressCab(cab, { m, lower, out, box, both, patch, skin, uvs, upper, z, H, roofZ, far, lite, door, rearDoor, PAINT }) {
  const D = out.body.detail, g = m.glass, seg = far ? 8 : lite ? 16 : 28;
  const roof = (zz, x = 0) => { const p = upper(zz); for (let i = p.length - 1; i > 0; i--) if (p[i - 1][0] >= x) { const [ax, ay] = p[i - 1], [bx, by] = p[i]; return by + (ay - by) * (x - bx) / (ax - bx || 1); } return H; };
  const drum = (r0, r1, h, x, y, zz, look) => D.add(new THREE.CylinderGeometry(r1, r0, h, seg), look, [x, y + h / 2, zz]);
  // the place up the side that is at height y, so that a stripe runs level over the wheel arch
  const rise = (zz, y) => { let a = 4, b = 9; for (let i = 0; i < 16; i++) { const t = (a + b) / 2; if (across(lower(zz), LOWER, t)[1] < y) a = t; else b = t; } return a; };
  const light = [new THREE.Color(cab.light ?? 0xffffff), [0.2, 0, 0.5]];

  if (!far) both((side) => {
    const to = out[side > 0 ? 'door' : 'door1'], a = door[1], b = door[0], mid = (a + b) / 2, wide = Math.min(a - b - 0.14, 0.92), up = cab.band ? 4.75 : 5.1;
    patch(to.badge, mid + wide / 2, mid - wide / 2, () => up, () => up + (cab.eyes ? 1.15 : 1.3), side, PAINT, { lift: 0.007, nz: 8, nt: 5, decal: 'police' });
    // the number of its licence, low on the back door
    if (!cab.eyes && rearDoor) { const c = (rearDoor[0] + rearDoor[1]) / 2; patch(out[side > 0 ? 'door2' : 'door3'].badge, c + 0.15, c - 0.15, () => 5.15, () => 5.8, side, PAINT, { lift: 0.007, nz: 3, nt: 2, decal: 'number' }); }
    const [y0, y1] = cab.band ? [0, 1].map((k) => across(lower(mid), LOWER, cab.band[k])[1]) : [];
    if (cab.band) for (const [range, name] of [[door, side > 0 ? 'door' : 'door1'], [rearDoor, side > 0 ? 'door2' : 'door3']]) if (range) patch(out[name].badge, range[1] - 0.01, range[0] + 0.01, (f) => rise(range[1] + (range[0] - range[1]) * f, y0), (f) => rise(range[1] + (range[0] - range[1]) * f, y1), side, PAINT, { lift: 0.006, nz: 8, nt: 2, decal: 'checks' });
  });

  // a tent of two adverts along the roof, on a rack
  if (cab.board) {
    const zz = z((g.header + g.rear) / 2) - 0.2, y = roof(zz) + 0.05, long = 0.62, w = 0.17, h = 0.36, uv = far ? null : uvs('ad');
    for (const s of [-1, 1]) {
      const a = [s * w, y, zz + long], b = [s * w, y, zz - long], c = [s * 0.035, y + h, zz - long], d = [s * 0.035, y + h, zz + long], n = [s * 0.93, 0.36, 0];
      D.quad(a, b, c, d, n, far ? [new THREE.Color(cab.board[2]), [0.6, 0]] : LOOK.white);      // from afar, the colour of the advert
      if (uv) {
        const at = (p, k = 0.006) => [p[0] + n[0] * k, p[1] + n[1] * k, p[2]], shrink = (p) => [p[0], y + 0.02 + (p[1] - y) * 0.9, zz + (p[2] - zz) * 0.97];
        const q = s > 0 ? [a, b, c, d] : [b, a, d, c];
        out.body.badge.quad(...q.map((p) => at(shrink(p))), n, PAINT, uv);
      }
      box(D, 0.03, 0.05, long * 1.7, LOOK.steel, s * w * 0.8, y - 0.02, zz, 0.006);
    }
    for (const s of [-1, 1]) { const e = zz + s * long; D.quad([-w, y, e], [w, y, e], [0.035, y + h, e], [-0.035, y + h, e], [0, 0, s], LOOK.plastic); }
    D.quad([-0.035, y + h, zz - long], [0.035, y + h, zz - long], [0.035, y + h, zz + long], [-0.035, y + h, zz + long], [0, 1, 0], LOOK.plastic);
  }

  // the eyes of one that drives itself
  if (cab.eyes === 'dome') {
    const zz = roofZ + 0.12, y = roof(zz) - 0.01;
    box(D, 0.66, 0.075, 0.78, LOOK.gloss, 0, y + 0.03, zz - 0.02, 0.035);
    drum(0.25, 0.235, 0.05, 0, y + 0.065, zz, LOOK.white);
    drum(0.215, 0.215, 0.115, 0, y + 0.115, zz, LOOK.gloss);
    drum(0.232, 0.232, 0.016, 0, y + 0.112, zz, light);
    drum(0.236, 0.21, 0.035, 0, y + 0.23, zz, LOOK.white);
    drum(0.21, 0.09, 0.022, 0, y + 0.265, zz, LOOK.white);
    if (!far) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2, x = Math.sin(a) * 0.31, d = Math.cos(a) * 0.36; D.add(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 10), LOOK.lens, [x, y + 0.045, zz - 0.02 + d], [Math.PI / 2, a, 0]); }
    // one on each wing, and a flat one across the nose and the tail
    both((side) => {
      for (const [s, t] of [[0.105, 7.75], [0.925, 7.7]]) {
        const p = skin(z(s), t, 0.02, side).p;
        box(D, 0.13, 0.05, 0.12, LOOK.gloss, p[0] - side * 0.01, p[1] - 0.045, p[2], 0.02);
        drum(0.052, 0.052, 0.085, p[0] + side * 0.012, p[1] - 0.02, p[2], LOOK.gloss);
        drum(0.056, 0.048, 0.022, p[0] + side * 0.012, p[1] + 0.065, p[2], LOOK.white);
      }
      const q = [side * (upper(z(g.header + 0.05))[3][0] - 0.03), upper(z(g.header + 0.05))[3][1], z(g.header + 0.05)];
      box(D, 0.09, 0.05, 0.2, LOOK.gloss, q[0], q[1] + 0.02, q[2], 0.02);
    });
  } else if (cab.eyes === 'corners') {
    // a tower at every corner of the roof, each seeing three quarters of the way round
    for (const end of [1, -1]) both((side) => {
      const zz = z(end > 0 ? g.header + 0.015 : g.rear - 0.015), p = upper(zz)[3], x = side * (p[0] - 0.02), y = p[1];
      box(D, 0.24, 0.07, 0.3, LOOK.gloss, x - side * 0.02, y + 0.015, zz, 0.03);
      drum(0.075, 0.075, 0.1, x + side * 0.03, y + 0.05, zz + end * 0.06, LOOK.gloss);
      drum(0.08, 0.08, 0.012, x + side * 0.03, y + 0.05, zz + end * 0.06, light);
      drum(0.08, 0.066, 0.024, x + side * 0.03, y + 0.15, zz + end * 0.06, LOOK.gloss);
      if (!far) D.add(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10), LOOK.lens, [x - side * 0.04, y + 0.02, zz + end * 0.152], [Math.PI / 2, 0, 0]);
    });
    if (!far) for (const end of [1, -1]) { const zz = z(end > 0 ? g.header + 0.02 : g.rear - 0.02), y = roof(zz); box(D, 0.5, 0.055, 0.03, LOOK.gloss, 0, y + 0.012, zz, 0.01); box(D, 0.4, 0.014, 0.034, light, 0, y + 0.014, zz, 0.004); }
  } else if (cab.eyes === 'flush' && !far) {
    both((side) => { const p = skin(z(0.17), 7.4, 0.004, side).p; box(D, 0.012, 0.03, 0.07, LOOK.gloss, p[0], p[1], p[2], 0.004); });
    const zz = z(g.header - 0.02); box(D, 0.2, 0.028, 0.05, LOOK.gloss, 0, roof(zz) + 0.004, zz, 0.01);
  }
}
