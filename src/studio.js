// The studio: any act, on any person, seen from anywhere, stopped at any
// moment, with the figures that say whether hands really touch what they hold.
// /studio?act=eat&item=burger&who=male_adult_07
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { openPacks, packed } from './packed.js';
import { Cast, HERO, look, Person, ROLES } from './people.js';
import { Act } from './acts/act.js';
import { gap } from './acts/body.js';
import { ACTS as EAT } from './acts/scenes.js';
import { ACTS as LAW } from './acts/custody.js';

const ACTS = { ...EAT, ...LAW };

const $ = (id) => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const query = new URLSearchParams(location.search), STEP = 1 / 60;

const renderer = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3b3f44);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 60);
const controls = new OrbitControls(camera, renderer.domElement);
const sky = await new HDRLoader().loadAsync('/assets/sky/kloofendal_48d_partly_cloudy_puresky_4k.hdr');
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = sky;
scene.environmentIntensity = 0.75;
const sun = new THREE.DirectionalLight(0xfff0dc, 2.1);
sun.position.set(2.5, 5, 3.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
sun.shadow.bias = 0.0004;
sun.layers.enable(1);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: 0.95 }));
ground.receiveShadow = true;
scene.add(ground);

await openPacks(renderer);
const ktx = new KTX2Loader().setTranscoderPath('/vendor/three/examples/jsm/libs/basis/').detectSupport(renderer);
const gltf = new GLTFLoader().setKTX2Loader(ktx).register(packed);
const pictures = new THREE.TextureLoader();
const textures = { colour: async (url, flip = true) => { const t = await pictures.loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; return t; } };
const cast = new Cast();
Person.floor = () => 0;
Person.eye = camera.position;

const everyone = [HERO, ...new Set(Object.values(ROLES).flat())];
for (const n of everyone) $('who').add(new Option(n === HERO ? 'Rafa' : n.replaceAll('_', ' '), n));
for (const [id, act] of Object.entries(ACTS)) $('act').add(new Option(act.name, id));

const now = { who: query.get('who') || HERO, act: query.get('act') || 'eat', item: query.get('item'), walk: false, sit: false, view: 'front', time: 0, long: 30, playing: true, rate: 1, people: [], act_: null };

// everything as it was at the start: the same chances each time it is played
function dice(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const chance = Math.random;
async function begin() {
  for (const p of now.people) { p.person.dispose(); }
  for (const o of [...scene.children]) if (o.userData.item || o.userData.prop) scene.remove(o);
  now.people = [];
  now.others = [];
  const act = ACTS[now.act];
  const names = [now.who, ...(act.others || [])];
  await cast.few(gltf, textures, names);
  Math.random = dice(20261228);
  now.people = names.map((name, i) => {
    const person = name === HERO ? cast.hero() : cast.make(name), start = act.stand?.[i] || [0, 0, 0];
    scene.add(person.root);
    person.root.position.set(start[0], 0, start[1]);
    return { person, pos: person.root.position, yaw: start[2], home: start };
  });
  now.said = '';
  const world = { scene, floor: () => 0, say: (words) => { now.said = words; }, drop: (item) => { item.object.position.y = 0.02; } };
  now.stage = act.set?.(scene, world) || {};
  now.act_ = new Act(now.people[0], world, act.play, { item: now.item, others: now.people.slice(1), world, stage: now.stage });
  now.time = 0;
  now.ended = 0;
}

function step(dt) {
  const { act_, people } = now;
  act_.step(dt);
  for (const who of people) who.person.late = true;
  for (const [i, who] of people.entries()) {
    const { person } = who, mine = i === 0 ? act_ : who.acting;
    const legs = mine?.legs || who.deed?.legs;
    if (!legs) {
      if (now.sit) person.play('sit', 0); else person.move(now.walk ? 1.4 : 0);
    }
    person.root.rotation.y = who.yaw;
    person.tick(dt);
    if (person.body) person.body.apply(dt); else person.face?.tick(dt);
    who.after?.(dt);
  }
  now.time += dt;
}

// how far each fingertip and the palm are from what is held, in millimetres
function fit(who = now.people[0]) {
  const { body, bones } = who.person, out = {};
  if (!body) return out;
  for (const side of ['L', 'R']) {
    const item = body.hands[side].held;
    if (!item) continue;
    item.object.updateWorldMatrix(true, false);
    const inverse = item.object.matrixWorld.clone().invert();
    out[side] = [1, 2, 3, 4].map((i) => {
      const tip = bones[`${side}_Finger${i}2`].localToWorld(V(2.1, 0, 0));
      return Math.round((gap(item.shape, tip.applyMatrix4(inverse)) - 0.0085) * 1000);
    });
    out[side].push(Math.round((body.hands[side].short || 0) * 1000));
  }
  return out;
}

const VIEWS = {
  front: [[0.35, 1.45, 2.5], [0, 1.12, 0]], side: [[2.3, 1.45, 0.75], [0, 1.15, 0.15]], face: [[0.32, 1.62, 0.95], [0, 1.52, 0.06]],
  hands: [[0.55, 1.5, 0.95], [0.02, 1.25, 0.28]], shoulder: [[0.62, 1.75, -1.2], [0, 1.35, 0.5]], left: [[-0.95, 1.5, 0.6], [0, 1.42, 0.12]], wide: [[2.8, 1.9, 4.2], [0, 0.95, 0]],
};
function aim(view, cam = camera, about = now.people[0]) {
  cam.layers.set(0);
  if (view === 'item') {
    const { hands } = about.person.body, item = hands.R.held || hands.L.held;
    if (item) {
      item.object.updateWorldMatrix(true, false);
      const q = item.object.getWorldQuaternion(new THREE.Quaternion()), p = item.object.getWorldPosition(V()).add(V(0, 0, 0.02).applyQuaternion(q));
      cam.position.copy(p).add(V(0.09, 0.15, 0.24).applyQuaternion(q));
      cam.lookAt(p);
      // nothing but the thing itself: he would be in the way
      item.object.traverse((o) => o.layers.enable(1));
      cam.layers.set(1);
      return;
    }
    view = 'hands';
  }
  const [eye, at] = Array.isArray(view) ? view : VIEWS[view], turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), about.yaw), base = about.pos;
  const low = now.sit ? -0.42 : 0;
  cam.position.set(...eye).applyQuaternion(turn).add(base).add(V(0, low, 0));
  const to = V(...at).applyQuaternion(turn).add(base).add(V(0, low, 0));
  cam.lookAt(to);
  if (cam === camera) controls.target.copy(to);
}

