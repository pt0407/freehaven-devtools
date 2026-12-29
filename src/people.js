// The scanned people (Microsoft Rocketbox) with their motion capture, and the
// crowd that walks the sidewalks, runs, fights and falls.
import { casual, dress } from './wardrobe.js';
import { Face } from './acts/face.js';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, damp, pick, wrap } from './util.js';
import { GetUp, Ragdoll, reach } from './ragdoll.js';
import { carry, pose, react, stagger } from './balance.js';
import { Injuries } from './injuries.js';
import { jab } from './holds.js';
import { once } from './pace.js';

const NAMES = ['female_adult_01', 'female_adult_03', 'female_adult_05', 'female_adult_07', 'female_adult_09', 'female_adult_11',
  'male_adult_01', 'male_adult_03', 'male_adult_05', 'male_adult_09', 'male_adult_11'];
export const HERO = 'male_adult_07';
// these faces belong to Marisol, Dee, Crane and Teo: no passer-by wears them
const STORY = ['female_adult_09', 'female_adult_11', 'male_adult_09', 'male_adult_05'];
// more faces, loaded once the game is running so that the wait to play is no longer
const LATER = ['female_adult_06', 'female_adult_08', 'female_adult_10', 'female_adult_12', 'female_adult_13', 'female_adult_14',
  'female_adult_15', 'female_adult_16', 'female_adult_17', 'female_party_01', 'female_party_02', 'male_adult_06', 'male_adult_10',
  'male_adult_12', 'male_adult_13', 'male_adult_14', 'male_adult_15', 'male_adult_16', 'male_adult_17', 'male_adult_18',
  'male_adult_19', 'male_adult_20', 'male_adult_21'];
// converted later: these live in people/roles/
export const ROLES = {
  civilian: [...NAMES.filter((n) => !STORY.includes(n)), 'female_adult_02', 'female_adult_04', 'male_adult_02', 'male_adult_04', 'male_adult_08'],
  police: ['police_male_01', 'police_male_04'],
  tactical: ['police_male_02', 'police_female_01'],
  business: ['business_male_01', 'business_female_01'],
  construction: ['construction_male_03', 'construction_female_01'],
  welder: ['construction_male_01'],          // mask down: only at a work site
  delivery: ['delivery_male_01'],
  medic: ['medical_male_01', 'medical_female_01'],
  fire: ['fire_male_01'],
  security: ['security_male_01'],
};
const ROLE_OF = Object.fromEntries(Object.entries(ROLES).flatMap(([role, list]) => list.map((n) => [n, { tactical: 'police', welder: 'construction' }[role] || role])));
// who is met on the sidewalk, out of a hundred
const MIX = [['civilian', 66], ['business', 12], ['construction', 6], ['delivery', 5], ['medic', 4], ['police', 3], ['security', 2], ['fire', 2]];
const anyone = () => {
  let n = Math.random() * 100;
  for (const [role, share] of MIX) if ((n -= share) < 0) return pick(ROLES[role]);
  return pick(ROLES.civilian);
};
// what each sort stops to do on the way
export const PASTIMES = {
  civilian: ['phone', 'phone', 'look_around', 'scratch_head', 'stretch', 'waiting', 'cough', 'drink', 'photo', 'newspaper', 'nervous', 'loaf'],
  business: ['phone', 'phone', 'documents', 'waiting', 'look_around', 'drink'],
  construction: ['drink', 'stretch', 'loaf', 'scratch_head', 'phone'],
  delivery: ['documents', 'phone', 'waiting', 'look_around'],
  medic: ['documents', 'waiting', 'phone', 'drink'],
  police: ['look_around', 'waiting', 'documents'],
  security: ['waiting', 'look_around', 'loaf'],
  fire: ['waiting', 'stretch', 'drink', 'look_around'],
};
const TALK = ['talk', 'talk', 'talk_relaxed', 'talk_excited', 'shrug', 'laugh'];
const HEAR = ['listen', 'listen', 'listen_nod', 'laugh'];
const LOOPS = ['walk', 'walk_slow', 'walk_fast', 'walk_b', 'run', 'run_slow', 'run_fast', 'sprint', 'idle', 'phone',
  'walk_injured', 'run_injured', 'walk_drunk', 'walk_stroll', 'walk_cool'];
// these keep the hips' real height, which is below standing
const LOW = ['crouch', 'crouch_in', 'crouch_out', 'sit', 'sit_up', 'sit_down', 'sit_b', 'sit_look'];
// standing to sprinting: the speed each cycle was walked at
const GAITS = [['idle', 0], ['walk_slow', 0.8], ['walk', 1.42], ['run', 3.1], ['sprint', 5.9]];
const MOVING = new Set(['walk_slow', 'walk', 'run', 'sprint', 'walk_injured', 'run_injured', 'walk_drunk', 'walk_stroll', 'walk_cool']);
// radians bent back at a flat sprint
const STRAIGHTEN = [['Spine', 0.07], ['Spine1', 0.09], ['Spine2', 0.07], ['Neck', 0.07], ['Head', 0.1]];
const across = new THREE.Vector3(), UPRIGHT = new THREE.Vector3(0, 1, 0);
const INJURED = { walk_slow: 'walk_injured', walk: 'walk_injured', run: 'run_injured', sprint: 'run_injured' };
const va = new THREE.Vector3(), vb = new THREE.Vector3();
const view = new THREE.Frustum(), viewM = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.7);

// skinned meshes cannot cull themselves, so people are tested by where they stand
export function look(camera) {
  view.setFromProjectionMatrix(viewM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
}
export function seen(pos) {
  ball.center.set(pos.x, pos.y + 0.9, pos.z);
  return view.intersectsSphere(ball);
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();

// keep the joint turns and the hips' bob; take out the travel, which the game does
function prepare(clip, rest) {
  const tracks = [];
  for (const track of clip.tracks) {
    const [node, what] = track.name.split('.');
    if (what === 'quaternion') { tracks.push(track); continue; }
    if (what !== 'position' || !rest.has(node)) continue;
    const t = track.clone();
    const v = t.values, n = t.times.length;
    const drift = [0, 1, 2].map((k) => v[(n - 1) * 3 + k] - v[k]);
    const base = rest.get(node);
    const first = LOW.includes(clip.name) ? [0, 0, 0] : [v[0], v[1], v[2]];
    for (let i = 0; i < n; i++) {
      const share = LOOPS.includes(clip.name) ? (t.times[i] - t.times[0]) / (t.times[n - 1] - t.times[0] || 1) : 0;
      for (let k = 0; k < 3; k++) v[i * 3 + k] = base[k] + (v[i * 3 + k] - first[k]) - drift[k] * share;
    }
    tracks.push(t);
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// Hair is cut out of its texture, and what is cut away is white: filtered, that
// white edges every strand. It is given the hair's own colour instead.
function hair(texture) {
  const { width, height } = texture.image;
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(texture.image, 0, 0);
  const px = ctx.getImageData(0, 0, width, height).data;
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 230) continue;
    for (let k = 0; k < 3; k++) sum[k] += px[i + k];
    n++;
  }
  const mean = sum.map((v) => v / (n || 1));
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] / 255;
    for (let k = 0; k < 3; k++) px[i + k] = mean[k] + (px[i + k] - mean[k]) * a * a;
  }
  const made = new THREE.DataTexture(new Uint8Array(px.buffer), width, height);
  made.colorSpace = texture.colorSpace;
  made.wrapS = texture.wrapS;
  made.wrapT = texture.wrapT;
  made.channel = texture.channel;
  made.anisotropy = 4;
  made.magFilter = THREE.LinearFilter;
  made.minFilter = THREE.LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.needsUpdate = true;
  return made;
}

