// All the building recipes side by side, to look at and change.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Homes } from './index.js';

const $ = (id) => document.getElementById(id), night = { value: 0 };
const renderer = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 3000), controls = new OrbitControls(camera, renderer.domElement);
const sun = new THREE.DirectionalLight(0xfff0dc, 4.2), fill = new THREE.HemisphereLight(0xbfd6ea, 0x6a6450, 0.5), sky = new Sky(), pm = new THREE.PMREMGenerator(renderer), skies = new THREE.Scene();
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 }); sun.shadow.normalBias = 0.04;
sky.scale.setScalar(2000); skies.add(sky);
scene.add(sun, sun.target, fill);
const lawn = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55633a, roughness: 1 }));
lawn.receiveShadow = true;
scene.add(lawn);
const homes = new Homes(scene, night, null);
let rows = {}, shown = null, far = false;

function light() {
  const s = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(night.value ? 93 : 48), 0.85);
  sky.material.uniforms.sunPosition.value.copy(s);
  Object.assign(sky.material.uniforms.turbidity, { value: 3 }); sky.material.uniforms.rayleigh.value = 1.2;
  scene.environment = scene.background = pm.fromScene(skies, 0, 1, 5000).texture;
  scene.environmentIntensity = night.value ? 0.12 : 0.45; scene.backgroundIntensity = night.value ? 0.1 : 0.6;
  sun.intensity = night.value ? 0.15 : 4.2; sun.userData.way = s.y < 0.2 ? new THREE.Vector3(0.5, 0.7, 0.4) : s; renderer.toneMappingExposure = night.value ? 1.1 : 0.62;
}

// every kind has a row, each variant its place in it
function lay() {
  const lib = homes.library, list = [];
  rows = {};
  let z = 0;
  for (const kind in lib.of) {
    const ms = lib.of[kind].map((id) => lib.list[id]), wide = ms.reduce((n, m) => n + m.wide + 9, 0);
    let x = -wide / 2;
    for (const m of ms) { list.push(x + m.wide / 2 + 4.5, z, 0, 0, m.id, (m.i * 0.37 + 0.11 + m.seed * 0.013) % 1, 0, 0, 0, 0); x += m.wide + 9; }
    rows[kind] = { z, wide, deep: Math.max(...ms.map((m) => m.d)), tall: Math.max(...ms.map((m) => m.eave + m.rise)) };
    z -= 74;
  }
  if (homes.squares.size) homes.removeSquare('all');
  homes.addSquare('all', { x0: 0, z0: 0, size: 0 }, [new Float32Array(list)]);
}
function choose(kind, stay) {
  shown = kind;
  $('kind').value = kind;
  $('recipe').value = JSON.stringify(homes.library.recipes.kinds[kind], null, 1).replace(/\[\s+([^\]]+?)\s+\]/g, (_, t) => `[${t.replace(/\s+/g, ' ')}]`);
  if (stay) return;
  const r = rows[kind], away = Math.max(26, r.wide * 0.62);
  controls.target.set(0, r.tall * 0.35, r.z); camera.position.set(away * 0.35, 3 + away * 0.22, r.z + away);
}
homes.onMade = () => { lay(); choose(shown, true); };
await homes.load();
lay();
light();
for (const kind in homes.library.of) $('kind').append(new Option(kind, kind));
choose('colonial');
$('kind').onchange = () => choose($('kind').value);
$('save').onclick = async () => {
  try {
    const r = await fetch('/recipes/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: shown, recipe: JSON.parse($('recipe').value) }) });
    $('said').textContent = r.ok ? 'Saved. Remaking…' : `Not saved: ${await r.text()}`;
    setTimeout(() => { if (r.ok) $('said').textContent = `${homes.models.length} models in ${homes.took.toFixed(0)} ms`; }, 900);
  } catch (e) { $('said').textContent = `Not saved: ${e.message}`; }
};
$('time').onclick = () => { night.value = night.value ? 0 : 1; $('time').textContent = night.value ? 'Day' : 'Night'; light(); };
$('far').onclick = () => { far = !far; $('far').textContent = far ? 'Near models' : 'Far models'; homes.at.set(1e9, 0, 0); };
const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.setViewOffset(innerWidth, innerHeight, -150, 0, innerWidth, innerHeight); camera.updateProjectionMatrix(); };
addEventListener('resize', fit);
fit();
const eye = new THREE.Vector3();
export function draw(dt = 1 / 60) {
  controls.update();
  eye.copy(far ? eye.set(controls.target.x, 0, controls.target.z + 200) : controls.target);
  if (!far) eye.lerp(camera.position, 0.7);
  homes.update(dt, eye);
  sun.target.position.copy(controls.target); sun.position.copy(controls.target).addScaledVector(sun.userData.way, 120);
  renderer.render(scene, camera);
}
window.workbench = { renderer, scene, camera, draw };
renderer.setAnimationLoop(() => draw());
Object.assign(window, { homes, camera, controls, renderer, scene, choose, draw, night, light, THREE });
