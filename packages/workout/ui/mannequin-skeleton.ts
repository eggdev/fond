import type {
  BoneDef,
  BoneLengthError,
  BoneLengthMap,
  CameraPreset,
  JointClearances,
  JointName,
  KneeBends,
  Pose,
  ProjectedPose,
  PropWorld,
  Rider,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import * as MannequinRide from '@repo/workout/ui/mannequin-ride';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export const BONES: ReadonlyArray<BoneDef> = [
  ['chest', 'pelvis', 0.45],
  ['head', 'chest', 0.23],
  ['shoulder_l', 'chest', 0.18],
  ['elbow_l', 'shoulder_l', 0.29],
  ['hand_l', 'elbow_l', 0.27],
  ['shoulder_r', 'chest', 0.18],
  ['elbow_r', 'shoulder_r', 0.29],
  ['hand_r', 'elbow_r', 0.27],
  ['hip_l', 'pelvis', 0.09],
  ['knee_l', 'hip_l', 0.44],
  ['ankle_l', 'knee_l', 0.42],
  ['toe_l', 'ankle_l', 0.16],
  ['hip_r', 'pelvis', 0.09],
  ['knee_r', 'hip_r', 0.44],
  ['ankle_r', 'knee_r', 0.42],
  ['toe_r', 'ankle_r', 0.16],
];

export const JOINTS: ReadonlyArray<JointName> = [
  'pelvis',
  'chest',
  'head',
  'shoulder_l',
  'elbow_l',
  'hand_l',
  'shoulder_r',
  'elbow_r',
  'hand_r',
  'hip_l',
  'knee_l',
  'ankle_l',
  'toe_l',
  'hip_r',
  'knee_r',
  'ankle_r',
  'toe_r',
];

const JOINT_SET = new Set<string>(JOINTS);

export function isJointName(value: string): value is JointName {
  return JOINT_SET.has(value);
}

export const CONTACT_RADIUS: globalThis.Record<JointName, number> = {
  pelvis: 0.1,
  chest: 0.07,
  head: 0.1,
  shoulder_l: 0.06,
  shoulder_r: 0.06,
  elbow_l: 0.04,
  elbow_r: 0.04,
  hand_l: 0.03,
  hand_r: 0.03,
  hip_l: 0.09,
  hip_r: 0.09,
  knee_l: 0.05,
  knee_r: 0.05,
  ankle_l: 0.06,
  ankle_r: 0.06,
  toe_l: 0.02,
  toe_r: 0.02,
};

export const HEAD_RADIUS = 0.1;

export const MIRROR_JOINT: globalThis.Record<JointName, JointName> = {
  pelvis: 'pelvis',
  chest: 'chest',
  head: 'head',
  shoulder_l: 'shoulder_r',
  elbow_l: 'elbow_r',
  hand_l: 'hand_r',
  shoulder_r: 'shoulder_l',
  elbow_r: 'elbow_l',
  hand_r: 'hand_l',
  hip_l: 'hip_r',
  knee_l: 'knee_r',
  ankle_l: 'ankle_r',
  toe_l: 'toe_r',
  hip_r: 'hip_l',
  knee_r: 'knee_l',
  ankle_r: 'ankle_l',
  toe_r: 'toe_l',
};

export const BONE_LENGTH: BoneLengthMap = {
  chest: 0.45,
  head: 0.23,
  shoulder_l: 0.18,
  elbow_l: 0.29,
  hand_l: 0.27,
  shoulder_r: 0.18,
  elbow_r: 0.29,
  hand_r: 0.27,
  hip_l: 0.09,
  knee_l: 0.44,
  ankle_l: 0.42,
  toe_l: 0.16,
  hip_r: 0.09,
  knee_r: 0.44,
  ankle_r: 0.42,
  toe_r: 0.16,
};

export const RIDER: Rider = MannequinRide.createRider(BONE_LENGTH);

export const CAMERA_YAW: globalThis.Record<CameraPreset, number> = {
  side: 18,
  three_quarter: 40,
  front: 72,
};
export const PREVIEW_VIEWS = { side: 0, front: 90 } as const;
export const CAMERA_PITCH = 12;

const BREATH_DEPTH_M = 0.018;
export const BREATH_PERIOD_S = 4.5;
export const PIN_TOUCH_M = 0.04;

export function copyPose(pose: Pose): Pose {
  return {
    pelvis: Vec.cloneVec3(pose.pelvis),
    chest: Vec.cloneVec3(pose.chest),
    head: Vec.cloneVec3(pose.head),
    shoulder_l: Vec.cloneVec3(pose.shoulder_l),
    elbow_l: Vec.cloneVec3(pose.elbow_l),
    hand_l: Vec.cloneVec3(pose.hand_l),
    shoulder_r: Vec.cloneVec3(pose.shoulder_r),
    elbow_r: Vec.cloneVec3(pose.elbow_r),
    hand_r: Vec.cloneVec3(pose.hand_r),
    hip_l: Vec.cloneVec3(pose.hip_l),
    knee_l: Vec.cloneVec3(pose.knee_l),
    ankle_l: Vec.cloneVec3(pose.ankle_l),
    toe_l: Vec.cloneVec3(pose.toe_l),
    hip_r: Vec.cloneVec3(pose.hip_r),
    knee_r: Vec.cloneVec3(pose.knee_r),
    ankle_r: Vec.cloneVec3(pose.ankle_r),
    toe_r: Vec.cloneVec3(pose.toe_r),
  };
}

export function correctBones(raw: Pose): Pose {
  const out = copyPose(raw);
  out.pelvis = Vec.cloneVec3(raw.pelvis);
  for (const [joint, parent, len] of BONES) {
    const direction = Vec.normalize(Vec.sub(raw[joint], out[parent])) ??
      Vec.normalize(Vec.sub(raw[joint], raw[parent])) ?? [0, -1, 0];
    out[joint] = Vec.add(out[parent], Vec.scale(direction, len));
  }
  return out;
}

export function supportHeight(world: PropWorld, x: number, z: number): number {
  let h = 0;
  for (const s of world.surfaces) {
    if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.top > h) {
      h = s.top;
    }
  }
  return h;
}

