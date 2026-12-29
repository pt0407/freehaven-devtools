// Materials shared by every generated car, putting one together from its
// model's meshes, and the car editor's options.
import * as THREE from 'three';
import { buildCar } from './build.js';
import { CABS } from './cabs.js';
import { FLEET, MODELS } from './models.js';

export { BRANDS, FLEET, HIRE, MODELS } from './models.js';

const PARTS = ['paint', 'paint2', 'glass', 'detail', 'badge'];

// used when data/vehicle_customization.json has not been loaded
const CATALOG = {
  paint_colors: {}, stripe_colors: { black: '#08090a', white: '#e8e5dc' }, rim_colors: {},
  finishes: ['stock', 'metallic', 'matte', 'satin', 'flake', 'camo'], spoilers: ['none', 'lip', 'wing'],
  stripes: ['none', 'single', 'double'], roof_accessories: ['none', 'taxi_sign', 'police_lightbar'],
};

// how each finish takes the light: [metalness, roughness, clearcoat]
const FINISH = {
  stock: [0.08, 0.3, 1], metallic: [0.62, 0.34, 1], matte: [0.05, 0.7, 0], satin: [0.3, 0.45, 0.35], flake: [0.65, 0.22, 1], camo: [0.1, 0.6, 0],
};

// how built-up it is where the player stands: what the cars mirror along the horizon
// (none of it where they have a picture of the street itself: mirrors.js)
export const AROUND = { town: { value: 0.6 }, real: false };

// What a car mirrors is not only sky: below the horizon it is the road, and in a
// town a broken line of buildings that slides along the panels as it drives.
// Added to all of a car's materials.
const MIRROR = {
  head: '#include <common>\nvarying vec3 vCarW;\nvarying vec3 vCarL;',
  vertex: '#include <project_vertex>\nvCarL = position;\nvCarW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
  tools: `#include <common>
uniform float town;
varying vec3 vCarW;
varying vec3 vCarL;
float ch(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float mirrored(vec3 away, float rough) {
  if (town < 0.0) return 1.0;                // in the game the light knows what stands there: shade.js
  float soft = 0.03 + rough * 0.5;
  float street = smoothstep(-0.02 - soft, 0.02 + soft * 0.4, away.y);
  // the roofs over the street, as seen that way round from here
  float turn = atan(away.x, away.z) * 9.0 + dot(vCarW.xz, vec2(0.31, -0.27)) * 0.35, k = floor(turn), f = fract(turn);
  float roof = mix(ch(k), ch(k + 1.0), smoothstep(0.42, 0.58, f)) * 0.34 * town;
  float wall = 1.0 - smoothstep(roof - 0.02 - soft * 0.5, roof + 0.02 + soft * 0.5, away.y);
  float lit = 0.34 + 0.2 * ch(k + 7.0);
  return mix(0.13, mix(1.0, lit, wall * step(0.02, town)), street);
}`,
  end: `#include <lights_fragment_end>
{
  vec3 away = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
  float m = mirrored(away, material.roughness);
  reflectedLight.indirectSpecular *= m;
#ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= mirrored(away, material.clearcoatRoughness);
#endif
  // little light reaches low down between the car and the road
  reflectedLight.indirectDiffuse *= 0.5 + 0.5 * smoothstep(0.08, 0.75, vCarL.y);
}`,
};
function mirror(shader) {
  shader.uniforms.town = AROUND.town;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', MIRROR.head).replace('#include <project_vertex>', MIRROR.vertex);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', MIRROR.tools).replace('#include <lights_fragment_end>', MIRROR.end);
}

