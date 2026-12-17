import type { HandGripMode } from '@repo/workout/ui/mannequin-breath';
import * as THREE from 'three';

export type CanonBone =
  | 'hips'
  | 'spine'
  | 'spine1'
  | 'spine2'
  | 'neck'
  | 'head'
  | 'headTop'
  | 'shoulderL'
  | 'armL'
  | 'foreArmL'
  | 'handL'
  | 'shoulderR'
  | 'armR'
  | 'foreArmR'
  | 'handR'
  | 'upLegL'
  | 'legL'
  | 'footL'
  | 'toeL'
  | 'toeEndL'
  | 'upLegR'
  | 'legR'
  | 'footR'
  | 'toeR'
  | 'toeEndR';

export type RideIKTargets = {
  readonly pedL: THREE.Vector3;
  readonly pedR: THREE.Vector3;
  readonly barL: THREE.Vector3;
  readonly barR: THREE.Vector3;
  readonly saddleTopY: number;
};

export type BoneRest = {
  readonly bone: THREE.Bone;
  readonly restWorldQ: THREE.Quaternion;
  readonly restLocalQ: THREE.Quaternion;
  readonly restDir: THREE.Vector3;
  readonly restPole: THREE.Vector3;
  readonly childLen: number;
};

export type FingerEntry = {
  readonly bone: THREE.Bone;
  readonly restQ: THREE.Quaternion;
  readonly axis: THREE.Vector3;
  readonly curlSign: number;
  readonly seg: number;
};

const BONE_ALIASES: globalThis.Record<CanonBone, ReadonlyArray<string>> = {
  hips: ['mixamorighips', 'hips', 'pelvis'],
  spine: ['mixamorigspine', 'spine', 'spine_01'],
  spine1: ['mixamorigspine1', 'spine1', 'spine_02'],
  spine2: ['mixamorigspine2', 'spine2', 'spine_03'],
  neck: ['mixamorigneck', 'neck', 'neck_01'],
  head: ['mixamorighead', 'head'],
  headTop: ['mixamorigheadtop_end', 'headtop_end', 'head_leaf'],
  shoulderL: ['mixamorigleftshoulder', 'leftshoulder', 'clavicle_l'],
  armL: ['mixamorigleftarm', 'leftarm', 'upperarm_l'],
  foreArmL: ['mixamorigleftforearm', 'leftforearm', 'lowerarm_l'],
  handL: ['mixamoriglefthand', 'lefthand', 'hand_l'],
  shoulderR: ['mixamorigrightshoulder', 'rightshoulder', 'clavicle_r'],
  armR: ['mixamorigrightarm', 'rightarm', 'upperarm_r'],
  foreArmR: ['mixamorigrightforearm', 'rightforearm', 'lowerarm_r'],
  handR: ['mixamorigrighthand', 'righthand', 'hand_r'],
  upLegL: ['mixamorigleftupleg', 'leftupleg', 'thigh_l'],
  legL: ['mixamorigleftleg', 'leftleg', 'calf_l'],
  footL: ['mixamorigleftfoot', 'leftfoot', 'foot_l'],
  toeL: ['mixamoriglefttoebase', 'lefttoebase', 'ball_l'],
  toeEndL: ['mixamoriglefttoe_end', 'lefttoe_end', 'ball_leaf_l'],
  upLegR: ['mixamorigrightupleg', 'rightupleg', 'thigh_r'],
  legR: ['mixamorigrightleg', 'rightleg', 'calf_r'],
  footR: ['mixamorigrightfoot', 'rightfoot', 'foot_r'],
  toeR: ['mixamorigrighttoebase', 'righttoebase', 'ball_r'],
  toeEndR: ['mixamorigrighttoe_end', 'righttoe_end', 'ball_leaf_r'],
};

const CANON_BONE_LIST: ReadonlyArray<CanonBone> = [
  'hips',
  'spine',
  'spine1',
  'spine2',
  'neck',
  'head',
  'headTop',
  'shoulderL',
  'armL',
  'foreArmL',
  'handL',
  'shoulderR',
  'armR',
  'foreArmR',
  'handR',
  'upLegL',
  'legL',
  'footL',
  'toeL',
  'upLegR',
  'legR',
  'footR',
  'toeR',
];

