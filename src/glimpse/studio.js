// Where the rooms behind the windows have their pictures taken. A room is built
// from made models, lit by its lamps one at a time with true shadows, and by the
// light that comes back off its floor, walls and ceiling, a few hundred lights in
// all, added up. The eye stands as far in front of the glass as the room is deep,
// so the back wall fills half the picture; beside the picture goes how deep each
// point lies. The game's half of this is index.js.
//   window.studio.bake('grocery') or .all()
import * as THREE from 'three';
import { Shelf } from '../forge/shelf.js';
import { hardMaterial, leafMaterial, leafShadow } from '../forge/skins.js';
import { make } from '../forge/make.js';
import { tint } from '../forge/kinds/parts.js';
import { ROOMS, Room, NAMES } from './rooms.js';

export const WIDE = 512, HIGH = 320;
const BIG = 2;                    // drawn larger, then brought down

// a lamp's light falls away with distance, but not without end close to
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('1.0 / max( pow( lightDistance, decayExponent ), 0.01 )', '1.0 / ( pow( lightDistance, decayExponent ) + 0.35 )');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const shelf = new Shelf(new THREE.Scene(), { value: 0 }, { most: 20 });
await shelf.ready;
const glow = { value: -0.024 };   // so that what shines adds nothing of its own while the lamps are counted
const hard = hardMaterial(shelf.set, glow), leaf = leafMaterial(shelf.set), shade = leafShadow(shelf.set);
hard.side = THREE.DoubleSide; hard.shadowSide = THREE.DoubleSide;
// what stands clear of the walls is drawn with materials of its own: with those
// off, its shadow still falls but what is behind it shows. That is the second picture.
const hard2 = hardMaterial(shelf.set, glow), leaf2 = leafMaterial(shelf.set); hard2.side = hard2.shadowSide = THREE.DoubleSide;
const clear = (on) => { for (const m of [hard2, leaf2]) m.colorWrite = m.depthWrite = !on; };

