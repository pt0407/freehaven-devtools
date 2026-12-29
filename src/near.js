// Places far from the map's zero, drawn as finely as places near it.
//
// The graphics chip counts in about seven digits. Ninety kilometres out, as in
// Atlanta, that is steps of a centimetre: a tree or a sleeve jumps by one with every
// move of the camera, and light/picture.js, which adds frames up, makes a blur of it.
// Subtracting two such numbers is exact, though. So whatever stands in the world by
// its own numbers is measured from a round spot near the eye (shade.js does it), and
// skeletons are handed over measured from there. New York City gains nothing by it
// and loses nothing.
import { Matrix4, Skeleton, SkinnedMesh, Vector4 } from 'three';

// where that spot is, and whether the shaders are to use it; and the camera's view of things measured from there
export const near = { value: new Vector4() }, nearView = { value: new Matrix4() };
const spot = near.value, ROUND = 128;

// `camera`: about to be drawn from there. None: whoever draws next has a camera of its own
export function nearby(camera) {
  if (!camera) { spot.w = 0; return; }
  const { elements: e } = camera.matrixWorld;
  if (Math.abs(e[12] - spot.x) > ROUND || Math.abs(e[14] - spot.z) > ROUND) { spot.x = Math.round(e[12] / ROUND) * ROUND; spot.z = Math.round(e[14] / ROUND) * ROUND; }
  spot.w = 1;
  const v = nearView.value.copy(camera.matrixWorldInverse).elements;
  for (let i = 12; i < 15; i++) v[i] += v[i - 12] * spot.x + v[i - 4] * spot.z;
}

const bone = new Matrix4(), none = new Matrix4();
Skeleton.prototype.update = function () {
  const { bones, boneInverses, boneMatrices, boneTexture } = this;
  for (let i = 0; i < bones.length; i++) {
    bone.multiplyMatrices(bones[i] ? bones[i].matrixWorld : none, boneInverses[i]);
    bone.elements[12] -= spot.x; bone.elements[14] -= spot.z;
    bone.toArray(boneMatrices, i * 16);
  }
  if (boneTexture !== null) boneTexture.needsUpdate = true;
};
// (every skin that shows gets this once a picture: tree.js)
const placed = SkinnedMesh.prototype.updateMatrixWorld;
SkinnedMesh.prototype.updateMatrixWorld = function (force) {
  placed.call(this, force);
  const e = this.bindMatrixInverse.elements;
  for (let i = 12; i < 15; i++) e[i] += e[i - 12] * spot.x + e[i - 4] * spot.z;
};
// a corner of a skin worked out here has nothing to do with the chip
const bent = SkinnedMesh.prototype.applyBoneTransform;
SkinnedMesh.prototype.applyBoneTransform = function (index, target) {
  bent.call(this, index, target);
  const e = this.bindMatrixInverse.elements, k = target.isVector4 ? target.w : 1;
  target.x -= k * (e[0] * spot.x + e[8] * spot.z); target.y -= k * (e[1] * spot.x + e[9] * spot.z); target.z -= k * (e[2] * spot.x + e[10] * spot.z);
  return target;
};
