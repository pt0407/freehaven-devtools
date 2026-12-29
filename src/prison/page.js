// Looking at one prison by itself, whole or with the top cut off:
// /prison?tier=3&seed=12&cut=2.4      tier 0 to 4; the same number is always the same prison
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { openSurfaces } from '../surfaces.js';
import { Fitout } from '../forge/fitout.js';
import { Shelf } from '../forge/shelf.js';
import { buildMap } from '../maps.js';
import { prison, ROUTES, TIERS } from './plan.js';

const $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.2, 2000), controls = new OrbitControls(camera, renderer.domElement);
const sky = await new HDRLoader().loadAsync('/assets/sky/kloofendal_48d_partly_cloudy_puresky_4k.hdr');
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = sky; scene.background = sky; scene.environmentIntensity = 0.8;
const sun = new THREE.DirectionalLight(0xfff0dc, 3), roof = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = 0.0006; sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
scene.add(sun, sun.target);
renderer.clippingPlanes = [roof];
await openSurfaces(renderer);
Fitout.shelf = new Shelf(scene, { value: 0 }, { most: 1500 });
await Fitout.shelf.ready;

let now = null;
function show(tier, seed) {
  now?.dispose();
  const plan = prison(tier, seed), began = performance.now(), room = (now = buildMap('jail', 0, 0, plan)), [W, D] = plan.size;
  scene.add(room.group);
  sun.target.position.set(0, 0, D / 2); sun.position.set(70, 150, D / 2 - 90);
  controls.target.set(0, 0, D / 2); camera.position.set(-W * 0.55, D * 1.05, -D * 0.55); controls.update();
  let triangles = 0;
  room.group.traverse((o) => { if (o.geometry) triangles += (o.geometry.index || o.geometry.attributes.position).count / 3; });
  $('info').textContent = `${TIERS[tier].name[0]}, ${TIERS[tier].level.toLowerCase()}. ${W} by ${D} m, ${room.guards.length} officers, ${room.crowd.length} inmates.\n`
    + `Ways out: ${room.ways.map((k) => `${ROUTES[k].name} (${ROUTES[k].steps.map((s) => s[1].toLowerCase()).join('; ')})`).join('. ')}.\n`
    + `${Math.round(triangles).toLocaleString('en')} triangles without the furniture, made in ${Math.round(performance.now() - began)} ms.`;
  history.replaceState(null, '', `?tier=${tier}&seed=${seed}&cut=${$('cut').value}`);
  return room;
}
const again = () => show(+$('tier').value, Math.max(1, +$('seed').value || 1));
const cut = () => { roof.constant = +$('cut').value; };
TIERS.forEach((t, i) => $('tier').add(new Option(t.level[0] + t.level.slice(1).toLowerCase(), i)));
$('tier').value = TIERS[query.get('tier')] ? query.get('tier') : 1;
$('seed').value = query.get('seed') || 1;
if ([...$('cut').options].some((o) => o.value === query.get('cut'))) $('cut').value = query.get('cut');
$('tier').onchange = $('seed').onchange = again;
$('next').onclick = () => { $('seed').value = +$('seed').value + 1; again(); };
$('cut').onchange = () => { cut(); history.replaceState(null, '', location.search.replace(/cut=[\d.]+/, `cut=${$('cut').value}`)); };
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
cut(); again();
window.jail = { show, renderer, scene, camera, controls, get now() { return now; } };
renderer.setAnimationLoop(() => { Fitout.shelf.update?.(camera.position); controls.update(); renderer.render(scene, camera); });
document.title = 'Freehaven prisons: ready';
