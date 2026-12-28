// Wheels, the makers' badges and plates, and the soft shadow under a car.
import * as THREE from 'three';
import { letter, lit } from './cabs.js';
import { once } from '../pace.js';
import { LOOK, Soup } from './shape.js';

const GILT = [new THREE.Color(0xa08350), [0.3, 0.75, 0]];

const TAU = Math.PI * 2;

// a profile of [x, radius] spun round the x axis
export function lathe(soup, profile, segments, finish) {
  const [colour, surf] = finish;
  const normals = profile.map((p, i) => {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  });
  const at = (i, k) => {
    const angle = k / segments * TAU, c = Math.cos(angle), s = Math.sin(angle);
    return [[profile[i][0], profile[i][1] * c, profile[i][1] * s], [normals[i][0], normals[i][1] * c, normals[i][1] * s]];
  };
  for (let i = 0; i < profile.length - 1; i++) {
    for (let k = 0; k < segments; k++) {
      const [a, na] = at(i, k), [b, nb] = at(i + 1, k), [c, nc] = at(i + 1, k + 1), [d, nd] = at(i, k + 1);
      soup.tri(a, b, c, na, nb, nc, colour, surf);
      soup.tri(a, c, d, na, nc, nd, colour, surf);
    }
  }
}

// one spoke: a bevelled bar, deep at the hub and flush at the lip
function spoke(soup, angle, r0, r1, w0, w1, x0, x1, finish, twist = 0) {
  const at = (x, r, side, a = angle) => [x, Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side];
  const c = Math.cos(angle), s = Math.sin(angle);
  const end = angle + twist;
  // cross-section: a flat face, two chamfers, two walls
  const ring = (x, r, w, a) => [at(x - 0.04, r, -w / 2, a), at(x - 0.01, r, -w / 2, a), at(x, r, -w * 0.24, a), at(x, r, w * 0.24, a), at(x - 0.01, r, w / 2, a), at(x - 0.04, r, w / 2, a)];
  const steps = 3;
  let last = null;
  for (let k = 0; k <= steps; k++) {
    const f = k / steps;
    const next = ring(x0 + (x1 - x0) * Math.sin(f * Math.PI / 2), r0 + (r1 - r0) * f, w0 + (w1 - w0) * f, angle + (end - angle) * f);
    if (last) {
      const normals = [[0, s, -c], [0.7, s * 0.7, -c * 0.7], [1, 0, 0], [0.7, -s * 0.7, c * 0.7], [0, -s, c]];
      for (let j = 0; j < 5; j++) soup.quad(last[j], next[j], next[j + 1], last[j + 1], normals[j], finish);
    }
    last = next;
  }
}

// how much of the wheel is metal: low tyres on fast cars, tall ones on trucks
const RIM_SHARE = { star: 0.73, twin: 0.75, multi: 0.72, muscle: 0.68, aero: 0.73, steel: 0.63, ten: 0.74, mesh: 0.75, five: 0.72, blade: 0.77, truck: 0.62, cap: 0.6, disc: 0.79, plate: 0.8 };
export const rimRadius = (r, style) => r * RIM_SHARE[style];

