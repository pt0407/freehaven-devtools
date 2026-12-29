// A job on its own, without the city round it: /bench?job=cashier
// The same room, light, people and script as in the game. `bench` in the console
// has the works: bench.now (the Bench), bench.run(seconds), bench.play(id).
import * as THREE from 'three';
import '../shade.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { openPacks, packed } from '../packed.js';
import { openSurfaces } from '../surfaces.js';
import { Cast, HERO, Person, ROLES } from '../people.js';
import { buildRoom } from '../interiors.js';
import { Fitout } from '../forge/fitout.js';
import { Shelf } from '../forge/shelf.js';
import { RoomLight } from '../roomlight.js';
import { set, put } from '../shade.js';
import { Bench, WORK } from './index.js';
import { robot } from './robot.js';
import { CarWorks, MODELS } from '../cargen/index.js';
import { loadCatalog } from '../cargen/editor.js';

const query = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), pick = (list) => list[Math.floor(Math.random() * list.length)];
const renderer = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.04, 400);
scene.fog = new THREE.Fog(0xb9c8d8, 250, 3800);
const sun = new THREE.DirectionalLight(0xfff1dc, 0.55);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe0ff, 0x6a5f52, 0));

await Promise.all([openPacks(renderer), openSurfaces(renderer)]);
const ktx = new KTX2Loader().setTranscoderPath('/vendor/three/examples/jsm/libs/basis/').detectSupport(renderer);
const gltf = new GLTFLoader().setKTX2Loader(ktx).register(packed), pictures = new THREE.TextureLoader();
const textures = { colour: async (url, flip = true) => { const t = await pictures.loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; return t; } };
const shelf = (Fitout.shelf = new Shelf(new THREE.Scene(), { value: 0 }, { most: 40 }));
const cast = new Cast(), everyone = [...new Set(Object.values(ROLES).flat())].filter((n) => !/police|cop|swat|guard/.test(n));
const folk = [...everyone].sort(() => Math.random() - 0.5).slice(0, 7);
Person.floor = () => 0;
Person.eye = camera.position;
await cast.few(gltf, textures, [HERO, ...folk]);
const street = await new HDRLoader().loadAsync('/assets/sky/kloofendal_48d_partly_cloudy_puresky_4k.hdr');
street.mapping = THREE.EquirectangularReflectionMapping;

const me = { person: cast.hero(), pos: new THREE.Vector3(), yaw: 0 };
const light = new RoomLight({ renderer, scene, look: { night: 0, way: new THREE.Vector3(0.2, 0.7, 0.4), sky: { zenith: [0.12, 0.19, 0.36], skyline: [0.5, 0.56, 0.62], sunlight: new THREE.Color(1.82, 1.65, 1.42) } }, player: { person: me.person }, world: { floorAt: () => 0 } });
light.street = { texture: street };
const sound = new Proxy({}, { get: () => () => {} }), at = { visits: 0, hour: 9 };
const world = {
  scene, camera, sound,
  person: (name) => { const p = cast.make(name && cast.templates[name] ? name : pick(folk)); return p; },
  done: (p) => p.dispose(),
  skip: (minutes) => { at.hour += minutes / 60; },
  works: new CarWorks(await loadCatalog()),
  // a car of that class, or the one of that name
  car(kind) { return this.works.assemble(MODELS[kind] ? kind : pick(Object.keys(MODELS).filter((id) => MODELS[id].class === kind))); },
};