// down to 512 across, letting the big copy go
async function halve(t) {
  const big = t.image;
  if (!big || big.width <= 512 || t.isCompressedTexture) return;
  t.image = await createImageBitmap(big, { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  t.needsUpdate = true;
  big.close?.();
}

export class Cast {
  async load(gltf, textures, progress) {
    const model = (n) => gltf.loadAsync(`/assets/models/people/${n}.glb`);
    this.model = model;
    // only the clips: the file they came in is 20 MB each
    const [m, f] = await Promise.all([model('motion_m'), model('motion_f')]);
    this.motions = { m: { animations: m.animations }, f: { animations: f.animations } };
    this.templates = {};
    this.maps = new Set();
    this.measured = await (await fetch('/assets/models/people/motion.json')).json();
    const names = [...new Set([...NAMES, ...Object.values(ROLES).flat(), HERO])];
    // fetched together, then dressed one at a time
    const loaded = await Promise.all(names.map((n) => model(NAMES.includes(n) || n === HERO ? n : `roles/${n}`)));
    for (const [at, name] of names.entries()) {
      await this.#dress(name, loaded[at]);
      progress?.();
    }
    await this.#rafa(textures);
  }

  // a handful of them by name, for the studio
  async few(gltf, textures, names) {
    const model = (n) => gltf.loadAsync(`/assets/models/people/${n}.glb`);
    if (!this.motions) {
      const [m, f] = await Promise.all([model('motion_m'), model('motion_f')]);
      Object.assign(this, { model, motions: { m: { animations: m.animations }, f: { animations: f.animations } }, templates: {}, maps: new Set() });
      this.measured = await (await fetch('/assets/models/people/motion.json')).json();
    }
    for (const n of names) {
      if (this.templates[n]) continue;
      await this.#dress(n, await model(NAMES.includes(n) || n === HERO ? n : `roles/${n}`));
      if (n === HERO) await this.#rafa(textures);
    }
  }

  async #rafa(textures) {
    // Rafa wears his own colours
    // (the body keeps its picture: a new jacket is dyed from it, disguise.js)
    const own = { body: await textures.colour('/assets/models/people/rafa/body_color.jpg', false), head: once(await textures.colour('/assets/models/people/rafa/head_color.jpg', false)) };
    this.templates[HERO].scene.traverse((o) => {
      if (!o.isMesh) return;
      const swap = (m) => {
        const part = /body$/.test(m.name) ? 'body' : /head$/.test(m.name) ? 'head' : null;
        if (!part) return m;
        const made = m.clone();
        this.maps.delete(m.map);         // what the model came in is not seen
        made.map = own[part];
        this.maps.add(own[part]);
        return made;
      };
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
  }

  // the rest of the faces, one after another; each walks the streets once it is here
  async later(arrived) {
    for (const name of LATER) {
      try {
        const maps = await this.#dress(name, await this.model(`roles/${name}`));
        ROLES.civilian.push(name);
        await arrived(name, maps);
      } catch (error) {
        console.warn('person not loaded:', name, error);
      }
    }
  }

  // makes a loaded model into someone who can be cloned; returns its textures
  async #dress(name, g) {
    const { motions, measured } = this;
    const sex = /(^|_)female/.test(name) ? 'f' : 'm';
    const rest = new Map();
    for (const bone of ['Bip01', 'Bip01_Pelvis']) {
      const o = g.scene.getObjectByName(bone);
      if (o) rest.set(bone, o.position.toArray());
    }
    const clips = new Map();
    for (const clip of motions[sex].animations) clips.set(clip.name, prepare(clip, rest));
    // the library filmed a few things with only one of them: the other borrows it
    for (const clip of motions[sex === 'm' ? 'f' : 'm'].animations) if (!clips.has(clip.name)) clips.set(clip.name, prepare(clip, rest));
    for (const clip of g.animations) clips.set(clip.name, prepare(clip, rest));
    const fine = new Set(), combed = new Map(), maps = new Set();
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;      // a skinned mesh's box does not follow it
      // some came with every corner coloured white and spare picture coordinates:
      // nothing to see, but another set of shaders to compile when one first walks up
      const { color } = o.geometry.attributes, full = color?.normalized ? 2 ** (8 * color.array.BYTES_PER_ELEMENT) - 1 : 1, plain = !color?.array.some((v) => v < full * 0.98);
      for (const extra of ['color_1', 'uv1', 'uv2', plain && 'color']) if (extra) o.geometry.deleteAttribute(extra);
      for (const m of [o.material].flat()) {
        if (plain) m.vertexColors = false;
        if (FORCE[name] && /(body|head)$/.test(m.name)) uniformed(m, FORCE[name]);
        if (m.transparent) {
          m.transparent = false; m.alphaTest = 0.4; m.depthWrite = true;
          // packed hair was combed when it was packed
          if (m.map && !m.map.isCompressedTexture) { if (!combed.has(m.map)) combed.set(m.map, hair(m.map)); m.map = combed.get(m.map); }
        }
        if (m.map) maps.add(m.map);
        if (m.normalMap) fine.add(m.normalMap);
      }
    });
    // half-size bumps: a quarter of the memory, and no difference across a street
    for (const t of fine) {
      await halve(t);
      maps.add(t);
    }
    // the crowd's skin and clothes at half size too, more than a head's worth of
    // pixels even face to face; the hero keeps his
    if (name !== HERO) {
      const worn = new Set();
      g.scene.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (/(body|head|^[a-z]\d+)$/.test(m.name) && m.map) worn.add(m.map); });
      for (const t of worn) await halve(t);
    }
    for (const t of maps) { t.anisotropy = 4; this.maps.add(once(t)); }
    this.templates[name] = { scene: g.scene, clips, gait: { ...measured[sex === 'm' ? 'f' : 'm'], ...measured[sex] } };
    return maps;
  }

  make(name = anyone(), tint = null) {
    // a word for a tint is an outfit: wardrobe.js
    const worn = typeof tint === 'string', person = new Person(this.templates[name] || this.templates[NAMES[0]], worn ? null : tint, name);
    if (worn) { person.tint = tint; dress(person, tint); }
    else if (!tint && name !== HERO && person.role === 'civilian') casual(person);
    return person;
  }

  hero() {
    return new Person(this.templates[HERO], null);
  }
}

// a dyed uniform is the cloth only: hands, arms and neck keep their own colour
function spareSkin(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec3 seen = pow(sampledDiffuseColor.rgb, vec3(0.4545));
  float skin = smoothstep(0.07, 0.14, seen.r - seen.b) * step(seen.g, seen.r) * step(seen.b, seen.g + 0.02) * smoothstep(0.2, 0.32, seen.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), skin);
  diffuseColor *= sampledDiffuseColor;
#endif
//dyed`);
  };
  material.customProgramCacheKey = () => 'dyed';
}

