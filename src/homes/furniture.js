// The loose things in open rooms: the forge's scans, each drawn once for all the
// places it stands. A model is fetched the first time a room has one.
import * as THREE from 'three';
import { once } from '../pace.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MOST = 48, SIDE = 512;
export class Furniture {
  constructor(scene) { this.scene = scene; this.kinds = new Map(); this.loader = new GLTFLoader(); this.rooms = []; }

  // a speck of each sort of material they come in, as they are laid out in their files
  samples() {
    const dot = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1), g = new THREE.BufferGeometry();
    dot.needsUpdate = true;
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(12), 4), 3, 0, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
    g.setIndex([0, 1, 2]);
    const most = { aoMap: dot, roughnessMap: dot, metalnessMap: dot, side: THREE.DoubleSide }, clear = { transparent: true, depthWrite: false };
    return [{ map: dot, normalMap: dot }, { map: dot }, { map: dot, normalMap: dot, ...clear }, clear].map((own) => {
      const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ ...most, ...own }), 1);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }

  // `rooms`: [{ matrix, things: [[id, x, y, z, yaw, size]] }]
  set(rooms) {
    this.rooms = rooms;
    const lists = new Map(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), k = new THREE.Vector3();
    for (const { matrix, things } of rooms) for (const [id, x, y, z, yaw, size] of things) {
      if (!lists.has(id)) lists.set(id, []);
      lists.get(id).push(new THREE.Matrix4().compose(p.set(x, y, z), q.setFromAxisAngle(up, yaw || 0), k.setScalar(size || 1)).premultiply(matrix));
    }
    for (const [id, kind] of this.kinds) if (kind.parts) for (const mesh of kind.parts) { const list = lists.get(id) || []; mesh.count = Math.min(MOST, list.length); mesh.visible = mesh.count > 0; for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, mesh.userData.own ? list[i].clone().multiply(mesh.userData.own) : list[i]); mesh.instanceMatrix.needsUpdate = true; }
    for (const id of lists.keys()) if (!this.kinds.has(id)) this.#fetch(id);
  }

  async #fetch(id) {
    const kind = { parts: null };
    this.kinds.set(id, kind);
    // two at a time: they are read off the disk while he walks
    while (this.busy >= 2) await new Promise((ok) => setTimeout(ok, 40));
    this.busy = (this.busy || 0) + 1;
    try {
      const { scene } = await this.loader.loadAsync(`/assets/models/forge/${id}.glb`);
      scene.updateMatrixWorld(true);
      const nodes = scene.children.length === 1 && !/^v\d+_\d$/.test(scene.children[0].name) ? scene.children[0].children : scene.children;
      const pick = nodes.find((n) => n.name === 'v0_1') || nodes.find((n) => n.name === 'v0_0') || nodes[0], parts = [];
      pick.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[key]) m[key] = this.#smaller(m[key]);
        const mesh = new THREE.InstancedMesh(o.geometry, m, MOST);
        mesh.userData.own = o.matrixWorld.equals(new THREE.Matrix4()) ? null : o.matrixWorld.clone();
        mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false;
        this.scene.add(mesh);
        parts.push(mesh);
      });
      kind.parts = parts;
      this.set(this.rooms);
    } catch (e) { console.warn('no furniture model', id, e.message); }
    this.busy--;
  }

  // half a metre from the lens they were sharp; across a room this is plenty
  #smaller(t) {
    const from = t.image;
    if (t.userData.small) return t.userData.small;
    if (!from || Math.max(from.width, from.height) <= SIDE) return t;
    const c = document.createElement('canvas'), s = SIDE / Math.max(from.width, from.height);
    c.width = Math.round(from.width * s); c.height = Math.round(from.height * s);
    c.getContext('2d').drawImage(from, 0, 0, c.width, c.height);
    const n = t.clone(); n.source = new (THREE.TextureSource || THREE.Source)(c); n.needsUpdate = true; from.close?.();
    return (t.userData.small = once(n));
  }
}