// a wheel with its axle along x and its outer face toward +x
export function wheel(r, w, style, far = false, lite = false, white = false) {
  const soup = new Soup();
  const seg = far ? 10 : lite ? 22 : 40;
  const fine = lite ? 12 : 24;
  const h = w / 2;
  const R = rimRadius(r, style);
  const wall = (R + r) / 2;
  const tyre = far
    ? [[-h, R], [-h, r * 0.92], [-h * 0.7, r], [h * 0.7, r], [h, r * 0.92], [h, R]]
    : [[-h * 0.96, R], [-h * 1.04, wall], [-h, r * 0.93], [-h * 0.86, r * 0.986], [-h * 0.6, r], [-h * 0.34, r], [-h * 0.3, r * 0.966],
      [-h * 0.22, r * 0.966], [-h * 0.18, r], [-h * 0.03, r], [0, r * 0.97], [h * 0.03, r], [h * 0.18, r], [h * 0.22, r * 0.966], [h * 0.3, r * 0.966],
      [h * 0.34, r], [h * 0.6, r], [h * 0.86, r * 0.986], [h, r * 0.93], [h * 1.035, wall + (r - R) * 0.14], [h * 1.075, wall + (r - R) * 0.08],
      [h * 1.035, wall], [h * 0.99, R + 0.008], [h * 0.94, R]];
  lathe(soup, tyre, seg, LOOK.rubber);
  if (white) lathe(soup, far ? [[h + 0.004, r * 0.9], [h + 0.004, R]] : [[h * 1.0 + 0.004, r * 0.93], [h * 1.075 + 0.003, wall + (r - R) * 0.08], [h * 1.035 + 0.003, wall - (r - R) * 0.12]], seg, LOOK.white);
  if (far) {
    // a dish, and the spokes flat across it
    const solid = style === 'steel' || style === 'cap' || style === 'aero' || style === 'disc' || style === 'plate';
    lathe(soup, [[h - 0.02, R * 0.96], [h - 0.005, R * 0.45], [h, 0]], seg, style === 'steel' ? LOOK.rimSteel : style === 'disc' ? LOOK.rimDark : style === 'plate' ? GILT : solid ? LOOK.rim : LOOK.well);
    if (!solid) for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU, c = Math.cos(a), s = Math.sin(a), at = (d, w) => [h + 0.006, c * d - s * w, s * d + c * w];
      soup.quad(at(0, -R * 0.13), at(R * 0.95, -R * 0.15), at(R * 0.95, R * 0.15), at(0, R * 0.13), [1, 0, 0], style === 'muscle' || style === 'blade' || style === 'truck' ? LOOK.rimDark : LOOK.rim);
    }
    return soup;
  }
  if (style === 'plate') {                                  // one plain dish the colour of the car
    lathe(soup, [[h - 0.03, R], [-h, R]], seg, LOOK.darkAlloy);
    lathe(soup, [[h - 0.03, R * 1.0], [h + 0.006, R * 0.97], [h + 0.004, R * 0.7], [h - 0.008, R * 0.4], [h + 0.004, R * 0.2], [h + 0.006, 0]], seg, GILT);
    lathe(soup, [[h - 0.002, R * 0.445], [h - 0.002, R * 0.425]], seg, LOOK.groove);
    for (let k = 0; k < 3; k++) spoke(soup, k / 3 * TAU + 0.4, R * 0.5, R * 0.9, R * 0.012, R * 0.02, h + 0.006, h + 0.008, LOOK.groove);
    return soup;
  }
  const rim = style === 'muscle' || style === 'blade' || style === 'truck' || style === 'disc' ? LOOK.rimDark : style === 'steel' ? LOOK.rimSteel : LOOK.rim;
  lathe(soup, [[h - 0.03, R], [-h, R]], seg, LOOK.darkAlloy);                                  // the barrel, seen from inside
  if (style === 'disc') lathe(soup, [[h - 0.035, R], [h + 0.003, R * 1.004], [h + 0.003, R * 0.986], [h - 0.026, R * 0.98]], seg, rim);
  else lathe(soup, [[h - 0.035, R], [h + 0.004, R * 1.005], [h + 0.008, R * 0.955], [h - 0.006, R * 0.94], [h - 0.035, R * 0.9]], seg, style === 'muscle' ? LOOK.chrome : rim);
  // a drilled brake disc and its hat behind the spokes
  lathe(soup, [[h - 0.105, R * 0.84], [h - 0.105, R * 0.4], [h - 0.085, R * 0.36], [h - 0.085, 0]], seg, LOOK.steel);
  const holes = lite ? 0 : 18;
  for (let k = 0; k < holes; k++) {
    const a = k / 18 * TAU, d = R * (k % 2 ? 0.7 : 0.55);
    soup.add(new THREE.CircleGeometry(R * 0.028, 8), LOOK.well, [h - 0.103, Math.cos(a) * d, Math.sin(a) * d], [0, Math.PI / 2, 0]);
  }
  const r0 = R * 0.2, r1 = R * 0.925, x0 = h - 0.07, x1 = h - 0.008;
  const spokes = (n, w0, w1, offset = 0, twist = 0, inner = x0) => {
    for (let k = 0; k < n; k++) spoke(soup, k / n * TAU + offset, r0, r1, R * w0, R * w1, inner, x1, rim, twist);
  };
  if (style === 'star') { spokes(5, 0.3, 0.17); spokes(5, 0.05, 0.05, TAU / 10, 0, x0 - 0.02); }
  if (style === 'twin') { spokes(5, 0.11, 0.085, -0.14, -0.07); spokes(5, 0.11, 0.085, 0.14, 0.07); }
  if (style === 'multi') spokes(15, 0.085, 0.085, 0, 0.16);
  if (style === 'muscle') spokes(5, 0.3, 0.42, 0, 0, x0 - 0.02);
  if (style === 'ten') spokes(10, 0.1, 0.075);
  if (style === 'mesh') { spokes(10, 0.055, 0.05, 0, 0.17); spokes(10, 0.055, 0.05, 0, -0.17); }
  if (style === 'five') spokes(5, 0.2, 0.3, 0, 0, x0 - 0.01);
  if (style === 'blade') { spokes(5, 0.34, 0.1, 0, 0.13); spokes(5, 0.06, 0.12, TAU / 10, -0.08, x0 - 0.015); }
  if (style === 'truck') { spokes(6, 0.26, 0.34, 0, 0, x0 - 0.01); }
  if (style === 'cap') {
    // a full chrome cover with a ring of fins round a coloured middle
    lathe(soup, [[h - 0.02, R * 0.94], [h + 0.004, R * 0.84], [h - 0.004, R * 0.62], [h + 0.012, R * 0.5], [h + 0.02, R * 0.3], [h + 0.02, 0]], seg, LOOK.chrome);
    for (let k = 0; k < (lite ? 16 : 28); k++) spoke(soup, k / (lite ? 16 : 28) * TAU, R * 0.63, R * 0.83, R * 0.03, R * 0.04, h + 0.006, h + 0.008, LOOK.alloy);
    lathe(soup, [[h + 0.022, R * 0.26], [h + 0.03, 0]], fine, [new THREE.Color(0x8d0f16), [0.2, 0.3]]);
  }
  if (style === 'aero') {
    lathe(soup, [[h - 0.03, R * 0.93], [h - 0.004, R * 0.5], [h + 0.002, 0]], seg, LOOK.darkAlloy);
    for (let k = 0; k < 7; k++) spoke(soup, k / 7 * TAU, R * 0.28, R * 0.9, R * 0.1, R * 0.34, h + 0.008, h - 0.012, rim, 0.3);
  }
  if (style === 'disc') {
    // a flat cover with a deep eye in the middle, and a ring of brass ticks round its edge
    lathe(soup, [[h - 0.03, R * 0.915], [h - 0.006, R * 0.9], [h - 0.002, R * 0.86], [h + 0.003, R * 0.3], [h - 0.004, R * 0.255], [h - 0.05, R * 0.13], [h - 0.05, 0]], seg, [new THREE.Color(0x1b1c1f), [0.52, 0.45, 5]]);
    lathe(soup, [[h - 0.024, R * 0.985], [h - 0.024, R * 0.915]], seg, LOOK.groove);
    for (let k = 0; k < 12; k++) spoke(soup, (k + 0.5) / 12 * TAU, R * 0.918, R * 0.962, R * 0.04, R * 0.04, h - 0.006, h + 0.001, LOOK.brass);
    for (let k = 0; k < 12; k++) for (const e of [-1, 1]) spoke(soup, (k + 0.5) / 12 * TAU + e * 0.075, R * 0.942, R * 0.96, R * 0.07, R * 0.07, h - 0.008, h - 0.002, LOOK.brass);
    return soup;
  }
  if (style === 'steel') {
    lathe(soup, [[h - 0.03, R * 0.93], [h - 0.004, R * 0.7], [h - 0.028, R * 0.42], [h - 0.006, R * 0.3]], seg, rim);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU;
      soup.add(new THREE.CircleGeometry(R * 0.11, 12), LOOK.well, [h - 0.012, Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56], [0, Math.PI / 2, 0]);
    }
  }
  // hub, cap, nuts and the valve
  lathe(soup, [[h - 0.075, R * 0.27], [h - 0.02, R * 0.22], [h - 0.004, R * 0.19], [h - 0.004, R * 0.12]], fine, rim);
  lathe(soup, [[h - 0.006, R * 0.12], [h + 0.012, R * 0.11], [h + 0.016, R * 0.085]], fine, LOOK.chrome);
  lathe(soup, [[h + 0.016, R * 0.085], [h + 0.02, 0]], fine, LOOK.gloss);
  for (let k = 0; k < 5; k++) {
    const a = (k + 0.5) / 5 * TAU;
    soup.add(new THREE.CylinderGeometry(R * 0.028, R * 0.032, 0.022, 6), LOOK.steel, [h - 0.004, Math.cos(a) * R * 0.165, Math.sin(a) * R * 0.165], [0, 0, Math.PI / 2]);
  }
  soup.add(new THREE.CylinderGeometry(0.006, 0.006, 0.035, 6), LOOK.plastic, [h - 0.006, -R * 0.86, 0], [0, 0, Math.PI / 2]);
  return soup;
}