const W = WIDE * BIG, H = HIGH * BIG;
const shot = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const depth = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
depth.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType);
const sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), sum2 = sum.clone();
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), page = new THREE.Scene().add(sheet);
const pass = (fragmentShader, uniforms, more) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 at;\n${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, ...more });
const add = pass('uniform sampler2D map; uniform float k; void main() { vec3 c = texture2D(map, at).rgb; gl_FragColor = vec4(min(c, vec3(60.0)) * k, 1.0); }', { map: { value: shot.texture }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
const draw = (material, target) => { sheet.material = material; const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(target); renderer.render(page, flat); renderer.autoClear = auto; };

const lamp = new THREE.SpotLight(0xffffff, 1, 0, 1.35, 1, 2); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.002; lamp.shadow.normalBias = 0.02; lamp.shadow.camera.near = 0.03;

// what is solid right through, so that a sight line in at its side meets it
const BULKY = /sofa|counter|gondola|endcap|fridge|washer|dryer|boxes|crates|drums|bed$|armchair|reception|delicase|bar$|backbar|booth|cooler|shelf|bookcase|stove|kitchen|dresser|nightstand|wardrobe|sideboard|filing|serverrack|jukebox|vending|safe|cashmachine|gemcase|pallets|producebin|breadrack|desk|tvstand|copier|piano|ottoman|showcase|pizzaoven|grillline|flowerstall|barberchair|barberstation|teddy|greentub|sculpture|infodesk/;
const mark = [0, 1].map((v) => new THREE.MeshBasicMaterial({ color: v ? 0xffffff : 0, side: THREE.DoubleSide }));

async function build(room) {
  const g = new THREE.Group(), shell = make({ make: (f, r) => { for (const d of room.made) d(f, r); }, grime: 0.05 }, `room ${room.name}`, room.seed);
  const set = (m, level, t, free = false) => { for (const part of ['solid', 'leaf']) { const pack = m.out[level][part]; if (!pack) continue; const o = new THREE.Mesh(Shelf.geometry(pack), part === 'solid' ? free ? hard2 : hard : free ? leaf2 : leaf); if (part === 'leaf') o.customDepthMaterial = shade; o.userData.bulky = part === 'solid' && BULKY.test(t.kind || ''); o.castShadow = o.receiveShadow = true; o.position.set(t.x, t.y, t.z); o.rotation.y = t.yaw; o.scale.set(t.k * t.wide, t.k, t.k); g.add(o); } };
  set(shell, 0, { x: 0, y: 0, z: 0, yaw: 0, k: 1, wide: 1 });
  const got = await Promise.all(room.things.map((t) => shelf.fetch(t.kind, t.seed, t.words)));
  got.forEach((m, i) => {
    const t = room.things[i]; if (!m) return console.warn('no', t.kind);
    const b = m.out[0].solid ? Shelf.geometry(m.out[0].solid) : Shelf.geometry(m.out[0].leaf); b.computeBoundingBox(); const { min, max } = b.boundingBox, c = Math.abs(Math.cos(t.yaw)), s = Math.abs(Math.sin(t.yaw)), hx = (Math.max(max.x, -min.x) * c + Math.max(max.z, -min.z) * s) * t.k, hz = (Math.max(max.x, -min.x) * s + Math.max(max.z, -min.z) * c) * t.k; b.dispose();
    const wall = Math.min(t.x - hx, room.W - t.x - hx, room.D + t.z - hz); set(m, 0, t, wall > 0.22 || /palm|plant|greentub|chair|stool|sculpture|floorlamp|mannequin|cafetable|suitcases|bagcarts/.test(t.kind));
  });
  return g;
}

export async function bake(name, { seed = 1, fine = 1 } = {}) {
  const room = new Room(name, ROOMS[name], seed), { W: rw, H: rh, D: rd } = room, scene = new THREE.Scene(), g = await build(room);
  scene.add(g, lamp, lamp.target);
  // the eye: the glass is exactly its picture
  const eye = new THREE.PerspectiveCamera(); eye.position.set(rw / 2, rh / 2, rd); const near = rd + 0.012;
  eye.projectionMatrix.makePerspective(-rw / 2 * near / rd, rw / 2 * near / rd, rh / 2 * near / rd, -rh / 2 * near / rd, near, rd * 2 + 1); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld();
  const r = room.r, gauss = () => (r() + r() + r() - 1.5) * 1.3;
  for (const t of [sum, sum2]) { renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); }
  const both = () => { for (const to of [sum, sum2]) { clear(to === sum2); renderer.shadowMap.autoUpdate = to === sum; renderer.setRenderTarget(shot); renderer.setClearColor(0, 1); renderer.render(scene, eye); add.uniforms.map.value = shot.texture; draw(add, to); } clear(false); renderer.shadowMap.autoUpdate = true; };
  const flash = (x, y, z, tx, ty, tz, colour, power, wide) => {
    lamp.position.set(x, y, z); lamp.target.position.set(tx, ty, tz); lamp.color.setRGB(...colour, THREE.LinearSRGBColorSpace); lamp.intensity = power; lamp.angle = wide; lamp.shadow.camera.far = 16; both();
  };
  scene.environment = null; glow.value = -0.024;
  const lamps = room.lamps, each = Math.max(1, Math.round(56 * fine / lamps.length)); let all = 0;
  for (const l of lamps) for (let i = 0; i < each; i++) {
    const x = l.x + gauss() * l.size, z = Math.min(-0.03, l.z + gauss() * l.size), y = Math.min(rh - 0.02, l.y), n = l.power * 9 / each; all += l.power;
    flash(x, y, z, x + (r() - 0.5) * 0.4, y - 1, z + (r() - 0.5) * 0.4, l.colour, n, 1.4);
    if (l.up && i % 3 === 0) flash(x, Math.min(rh - 0.35, y + 0.12), z, x + 0.01, y + 1.2, z, l.colour, n * 3 * l.up * 0.5, 1.35);
  }
  // light off the floor, walls and ceiling: as much as the lamps give each spot of them
  const floor = tint(room.floor || '#8a7a66'), wall = tint(room.wall || '#d8d2c4'), bounces = Math.round(150 * fine), area = [rw * rd, rw * rd, rd * rh, rd * rh, rw * rh], sumArea = area.reduce((a, b) => a + b, 0);
  for (let i = 0; i < bounces; i++) {
    let t = (i + r()) / bounces * sumArea, k = 0; while (k < 4 && t > area[k]) t -= area[k++];
    const u = r(), v = r(), e = 0.04, [p, n, c] = [[[u * rw, 0.5, -v * rd], [0, 1, 0], floor], [[u * rw, rh - e, -v * rd], [0, -1, 0], [0.75, 0.73, 0.68]], [[e, 0.1 + v * (rh - 0.2), -u * rd], [1, 0, 0], wall], [[rw - e, 0.1 + v * (rh - 0.2), -u * rd], [-1, 0, 0], wall], [[u * rw, 0.1 + v * (rh - 0.2), -rd + e], [0, 0, 1], wall]][k];
    const got = [0, 0, 0]; for (const l of lamps) { const d = [l.x - p[0], l.y - p[1], l.z - p[2]], q = Math.hypot(...d) || 1, face = Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / q), down = Math.max(l.up * 0.6, d[1] / q); for (let j = 0; j < 3; j++) got[j] += l.colour[j] * l.power * 9 * face * down / (q * q + 0.35); }
    const power = sumArea / bounces / Math.PI * 1.7, away = got.map((q, j) => (q + 0.12 * all / lamps.length) * c[j]);
    flash(...p, p[0] + n[0], p[1] + n[1], p[2] + n[2], away, power, 1.45);
  }
  // a little of the street's own light, in at the glass
  const day = Math.round(26 * fine); for (let i = 0; i < day; i++) { const x = rw * (0.05 + 0.9 * r()), y = rh * (0.15 + 0.75 * r()); flash(x, y, -0.02, x + (r() - 0.5), y - 0.25, -1, [0.86, 0.93, 1], room.fill * all * 1.1 * rw / 5.2 / day, 1.45); }
  // what shines, and what shiny things show: the room itself, seen from its middle
  lamp.intensity = 0; lamp.castShadow = false; glow.value = 0.5;
  const cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), six = new THREE.CubeCamera(0.05, 40, cube), pm = new THREE.PMREMGenerator(renderer); six.position.set(rw / 2, rh * 0.5, -rd * 0.45);
  const soft = new THREE.HemisphereLight(new THREE.Color(...wall), new THREE.Color(...floor), 0.9); scene.add(soft); six.update(renderer, scene); scene.remove(soft);
  const around = pm.fromCubemap(cube.texture); scene.environment = around.texture; scene.environmentIntensity = 0.5 * Math.min(2.5, all / 8);
  both();
  lamp.castShadow = true; scene.environment = null; around.dispose(); cube.dispose(); pm.dispose();
  // down to size: the middle tone of every room set alike, the brightest eased off
  const deep = pass('uniform highp sampler2D map; uniform float n, f; void main() { float z = texture2D(map, at).r * 2.0 - 1.0; float far = 2.0 * f * n / (f + n - z * (f - n)); gl_FragColor = vec4(far); }', { map: { value: depth.depthTexture }, n: { value: near }, f: { value: rd * 2 + 1 } }), out = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
  const read = (from) => { const a = new Float32Array(W * H * 4); renderer.readRenderTargetPixels(from, 0, 0, W, H, a); return a; };
  const layers = [sum, sum2].map((from) => { clear(from === sum2); renderer.setRenderTarget(depth); renderer.clear(); renderer.render(scene, eye); draw(deep, out); clear(false); return { light: read(from), far: read(out) }; });
  const kept = []; g.traverse((o) => { if (o.isMesh) { kept.push([o, o.material]); o.material = mark[+!!o.userData.bulky]; } }); renderer.setRenderTarget(out); renderer.setClearColor(0, 1); renderer.clear(); renderer.shadowMap.autoUpdate = false; renderer.render(scene, eye); renderer.shadowMap.autoUpdate = true; for (const [o, m] of kept) o.material = m; layers[0].bulk = read(out); out.dispose(); renderer.setRenderTarget(null);
  const { light } = layers[0], lum = new Float32Array(W * H); for (let i = 0; i < W * H; i++) lum[i] = light[i * 4] * 0.3 + light[i * 4 + 1] * 0.59 + light[i * 4 + 2] * 0.11;
  const some = Float32Array.from({ length: 4096 }, (_, i) => lum[Math.floor((i + 0.5) / 4096 * lum.length)]).sort(), mid = some[2048], k = (ROOMS[name].fill === 0.16 ? 0.16 : 0.3) / Math.max(1e-4, mid * 0.6 + some[3400] * 0.25);
  // the picture over its depth; under them, at half the size, what is behind the furniture and how deep that is
  const c = document.createElement('canvas'); c.width = WIDE; c.height = HIGH * 2.5; const x = c.getContext('2d'), img = x.createImageData(c.width, c.height), srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), tone = (v) => v < 0.55 ? v : 0.55 + 0.45 * (1 - Math.exp(-(v - 0.55) / 0.45));
  layers.forEach(({ light, far, bulk }, layer) => {
    const n = BIG * (layer + 1), w = W / n, h = H / n;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const rgb = [0, 0, 0]; let close = 1e9, thick = 0; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const q = ((H - 1 - (j * n + a)) * W + i * n + b), top = Math.max(1e-5, light[q * 4], light[q * 4 + 1], light[q * 4 + 2]) * k, hue = tone(top) / top; for (let m = 0; m < 3; m++) { const v = light[q * 4 + m] * k; rgb[m] += (tone(v) * 0.35 + v * hue * 0.65) / n ** 2; } if (far[q * 4] < close) { close = far[q * 4]; thick = bulk?.[q * 4] > 0.5 ? 1 : 0; } }
      const s = Math.max(0, Math.min(1, (1 - rd / Math.max(rd, close)) * 2)), o = (layer ? (HIGH * 2 + j) * WIDE + i : j * WIDE + i) * 4, e = (layer ? (HIGH * 2 + j) * WIDE + w + i : (HIGH + j) * WIDE + i) * 4;
      // the last bit of a depth: whether the thing is solid right through
      for (let m = 0; m < 3; m++) { img.data[o + m] = srgb(rgb[m]); img.data[e + m] = bulk ? (Math.round(s * 255) & 254) | thick : s * 255; } img.data[o + 3] = img.data[e + 3] = 255;
    }
  });
  x.putImageData(img, 0, 0);
  g.traverse((o) => o.geometry?.dispose()); lamp.shadow.map?.dispose(); lamp.shadow.map = null;
  return c;
}

const kept = new Map();
export async function show(name, o) { const t = performance.now(), c = await bake(name, o); kept.set(name, c); const old = document.getElementById(`room-${name}`), f = document.createElement('figure'), p = document.createElement('canvas'); p.width = WIDE; p.height = HIGH; p.getContext('2d').drawImage(c, 0, 0); const say = document.createElement('figcaption'); say.textContent = name; f.id = `room-${name}`; f.append(p, say); if (old) old.replaceWith(f); else document.getElementById('all').append(f); return Math.round(performance.now() - t); }
// sent to whoever is keeping them, as pictures without loss
export async function send(to, names = [...kept.keys()]) { for (const n of names) { const b = await new Promise((r) => kept.get(n).toBlob(r, 'image/png')); await fetch(`${to}/room_${n}.png`, { method: 'POST', body: b }); } return names.length; }
{ const want = new URLSearchParams(location.search).get('show'); for (const n of want === 'all' ? NAMES : want?.split(',') || []) if (NAMES.includes(n)) await show(n); }
window.studio = { bake, show, send, kept, NAMES, async all(o) { for (const n of NAMES) await show(n, o); return kept.size; } };
