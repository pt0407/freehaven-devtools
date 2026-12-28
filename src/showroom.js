// A turntable for looking at generated cars.
// /showroom?car=stradale&turn=35&colour=b3111a
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { BRANDS, CarWorks, FLEET, MODELS, swingDoor } from './cargen/index.js';
import { PHOTOS, TRACES } from './cargen/traces.js';
import { carEditor, loadCatalog } from './cargen/editor.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2e3033);
scene.fog = new THREE.Fog(0x2e3033, 14, 30);
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.49;

const sky = await new HDRLoader().loadAsync('/assets/sky/kloofendal_48d_partly_cloudy_puresky_4k.hdr');
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = sky;
scene.environmentIntensity = 0.85;
const sun = new THREE.DirectionalLight(0xfff2e0, 1.6);
sun.position.set(4, 7, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -8;
sun.shadow.camera.right = sun.shadow.camera.top = 8;
sun.shadow.bias = -0.0004;
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x35373b, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(80, 80, 0x6a6d72, 0x55585d);
grid.position.y = 0.002;
scene.add(grid);

const catalog = await loadCatalog();
const works = new CarWorks(catalog);
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const kinds = [...Object.keys(MODELS), ...Object.keys(FLEET)];
for (const id of kinds) {
  const m = MODELS[FLEET[id]?.model || id];
  $('model').add(new Option(FLEET[id] ? `${BRANDS[m.brand].name} ${m.name} (${id})` : `${BRANDS[m.brand].name} ${m.name}, ${m.class}`, id));
}

let rig = null, open = 0, wantOpen = 0, spin = false, far = false, panel = null;
function show(id, hex) {
  if (rig) scene.remove(rig.group);
  const m = MODELS[FLEET[id]?.model || id];
  const colour = hex != null ? [hex, m.colours[0][1]] : m.colours[0];
  rig = works.assemble(id, colour);
  scene.add(rig.group);
  rig.driver.visible = !!query.get('driver');
  $('title').textContent = `${BRANDS[m.brand].name} ${m.name}`;
  $('colour').value = `#${new THREE.Color(rig.config.paint_color).getHexString()}`;
  $('model').value = id;
  panel?.remove();
  panel = carEditor(catalog, rig.config, (options) => works.customize(rig, options));
  panel.style.cssText += ';position:fixed;right:12px;top:96px';
  document.body.append(panel);
  place(+(query.get('turn') ?? 38), m);
}

function place(turn, m) {
  const a = turn * Math.PI / 180, far = m.L * 1.9 + 1.2, up = Number(query.get('up') ?? 0.2);
  camera.position.set(Math.sin(a) * far * Math.cos(up), m.H * 0.4 + Math.sin(up) * far, Math.cos(a) * far * Math.cos(up));
  controls.target.set(0, m.H * 0.36, 0);
  controls.update();
}

$('model').onchange = () => show($('model').value);
$('colour').oninput = () => works.customize(rig, { paint_color: $('colour').value });
$('door').onclick = () => { wantOpen = wantOpen ? 0 : 1; };
$('drive').onclick = () => { spin = !spin; };
$('lod').onclick = () => { far = !far; };
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

window.showroom = {
  show, scene, camera, renderer, controls, works,
  customize(options) { works.customize(rig, options); },
  draw() { frame(performance.now()); },
  set(options) {
    if (options.open != null) { wantOpen = open = options.open; }
    if (options.far != null) far = options.far;
    if (options.turn != null) place(options.turn, MODELS[FLEET[$('model').value]?.model || $('model').value]);
    if (options.driver != null) rig.driver.visible = options.driver;
  },
};

let last = performance.now();
async function photo(title) {
  const all = await (await fetch(`https://commons.wikimedia.org/w/api.php?origin=*&format=json&action=query&prop=imageinfo&iiprop=url&iiurlwidth=1280&titles=${encodeURIComponent(title)}`)).json();
  return Object.values(all.query.pages)[0].imageinfo[0].thumburl;
}
// the reference photo full size with a ruler, for reading points off it
window.showroom.ref = async (id, view = TRACES[id]?.view || [0, 0, 1], overlay = 0) => {
  renderer.setAnimationLoop(null);
  document.getElementById('ref')?.remove();
  const box = document.createElement('div');
  box.id = 'ref';
  box.style.cssText = 'position:fixed;inset:0;z-index:9;background:#202020;overflow:hidden';
  const image = new Image();
  image.src = PHOTOS[id].startsWith('File:') ? await photo(PHOTOS[id]) : PHOTOS[id];
  await image.decode();
  const width = innerWidth / view[2], height = width * image.naturalHeight / image.naturalWidth;
  image.style.cssText = `position:absolute;width:${width}px;left:${-view[0] * width}px;top:${-view[1] * height}px`;
  box.append(image);
  const ruler = document.createElement('canvas');
  ruler.width = innerWidth;
  ruler.height = innerHeight;
  ruler.style.cssText = 'position:absolute;left:0;top:0';
  const g = ruler.getContext('2d');
  g.font = '10px system-ui';
  for (let x = 0; x < innerWidth; x += 50) {
    g.fillStyle = x % 100 ? 'rgba(255,255,255,0.12)' : 'rgba(255,230,0,0.35)';
    g.fillRect(x, 0, 1, innerHeight);
    if (!(x % 100)) { g.fillStyle = '#fd0'; g.fillText(x, x + 2, Math.min(innerHeight - 4, height + 12)); }
  }
  for (let y = 0; y < innerHeight; y += 50) {
    g.fillStyle = y % 100 ? 'rgba(255,255,255,0.12)' : 'rgba(255,230,0,0.35)';
    g.fillRect(0, y, innerWidth, 1);
    if (!(y % 100)) { g.fillStyle = '#fd0'; g.fillText(y, 2, y - 2); }
  }
  box.append(ruler);
  document.body.append(box);
  if (overlay) box.append(sideView(id, overlay));
  return `${id}: ${Math.round(width)}x${Math.round(height)} at ${view}`;
};

// the generated car seen dead side on, laid over its photo
let glass = null;
function sideView(id, opacity) {
  const t = TRACES[id], m = MODELS[id];
  glass = glass || new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  glass.setSize(innerWidth, innerHeight);
  glass.toneMapping = renderer.toneMapping;
  const stage = new THREE.Scene();
  stage.add(new THREE.AmbientLight(0xffffff, 1.6), new THREE.DirectionalLight(0xffffff, 1.5));
  const car = works.assemble(id, [0x2f9e44, 0]);
  // points were read on a 1211 px screenshot of this window
  const f = innerWidth / 1211;
  const front = t.front.map((v) => v * f), rear = t.rear.map((v) => v * f), radius = t.r * f;
  car.shade.visible = false;
  stage.add(car.group);
  const dir = Math.sign(rear[0] - front[0]);
  const px = Math.abs(rear[0] - front[0]) / m.wheelbase;
  const floor = front[1] + radius;
  const zF = m.L / 2 - m.front;
  const cz = zF - dir * (innerWidth / 2 - front[0]) / px, cy = (floor - innerHeight / 2) / px;
  const eye = new THREE.OrthographicCamera(-innerWidth / 2 / px, innerWidth / 2 / px, innerHeight / 2 / px, -innerHeight / 2 / px, 0.1, 60);
  eye.position.set(dir * 20, cy, cz);
  eye.lookAt(0, cy, cz);
  glass.render(stage, eye);
  const lean = Math.atan((rear[1] - front[1]) / (rear[0] - front[0]));
  glass.domElement.style.cssText = `position:absolute;left:0;top:0;opacity:${opacity};transform-origin:${front[0]}px ${front[1]}px;transform:rotate(${lean}rad)`;
  return glass.domElement;
}
// many cars at once, as the game draws them: showroom.sheet(['sora', 'arc'], { turn: 35 })
let plain = null;
window.showroom.sheet = (ids = kinds, { turn = 38, up = 0.2, cols = 4, lite = true, zoom = 1, aim = [0, 0.36, 0], open: ajar = 0, names = ['door'], far: distant = false, colour = null, night = false, how = null } = {}) => {
  renderer.setAnimationLoop(null);
  const set = lite ? (plain = plain || new CarWorks(catalog, { lite: true })) : works;
  if (rig) scene.remove(rig.group);
  const rows = Math.ceil(ids.length / cols), w = innerWidth / cols, h = innerHeight / rows, a = turn * Math.PI / 180, out = [];
  document.querySelectorAll('.tag').forEach((e) => e.remove());
  const day = [sun.intensity, scene.environmentIntensity];
  if (night) { sun.intensity = 0.03; scene.environmentIntensity = 0.05; }
  renderer.setScissorTest(true); renderer.setScissor(0, 0, innerWidth, innerHeight); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.clear();
  const eye = new THREE.PerspectiveCamera(26, w / h, 0.05, 100);
  ids.forEach((id, i) => {
    const m = MODELS[FLEET[id]?.model || id], car = set.assemble(id, how || (colour != null ? [colour, 1] : m.colours[0]));
    if (ajar) for (const n of names) swingDoor(set, car, ajar, n);
    car.near.visible = !distant; car.far.visible = distant;
    set.lamps(car, night ? { on: 2, brake: true, flash: 1, blink: 3 } : { on: 1 });
    scene.add(car.group);
    const reach = (m.L * 1.75 + 1.6) / zoom * Math.max(1, 1.5 / (w / h)), t = [aim[0] * m.W / 2, m.H * aim[1], aim[2] * m.L / 2];
    eye.position.set(t[0] + Math.sin(a) * reach * Math.cos(up), t[1] + Math.sin(up) * reach, t[2] + Math.cos(a) * reach * Math.cos(up));
    eye.lookAt(...t);
    const x = (i % cols) * w, y = innerHeight - (Math.floor(i / cols) + 1) * h;
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
    renderer.info.reset(); renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, eye);
    out.push(`${id} ${Math.round((renderer.info.render.triangles - 2) / 1000)}k/${renderer.info.render.calls}`);
    scene.remove(car.group);
    const tag = document.createElement('div');
    tag.className = 'tag'; tag.textContent = `${BRANDS[m.brand].name} ${m.name}`;
    tag.style.cssText = `position:fixed;z-index:8;left:${x + 8}px;top:${Math.floor(i / cols) * h + 4}px;color:#fd0;font:12px system-ui`;
    document.body.append(tag);
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  [sun.intensity, scene.environmentIntensity] = day;
  for (const e of document.querySelectorAll('body > :not(canvas):not(.tag):not(script)')) e.style.display = 'none';
  return out.join(', ');
};
window.showroom.back = () => { document.getElementById('ref')?.remove(); renderer.setAnimationLoop(frame); };

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  open += (wantOpen - open) * Math.min(1, dt * 9);
  swingDoor(works, rig, open);
  rig.near.visible = !far;
  rig.far.visible = far;
  if (spin) for (const p of rig.pivots) p.rotation.x += dt * 9;
  controls.update();
  renderer.info.reset();
  renderer.render(scene, camera);
  $('info').textContent = `${renderer.info.render.triangles.toLocaleString()} triangles · ${renderer.info.render.calls} draws · drag to look round`;
}

show(query.get('car') || 'stradale', query.get('colour') ? parseInt(query.get('colour'), 16) : null);
renderer.setAnimationLoop(frame);
