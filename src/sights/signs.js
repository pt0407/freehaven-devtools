// The boards, banners and screens of one landmark: drawn together on one canvas
// and hung as one mesh. Letters straight on a wall have nothing behind them.
import * as THREE from 'three';

const FACE = '800 {}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

// how each is drawn, in a box w by h pixels
const STYLES = {
  plain(g, { text, ink = '#ffffff', back, font = FACE, line }, w, h) {
    if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); }
    if (line) { g.strokeStyle = line; g.lineWidth = h * 0.05; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); }
    const rows = text.split('\n'), high = h / rows.length;
    let size = high * (back ? 0.66 : 0.95);
    g.font = font.replace('{}', size); const wide = Math.max(...rows.map((r) => g.measureText(r).width)), most = w * (back ? 0.92 : 0.99); if (wide > most) { size *= most / wide; g.font = font.replace('{}', size); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
    rows.forEach((r, i) => g.fillText(r, w / 2, high * (i + 0.5) + size * 0.04));
  },
  // a name written downwards, one letter under the other
  down(g, { text, ink = '#fff', back, font = FACE, line }, w, h) {
    if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); }
    if (line) { g.strokeStyle = line; g.lineWidth = w * 0.06; g.strokeRect(w * 0.07, w * 0.07, w - w * 0.14, h - w * 0.14); }
    const high = (h - w * 0.3) / text.length; g.font = font.replace('{}', Math.min(high * 0.98, w * 0.82)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
    [...text].forEach((c, i) => g.fillText(c, w / 2, w * 0.15 + high * (i + 0.54)));
  },
  // a score in lights
  score(g, { text, colours = ['#8a1020', '#111'], away = 'VISITORS', ink = '#ffd34d', tally = ['24', '17', '4TH', '2:11'] }, w, h) {
    g.fillStyle = '#07080b'; g.fillRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, colours[0]); grad.addColorStop(0.5, '#101218'); grad.addColorStop(1, '#23344f'); g.fillStyle = grad; g.fillRect(w * 0.01, h * 0.04, w * 0.98, h * 0.92);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = FACE.replace('{}', h * 0.2);
    g.fillText(text, w * 0.24, h * 0.24, w * 0.4); g.fillText(away, w * 0.76, h * 0.24, w * 0.4);
    g.fillStyle = ink; g.font = `800 ${h * 0.46}px "Courier New", monospace`; g.fillText(tally[0], w * 0.24, h * 0.64); g.fillText(tally[1], w * 0.76, h * 0.64);
    g.fillStyle = '#fff'; g.font = FACE.replace('{}', h * 0.15); g.fillText(tally[2], w * 0.5, h * 0.42); g.fillText(tally[3], w * 0.5, h * 0.66);
  },
  clock(g, _, w, h) {
    const r = Math.min(w, h) / 2; g.translate(w / 2, h / 2); g.fillStyle = '#f2eedd'; g.beginPath(); g.arc(0, 0, r * 0.98, 0, 7); g.fill(); g.strokeStyle = '#1d1c1a'; g.lineWidth = r * 0.07; g.stroke(); g.fillStyle = '#1d1c1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${r * 0.26}px Georgia, serif`;
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => g.fillText(t, Math.sin(i * Math.PI / 6) * r * 0.76, -Math.cos(i * Math.PI / 6) * r * 0.76));
    for (const [a, l, t] of [[5.3, 0.45, 0.09], [1.05, 0.68, 0.06]]) { g.save(); g.rotate(a); g.fillRect(-r * t / 2, -r * l, r * t, r * l * 1.12); g.restore(); } g.setTransform(1, 0, 0, 1, 0, 0);
  },
};

export function hang(texts, night) {
  if (!texts.length) return null;
  const SIDE = 2048, list = texts.map((t) => ({ ...t })), sum = list.reduce((s, t) => s + (t.w + 0.5) * (t.h + 0.5), 0);
  // as sharp as there is room for, and the same words drawn once
  let scale = Math.min(96, Math.sqrt(SIDE * SIDE * 0.62 / sum)), places = null, high = 0;
  const key = (t) => JSON.stringify([t.text, t.w, t.h, t.style, t.ink, t.back, t.font, t.line]);
  for (let go = 0; go < 14 && !places; go++, scale *= 0.88) {
    const seen = new Map(); let x = 2, y = 2, row = 0, ok = true;
    for (const t of [...list].sort((a, b) => b.h - a.h)) {
      const k = key(t); if (seen.has(k)) continue;
      const least = t.h * scale < 26 ? 26 / (t.h * scale) : 1, w = Math.min(SIDE - 4, Math.ceil(t.w * scale * least)), h = Math.ceil(t.h * scale * least);
      if (x + w + 2 > SIDE) { x = 2; y += row + 3; row = 0; }
      if (y + h + 2 > SIDE) { ok = false; break; }
      seen.set(k, [x, y, w, h, t]); x += w + 3; row = Math.max(row, h); high = y + row;
    }
    if (ok) places = seen;
  }
  if (!places) return null;
  const c = document.createElement('canvas'); c.width = SIDE; c.height = high > 1020 ? 2048 : high > 508 ? 1024 : 512;
  const g = c.getContext('2d');
  for (const [x, y, w, h, t] of places.values()) { const own = document.createElement('canvas'); own.width = w; own.height = h; STYLES[t.style || 'plain'](own.getContext('2d'), t, w, h); g.drawImage(own, x, y); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const pos = [], nor = [], uv = [], lit = [], index = [];
  for (const t of list) {
    const [x, y, w, h] = places.get(key(t)), lean = t.lean || 0, cl = Math.cos(lean), sl = Math.sin(lean), parts = t.round ? Math.max(2, Math.ceil(t.w / Math.abs(t.round) / 0.12)) : 1;
    // `round`: the radius of the drum it is on, less than nothing on the inside of one
    for (let n = 0; n <= parts; n++) for (const b of [0, 1]) {
      const a = n / parts, q = (a - 0.5) * t.w, up = b * t.h, yaw = t.round ? t.yaw + q / t.round : t.yaw, co = Math.cos(yaw), s = Math.sin(yaw), R = t.round || 0;
      pos.push(t.u + (R ? (s - Math.sin(t.yaw)) * R : q * co) + up * sl * s, t.y + up * cl, t.v + (R ? (co - Math.cos(t.yaw)) * R : -q * s) + up * sl * co);
      nor.push(s * cl, -sl, co * cl); uv.push((x + a * w) / SIDE, 1 - (y + (1 - b) * h) / c.height); lit.push(t.lit ?? 0.9, t.day ?? 0);
      const i = pos.length / 3 - 1; if (n && b) index.push(i - 3, i - 1, i, i - 3, i, i - 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 2)); geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, signMaterial(map, night)); mesh.receiveShadow = true;
  return mesh;
}

export function signMaterial(map, night) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lit;\nvarying vec2 vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;\nvarying vec2 vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vLit.y + vLit.x * night);');
  };
  m.customProgramCacheKey = () => 'sight-signs';
  return m;
}