export function clearanceOf(pose: Pose, joint: JointName, world: PropWorld | null = null): number {
  const p = pose[joint];
  return world
    ? p[1] - CONTACT_RADIUS[joint] - supportHeight(world, p[0], p[2])
    : p[1] - CONTACT_RADIUS[joint];
}

export function floorClearance(pose: Pose, world: PropWorld | null = null): number {
  let lowest = Infinity;
  for (const joint of JOINTS) {
    lowest = Math.min(lowest, clearanceOf(pose, joint, world));
  }
  return lowest;
}

export function ground(pose: Pose, lift = 0, world: PropWorld | null = null): Pose {
  const dy = lift - floorClearance(pose, world);
  const out = copyPose(pose);
  for (const joint of JOINTS) {
    const p = pose[joint];
    out[joint] = [p[0], p[1] + dy, p[2]];
  }
  return out;
}

export function normalizePose(raw: Pose, lift = 0): Pose {
  return ground(correctBones(raw), lift);
}

export function mirrorPose(pose: Pose): Pose {
  const out = copyPose(pose);
  for (const joint of JOINTS) {
    const p = pose[joint];
    out[MIRROR_JOINT[joint]] = [p[0], p[1], -p[2]];
  }
  return out;
}

export function rotatePose(pose: Pose, degrees: number): Pose {
  if (!degrees) {
    return pose;
  }
  const a = Vec.rad(degrees);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out = copyPose(pose);
  for (const joint of JOINTS) {
    const [x, y, z] = pose[joint];
    out[joint] = [x * c + z * s, y, -x * s + z * c];
  }
  return out;
}

export function bodyForward(pose: Pose): Vec3 {
  const spine = Vec.sub(pose.chest, pose.pelvis);
  const right = Vec.sub(pose.hip_r, pose.hip_l);
  return Vec.normalize(Vec.cross(spine, right)) ?? [1, 0, 0];
}

export function meanJointDistance(a: Pose, b: Pose): number {
  let total = 0;
  for (const joint of JOINTS) {
    total += Vec.length(Vec.sub(a[joint], b[joint]));
  }
  return total / JOINTS.length;
}

export function breathe(pose: Pose, seconds: number): Pose {
  const up = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const fwd = bodyForward(pose);
  const wave = Math.sin((2 * Math.PI * seconds) / BREATH_PERIOD_S);
  const lift = Vec.scale(up, BREATH_DEPTH_M * wave);
  const expand = Vec.scale(fwd, BREATH_DEPTH_M * 0.45 * wave);
  const raw = copyPose(pose);
  raw.chest = Vec.add(Vec.add(raw.chest, lift), expand);
  for (const joint of ['shoulder_l', 'shoulder_r', 'head'] as const) {
    raw[joint] = Vec.add(Vec.add(raw[joint], lift), Vec.scale(expand, 0.6));
  }
  return correctBones(raw);
}