// ---- badges, names, plates: one picture per model ----

const SHEET = [1024, 512];
export const DECAL = {
  logo: [0, 0, 256, 256], name: [256, 0, 512, 128], maker: [256, 128, 512, 128], plate: [768, 0, 256, 128],
  police: [0, 256, 512, 160], taxi: [512, 256, 256, 128], checks: [768, 256, 256, 64], ad: [512, 384, 512, 128], number: [0, 416, 256, 96],
};
// corners of a part of the sheet: bottom left, bottom right, top right, top left
export function uvs(name) {
  const [x, y, w, h] = DECAL[name];
  const u0 = x / SHEET[0], u1 = (x + w) / SHEET[0], v0 = 1 - (y + h) / SHEET[1], v1 = 1 - y / SHEET[1];
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}

function logo(ctx, shape) {
  ctx.save();
  ctx.translate(128, 128);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#e4e7ec';
  ctx.fillStyle = '#e4e7ec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const path = (points, close = true) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  };
  if (shape === 'shield') {
    path([[-88, -100], [88, -100], [88, 10], [0, 112], [-88, 10]]);
    ctx.fillStyle = '#a5101c';
    ctx.fill();
    ctx.strokeStyle = '#e8bf3a';
    ctx.stroke();
    ctx.fillStyle = '#f3d266';
    ctx.font = 'italic 700 132px Georgia, serif';
    ctx.fillText('V', 0, -8);
  } else if (shape === 'peak') {
    ctx.beginPath();
    ctx.arc(0, 0, 104, 0, TAU);
    ctx.fillStyle = '#12233f';
    ctx.fill();
    ctx.stroke();
    path([[-78, 46], [-18, -54], [12, -6], [34, -34], [78, 46]]);
    ctx.fillStyle = '#e4e7ec';
    ctx.fill();
  } else if (shape === 'road') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 112, 82, 0, 0, TAU);
    ctx.stroke();
    path([[-58, 62], [-12, -74]], false);
    ctx.stroke();
    path([[58, 62], [12, -74]], false);
    ctx.stroke();
    path([[0, 40], [0, -30]], false);
    ctx.setLineDash([18, 16]);
    ctx.stroke();
  } else if (shape === 'hex') {
    path([[0, -112], [96, -56], [96, 56], [0, 112], [-96, 56], [-96, -56]]);
    ctx.fillStyle = '#15171b';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e4e7ec';
    ctx.font = '900 130px "Arial Black", Impact, sans-serif';
    ctx.fillText('B', 0, 6);
  } else if (shape === 'star') {
    ctx.beginPath(); ctx.arc(0, 0, 104, 0, TAU); ctx.fillStyle = '#7d0f17'; ctx.fill(); ctx.stroke();
    path(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU - TAU / 4, q = i % 2 ? 26 : 84; return [Math.cos(a) * q, Math.sin(a) * q]; }));
    ctx.fillStyle = '#e4e7ec'; ctx.fill();
  } else if (shape === 'laurel') {
    ctx.beginPath(); ctx.arc(0, 0, 104, 0, TAU); ctx.fillStyle = '#6d1420'; ctx.fill(); ctx.stroke();
    ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 82, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#e4e7ec'; ctx.font = '700 120px Georgia, serif'; ctx.fillText('M', 0, 6);
  } else if (shape === 'wings') {
    for (const k of [1, -1]) for (let i = 0; i < 4; i++) { path([[k * 34, -34 + i * 18], [k * (120 - i * 18), -46 + i * 20], [k * (112 - i * 18), -32 + i * 20], [k * 34, -20 + i * 18]]); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.fillStyle = '#14202c'; ctx.fill(); ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#e4e7ec'; ctx.font = '700 60px Georgia, serif'; ctx.fillText('A', 0, 2);
  } else if (shape === 'bolt') {
    ctx.beginPath(); ctx.arc(0, 0, 96, 0, TAU); ctx.fillStyle = '#10151c'; ctx.fill(); ctx.stroke();
    path([[-26, 60], [-26, -60], [26, 60], [26, -60]], false); ctx.lineWidth = 20; ctx.stroke();
  } else {
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 90, -0.2, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(46, -78, 18, 0, TAU);
    ctx.fillStyle = '#ffb02e';
    ctx.fill();
  }
  ctx.restore();
}