// the city's own uniform: whatever they were photographed in comes out dark navy,
// cap and all, and nobody else's flag is on the sleeve. `cap`, `patch`: where in the picture
const FORCE = {
  police_male_01: { cloth: 0.5, dark: false, cap: [2, 2], patch: [0.105, 0.49, 0.185, 0.56] },
  police_male_04: { cloth: 0.16, dark: true, cap: [0.54, 0.62], patch: [2, 2, 2, 2] },
};
function uniformed(material, how) {
  const head = /head$/.test(material.name), f = (v) => v.toFixed(3);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec3 seen = pow(sampledDiffuseColor.rgb, vec3(0.4545));
  float cloth = smoothstep(0.04, 0.12, seen.b - seen.r), shine = dot(seen, vec3(0.33)) / ${f(how.cloth)};
  ${head ? `if (vMapUv.x > ${f(how.cap[0])} && vMapUv.y > ${f(how.cap[1])}) { cloth = 1.0; shine = seen.r / 0.5; }`
    : how.dark ? 'cloth = max(smoothstep(0.32, 0.2, seen.r), smoothstep(0.02, 0.07, seen.b - seen.r)) * step(vMapUv.y, vMapUv.x > 0.42 && vMapUv.x < 0.58 ? 0.8 : 0.745); shine = min(shine, 1.25);'
    : `if (vMapUv.x > ${f(how.patch[0])} && vMapUv.y > ${f(how.patch[1])} && vMapUv.x < ${f(how.patch[2])} && vMapUv.y < ${f(how.patch[3])}) { cloth = 1.0; shine = 0.95; }`}
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.0135, 0.0185, 0.036) * shine * shine, cloth);
  diffuseColor *= sampledDiffuseColor;
#endif
//dyed`);
  };
  material.customProgramCacheKey = () => `dyed-${head}-${how.cloth}`;
}

export class Person {
  constructor(template, tint, name) {
    this.name = name;
    this.role = ROLE_OF[name] || 'civilian';
    this.tint = tint;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.model = SkeletonUtils.clone(template.scene);
    this.root.add(this.model);
    this.meshes = [];
    this.bones = {};
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name.replace('Bip01_', '')] = o;
      if (!o.isMesh) return;
      this.meshes.push(o);
      o.castShadow = true;
      if (tint) {
        const dye = (m) => {
          if (!/body$/.test(m.name)) return m;
          const made = m.clone();
          made.color = new THREE.Color(tint);
          spareSkin(made);
          return made;
        };
        o.material = Array.isArray(o.material) ? o.material.map(dye) : dye(o.material);
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips = template.clips;
    this.stride = template.gait;
    this.actions = new Map();
    this.live = new Map();       // action -> its share of the pose
    this.current = null;
    this.gait = null;
    this.backwards = false;
    this.phase = Math.random();
    this.bind = [];
    this.model.traverse((o) => { if (o.isBone) this.bind.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    this.play('idle', 0);
    this.tick(Math.random() * 3);
  }

  // as good as new, so someone else can wear this body
  get clean() { return !this.tint && !this.severed && !this.bitten && !this.skin && !this.meshes.some((m) => m.userData.own); }

  reset() {
    this.doll?.dispose();
    this.model.position.set(0, 0, 0);
    this.limping = false;
    this.style = null;
    this.halt();
    for (const [bone, at, turn, size] of this.bind) { bone.position.copy(at); bone.quaternion.copy(turn); bone.scale.copy(size); }
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.root.visible = true;
    for (const m of this.meshes) { m.castShadow = true; m.frustumCulled = true; }
    this.play('idle', 0);
    this.tick(Math.random() * 3);
  }

  #action(name) {
    const clip = this.clips.get(name) || this.clips.get('idle');
    let action = this.actions.get(clip.name);
    if (!action) { action = this.mixer.clipAction(clip); this.actions.set(clip.name, action); }
    return action;
  }

  // drop every clip: something else is about to pose the skeleton
  halt() {
    this.mixer.stopAllAction();
    this.live.clear();
    this.current = null;
    this.gait = null;
  }

  // carry on from a clip someone else started
  take(action) {
    this.live.clear();
    this.live.set(action, 1);
    this.current = action;
    this.gait = null;
  }

  play(name, fade = 0.2, rate = 1) {
    this.doll?.dispose();          // the animation has them again
    const action = this.#action(name);
    action.timeScale = rate;
    if (this.current === action) return;
    if (!this.current) { this.halt(); fade = 0; }
    this.fade = fade;
    this.gait = null;
    this.current = action;
    if (!this.live.has(action)) { action.reset().play(); this.live.set(action, 0); }
    if (fade <= 0) {
      for (const other of this.live.keys()) if (other !== action) { other.stop(); this.live.delete(other); }
      this.live.set(action, 1);
    }
  }

  // on their feet at this speed: idle, walk, run and sprint blended and kept in step
  move(speed, crouch = 0) {
    this.doll?.dispose();
    if (!this.current) this.halt();
    if (!this.gait) { this.gait = { speed, crouch }; this.fade = 0.22; this.current = 'gait'; }
    this.gait.want = speed;
    this.gait.crouch = crouch;
  }

  // a bad leg has its own walk, and some people their own way of going
  #gaitFor(name) {
    const own = (this.limping && INJURED[name]) || (this.style && (name === 'walk' || name === 'walk_slow') && this.style);
    return own && this.clips.has(own) ? own : name;
  }

