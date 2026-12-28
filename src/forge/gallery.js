// A page of made models side by side, to look at closely.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Shelf } from './shelf.js';
import { KINDS } from './kinds/index.js';

const $ = (id) => document.getElementById(id), night = { value: 0 };
const renderer = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.05, 2000), controls = new OrbitControls(camera, renderer.domElement);
const sun = new THREE.DirectionalLight(0xffe6c4, 5), sky = new Sky(), pm = new THREE.PMREMGenerator(renderer), skies = new THREE.Scene(); let turn = 38, level = 0;
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.02; sky.scale.setScalar(2000); skies.add(sky); scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77756e, roughness: 0.95 })); floor.receiveShadow = true; scene.add(floor);
const shelf = new Shelf(scene, night, { most: 1500 });
let things = [];
export function light() {
  const s = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(night.value ? 93 : 90 - turn), 0.95), low = turn < 20;
  sky.material.uniforms.sunPosition.value.copy(s); sky.material.uniforms.turbidity.value = 3; sky.material.uniforms.rayleigh.value = low ? 2 : 1.2;
  scene.environment = scene.background = pm.fromScene(skies, 0, 1, 5000).texture;
  scene.environmentIntensity = night.value ? 0.1 : 0.4; scene.backgroundIntensity = night.value ? 0.05 : 0.5;
  sun.color.set(low ? 0xffb46a : 0xffe6c4); sun.intensity = night.value ? 0.1 : 4.6; sun.userData.way = s.y < 0.05 ? new THREE.Vector3(0.5, 0.7, 0.4) : s; renderer.toneMappingExposure = night.value ? 1.2 : 0.66;
}
export async function lay(kind, first = 0, cols = 6, rows = 3, stay = false) {
  for (const t of things) shelf.remove(t);
  things = []; shelf.at.set(1e9, 0, 0);
  const some = Array.isArray(kind), all = some || kind === 'all', names = some ? kind : Object.keys(KINDS), list = some ? names.slice(0, cols * rows).map((k) => { const [n, seed = 0, words = ''] = k.split(':'); return [n, first + +seed, words]; }) : all ? names.slice(first, first + cols * rows).map((k) => [k, first]) : Array.from({ length: cols * rows }, (_, i) => [kind, first + i]);
  for (const [k, s, words] of list) things.push(shelf.add(k, s, 0, 0, 0, 0, { words }));
  while (shelf.busy) await new Promise((r) => setTimeout(r, 20));
  const size = things.map((t) => shelf.models.get(t.key)).map((m) => m ? Math.max(m.box[3] - m.box[0], m.box[5] - m.box[2], 0.4) : 1), wide = Math.max(...size) * 1.12 + 0.2;
  let z = 0, far = 0, deep = 0, tall = 0;
  for (let r = 0; r < rows; r++) {
    const row = things.slice(r * cols, r * cols + cols); if (!row.length) break;
    const own = all ? size.slice(r * cols, r * cols + cols).map((v) => v * 1.12 + 0.35) : row.map(() => wide), sum = own.reduce((a, b) => a + b, 0); let x = -sum / 2; if (r) z -= Math.max(...own) * 0.62 + deep * 0.5; deep = Math.max(...own);
    row.forEach((t, i) => { const m = shelf.models.get(t.key); if (m) { shelf.move(t, x + own[i] / 2 - (m.box[0] + m.box[3]) / 2, 0, z - (m.box[2] + m.box[5]) / 2, 0); tall = Math.max(tall, m.box[4]); } x += own[i]; }); far = Math.max(far, sum);
  }
  if (!stay) { controls.target.set(0, tall * 0.25, z / 2); const d = Math.max(far * 0.86, -z * 1.4 + 2); camera.position.set(d * 0.16, d * 0.42 + tall * 0.4, z / 2 + d * 0.95); }
  const reach = Math.max(far, -z) * 0.62 + 2; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 400 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.set(0, 0, z / 2); sun.target.updateMatrixWorld();
  draw();
  $('said').textContent = `${shelf.made} made, ${shelf.failed} failed`;
}
export function draw() {
  const { side } = window, w = innerWidth - 300; void side;
  renderer.setSize(w, innerHeight, false); renderer.domElement.style.cssText = `position:fixed;left:300px;top:0;width:${w}px;height:${innerHeight}px`;
  camera.aspect = w / innerHeight; camera.updateProjectionMatrix(); controls.update();
  sun.position.copy(sun.target.position).addScaledVector(sun.userData.way, 180);
  for (const t of things) { const m = shelf.models.get(t.key); if (m) m.far = [[1e9, 1e9, 1e9], [-1, 1e9, 1e9], [-1, -1, 1e9]][level]; }
  shelf.at.set(1e9, 0, 0); shelf.update(controls.target, true);
  renderer.render(scene, camera);
}
$('kind').innerHTML = `<option value="all">Some of everything</option>${Object.keys(KINDS).sort().map((k) => `<option>${k}</option>`).join('')}`;
const show = () => lay($('kind').value, +$('first').value);
$('kind').onchange = () => { $('first').value = 0; show(); }; $('first').onchange = show;
$('on').onclick = () => { $('first').value = +$('first').value + 18; show(); }; $('back').onclick = () => { $('first').value = Math.max(0, $('first').value - 18); show(); };
$('time').onclick = () => { night.value = 1 - night.value; light(); }; $('low').onclick = () => { night.value = 0; turn = turn < 20 ? 38 : 9; light(); }; $('far').onclick = () => { level = (level + 1) % 3; $('far').textContent = ['Coarser', 'Coarser still', 'Finest'][level]; };
await shelf.ready;
light();
window.forge = { shelf, lay, draw, light, camera, controls, scene, renderer, night, set turn(v) { turn = v; light(); }, set level(v) { level = v; } };
await lay('all');
if (!location.hash) renderer.setAnimationLoop(draw);