export function collectRigBones(sceneRoot: THREE.Object3D): {
  readonly bones: Map<CanonBone, THREE.Bone>;
  readonly allBones: ReadonlyArray<THREE.Bone>;
} {
  const byNormName = new Map<string, THREE.Bone>();
  const allBones: THREE.Bone[] = [];
  sceneRoot.traverse((o) => {
    if (o instanceof THREE.Bone) {
      byNormName.set(o.name.replaceAll(/[:\s]/gu, '').toLowerCase(), o);
      allBones.push(o);
    }
  });
  const bones = new Map<CanonBone, THREE.Bone>();
  for (const canon of CANON_BONE_LIST) {
    for (const alias of BONE_ALIASES[canon]) {
      const hit = byNormName.get(alias);
      if (hit) {
        bones.set(canon, hit);
        break;
      }
    }
  }
  return { bones, allBones };
}

function fingerCurlSign(
  isThumb: boolean,
  isLeft: boolean,
  nonThumbSign: number,
  thumbMag: number,
): number {
  if (!isThumb) {
    return nonThumbSign;
  }
  return isLeft ? -thumbMag : thumbMag;
}

export function collectFingers(allBones: ReadonlyArray<THREE.Bone>): ReadonlyArray<FingerEntry> {
  const fingers: FingerEntry[] = [];
  for (const bone of allBones) {
    const low = bone.name.replaceAll(/[:\s]/gu, '').toLowerCase();
    const mMix = /^(?:mixamorig)?(left|right)hand(index|middle|ring|pinky|thumb)([123])$/u.exec(
      low,
    );
    const mM2m = /^(index|middle|ring|pinky|thumb)_0([123])_([lr])$/u.exec(low);
    if (mMix) {
      const isThumb = mMix[2] === 'thumb';
      fingers.push({
        bone,
        restQ: bone.quaternion.clone(),
        axis: isThumb ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0),
        curlSign: fingerCurlSign(isThumb, mMix[1] === 'left', 1, 0.42),
        seg: Number(mMix[3]),
      });
    } else if (mM2m) {
      const isThumb = mM2m[1] === 'thumb';
      fingers.push({
        bone,
        restQ: bone.quaternion.clone(),
        axis: isThumb ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0),
        curlSign: fingerCurlSign(isThumb, mM2m[3] === 'l', 0.85, 0.4),
        seg: Number(mM2m[2]),
      });
    }
  }
  return fingers;
}

export function handCurlAmount(handPose: HandGripMode): number {
  if (handPose === 'grip') {
    return 0.88;
  }
  if (handPose === 'open') {
    return -0.06;
  }
  return 0.22;
}

export function recordRestBone(
  bones: ReadonlyMap<CanonBone, THREE.Bone>,
  rest: Map<CanonBone, BoneRest>,
  name: CanonBone,
  childName: CanonBone | null,
  restPole: THREE.Vector3,
): void {
  const b = bones.get(name);
  if (!b) {
    return;
  }
  const c = childName ? bones.get(childName) : null;
  const wp = new THREE.Vector3();
  const cp = new THREE.Vector3();
  const wq = new THREE.Quaternion();
  b.getWorldPosition(wp);
  b.getWorldQuaternion(wq);
  let dir = new THREE.Vector3(0, 1, 0);
  let childLen = 0.2;
  if (c) {
    c.getWorldPosition(cp);
    const diff = cp.sub(wp);
    childLen = Math.max(0.02, diff.length());
    dir = diff.divideScalar(childLen);
  }
  const pole = restPole.clone().addScaledVector(dir, -restPole.dot(dir));
  if (pole.lengthSq() < 1e-4) {
    pole.set(0, 1, 0).addScaledVector(dir, -dir.y);
  }
  pole.normalize();
  rest.set(name, {
    bone: b,
    restWorldQ: wq,
    restLocalQ: b.quaternion.clone(),
    restDir: dir,
    restPole: pole,
    childLen,
  });
}