  // the two clips either side of a speed, and how fast the legs must turn over
  #walk(dt) {
    const g = this.gait;
    g.speed += (g.want - g.speed) * Math.min(1, dt * 9);
    const v = g.speed < 0.06 ? 0 : g.speed;
    let i = 0;
    while (i < GAITS.length - 2 && v > GAITS[i + 1][1]) i++;
    const [low, high] = [GAITS[i], GAITS[i + 1]];
    const t = Math.min(1, (v - low[1]) / (high[1] - low[1]));
    const long = (n) => this.stride[this.#gaitFor(n)]?.stride || 1.4;
    const stride = i === 0 ? long(high[0]) : long(low[0]) + (long(high[0]) - long(low[0])) * t;
    if (v > 0) this.phase = (this.phase + (this.backwards ? -dt : dt) * Math.max(v, 0.55) / stride + 1) % 1;
    const shares = new Map();
    const low_ = g.crouch * (v > 0.3 ? 0.55 : 1);
    for (const [name, share] of [[low[0], 1 - t], [high[0], t]]) {
      if (share <= 0.001) continue;
      shares.set(this.#action(this.#gaitFor(name)), share * (1 - low_));
    }
    if (low_ > 0.001) shares.set(this.#action('crouch'), low_);
    return shares;
  }

  tick(dt) {
    // fingers closed round something are let go before the next step is written
    if (this.posed?.size) {
      for (const [bone, was] of this.posed) bone.quaternion.copy(was);
      this.posed.clear();
    }
    if (this.shifted?.size) {
      for (const [bone, was] of this.shifted) bone.position.copy(was);
      this.shifted.clear();
    }
    const want = this.gait ? this.#walk(dt) : null;
    if (want) for (const action of want.keys()) if (!this.live.has(action)) { action.reset().play(); this.live.set(action, 0); }
    const step = this.fade > 0 ? dt / this.fade : 1;
    let total = 0;
    for (const [action, was] of this.live) {
      const to = want ? want.get(action) || 0 : action === this.current ? 1 : 0;
      const now = was + Math.max(-step, Math.min(step, to - was));
      if (now <= 0 && to <= 0) { action.stop(); this.live.delete(action); continue; }
      this.live.set(action, now);
      total += now;
    }
    for (const [action, share] of this.live) {
      action.setEffectiveWeight(total > 0 ? share / total : 1);
      const clip = action.getClip().name;
      if (this.gait && MOVING.has(clip)) {
        // every cycle is set by the same clock, so feet land together while blending
        action.timeScale = 0;
        action.time = ((this.phase + (this.stride[clip]?.contact || 0)) % 1) * action.getClip().duration;
      } else if (this.gait && clip === 'idle') action.timeScale = 1;
    }
    this.mixer.update(dt);
    this.#upright();
    this.#contact(dt);
    this.#give(dt);
    if (!this.late) this.finishing(dt);
  }

  // hands that reach and hold, and a face that is alive: only for those doing
  // something, and those near enough for it to be seen
  finishing(dt) {
    const { body, root } = this;
    if (body?.awake) {
      body.apply(dt);
      if (!this.deeds && body.idle) body.awake = false;
      return;
    }
    if (!Person.eye || !root.parent?.isScene || root.position.distanceToSquared(Person.eye) > 144) { if (this.face?.live) this.face.still(); return; }
    this.face ||= new Face(this);
    if (!this.gait && this.current?.getClip?.().name.startsWith('talk')) this.face.talk(0.25);
    this.face.tick(dt);
    this.face.live = true;
  }

  // struck: the part hit is thrown the way the blow went and springs back,
  // on top of whatever they were doing
  flinch(part, dir, strength) {
    const names = { head: ['Head', 'Neck'], chest: ['Spine2', 'Spine1'], belly: ['Spine', 'Spine1'], arm_l: ['L_UpperArm', 'Spine2'],
      arm_r: ['R_UpperArm', 'Spine2'], leg_l: ['L_Thigh', 'Spine'], leg_r: ['R_Thigh', 'Spine'] }[part] || ['Spine1', 'Head'];
    const axis = new THREE.Vector3(dir.z, 0, -dir.x);           // tips them along `dir`
    if (axis.lengthSq() < 1e-6) return;
    axis.normalize();
    const leg = part?.startsWith('leg') ? -1 : 1;
    this.springs ||= [];
    names.forEach((name, i) => this.springs.push({ name, axis, x: 0, v: strength * (i ? 0.55 : 1) * (i ? 1 : leg) }));
    while (this.springs.length > 8) this.springs.shift();
  }

  #give(dt) {
    if (!this.springs?.length) return;
    const step = Math.min(dt, 1 / 30);
    for (let i = this.springs.length - 1; i >= 0; i--) {
      const s = this.springs[i];
      s.v += (-190 * s.x - 15 * s.v) * step;
      s.x += s.v * step;
      this.ease(s.name, s.axis, THREE.MathUtils.clamp(s.x, -0.7, 0.7));
      if (Math.abs(s.x) < 0.004 && Math.abs(s.v) < 0.08) this.springs.splice(i, 1);
    }
  }

  // feet on whatever is under them and arms outside the body. the clips know
  // nothing of kerbs, or of how broad this particular person is
  #contact(dt) {
    const root = this.root, floor = Person.floor;
    const on = this.gait || this.current?.getClip?.().name === 'idle';
    if (!on || !floor || !root.parent?.isScene || Math.abs(root.rotation.x) > 0.01 || (Person.eye && root.position.distanceTo(Person.eye) > 18)) {
      this.sink = 0;
      this.raise = null;
      return;
    }
    root.updateWorldMatrix(false, true);
    this.#elbowRoom('L', 1);
    this.#elbowRoom('R', -1);
    const under = floor(root.position.x, root.position.z, root.position.y + 0.1);
    if (Math.abs(root.position.y - under) > 0.08) return;       // in the air, or sat on something
    const rate = Math.min(1, dt * 12);
    const feet = ['L', 'R'].map((side) => {
      const at = this.bones[`${side}_Foot`].getWorldPosition(new THREE.Vector3());
      return { side, step: THREE.MathUtils.clamp(floor(at.x, at.z, root.position.y + 0.1) - under, -0.45, 0.45) };
    });
    this.raise ||= [feet[0].step, feet[1].step];
    feet.forEach((f, i) => { this.raise[i] += (f.step - this.raise[i]) * rate; });
    // the hips come down for the lower foot; the other knee takes up the rest
    this.sink = (this.sink || 0) + (Math.min(0, this.raise[0], this.raise[1]) - (this.sink || 0)) * rate;
    if (this.sink < -0.004) this.shift('Pelvis', va.set(0, this.sink, 0));
    feet.forEach((f, i) => {
      const bend = this.raise[i] - this.sink;
      if (bend < 0.008) return;
      const at = this.bones[`${f.side}_Foot`].getWorldPosition(new THREE.Vector3());
      at.y += bend;
      this.#leg(f.side, at);
    });
  }

  #keep(bone) {
    this.posed ||= new Map();
    if (!this.posed.has(bone)) this.posed.set(bone, bone.quaternion.clone());
  }

  // two bones and a target: set the knee to the right bend, then swing the
  // whole leg on to it, the foot keeping the way it lay
  #leg(side, target) {
    const thigh = this.bones[`${side}_Thigh`], calf = this.bones[`${side}_Calf`], foot = this.bones[`${side}_Foot`];
    const hip = thigh.getWorldPosition(new THREE.Vector3()), knee = calf.getWorldPosition(new THREE.Vector3()), ankle = foot.getWorldPosition(new THREE.Vector3());
    const lie = foot.getWorldQuaternion(new THREE.Quaternion());
    for (const bone of [thigh, calf, foot]) this.#keep(bone);
    const upper = hip.distanceTo(knee), lower = knee.distanceTo(ankle);
    const want = THREE.MathUtils.clamp(hip.distanceTo(target), Math.abs(upper - lower) + 0.02, upper + lower - 0.002);
    const back = hip.clone().sub(knee), fore = ankle.clone().sub(knee);
    const now = back.angleTo(fore);
    const then = Math.acos(THREE.MathUtils.clamp((upper * upper + lower * lower - want * want) / (2 * upper * lower), -1, 1));
    const hinge = back.cross(fore);
    if (hinge.lengthSq() < 1e-6) hinge.set(Math.cos(this.root.rotation.y), 0, -Math.sin(this.root.rotation.y));
    this.lean(`${side}_Calf`, hinge.normalize(), then - now);
    foot.getWorldPosition(ankle);
    qa.setFromUnitVectors(ankle.sub(hip).normalize(), target.clone().sub(hip).normalize());
    thigh.getWorldQuaternion(qb).premultiply(qa);
    thigh.parent.getWorldQuaternion(qc).invert();
    thigh.quaternion.copy(qc.multiply(qb));
    thigh.updateWorldMatrix(false, true);
    foot.parent.getWorldQuaternion(qc).invert();
    foot.quaternion.copy(qc.multiply(lie));
    foot.updateWorldMatrix(false, true);
  }

  // a hand or elbow that has sunk into the trunk is swung back out
  #elbowRoom(side, out) {
    const { bones } = this;
    const arm = bones[`${side}_UpperArm`], fore = bones[`${side}_Forearm`], hand = bones[`${side}_Hand`];
    if (!arm || !fore || !hand || !bones.Pelvis || !bones.Neck) return;
    const low = bones.Pelvis.getWorldPosition(new THREE.Vector3()), high = bones.Neck.getWorldPosition(new THREE.Vector3());
    const spine = high.sub(low), shoulder = arm.getWorldPosition(new THREE.Vector3());
    for (const [bone, room] of [[hand, 0.19], [fore, 0.17]]) {
      const at = bone.getWorldPosition(new THREE.Vector3());
      const k = THREE.MathUtils.clamp(at.clone().sub(low).dot(spine) / spine.lengthSq(), 0, 1);
      const away = at.clone().sub(low).addScaledVector(spine, -k);
      const gap = away.length();
      if (gap >= room) continue;
      if (gap < 0.02) away.set(Math.cos(this.root.rotation.y), 0, -Math.sin(this.root.rotation.y)).multiplyScalar(out);
      const reach = at.sub(shoulder);
      const axis = new THREE.Vector3().crossVectors(reach, away.normalize());
      if (axis.lengthSq() < 1e-6) continue;
      this.ease(`${side}_UpperArm`, axis.normalize(), Math.min(0.45, (room - gap) / reach.length()));
    }
  }

  // the sprint was captured bent right over, head down: stand him up and lift the eyes
  #upright() {
    if (!this.gait || this.gait.speed < 3.4) return;
    const k = Math.min(1, (this.gait.speed - 3.4) / 2.4);
    const yaw = this.root.rotation.y;
    across.set(-Math.cos(yaw), 0, Math.sin(yaw));
    for (const [name, angle] of STRAIGHTEN) this.ease(name, across, angle * k);
  }

  // like lean, but undone before the next step is written, so it never piles up
  ease(name, axis, angle) {
    const bone = this.bones[name];
    if (!bone || !angle) return;
    this.posed ||= new Map();
    if (!this.posed.has(bone)) this.posed.set(bone, bone.quaternion.clone());
    this.lean(name, axis, angle);
  }

  // slide a bone by so far in the world, until the next step is written
  shift(name, by) {
    const bone = this.bones[name];
    if (!bone) return;
    this.shifted ||= new Map();
    if (this.shifted.has(bone)) bone.position.copy(this.shifted.get(bone));
    else this.shifted.set(bone, bone.position.clone());
    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(false, false);
    bone.position.copy(bone.parent.worldToLocal(bone.getWorldPosition(new THREE.Vector3()).add(by)));
    bone.updateWorldMatrix(false, true);
  }

  // tip a bone about an axis in the world, carrying what hangs from it
  lean(name, axis, angle) {
    const b = this.bones[name];
    if (!b || !angle) return;
    b.updateWorldMatrix(true, false);
    b.getWorldQuaternion(qb).premultiply(qa.setFromAxisAngle(axis, angle));
    b.parent.getWorldQuaternion(qc).invert();
    b.quaternion.copy(qc.multiply(qb));
    b.updateWorldMatrix(false, true);
  }

  point(bone, child, dir, weight = 1) {
    const b = this.bones[bone], c = this.bones[child];
    if (!b || !c) return;
    b.updateWorldMatrix(true, false);
    c.updateWorldMatrix(false, false);
    b.getWorldPosition(va);
    c.getWorldPosition(vb).sub(va).normalize();
    qa.setFromUnitVectors(vb, dir);
    b.getWorldQuaternion(qb).premultiply(qa);
    b.parent.getWorldQuaternion(qc).invert().multiply(qb);
    b.quaternion.slerp(qc, weight);
    b.updateWorldMatrix(false, true);
  }

  dispose() {
    this.body?.empty();
    this.doll?.dispose();
    for (const material of this.skin?.materials || []) material.dispose();
    for (const m of this.meshes) {
      if (m.userData.own) m.geometry.dispose();
      m.skeleton?.dispose();          // its bone texture lives on the graphics card
    }
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}

