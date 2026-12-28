// The pictures of the people, the weapons and the palm, made ready ahead of time
// (tools/pack_skins.py) as ASTC, which the graphics chip reads as it is: a
// quarter of the memory, and nothing to decode while he plays. A plugin for
// GLTFLoader: a model whose pictures are packed never has its own opened. Where
// the browser has no ASTC, or a model was changed since, its own are used.
import * as THREE from 'three';
import { once } from './pace.js';

const index = new Map();          // the sizes of a model's pictures -> its pack

export async function openPacks(renderer) {
  if (!renderer.extensions.has('WEBGL_compressed_texture_astc')) return;
  await Promise.all(['people', 'weapons', 'trees'].map(async (n) => {
    const at = `/assets/models/${n}/packed`;
    try {
      const got = await fetch(`${at}/index.json`);
      if (got.ok) for (const [key, own] of Object.entries(await got.json())) index.set(key, { url: `${at}/${own.file}.tex`, images: own.images });
    } catch { /* they were never packed: the models have their own */ }
  }));
}

async function open(url) {
  const got = await fetch(url);
  if (!got.ok) throw new Error(`${got.status} ${url}`);
  const data = await got.arrayBuffer(), long = new DataView(data).getUint32(0, true), body = 4 + long;
  return { data, body, head: JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long))) };
}

export function packed(parser) {
  const { json } = parser;
  const own = index.get((json.images || []).map((i) => json.bufferViews?.[i.bufferView]?.byteLength).join('-'));
  const made = new Map();
  let file = null;
  const texture = async (i) => {
    file ||= open(own.url);
    const { data, body, head } = await file, { w, h, levels } = head[i];
    const mips = levels.map(([at, size], k) => ({ data: new Uint8Array(data, body + at, size), width: Math.max(1, w >> k), height: Math.max(1, h >> k) }));
    const t = new THREE.CompressedTexture(mips, w, h, THREE.RGBA_ASTC_4x4_Format);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return once(t);
  };
  return {
    name: 'FH_packed',
    loadTexture(n) {
      const i = json.textures[n].source ?? json.textures[n].extensions?.EXT_texture_webp?.source;
      if (!own?.images.includes(i)) return null;
      if (!made.has(i)) made.set(i, texture(i));
      return made.get(i);
    },
  };
}