export function projectPoint(p: Vec3, yawDegrees: number, pitchDegrees = CAMERA_PITCH): Vec3 {
  const yaw = Vec.rad(yawDegrees);
  const pitch = Vec.rad(pitchDegrees);
  const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const toward: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
  const h = Vec.dot(p, toward);
  return [
    Vec.dot(p, right),
    p[1] * Math.cos(pitch) - h * Math.sin(pitch),
    h * Math.cos(pitch) + p[1] * Math.sin(pitch),
  ];
}

export function projectPose(
  pose: Pose,
  yawDegrees: number,
  pitchDegrees = CAMERA_PITCH,
): ProjectedPose {
  const proj = (j: JointName): Vec3 => projectPoint(pose[j], yawDegrees, pitchDegrees);
  return {
    pelvis: proj('pelvis'),
    chest: proj('chest'),
    head: proj('head'),
    shoulder_l: proj('shoulder_l'),
    elbow_l: proj('elbow_l'),
    hand_l: proj('hand_l'),
    shoulder_r: proj('shoulder_r'),
    elbow_r: proj('elbow_r'),
    hand_r: proj('hand_r'),
    hip_l: proj('hip_l'),
    knee_l: proj('knee_l'),
    ankle_l: proj('ankle_l'),
    toe_l: proj('toe_l'),
    hip_r: proj('hip_r'),
    knee_r: proj('knee_r'),
    ankle_r: proj('ankle_r'),
    toe_r: proj('toe_r'),
  };
}

export function boneLengthErrors(raw: Pose): BoneLengthError[] {
  return BONES.map(([joint, parent, len]) => {
    const authored = Vec.length(Vec.sub(raw[joint], raw[parent]));
    return { joint, parent, authored, expected: len, share: Math.abs(authored - len) / len };
  });
}

export function kneeBends(pose: Pose): KneeBends {
  const right = Vec.normalize(Vec.sub(pose.hip_r, pose.hip_l)) ?? [0, 0, 1];
  const bend = (hip: JointName, knee: JointName, ankle: JointName): number => {
    const thigh = Vec.normalize(Vec.sub(pose[knee], pose[hip])) ?? [0, -1, 0];
    const shin = Vec.normalize(Vec.sub(pose[ankle], pose[knee])) ?? [0, -1, 0];
    return (-Math.asin(Vec.clamp(Vec.dot(Vec.cross(thigh, shin), right), -1, 1)) * 180) / Math.PI;
  };
  return {
    left: bend('hip_l', 'knee_l', 'ankle_l'),
    right: bend('hip_r', 'knee_r', 'ankle_r'),
  };
}

export function jointClearances(pose: Pose): JointClearances {
  return {
    pelvis: pose.pelvis[1] - CONTACT_RADIUS.pelvis,
    chest: pose.chest[1] - CONTACT_RADIUS.chest,
    head: pose.head[1] - CONTACT_RADIUS.head,
    shoulder_l: pose.shoulder_l[1] - CONTACT_RADIUS.shoulder_l,
    elbow_l: pose.elbow_l[1] - CONTACT_RADIUS.elbow_l,
    hand_l: pose.hand_l[1] - CONTACT_RADIUS.hand_l,
    shoulder_r: pose.shoulder_r[1] - CONTACT_RADIUS.shoulder_r,
    elbow_r: pose.elbow_r[1] - CONTACT_RADIUS.elbow_r,
    hand_r: pose.hand_r[1] - CONTACT_RADIUS.hand_r,
    hip_l: pose.hip_l[1] - CONTACT_RADIUS.hip_l,
    knee_l: pose.knee_l[1] - CONTACT_RADIUS.knee_l,
    ankle_l: pose.ankle_l[1] - CONTACT_RADIUS.ankle_l,
    toe_l: pose.toe_l[1] - CONTACT_RADIUS.toe_l,
    hip_r: pose.hip_r[1] - CONTACT_RADIUS.hip_r,
    knee_r: pose.knee_r[1] - CONTACT_RADIUS.knee_r,
    ankle_r: pose.ankle_r[1] - CONTACT_RADIUS.ankle_r,
    toe_r: pose.toe_r[1] - CONTACT_RADIUS.toe_r,
  };
}