export class Ped {
  constructor(person) {
    this.person = person;
    this.role = person.role;
    this.cop = false;
    this.pos = person.root.position;
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.health = new Injuries();
    this.state = 'walk';
    this.speed = 1.15 + Math.random() * 0.45;
    this.timer = 0;
    this.threat = new THREE.Vector3();
    this.brain = null;          // police and crews bring their own
    this.hostile = false;
    this.clock = 0;
    this.ragdoll = null;
    this.rising = null;
  }

  get alive() { return this.state !== 'down'; }
  get hp() { return this.health.hp; }
  set hp(v) { this.health.hp = v; }
  // still able to do anyone harm
  get fighting() { return this.alive && !this.health.down && this.health.outCold <= 0; }

  // a blow: { part, kind, cut, point }. returns true if it was the end of them
  hit(damage, push, blow = {}) {
    if (this.state === 'down') {
      if (push) this.fling(push.clone().multiplyScalar(0.55), 0, blow.point);
      return false;
    }
    const result = blow.cut ? this.health.lose(blow.cut) : this.health.take({ part: blow.part, damage, kind: blow.kind });
    const way = push || va.set(0, 1, 0);
    const high = blow.point ? blow.point.y - this.pos.y : 0.9;
    if (result === 'killed') { this.die(way, high, blow.point); return true; }
    // out cold or too hurt to stand, they crumple; only weight and speed throw a body
    if (result === 'downed' || result === 'knocked_out') {
      this.fling(blow.kind === 'fist' || blow.kind === 'melee' ? va.set(way.x * 0.3, 0.2, way.z * 0.3) : way, 0, blow.point, high);
      return false;
    }
    if (blow.kind === 'fist' || blow.kind === 'melee' || blow.kind === 'blade') {
      if (push) stagger(this, push.x, push.z, blow.kind === 'blade' ? 0.3 : damage / 75);
      react(this, blow.part);
    }
    this.flinch = 0.35;
    this.flinchWay = push ? Math.atan2(push.x, push.z) : this.yaw + Math.PI;
    if (this.ragdoll) { if (push) this.fling(push.clone().multiplyScalar(0.5), 0, blow.point); return false; }
    // a leg shot out from under them, or a charge that throws them over
    const trunk = blow.part === 'chest' || blow.part === 'belly';
    if ((blow.part?.startsWith('leg') && Math.max(...this.health.limp) > 0.9) || (blow.weapon === 'shotgun' && trunk && this.hp < 60)) {
      this.fling(way.clone().multiplyScalar(1.3), 0, blow.point, high);
    } else if (push && blow.kind === 'bullet' && (trunk || blow.part?.startsWith('leg'))) {
      // knocked back a step
      this.shoved = new THREE.Vector3(push.x, 0, push.z).multiplyScalar(trunk ? 0.9 : 0.6);
      this.clutch = trunk ? { time: 3.5, part: blow.part } : null;
    }
    return false;
  }

  die(push, height = 0.9, point = null) {
    this.health.dead = true;
    this.health.hp = 0;
    this.fling(push || va.set(0, 0.5, 0), 0, point, height);
    this.state = 'down';
  }

  // knocked off their feet, alive or not
  fling(push, spin = 0, point = null, height = 0.9) {
    this.timer = 0;
    this.rising = null;
    this.after = null;
    this.reel = this.dodge = this.sore = null;
    this.person.backwards = false;
    if (this.ragdoll && !this.ragdoll.gone) { this.ragdoll.push(push, point); return; }
    const motion = this.person.gait ? va.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(this.person.gait.speed).clone() : null;
    this.ragdoll = new Ragdoll(this.person, new THREE.Vector3(push.x, push.y, push.z), { motion, height });
    if (this.state !== 'down') this.state = 'ragdoll';
  }

