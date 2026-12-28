// Where a body can come apart: the fourteen cuts of the Godot game.
// bone -> to: the stretch cut; at: how far along; need: damage that takes it
// off; radius: thickness there; bony: the bone showing; lost: ragdoll parts
// that go with it; solids: bone -> share of it left.
const cut = (bone, to, at, radius, need, bony, lost, solids) => ({ bone, to, at, radius, need, bony, lost, solids });

export const CUTS = {
  head: cut('Neck', 'Head', 0.45, 0.085, 60, 0, [], { Head: 0 }),
  hand_l: cut('L_Forearm', 'L_Hand', 0.92, 0.045, 28, 0.008, [], { L_Forearm: 0.92, L_Hand: 0 }),
  hand_r: cut('R_Forearm', 'R_Hand', 0.92, 0.045, 28, 0.008, [], { R_Forearm: 0.92, R_Hand: 0 }),
  fore_l: cut('L_Forearm', 'L_Hand', 0.2, 0.07, 48, 0.012, ['fore_l'], { L_Forearm: 0, L_Hand: 0 }),
  fore_r: cut('R_Forearm', 'R_Hand', 0.2, 0.07, 48, 0.012, ['fore_r'], { R_Forearm: 0, R_Hand: 0 }),
  arm_l: cut('L_UpperArm', 'L_Forearm', 0.5, 0.085, 66, 0.013, ['fore_l'], { L_UpperArm: 0.5, L_Forearm: 0, L_Hand: 0 }),
  arm_r: cut('R_UpperArm', 'R_Forearm', 0.5, 0.085, 66, 0.013, ['fore_r'], { R_UpperArm: 0.5, R_Forearm: 0, R_Hand: 0 }),
  foot_l: cut('L_Calf', 'L_Foot', 0.86, 0.065, 36, 0.012, ['foot_l'], { L_Calf: 0.86, L_Foot: 0 }),
  foot_r: cut('R_Calf', 'R_Foot', 0.86, 0.065, 36, 0.012, ['foot_r'], { R_Calf: 0.86, R_Foot: 0 }),
  shin_l: cut('L_Calf', 'L_Foot', 0.24, 0.095, 60, 0.017, ['shin_l', 'foot_l'], { L_Calf: 0, L_Foot: 0 }),
  shin_r: cut('R_Calf', 'R_Foot', 0.24, 0.095, 60, 0.017, ['shin_r', 'foot_r'], { R_Calf: 0, R_Foot: 0 }),
  thigh_l: cut('L_Thigh', 'L_Calf', 0.52, 0.13, 90, 0.021, ['shin_l', 'foot_l'], { L_Thigh: 0.52, L_Calf: 0, L_Foot: 0 }),
  thigh_r: cut('R_Thigh', 'R_Calf', 0.52, 0.13, 90, 0.021, ['shin_r', 'foot_r'], { R_Thigh: 0.52, R_Calf: 0, R_Foot: 0 }),
  // the body in two at the waist: both halves fall apart on their own bones
  torso: cut('Spine1', 'Spine2', 0.5, 0.2, 190, 0.024, [], {}),
};

// the bone a blow struck -> the cut it works toward
export const STRUCK = {
  Head: 'head', L_UpperArm: 'arm_l', R_UpperArm: 'arm_r', L_Forearm: 'fore_l', R_Forearm: 'fore_r', L_Hand: 'hand_l', R_Hand: 'hand_r',
  L_Thigh: 'thigh_l', R_Thigh: 'thigh_r', L_Calf: 'shin_l', R_Calf: 'shin_r', L_Foot: 'foot_l', R_Foot: 'foot_r',
  Spine: 'torso', Spine2: 'torso', Pelvis: 'torso',
};
// struck this far down a forearm or shin, it is the hand or foot at stake
export const FAR_END = { fore_l: 'hand_l', fore_r: 'hand_r', shin_l: 'foot_l', shin_r: 'foot_r' };

// 1 whole, 0 gone, between: that much of it from its upper end is still there
export function share(person, bone) {
  let left = 1;
  for (const name of person.severed || []) left = Math.min(left, CUTS[name].solids[bone] ?? 1);
  return left;
}