async function to(time) {
  if (time < now.time) await begin();
  while (now.time < time - 1e-6) step(STEP);
}

// many moments side by side: sheet([0.5, 1, 1.5], { view: 'face', cols: 4 })
async function sheet(times, { view = 'face', cols = 4, act = now.act, item = now.item, who = now.who, hide = [] } = {}) {
  Object.assign(now, { act, item, who, playing: false });
  await begin();
  // someone who is in the way
  for (const i of hide) now.people[i].person.root.visible = false;
  const rows = Math.ceil(times.length / cols), w = innerWidth / cols, h = innerHeight / rows, cam = camera.clone(), out = [];
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  renderer.autoClear = false;
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  for (const [i, t] of times.entries()) {
    while (now.time < t - 1e-6) step(STEP);
    const views = Array.isArray(view) && typeof view[0] === 'string' ? view : [view];
    aim(views[i % views.length], cam);
    const x = (i % cols) * w, y = innerHeight - (Math.floor(i / cols) + 1) * h;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    look(cam);
    renderer.render(scene, cam);
    out.push([t, fit()]);
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.autoClear = true;
  now.held = true;
  return out;
}

// how long an act runs, and the worst it does on the way
async function measure({ act = now.act, item = now.item, who = now.who } = {}) {
  Object.assign(now, { act, item, who, playing: false });
  await begin();
  let worst = 0, loose = 0, steps = 0;
  const t0 = performance.now();
  while (!now.act_.over && now.time < 90) {
    step(STEP); steps++;
    const f = fit();
    for (const side of Object.keys(f)) { const [a, b, c, d, short] = f[side]; worst = Math.max(worst, short); loose = Math.max(loose, -Math.min(a, b, c, d)); }
  }
  return { act, item, who, seconds: +now.time.toFixed(1), shortMm: worst, sunkMm: loose, msPerStep: +((performance.now() - t0) / steps).toFixed(2), marks: now.act_.marks.length };
}

const fill = () => { const act = ACTS[now.act], list = act.items || []; $('item').textContent = ''; for (const id of list) $('item').add(new Option(id, id)); $('item').hidden = !list.length; if (!list.includes(now.item)) now.item = list[0] || null; $('item').value = now.item || ''; };
fill();
$('who').value = now.who; $('act').value = now.act;
$('who').onchange = () => { now.who = $('who').value; begin(); };
$('act').onchange = () => { now.act = $('act').value; fill(); begin(); };
$('item').onchange = () => { now.item = $('item').value; begin(); };
for (const id of ['walk', 'sit']) $(id).onclick = () => { now[id] = !now[id]; $(id).setAttribute('aria-pressed', now[id]); };
$('play').onclick = () => { now.playing = !now.playing; now.held = false; $('play').setAttribute('aria-pressed', now.playing); };
$('slow').onclick = () => { now.rate = now.rate === 1 ? 0.25 : 1; $('slow').setAttribute('aria-pressed', now.rate !== 1); };
$('time').oninput = async () => { now.playing = false; now.held = false; $('play').setAttribute('aria-pressed', false); await to($('time').value / 1000 * now.long); };
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => aim(b.dataset.view);

await begin();
aim('front');
let last = performance.now(), owed = 0;
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (now.held) return;
  if (now.playing) {
    owed += dt * now.rate;
    while (owed > STEP) { step(STEP); owed -= STEP; }
    if (now.act_.over && (now.ended += dt) > 1.2) { now.long = now.time; begin(); }
    $('time').value = now.time / now.long * 1000;
  }
  $('clock').textContent = `${now.time.toFixed(1)} s`;
  const f = fit();
  $('fit').textContent = [now.said && `“${now.said}”`, ...Object.entries(f).map(([s, v]) => `${s} fingers ${v.slice(0, 4).join(' ')} mm, reach ${v[4]}`)].filter(Boolean).join('   ');
  controls.update();
  look(camera);
  renderer.render(scene, camera);
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
window.studio = { now, sheet, measure, to, aim, step, begin, fit, scene, camera, renderer, THREE, chance, ACTS };