  // walk toward a point; returns how far is left
  walkTo(x, z, speed, dt, world) {
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const far = Math.hypot(dx, dz);
    if (speed > 0 && far > 0.2) {
      this.yaw += wrap(Math.atan2(dx, dz) + (this.aside > 0 ? this.asideWay * 1.3 : 0) - this.yaw) * damp(9, dt);
      speed *= this.health.pace();
      const step = Math.min(far, speed * dt);
      this.pos.x += Math.sin(this.yaw) * step;
      this.pos.z += Math.cos(this.yaw) * step;
      const wx = this.pos.x, wz = this.pos.z;
      world.pushCircle(this.pos, 0.32, this.pos.y);
      // held up by something: a step to one side for a moment, the way it sent him
      const bx = this.pos.x - wx, bz = this.pos.z - wz;
      if ((this.aside = (this.aside || 0) - dt) <= 0 && bx * Math.sin(this.yaw) + bz * Math.cos(this.yaw) < -step * 0.5) {
        const off = bx * Math.cos(this.yaw) - bz * Math.sin(this.yaw);
        this.asideWay = this.aside > -1.2 ? -(this.asideWay || 1) : Math.abs(off) > step * 0.1 ? Math.sign(off) : this.asideWay || (Math.random() < 0.5 ? 1 : -1);
        this.aside = 0.7 + Math.random() * 0.5;
      }
      this.person.move(speed);
    } else {
      this.person.move(0);
    }
    this.pos.y += (world.floorAt(this.pos.x, this.pos.z, this.up ? this.pos.y : null, this.pos.y) - this.pos.y) * damp(18, dt);
    return far;
  }
}

export class Crowd {
  constructor(scene, cast, nav, world) {
    this.spare = [];
    Object.assign(this, { scene, cast, nav, world });
    this.peds = [];
    this.wanted = 22;          // the staff, crews and benches add to these
    this.frame = 0;
  }

  add(person, x, z) {
    const ped = new Ped(person);
    ped.pos.set(x, this.world.heightAt(x, z), z);
    person.root.rotation.set(0, 0, 0);
    this.scene.add(person.root);
    this.peds.push(ped);
    return ped;
  }

  // someone who is already somewhere, such as half out of a car
  adopt(person) {
    const ped = new Ped(person);
    this.scene.attach(person.root);
    for (const m of person.meshes) m.castShadow = true;
    this.peds.push(ped);
    return ped;
  }

  // out of the crowd but not thrown away: for the gore to take apart
  take(ped) {
    const i = this.peds.indexOf(ped);
    if (i >= 0) this.peds.splice(i, 1);
    ped.ragdoll = ped.rising = null;
  }

  remove(ped) {
    const i = this.peds.indexOf(ped);
    if (i < 0) return;                 // already gone, and its body handed on
    this.peds.splice(i, 1);
    const person = ped.person;
    if (ped.deed) { ped.deed.stop(false); ped.deed = null; }
    person.body?.empty();
    // kept for reuse: building a new body stalls a frame
    if (person.clean && this.spare.length < 64) {
      person.root.removeFromParent();
      this.spare.push(person);
    } else person.dispose();
  }

  // make some bodies ahead of time
  stock(n) {
    for (let i = 0; i < n; i++) this.spare.push(this.cast.make());
  }

  // a new face goes in among the spare bodies, so the street starts to show it
  mix(name) {
    if (this.spare.length >= 64) this.spare.splice(Math.floor(Math.random() * this.spare.length), 1)[0].dispose();
    this.spare.push(this.cast.make(name));
  }

  // a particular person
  named(name) {
    const i = this.spare.findIndex((p) => p.name === name);
    if (i < 0) return this.cast.make(name);
    const person = this.spare.splice(i, 1)[0];
    person.reset();
    return person;
  }

  somebody() {
    if (!this.spare.length) return this.cast.make();
    const person = this.spare.splice(Math.floor(Math.random() * this.spare.length), 1)[0];
    person.reset();
    return person;
  }

  // a sidewalk spot between near and far metres away
  spot(at, near, far) {
    const p = {};
    const edges = this.nav.around(at.x, at.z, far).filter((e) => !e.fast && e.up == null);
    for (let tries = 0; edges.length && tries < 40; tries++) {
      const edge = pick(edges);
      const s = Math.random() * edge.len, side = Math.random() < 0.5 ? 1 : -1;
      if (!this.kerbs.has(edge, 1, side)) continue;
      this.kerbs.walk(edge, 1, s, side, 0.5, p);
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      // (nobody off the street wanders into the fenced yard)
      if (d > near && d < far && !this.world.inBuilding(p.x, p.z, 0.4) && !this.world.deckAt(p.x, p.z)) return { x: p.x, z: p.z, edge, s, side };
    }
    return null;
  }

  fill(at, near = 14, budget = 6, look = null) {
    const walkers = this.peds.filter((p) => !p.brain && !p.post && !p.route).length;
    let built = 0, tries = 0;
    for (let i = walkers; i < this.wanted && built < budget && tries < 30; i++) {
      const s = this.spot(at, near, 80);
      if (!s) break;
      // once there are people about, no more of them turn up in front of his eyes
      if (look && walkers > 8) {
        const dx = s.x - at.x, dz = s.z - at.z, d = Math.hypot(dx, dz) || 1;
        if (d < 45 && (dx * look.x + dz * look.z) / d > 0.4) { tries++; i--; continue; }
      }
      const fresh = !this.spare.length;
      const ped = this.#walker(s);
      built += fresh ? 3 : 1;
      // now and then two of them have stopped to talk
      if (ped.role !== 'police' && Math.random() < 0.12 && i + 1 < this.wanted) {
        const other = this.#walker(s);
        const way = Math.random() * Math.PI * 2;
        other.pos.x += Math.sin(way) * 1.05;
        other.pos.z += Math.cos(way) * 1.05;
        this.world.pushCircle(other.pos, 0.32);
        const face = Math.atan2(other.pos.x - ped.pos.x, other.pos.z - ped.pos.z);
        ped.yaw = face;
        other.yaw = face + Math.PI;
        const talk = { left: 12 + Math.random() * 25, turn: 0, swap: 0, two: [ped, other] };
        ped.chat = other.chat = talk;
        i++;
      }
    }
  }