// detail: colour per corner, and roughness, metalness and glow alongside it.
// A glow of 5 marks a rim, which can be repainted; the rest are lamps.
function detailMaterial(glow, more, rim) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.glow = { value: glow };
    shader.uniforms.more = { value: more };
    shader.uniforms.rim = { value: rim };
    mirror(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surf;\nvarying vec3 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = vec3(surf.xy, surf.z * 10.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 glow;\nuniform vec3 more;\nuniform vec4 rim;\nvarying vec3 vSurf;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vSurf.z > 4.5 && vSurf.z < 5.5 && rim.a > 0.5) diffuseColor.rgb = rim.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vSurf.z > 0.25 && (vSurf.z < 4.5 || vSurf.z > 5.5)) {
  float z = vSurf.z;
  totalEmissiveRadiance += vColor.rgb * (z < 0.75 ? glow.x : z < 1.5 ? glow.y : z < 2.5 ? glow.z : z < 3.5 ? glow.w : z < 4.5 ? more.x : vCarL.x > 0.0 ? more.y : more.z);
}`);
  };
  material.customProgramCacheKey = () => 'cardetail';
  return material;
}

// The paint: flakes in the metallic ones, stripes and camouflage drawn by the
// shader, and the dust of the road low down.
function paintMaterial(hex, finish, stripes, stripeHex) {
  const [metalness, roughness, clearcoat] = FINISH[finish] || FINISH.stock, camo = finish === 'camo';
  const material = new THREE.MeshPhysicalMaterial({ color: hex, metalness, roughness, clearcoat, clearcoatRoughness: 0.03 });
  const second = new THREE.Color(hex).multiplyScalar(0.35), third = new THREE.Color(hex).lerp(new THREE.Color(0x8a8560), 0.55), stripe = new THREE.Color(stripeHex);
  const flakes = finish === 'flake' ? 0.9 : finish === 'metallic' ? 0.3 : 0;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { stripe: { value: stripe }, second: { value: second }, third: { value: third }, flakes: { value: flakes } });
    mirror(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 stripe, second, third;
uniform float flakes;
varying float vUp;
float c3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float cn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(c3(i), c3(i + vec3(1, 0, 0)), f.x), mix(c3(i + vec3(0, 1, 0)), c3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(c3(i + vec3(0, 0, 1)), c3(i + vec3(1, 0, 1)), f.x), mix(c3(i + vec3(0, 1, 1)), c3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${camo ? 'float blot = cn(vCarL * vec3(2.6, 3.4, 2.1)) + 0.35 * cn(vCarL * 7.0 + 9.0); diffuseColor.rgb = blot > 0.86 ? second : blot < 0.5 ? third : diffuseColor.rgb;' : ''}
${stripes ? `if (vUp > 0.55 && ${stripes === 1 ? 'abs(vCarL.x) < 0.16' : 'abs(abs(vCarL.x) - 0.2) < 0.085'}) diffuseColor.rgb = stripe;` : ''}
if (flakes > 0.0) { vec3 q = vCarL * 520.0; diffuseColor.rgb *= 1.0 + flakes * (c3(floor(q)) - 0.5) * (1.0 - smoothstep(0.35, 1.4, length(fwidth(q)))); }
float dust = smoothstep(0.62, 0.16, vCarL.y) * (0.35 + 0.65 * cn(vCarL * vec3(5.0, 3.0, 5.0)));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.125, 0.105), dust * 0.3);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(1.0, roughnessFactor + dust * 0.25);');
  };
  material.customProgramCacheKey = () => `carpaint${stripes}${camo ? 'c' : ''}`;
  return material;
}

// Windows, and the clear and red covers of the lamps. What they mirror shows
// however little they are tinted.
function glassMaterial(tint) {
  const material = new THREE.MeshStandardMaterial({ color: 0x0a0f14, metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.3 + tint * 0.66, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    mirror(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf;\nvarying float vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = surf.z * 10.0;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind;')
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vKind > 4.5 && vKind < 6.5) diffuseColor = vec4(0.62, 0.4, 0.15, min(0.94, diffuseColor.a * (vKind > 5.5 ? 0.72 : 1.12)));   // filmed with gold
else if (vKind > 8.5) diffuseColor.a *= 0.6;                                     // the windscreen
else if (vKind > 7.5) diffuseColor = vec4(0.32, 0.006, 0.01, 0.5);
else if (vKind > 6.5) diffuseColor = vec4(0.62, 0.68, 0.74, 0.07);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKind > 4.5 && vKind < 6.5 ? 0.97 : metalness;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(max(diffuseColor.a, dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.34))), 0.0, 1.0);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'carglass';
  return material;
}

export class CarWorks {
  constructor(catalog = CATALOG, { lite = false } = {}) {
    this.catalog = catalog;
    this.lite = lite;
    this.templates = new Map();
    this.cache = new Map();
  }

  once(key, make) {
    if (!this.cache.has(key)) this.cache.set(key, make());
    return this.cache.get(key);
  }

  // a colour by number, "#hex" or catalog name
  colour(value, table, fallback) {
    if (typeof value === 'number') return value;
    const text = String(value).startsWith('#') ? value : this.catalog[table]?.[value];
    return text ? parseInt(text.slice(1), 16) : fallback;
  }

  // lamps: `on` 0 parked, 1 driving by day, 2 by night; tail lamps harder when
  // braking; police bars in turn; `blink` 1 left, 2 right, 3 both
  detail({ brake = false, flash = 0, on = 1, back = false, blink = 0 } = {}, rim = null) {
    return this.once(`detail|${brake ? 1 : 0}|${flash}|${on}|${back ? 1 : 0}|${blink}|${rim}`, () => {
      const c = new THREE.Color(rim ?? 0);
      return detailMaterial(new THREE.Vector4([0.02, 1.5, 4.5][on], brake ? 3.6 : [0.05, 0.5, 1.1][on], flash === 1 ? 5 : 0.15, flash === 2 ? 5 : 0.15),
        new THREE.Vector3(back ? 2.2 : 0, blink & 1 ? 3 : 0.04, blink & 2 ? 3 : 0.04), new THREE.Vector4(c.r, c.g, c.b, rim == null ? 0 : 1));
    });
  }

  paint(hex, finish = 'stock', stripes = 0, stripeHex = 0xe8e5dc) {
    return this.once(`paint|${hex}|${finish}|${stripes}|${stripes ? stripeHex : ''}`, () => paintMaterial(hex, finish, stripes, stripeHex));
  }

  glass(tint) { return this.once(`glass|${tint}`, () => glassMaterial(tint)); }

  // the meshes of a model, built once
  template(id, livery = null) {
    return this.once(`template|${id}|${livery}`, () => {
      const near = buildCar(id, MODELS[id], { livery, lite: this.lite });
      near.far = buildCar(id, MODELS[id], { livery, far: true });
      near.badges = new THREE.MeshStandardMaterial({ map: near.sheet, transparent: true, roughness: 0.3, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
      if (near.sheet.userData.lit) Object.assign(near.badges, { emissiveMap: near.sheet.userData.lit, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.7 });
      near.shade = new THREE.MeshBasicMaterial({ map: near.shadow.texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.9 });
      return near;
    });
  }

  // how a car of this kind leaves the factory; `colour` is [hex, metallic]
  stock(kind, colour) {
    const spec = FLEET[kind] || { model: kind };
    const model = MODELS[spec.model];
    const [hex, metallic] = spec.colour || colour || model.colours[Math.floor(Math.random() * model.colours.length)];
    return {
      paint_color: hex, finish: metallic ? 'metallic' : 'stock', rim_color: 'stock', window_tint: 0.7,
      stripes: model.stripes ? 'double' : 'none', stripe_color: 'white', spoiler: model.spoiler || 'none', black_spoiler: false,
      roof_accessory: CABS[spec.livery]?.sign ? 'taxi_sign' : spec.livery === 'police' || spec.livery === 'ambulance' ? 'police_lightbar' : 'none',
    };
  }

  // one car: `how` is [hex, metallic] or editor options
  assemble(kind, how) {
    const spec = FLEET[kind] || { model: kind };
    const t = this.template(spec.model, spec.livery || null);
    const group = new THREE.Group();
    group.rotation.order = 'YXZ';
    const mesh = (geometry, part, parent, shadows = part !== 'glass' && part !== 'badge') => {
      const out = new THREE.Mesh(geometry);
      out.castShadow = shadows;
      out.receiveShadow = part !== 'glass';
      out.userData.part = part;
      parent.add(out);
      return out;
    };
    const near = new THREE.Group(), body = new THREE.Group(), far = new THREE.Group(), bolted = new THREE.Group(), hull = new THREE.Group();
    body.rotation.order = 'YXZ';
    const meshes = {};
    for (const part of PARTS) if (t.closed[part]) meshes[part] = mesh(t.closed[part], part, body);
    const driver = mesh(t.driver, 'detail', body, false);
    driver.visible = false;
    body.add(bolted);
    const helm = t.helm ? mesh(t.helm, 'detail', body, false) : null;
    if (helm) { helm.position.fromArray(t.seats.wheel); helm.visible = false; }
    const pivots = t.wheels.map((w) => {
      const pivot = new THREE.Group();
      pivot.name = `pivot_${w.name}`;
      pivot.position.set(w.x, w.y, w.z);
      pivot.rotation.order = 'YXZ';
      const tyre = mesh(t.wheel, 'detail', pivot);
      if (w.x < 0) tyre.rotation.y = Math.PI;
      near.add(pivot);
      return pivot;
    });
    near.add(body);
    for (const part of ['paint', 'paint2', 'detail']) if (t.far[part]) mesh(t.far[part], part, far, part === 'paint');
    far.visible = false;
    const shade = new THREE.Mesh(t.shadow.geometry, t.shade);
    shade.position.y = 0.012;
    shade.userData.shadow = true;
    hull.add(near, far);                    // what rolls over when the car does
    group.add(hull, shade);
    const rig = { kind, group, t, hull, near, far, body, bolted, driver, helm, meshes, pivots, shade, leaves: {}, split: false, config: null, lamps: {}, lampKey: '' };
    this.customize(rig, { ...this.stock(kind, Array.isArray(how) ? how : null), ...(Array.isArray(how) ? {} : how) });
    return rig;
  }

  // apply editor options to a car already built
  customize(rig, options) {
    const c = rig.config = { ...rig.config, ...options };
    const hex = this.colour(c.paint_color, 'paint_colors', 0x8e1d22);
    const stripes = c.stripes === 'single' ? 1 : c.stripes === 'double' ? 2 : 0;
    const stripeHex = this.colour(c.stripe_color, 'stripe_colors', 0xe8e5dc);
    const rim = c.rim_color === 'stock' ? null : this.colour(c.rim_color, 'rim_colors', null);
    rig.rim = rim;
    const bus = MODELS[FLEET[rig.kind]?.model || rig.kind].class === 'city bus';

    rig.bolted.clear();
    const bolt = (name, wing = false) => {
      const set = rig.t.extras[name];
      if (!set) return;
      for (const [part, geometry] of Object.entries(set)) {
        if (!geometry) continue;
        const out = new THREE.Mesh(geometry);
        out.castShadow = part !== 'badge';
        out.userData.wing = wing;
        out.userData.part = part === 'blade' && !c.black_spoiler ? 'paint' : part === 'blade' ? 'detail' : part;
        rig.bolted.add(out);
      }
    };
    if (!bus && c.spoiler !== 'none') bolt(c.spoiler, true);
    if (c.roof_accessory !== 'none') bolt(c.roof_accessory);

    const materials = {
      paint: this.paint(hex, c.finish, stripes, stripeHex),
      plain: this.paint(hex, c.finish),                        // the door and spoiler carry no stripe
      paint2: this.paint(0xe9e9e6, 'stock'),
      glass: this.glass(c.window_tint),
      detail: this.detail(rig.lamps, rim),
      badge: rig.t.badges,
    };
    rig.materials = materials;
    rig.group.traverse((o) => this.dress(rig, o));
    for (const leaf of Object.values(rig.leaves)) if (leaf.gone) leaf.group.traverse((o) => this.dress(rig, o));
    return rig;
  }

  // the right material for one of the car's own meshes; anything else is left
  dress(rig, o) {
    const part = o.userData.part;
    if (!o.isMesh || o.userData.shadow || !part) return;
    o.material = rig.materials[part === 'paint' && (o.userData.door || o.parent === rig.bolted) ? 'plain' : part];
  }

  // swap the one-mesh body for the body and its separate pieces
  split(rig) {
    if (rig.split) return;
    rig.split = true;
    for (const [part, mesh] of Object.entries(rig.meshes)) {
      if (rig.t.body[part]) mesh.geometry = rig.t.body[part];
      else mesh.visible = false;
    }
    for (const [name, { hinge, parts }] of Object.entries(rig.t.leaves)) {
      let leaf = rig.leaves[name];
      if (!leaf) {
        const group = new THREE.Group();
        group.position.fromArray(hinge);
        for (const [part, geometry] of Object.entries(parts)) {
          if (!geometry) continue;
          const out = new THREE.Mesh(geometry);
          out.castShadow = false;
          out.receiveShadow = part !== 'glass';
          out.userData = { part, door: name.startsWith('door') };
          group.add(out);
          this.dress(rig, out);
        }
        leaf = rig.leaves[name] = { group, open: 0, gone: false };
      }
      if (!leaf.gone) rig.body.add(leaf.group);
    }
  }

  // back to one mesh, once everything is shut and nothing is bent
  join(rig) {
    if (!rig.split || rig.damaged) return;
    rig.split = false;
    for (const [part, mesh] of Object.entries(rig.meshes)) { mesh.geometry = rig.t.closed[part]; mesh.visible = true; }
    for (const leaf of Object.values(rig.leaves)) leaf.group.removeFromParent();
  }

  // what is lit: see detail()
  lamps(rig, state) {
    const { brake = false, flash = 0, on = 1, back = false, blink = 0 } = state, key = `${brake ? 1 : 0}${flash}${on}${back ? 1 : 0}${blink}`;
    if (rig.lampKey === key) return;
    rig.lampKey = key;
    rig.lamps = { brake, flash, on, back, blink };
    const material = rig.materials.detail = this.detail(rig.lamps, rig.rim);
    rig.group.traverse((o) => { if (o.isMesh && o.userData.part === 'detail') o.material = material; });
  }
}

// open a door or the bonnet: 0 shut, 1 wide open
export function swingDoor(works, rig, open, name = 'door') {
  if (!rig.t.leaves[name]) return;
  if (open > 0.002) works.split(rig);
  const leaf = rig.leaves[name];
  if (!leaf || leaf.gone) return;
  leaf.open = open;
  if (name === 'roof') {                                   // cloth folds back on itself into the tail
    const e = open * open * (3 - 2 * open);
    leaf.group.scale.set(1 - 0.06 * e, 1 - 0.8 * e + 0.5 * Math.sin(open * Math.PI) * 0.6, 1 - 0.82 * e);
    leaf.group.position.y = rig.t.leaves.roof.hinge[1] - 0.05 * e;
    // and the windows go down into the doors
    for (const d of ['door', 'door1']) for (const o of rig.leaves[d]?.group.children || []) if (o.userData.part === 'glass') { o.position.y = -0.42 * e; o.visible = open < 0.97; }
  } else if (name === 'hood') leaf.group.rotation.x = -open * 0.95;
  else if (rig.t.scissor && (name === 'door' || name === 'door1')) {
    // up and a little out, about the front hinge
    leaf.group.rotation.set(open * 1.1, 0, (name === 'door' ? -1 : 1) * open * 0.16);
  } else if (rig.t.parting && (name === 'door' || name === 'door1')) {       // slides forward, as the one behind it slides back
    const [x, y, z] = rig.t.leaves[name].hinge, out = Math.min(1, open * 5);
    leaf.group.position.set(x + (name === 'door' ? 1 : -1) * 0.1 * out, y, z + Math.max(0, open - 0.12) / 0.88 * rig.t.parting);
  } else if (rig.t.slides && (name === 'door2' || name === 'door3')) {
    const [x, y, z] = rig.t.leaves[name].hinge, out = Math.min(1, open * 5);
    leaf.group.position.set(x + (name === 'door2' ? 1 : -1) * 0.1 * out, y, z - Math.max(0, open - 0.12) / 0.88 * rig.t.slides);
  } else leaf.group.rotation.y = (name === 'door' || name === 'door2' ? -1 : 1) * open * 1.15;
  if (open <= 0.002 && Object.values(rig.leaves).every((l) => l.open <= 0.002 && !l.gone)) works.join(rig);
}