async function play(id) {
  const job = WORK[id];
  if (job.folk) await cast.few(gltf, textures, job.folk);
  now.stop?.();
  const cx = 9000 + (at.visits++ % 40) * 60, room = buildRoom(job.room, 7 + at.visits, cx, 9000), folk2 = [];
  scene.add(room.group);
  await room.ready;
  const reach = Math.hypot(room.w, room.d) / 2 + 0.6, mid = new THREE.Vector3(room.cx, 0, room.cz + room.d / 2);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.copy(mid); sun.target.updateMatrixWorld();
  sun.position.copy(mid).add(new THREE.Vector3(0.16, 0.95, -0.26).normalize().multiplyScalar(26));
  set(0, 0.16, 0.95, -0.26); set(4, 0.3, 0.28, 0.25, 1e6); put(1, 3, 0); set(5, 0, 0, 0);
  light.enter(room, null);
  if (room.view) { room.view.material.map = street; room.view.material.needsUpdate = true; room.view.material.color.setScalar(1.6); }
  for (const m of room.solid || []) m.castShadow = false;
  if (room.glow) room.glow.color.setScalar(1.35);
  for (const s of room.stands) { const p = cast.make(pick(folk)); p.root.position.set(s.x, 0, s.z); p.root.rotation.y = s.yaw; p.play(pick(s.clips), 0); p.tick(Math.random() * 5); scene.add(p.root); folk2.push(p); }
  scene.add(me.person.root);
  me.person.root.position.set(room.bench.x, 0, room.bench.z);
  scene.environmentIntensity = 1;
  light.reflect();
  now.bench = new Bench(world, me, { ...room.bench, y: 0 }, job, { pay: job.pay });
  now.room = room;
  now.stop = () => { now.bench?.dispose(); now.bench = null; for (const p of folk2) p.dispose(); light.leave(); room.dispose(); };
  now.folk = folk2;
}
const now = { get now() { return this.bench; }, play, renderer, scene, camera, cast, me, light, THREE, world,
  step(dt = 1 / 60) { if (!this.bench) return; for (const p of this.folk) p.tick(dt); if (this.bench.step(dt)) this.over = this.bench.score; if (this.bench) this.bench.view(camera); },
  draw() { renderer.render(scene, camera); },
  // a hand on the mouse, for trying a job out: places are on the bench, [x, y, z]
  over(what) { const b = this.bench, p = Array.isArray(what) ? new THREE.Vector3(...what) : what.box ? what.box.getCenter(new THREE.Vector3()).applyMatrix4(what.obj.matrix) : what, s = b.screen(p); b.to(s.x, s.y); this.off = Math.hypot(s.x - b.cur.x, s.y - b.cur.y); return this; },
  // from where the mouse is to there, in so many seconds
  slide(what, seconds = 0.4) { const b = this.bench, { x, y } = b.cur; this.over(what); const { x: x1, y: y1 } = b.cur, n = Math.max(1, Math.round(seconds * 60)); for (let i = 1; i <= n; i++) { b.to(x + (x1 - x) * i / n, y + (y1 - y) * i / n); this.step(); } for (let i = 0; i < 110; i++) { const { x: x0, y: y0 } = b.cur; this.over(what); this.step(); if (i > 5 && this.off < 1 && Math.hypot(b.cur.x - x0, b.cur.y - y0) < 1.2) break; } return this; },
  press(seconds = 0.05) { const b = this.bench; b.down(0); for (let t = 0; t < seconds; t += 1 / 60) this.step(); b.up(); return this; },
  click(what, after = 0.35) { this.slide(what, 0.25); this.press(); this.wait(after); return this; },
  drag(what, to, seconds = 0.6, after = 0.35) { this.slide(what, 0.25); this.bench.down(0); this.wait(0.25); for (const p of Array.isArray(to[0]) ? to : [to]) this.slide(p, seconds); this.bench.up(); this.wait(after); return this; },
  wait(seconds) { for (let t = 0; t < seconds; t += 1 / 60) this.step(); return this; },
  // a button on a board, by its words
  button(board, hint) { const b = this.bench, at = board.buttons.find((k) => k.hint.includes(hint) && !k.off); if (!at) return null; const u = (at.x + at.w / 2) / board.canvas.width - 0.5, v = 0.5 - (at.y + at.h / 2) / board.canvas.height; board.mesh.updateMatrixWorld(); return new THREE.Vector3(u * board.w, v * board.h, 0).applyMatrix4(board.mesh.matrixWorld).applyMatrix4(b.back); },
  // more people than the page starts with
  load(names) { return cast.few(gltf, textures, names); },
  robot(how) { return robot(this, how); },
  run(seconds, dt = 1 / 60) { for (let t = 0; t < seconds; t += dt) this.step(dt); this.draw(); },
};
window.bench = now;

for (const job of Object.values(WORK)) $('job').add(new Option(job.title, job.id));
$('job').value = WORK[query.get('job')] ? query.get('job') : Object.keys(WORK)[0];
$('job').onchange = $('again').onclick = () => play($('job').value);
addEventListener('mousemove', (e) => now.bench?.to(e.clientX, e.clientY));
renderer.domElement.addEventListener('mousedown', (e) => now.bench?.down(e.button));
addEventListener('mouseup', () => now.bench?.up());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => now.bench?.key(e.code));
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
await shelf.ready;
await play($('job').value);
let last = 0;
renderer.setAnimationLoop((t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (now.held) return; now.step(dt || 0.001); now.draw(); });
document.title = 'ready';