  #walker(s) {
    const person = this.somebody();
    const ped = this.add(person, s.x, s.z);
    Object.assign(ped, { edge: s.edge, s: s.s, side: s.side, dir: Math.random() < 0.5 ? 1 : -1 });
    if (ped.dir < 0) ped.s = s.edge.len - s.s;
    ped.cop = ped.role === 'police';
    person.style = null;
    const r = Math.random();
    if (ped.role === 'civilian' && r < 0.04) { person.style = 'walk_drunk'; ped.speed = 0.7; ped.drunk = true; }
    else if (r < 0.2) person.style = 'walk_stroll';
    else if (r < 0.26 && ped.role !== 'medic') person.style = 'walk_cool';
    return ped;
  }

  // everyone near a bang takes off; a few freeze, or stand off and film it
  scare(at, radius = 32, except = null) {
    this.onScare?.(at, radius);
    for (const ped of this.peds) {
      if (ped === except || (ped.state !== 'walk' && ped.state !== 'flee')) continue;
      const far = Math.hypot(ped.pos.x - at.x, ped.pos.z - at.z);
      if (ped.brain || far > radius) continue;
      if (ped.state === 'walk') {
        const r = Math.random();
        ped.react = ped.role !== 'civilian' && ped.role !== 'business' ? null : far > 16 && r < 0.18 ? 'photo' : far < 16 && r < 0.2 ? 'crouch' : null;
        ped.freeze = ped.react ? 2 + Math.random() * 3.5 : 0;
      } else if (far < 9) ped.freeze = 0;
      ped.state = 'flee';
      ped.chat = ped.act = ped.cross = ped.plan = null;
      ped.timer = 6 + Math.random() * 6;
      ped.threat.copy(at);
    }
  }

  update(dt, player, camera) {
    this.frame++;
    look(camera);
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const ped = this.peds[i];
      if (ped.held) continue;              // in his hands: bodies.js has them
      if (ped.deed && (ped.deed.over || ped.ragdoll || ped.rising || !ped.alive || (ped.state === 'flee' && !ped.deed.brave))) { ped.deed.stop(); ped.deed = null; }
      const far = Math.hypot(ped.pos.x - player.x, ped.pos.z - player.z);
      if (!ped.keep && (far > 110 || ped.state === 'down' && (ped.timer > 30 || far > 70))) {
        this.remove(ped);
        continue;
      }
      if (ped.health.step(dt) === 'killed' && ped.alive) { ped.die(); this.onBledOut?.(ped); }
      if (ped.ragdoll || ped.rising) { this.#loose(ped, dt, camera); continue; }
      ped.person.deeds = !!ped.deed;
      if (ped.deed) ped.deed.step(dt);
      if (carry(ped, dt, this.world)) { /* off balance, or getting out of the way */ }
      else if (ped.deed?.lock) { if (!ped.deed.legs) ped.person.move(0); }
      else if (ped.brain) ped.brain(ped, dt);
      else if (ped.state === 'flee') this.#flee(ped, dt);
      else if (ped.state === 'fight') this.#fight(ped, dt, player);
      else if (ped.stare > 0) { ped.stare -= dt; ped.person.play('idle', 0.3); }
      else if (ped.chat) this.#chat(ped, dt);
      else if (ped.post) this.#post(ped, dt);
      else if (ped.route) this.#commute(ped, dt);
      else this.#stroll(ped, dt);
      const root = ped.person.root;
      root.rotation.y = ped.yaw;
      // drawn and animated less the farther off they are
      const d = camera.position.distanceTo(ped.pos);
      // the near ones stay even behind the eye, for their shadows
      root.visible = d < 90 && (d < 9 || seen(ped.pos));
      // in a crowd only the nearest throw one: each is drawn again for it
      const shaded = d < (this.peds.length > 24 ? 13 : 28);
      for (const m of ped.person.meshes) m.castShadow = shaded;
      const every = d < 34 ? 1 : d < 60 ? 2 : 3;
      ped.clock += dt;
      if (root.visible && (this.frame + i) % every === 0) {
        const since = ped.clock;
        ped.person.tick(ped.clock);
        ped.clock = 0;
        if (!ped.reel && !ped.sore) ped.after?.(ped);
        if (d < 30) this.#watch(ped, since, player);
        pose(ped, since, player);
        this.#hurt(ped);
        // jolted back by a blow
        if (ped.flinch > 0) {
          const jolt = Math.sin(Math.min(1, ped.flinch / 0.35) * Math.PI) * 0.6;
          va.set(Math.cos(ped.flinchWay), 0, -Math.sin(ped.flinchWay));
          ped.person.lean('Spine1', va, jolt);
          ped.person.lean('Neck', va, jolt * 0.6);
        }
      }
      ped.flinch = Math.max(0, (ped.flinch || 0) - dt);
      if (ped.shoved) {
        ped.pos.x += ped.shoved.x * dt;
        ped.pos.z += ped.shoved.z * dt;
        this.world.pushCircle(ped.pos, 0.32);
        if (ped.shoved.multiplyScalar(Math.exp(-6 * dt)).lengthSq() < 0.01) ped.shoved = null;
      }
      if (ped.clutch && (ped.clutch.time -= dt) <= 0) ped.clutch = null;
    }
  }

  // heads turn to him as he passes, and all of them if there is a gun out
  #watch(ped, dt, player) {
    const dx = player.x - ped.pos.x, dz = player.z - ped.pos.z;
    const far = Math.hypot(dx, dz);
    ped.nosy ??= Math.random() < 0.4;
    let want = 0;
    if (ped.state === 'walk' && !ped.brain && !ped.chat && !ped.post?.seat && far < (this.armed ? 16 : 5.5) && (this.armed || ped.nosy)) {
      const off = wrap(Math.atan2(dx, dz) - ped.yaw);
      if (Math.abs(off) < 2) want = Math.max(-1.1, Math.min(1.1, off));
    }
    ped.look = (ped.look || 0) + (want - (ped.look || 0)) * damp(5, dt);
    if (Math.abs(ped.look) < 0.01) return;
    ped.person.ease('Neck', UPRIGHT, ped.look * 0.45);
    ped.person.ease('Head', UPRIGHT, ped.look * 0.45);
  }

  // standing talking: one speaks, the other hears it, then they swap
  #chat(ped, dt) {
    const talk = ped.chat, mine = talk.two.indexOf(ped);
    const other = talk.two[1 - mine];
    if (mine === 0) { talk.left -= dt; talk.swap -= dt; }
    if (talk.left <= 0 || other.chat !== talk || !this.peds.includes(other) || other.state !== 'walk' || other.ragdoll) { ped.chat = null; return; }
    if (mine === 0 && talk.swap <= 0) {
      talk.swap = 3 + Math.random() * 3.5;
      talk.turn = 1 - talk.turn;
      talk.say = [pick(talk.turn === 0 ? TALK : HEAR), pick(talk.turn === 1 ? TALK : HEAR)];
    }
    ped.yaw += wrap(Math.atan2(other.pos.x - ped.pos.x, other.pos.z - ped.pos.z) - ped.yaw) * damp(6, dt);
    ped.person.play(talk.say?.[mine] || 'listen', 0.45);
    ped.pos.y += (this.world.floorAt(ped.pos.x, ped.pos.z, ped.up ? ped.pos.y : null, ped.pos.y) - ped.pos.y) * damp(18, dt);
  }

  // someone with a place to be: a counter, a bench, a job of work
  #post(ped, dt) {
    const post = ped.post;
    const far = Math.hypot(post.x - ped.pos.x, post.z - ped.pos.z);
    if (post.seat) {
      // knocked off it, they do not sit straight back down
      if (far > 0.5) { ped.post = null; return; }
      ped.yaw = post.yaw;
      ped.person.play(post.clips[0], 0.4);
      return;
    }
    if (far > (post.close || 0.6)) { ped.walkTo(post.x, post.z, post.speed || 1.3, dt, this.world); return; }
    if ((post.next = (post.next || 0) - dt) <= 0) {
      post.next = 4 + Math.random() * 7;
      post.clip = pick(post.clips);
    }
    ped.yaw += wrap(post.yaw - ped.yaw) * damp(8, dt);
    ped.person.play(post.clip, 0.45);
    ped.pos.y += (this.world.floorAt(ped.pos.x, ped.pos.z, ped.up ? ped.pos.y : null, ped.pos.y) - ped.pos.y) * damp(18, dt);
  }

  #stroll(ped, dt) {
    if (!ped.edge) {
      ped.cross = ped.plan = null;
      this.#settle(ped);
    }
    if (ped.cross) { this.#cross(ped, dt); return; }
    if (ped.act) {
      ped.person.play(ped.act.clip, 0.4);
      if ((ped.act.left -= dt) <= 0) ped.act = null;
      return;
    }
    if (!ped.route && Math.random() < dt / 28) {
      const clip = ped.drunk ? 'idle_drunk' : pick(PASTIMES[ped.role] || PASTIMES.civilian);
      ped.act = { clip, left: 3.5 + Math.random() * 7 };
      return;
    }
    const t = this.kerbs.walk(ped.edge, ped.dir, Math.min(ped.edge.len, ped.s + 1.5), ped.side, ped.off || 0);
    const left = ped.walkTo(t.x, t.z, ped.speed, dt, this.world);
    if (left < 1.7) this.signals.advance(ped, ped.speed * dt * 1.6);
    else if (left > 14) ped.edge = null;
  }

  // back to the nearest pavement, from wherever they have ended up
  #settle(ped) {
    const { x, z } = ped.pos, n = this.nav.nearest(x, z, (e) => !e.fast && !e.quick && !e.ramp) || this.nav.nearest(x, z);
    let side = (x - n.x) * -n.fz + (z - n.z) * n.fx > 0 ? 1 : -1;
    if (!this.kerbs.has(n.edge, 1, side) && this.kerbs.has(n.edge, 1, -side)) side = -side;
    const [a, b] = this.kerbs.ends(n.edge, 1, side), dir = Math.random() < 0.5 ? 1 : -1, s = clamp(n.s, a, b);
    Object.assign(ped, { edge: n.edge, dir, s: dir > 0 ? s : n.edge.len - s, side: side * dir });
  }

  // at a kerb: wait for the white man, then over the stripes
  #cross(ped, dt) {
    const c = ped.cross, lights = this.signals;
    if (!c.go) {
      if (ped.walkTo(c.x0, c.z0, ped.speed, dt, this.world) > 0.7) {
        if ((c.stuck = (c.stuck || 0) + dt) > 12) ped.edge = null;
        return;
      }
      if (!lights.mayGo(c, dt)) {
        ped.person.play('idle', 0.3);
        ped.yaw += wrap(Math.atan2(c.x1 - c.x0, c.z1 - c.z0) - ped.yaw) * damp(6, dt);
        return;
      }
      c.go = true;
      c.stuck = 0;
    }
    // a car he would walk into goes by first
    if (ped.hold > 0) {
      ped.hold -= dt;
      ped.person.move(0);
      return;
    }
    if (ped.walkTo(c.x1, c.z1, lights.hurry(c, ped.pos.x, ped.pos.z, ped.speed), dt, this.world) < 0.8) {
      Object.assign(ped, c.next);
      ped.cross = null;
    } else if ((c.stuck += dt) > 45) ped.edge = null;
  }

  // on the way to work, or home from it: along the pavements and over at the
  // corners like anyone, then in at the door
  #commute(ped, dt) {
    const r = ped.route, last = r.steps.length - 1;
    if (r.door != null) {
      if (ped.walkTo(r.x, r.z, ped.speed, dt, this.world) < 1.3 || (r.door += dt) > 14) ped.arrived = true;
      return;
    }
    if (ped.edge && ped.edge !== r.steps[r.leg]?.edge) {
      const k = r.steps.findIndex((step) => step.edge === ped.edge);
      if (k < 0) { if (!ped.cross) { ped.route = null; return; } } else r.leg = k;
    }
    if (!ped.edge) { ped.route = null; return; }
    if (r.leg === last && !ped.cross) {
      const s = ped.dir > 0 ? r.s : ped.edge.len - r.s, stop = Math.min(s, ped.plan ? ped.plan.at - 0.5 : 1e9);
      if (ped.s >= stop) {
        if (ped.side * ped.dir === r.side || r.over) { r.door = 0; return; }
        r.over = true;                     // it is on the far side of the street
        ped.cross = this.signals.straight(ped);
      }
    }
    this.#stroll(ped, dt);
  }

  #flee(ped, dt) {
    ped.timer -= dt;
    if (ped.freeze > 0) {
      ped.freeze -= dt;
      ped.yaw += wrap(Math.atan2(ped.threat.x - ped.pos.x, ped.threat.z - ped.pos.z) - ped.yaw) * damp(8, dt);
      ped.person.play(ped.react, 0.3);
      return;
    }
    const { x, z } = ped.pos, dx = x - ped.threat.x, dz = z - ped.threat.z;
    // away from it, but not blindly out into the traffic
    if ((ped.veer = (ped.veer || 0) - dt) <= 0) {
      ped.veer = 0.25;
      const way = Math.atan2(dx, dz), road = this.kerbs.surface(x, z) === 1, reach = road ? 6 : 2.4;
      ped.away = way;
      for (const turn of [0, 0.6, -0.6, 1.1, -1.1, 1.6, -1.6]) {
        const what = this.kerbs.surface(x + Math.sin(way + turn) * reach, z + Math.cos(way + turn) * reach);
        if (road ? what === 2 : what !== 1) { ped.away = way + turn; break; }
      }
    }
    ped.walkTo(x + Math.sin(ped.away) * 5, z + Math.cos(ped.away) * 5, 4.2, dt, this.world);
    if (ped.timer <= 0) { ped.state = 'walk'; ped.edge = null; }
  }

  // thrown, lying, or getting up again
  #loose(ped, dt, camera) {
    ped.timer += dt;
    const d = camera.position.distanceTo(ped.pos);
    ped.person.root.visible = d < 90 && (d < 9 || seen(ped.pos));
    if (ped.rising) {
      if (!ped.rising.step(dt)) return;
      ped.yaw = ped.rising.yaw;
      ped.rising = null;
      if (ped.brain) ped.state = 'walk';
      else if (ped.grudge > 0) ped.state = 'fight';
      else { ped.state = 'flee'; ped.timer = 8; }
      ped.edge = null;
      return;
    }
    const doll = ped.ragdoll;
    const living = ped.state !== 'down' && !ped.health.down && ped.health.outCold <= 0;
    // hurt and awake, they move a little where they lie
    doll.writhe = ped.alive && ped.health.down;
    doll.step(dt);
    doll.apply();
    if (living && (doll.gone || (doll.settled && doll.time > 1.1 + Math.max(0, 100 - ped.hp) * 0.035))) {
      ped.ragdoll = null;
      ped.rising = new GetUp(ped.person, this.world);
    }
  }

  // limping, and a hand held to where it hurts
  #hurt(ped) {
    const { person, health, yaw } = ped;
    person.limping = Math.max(...health.limp) > 0.2 || health.hp < 40;
    if (ped.clutch && person.bones.Spine1) {
      person.root.updateWorldMatrix(true, true);
      const sore = person.bones[ped.clutch.part === 'chest' ? 'Spine2' : 'Spine1'].getWorldPosition(new THREE.Vector3());
      const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      sore.addScaledVector(forward, 0.14);
      reach(person, 'R_UpperArm', 'R_Forearm', 'R_Hand', sore, new THREE.Vector3(-Math.cos(yaw), -0.4, Math.sin(yaw)));
      person.lean('Spine1', forward.set(Math.cos(yaw), 0, -Math.sin(yaw)), 0.22);
    }
  }

  // someone who means to make them pay for it
  #fight(ped, dt, player) {
    ped.grudge -= dt;
    const d = Math.hypot(player.x - ped.pos.x, player.z - ped.pos.z);
    ped.swing = Math.max(0, (ped.swing || 0) - dt);
    if (ped.grudge <= 0 || d > 30) { ped.state = 'flee'; ped.timer = 6; ped.threat.copy(player); ped.hostile = false; ped.after = null; return; }
    if (d > 1.25) ped.walkTo(player.x, player.z, 3.6, dt, this.world);
    else {
      ped.person.play('idle', 0.2);
      ped.yaw += wrap(Math.atan2(player.x - ped.pos.x, player.z - ped.pos.z) - ped.yaw) * damp(12, dt);
      if (ped.swing <= 0) { ped.swing = 1.1; this.onPunch?.(ped); }
    }
    ped.after = ped.swing > 0.75 ? (p) => jab(p.person, p.yaw, Math.sin((1.1 - p.swing) / 0.35 * Math.PI)) : null;
  }
}
