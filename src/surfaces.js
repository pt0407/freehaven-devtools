// The scanned surfaces the forge packed (assets/models/forge/cloths): plaster,
// boards, tile, carpet. Each is asked for by name and painted any colour; the
// pictures arrive a moment later, and till then it is its own average.
import * as THREE from 'three';
import { once } from './pace.js';

const AT = '/assets/models/forge/cloths/';
let index = null, astc = false, sharp = 4;
const pictures = new Map();

export async function openSurfaces(renderer) {
  astc = renderer.extensions.has('WEBGL_compressed_texture_astc');
  sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  index = await (await fetch(`${AT}index.json`)).json();
}

async function fetchPicture(name, kind) {
  const srgb = kind === 'color';
  let map;
  if (astc) {
    const data = await (await fetch(`${AT}${name}-${kind}.tex`)).arrayBuffer();
    const long = new DataView(data).getUint32(0, true), body = 4 + long;
    const [{ w, h, levels }] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long)));
    const mips = levels.map(([at, size], i) => ({ data: new Uint8Array(data, body + at, size), width: Math.max(1, w >> i), height: Math.max(1, h >> i) }));
    map = new THREE.CompressedTexture(mips, w, h, THREE.RGBA_ASTC_4x4_Format);
    map.minFilter = mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    map.magFilter = THREE.LinearFilter;
    once(map);
  } else map = await new THREE.TextureLoader().loadAsync(`${AT}${name}-${kind}.webp`);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = sharp;
  map.needsUpdate = true;
  return map;
}

const picture = (name, kind) => {
  const key = `${name}-${kind}`;
  if (!pictures.has(key)) pictures.set(key, fetchPicture(name, kind));
  return pictures.get(key);
};

// how many metres one repeat of it covers
export const span = (name) => index?.[name]?.tile || 2;

// `paint` is what it should come out as, on the whole; null keeps its own colour
// and `even` says how much of its own staining to leave out
export function surface(name, paint = null, { rough = 1, bump = 1, even = 0 } = {}) {
  const own = index?.[name] || { mean: [0.5, 0.5, 0.5], maps: [] };
  const mean = new THREE.Color(...own.mean), want = paint == null ? mean.clone() : new THREE.Color(paint);
  const m = new THREE.MeshStandardMaterial({ color: want, roughness: 0.7 * rough });
  if (even) {
    const calm = { value: new THREE.Vector4(...own.mean, even) };
    m.onBeforeCompile = (shader) => {
      shader.uniforms.calm = calm;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 calm;')
        .replace('#include <map_fragment>', '#ifdef USE_MAP\n  diffuseColor.rgb *= mix(texture2D(map, vMapUv).rgb, calm.rgb, calm.a);\n#endif');
    };
    m.customProgramCacheKey = () => 'even';
  }
  // what light bounces off it as, for roomlight.js
  m.userData.mean = want.toArray();
  let gone = false;
  m.addEventListener('dispose', () => { gone = true; });
  m.userData.ready = Promise.all(own.maps.map((kind) => picture(name, kind).then((map) => [kind, map]))).then((list) => {
    if (gone) return;
    for (const [kind, map] of list) {
      if (kind === 'color') { m.map = map; m.color.setRGB(want.r / mean.r, want.g / mean.g, want.b / mean.b); }
      if (kind === 'normal') { m.normalMap = map; m.normalScale.setScalar(bump); }
      if (kind === 'arm') { m.roughnessMap = m.aoMap = map; m.roughness = rough; }
    }
    m.needsUpdate = true;
  }).catch(() => {});
  return m;
}

// texture coordinates in metres, off whichever way each face looks
export function measured(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    uv[i * 2] = (x > y && x > z ? p.getZ(i) : p.getX(i)) / tile;
    uv[i * 2 + 1] = (y > x && y > z ? p.getZ(i) : p.getY(i)) / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