let plates = 0;
export function decals(model, brand, livery = null, cab = null) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = SHEET;
  const ctx = canvas.getContext('2d');
  logo(ctx, brand.badge);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = (text, [x, y, w, h], font, fill, spacing = '0px') => {
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.letterSpacing = spacing;
    // a dark edge keeps silver letters readable on white paint
    if (fill === '#dfe3e8') {
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#2a2d33';
      ctx.strokeText(text, x + w / 2, y + h / 2, w - 16);
    }
    ctx.fillText(text, x + w / 2, y + h / 2, w - 16);
    ctx.letterSpacing = '0px';
  };
  words(model.name, DECAL.name, '600 66px "Helvetica Neue", Arial, sans-serif', '#dfe3e8', '14px');
  words(brand.name, DECAL.maker, '700 74px "Helvetica Neue", Arial, sans-serif', '#dfe3e8', '18px');
  const [px, py, pw, ph] = DECAL.plate;
  ctx.fillStyle = '#f4f1e4';
  ctx.fillRect(px + 4, py + 8, pw - 8, ph - 16);
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(px + 4, py + 8, pw - 8, 22);
  words('FREEHAVEN', [px, py + 8, pw, 22], '700 18px Arial', '#ffffff', '4px');
  const n = 1000 + (plates++ * 2713) % 9000;
  words(`FHV ${n}`, [px, py + 34, pw, ph - 46], '700 52px "Arial Narrow", Arial, sans-serif', '#14213d', '2px');
  const [qx, qy, qw, qh] = DECAL.police;
  const [big, small, ink] = { ambulance: ['AMBULANCE', 'FREEHAVEN EMERGENCY MEDICAL SERVICE', '#b3111a'], icecream: ["SWIRLY'S", 'SOFT ICE CREAM · SHAKES · SUNDAES', '#c2386b'] }[livery] || ['POLICE', 'FREEHAVEN PD', '#10151f'];
  if (cab) letter(ctx, cab, { words, ...DECAL }, n);
  else words(big, [qx, qy, qw, qh * 0.68], livery === 'icecream' ? 'italic 900 96px "Marker Felt", "Comic Sans MS", cursive' : '900 104px "Arial Black", Arial, sans-serif', ink, '6px');
  if (!cab) words(small, [qx, qy + qh * 0.66, qw, qh * 0.3], '700 34px Arial', ink, livery ? '2px' : '8px');
  const [tx, ty, tw, th] = DECAL.taxi;
  ctx.fillStyle = '#ffd21f';
  ctx.fillRect(tx, ty, tw, th);
  words('TAXI', DECAL.taxi, '900 84px "Arial Black", Arial, sans-serif', '#111111', '8px');
  const [cx, cy, cw, ch] = DECAL.checks;
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111111' : '#f5f5f0';
      ctx.fillRect(cx + i * cw / 16, cy + j * ch / 2, cw / 16, ch / 2);
    }
  }
  const texture = once(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.userData.lit = lit(canvas, cab, cab?.board ? [DECAL.taxi, DECAL.ad] : [DECAL.taxi]);
  return texture;
}

// the dark patch where the car keeps the sky off the road
export function shadow(L, W, zF, zR, track) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const sx = 128 / (W + 0.9), sz = 256 / (L + 0.9);
  const soft = (draw, blur, alpha) => {
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 1000;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    draw(-1000);
    ctx.fill();
  };
  soft((o) => ctx.roundRect(o + 64 - W * sx * 0.47, 128 - L * sz * 0.48, W * sx * 0.94, L * sz * 0.96, 18), 20, 0.62);
  for (const x of [-track / 2, track / 2]) {
    for (const z of [zF, zR]) soft((o) => ctx.ellipse(o + 64 + x * sx, 128 - z * sz, 0.2 * sx, 0.4 * sz, 0, 0, TAU), 9, 0.75);
  }
  const texture = once(new THREE.CanvasTexture(canvas));
  const geometry = new THREE.PlaneGeometry(W + 0.9, L + 0.9).rotateX(-Math.PI / 2);
  return { texture, geometry };
}
