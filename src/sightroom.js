// Looking at one landmark by itself, before it goes on the map.
// /sights?id=stahlberg&night=1&far=1
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Kit } from './sights/kit.js';
import { sightMaterial, CLOCK } from './sights/material.js';
import { hang } from './sights/signs.js';
import { shopGlass } from './sights/index.js';
import { glassMaterial } from './bldgen/materials.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.2, 9000), controls = new OrbitControls(camera, renderer.domElement);
const sky = await new HDRLoader().loadAsync('/assets/sky/kloofendal_48d_partly_cloudy_puresky_4k.hdr');
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = sky; scene.background = sky;
const sun = new THREE.DirectionalLight(0xfff0dc, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = 0.0006; sun.shadow.normalBias = 0.25;
scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6d7460, roughness: 1 }));
floor.receiveShadow = true; scene.add(floor);
const night = { value: 0 }, material = sightMaterial(night), $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search);
const sites = (await Promise.all(['sights', 'spans'].map((n) => fetch(`/giga/${n}.json`).then((r) => r.json())))).flat(), m4 = new THREE.Matrix4();
if (query.get('try')) sites.unshift({ id: 'try', city: 'Trial', name: 'TRIAL', w: 300, d: 200, x: 0, z: 0, y: 0, turn: 0, ...JSON.parse(query.get('try')) });      // one that is not on the map yet
for (const s of sites) $('which').add(new Option(`${s.city}: ${s.name}`, s.id));

let glass = null, shown = null, far = !!query.get('far'), state = {};
async function show(id, plain = far) {
  if (shown) { scene.remove(shown.group); shown.group.traverse((o) => { o.geometry?.dispose(); }); }
  const site = sites.find((s) => s.id === id), t0 = performance.now(), make = (await import(`./sights/${site.model}.js`)).default, kit = new Kit(site, plain), work = make(kit); let slow = 0, last = performance.now();
  if (work?.next) while (!work.next().done) { slow = Math.max(slow, performance.now() - last); last = performance.now(); }
  kit.cut(); const group = new THREE.Group(); for (const p of kit.pieces) { const mesh = new THREE.Mesh(p.geometry, material); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
  const signs = hang(kit.texts, night); if (signs) group.add(signs); if (kit.panes.kind.length) group.add(new THREE.Mesh(shopGlass(kit.panes), glass ||= glassMaterial(night)));
  let triangles = kit.triangles;
  const parts = kit.moving.map((p) => { const i = new THREE.InstancedMesh(p.kit.geometry(), material, p.copies); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; group.add(i); triangles += p.kit.triangles * p.copies; return { ...p, mesh: i }; });
  scene.add(group);
  shown = { site, kit, group, parts };
  pose();
  if (!id.startsWith('try-')) $('which').value = id;
  $('info').textContent = `${site.name}. ${Math.round(triangles).toLocaleString()} triangles, ${kit.walls.length / 5} walls, ${kit.items.length} things, ${kit.cars.length} cars, made in ${Math.round(performance.now() - t0)} ms, longest step ${Math.round(slow)} ms.`;
  return $('info').textContent;
}
function pose() { for (const p of shown.parts) { for (let i = 0; i < p.copies; i++) { p.pose(i, m4, state[p.key] || 0); p.mesh.setMatrixAt(i, m4); } p.mesh.instanceMatrix.needsUpdate = true; } }
function dark(on) { night.value = on ? 1 : 0; scene.environmentIntensity = on ? 0.05 : 0.8; scene.backgroundIntensity = on ? 0.02 : 1; sun.intensity = on ? 0.08 : 3.2; }
function light(x, y, z, r) { const d = new THREE.Vector3(0.55, 0.72, 0.42).normalize(); sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(d, 1200); const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 100; c.far = 2400; c.updateProjectionMatrix(); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); }
$('which').onchange = (e) => show(e.target.value).then(home);
$('night').onclick = () => dark(night.value < 0.5);
$('far').onclick = () => { far = !far; show(shown.site.id); };
$('move').onclick = () => { for (const p of shown.parts) state[p.key] = state[p.key] ? 0 : 1; pose(); };
function home() { const { w, d } = shown.site, r = Math.max(w, d); camera.position.set(r * 0.55, r * 0.42, r * 0.7); controls.target.set(0, 20, 0); light(0, 0, 0, r * 0.75); controls.update(); }
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// pictures from set places, side by side: [x, y, z, to x, y, z, angle, how far shadows reach]
function sheet(views, cols = 2, w = 900, h = 560) {
  const c = document.createElement('canvas'), rows = Math.ceil(views.length / cols), g = c.getContext('2d'); c.width = w * cols; c.height = h * rows;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h;
  views.forEach(([x, y, z, tx, ty, tz, fov = 50, reach = 260, at = null], i) => { camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); light(...(at || [tx, 0, tz]), reach); if (at === null && reach < 120) light(x, y, z, reach); renderer.render(scene, camera); g.drawImage(renderer.domElement, (i % cols) * w, Math.floor(i / cols) * h); });
  return c;
}
// one that is not on the map yet, seen from round it: `spots` as for sheet. Sent to the picture catcher as `name`
async function trial(name, site, spots, cols = 2, w = 900, h = 560) {
  const s = { id: `try-${name}`, city: 'Trial', name: 'TRIAL', w: 300, d: 200, x: 0, z: 0, y: 0, turn: 0, rim: [3, 3, 3, 3], ...site }; sites.unshift(s); const said = await show(s.id, false); sites.shift();
  await new Promise((r) => setTimeout(r, 400)); const b = await new Promise((r) => sheet(spots, cols, w, h).toBlob(r, 'image/jpeg', 0.88)); await fetch(`http://127.0.0.1:5198/${name}.jpg`, { method: 'POST', body: b }); return said;
}
window.room = { trial, show, dark, sheet, state, pose, get shown() { return shown; }, renderer, scene, camera, night };
await show(query.get('id') || 'stahlberg'); home(); if (query.get('night')) dark(true);
const began = performance.now();
renderer.setAnimationLoop(() => { CLOCK.value = (performance.now() - began) / 1000; controls.update(); renderer.render(scene, camera); });
window.ready = true;
