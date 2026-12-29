import type { Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import * as Ecorche from '@repo/workout/ui/art-stage-cut3d-ecorche';
import type { FiberGroup } from '@repo/workout/ui/art-stage-cut3d-ecorche';
import * as Cut3dLimbs from '@repo/workout/ui/art-stage-cut3d-limbs';
import * as HandGrip from '@repo/workout/ui/art-stage-hand-grip';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const R = Ecorche.REST_POSE;
const REST_HAND_L = Cut3dLimbs.computeRestHandLandmarks(R, 'l');
const REST_HAND_R = Cut3dLimbs.computeRestHandLandmarks(R, 'r');

export const NUM_BONES = 22;

export const BONE_SEGS: ReadonlyArray<readonly [Vec3, Vec3, number]> = [
  [[0, 0.86, 0], [0, 0.99, 0], 0.11],
  [[0, 0.99, 0], [0, 1.2, 0], 0.11],
  [[0, 1.2, 0], [0, 1.42, 0], 0.12],
  [[0, 1.45, 0], [0, 1.69, 0], 0.08],
  [R.shoulder_l, R.elbow_l, 0.052],
  [R.elbow_l, REST_HAND_L.wrist, 0.044],
  [R.shoulder_r, R.elbow_r, 0.052],
  [R.elbow_r, REST_HAND_R.wrist, 0.044],
  [R.hip_l, R.knee_l, 0.068],
  [R.knee_l, R.ankle_l, 0.052],
  [Vec.add(R.ankle_l, [-0.035, -0.04, 0]), Vec.add(R.toe_l, [0.03, -0.004, 0]), 0.044],
  [R.hip_r, R.knee_r, 0.068],
  [R.knee_r, R.ankle_r, 0.052],
  [Vec.add(R.ankle_r, [-0.035, -0.04, 0]), Vec.add(R.toe_r, [0.03, -0.004, 0]), 0.044],
  [REST_HAND_L.wrist, REST_HAND_L.knuckles, 0.03],
  [REST_HAND_L.knuckles, REST_HAND_L.pipKnuckles, 0.025],
  [REST_HAND_L.pipKnuckles, REST_HAND_L.fingerTip, 0.024],
  [REST_HAND_L.thumbCmc, REST_HAND_L.thumbTip, 0.02],
  [REST_HAND_R.wrist, REST_HAND_R.knuckles, 0.03],
  [REST_HAND_R.knuckles, REST_HAND_R.pipKnuckles, 0.025],
  [REST_HAND_R.pipKnuckles, REST_HAND_R.fingerTip, 0.024],
  [REST_HAND_R.thumbCmc, REST_HAND_R.thumbTip, 0.02],
];

const ARM_REST_AXIS: Vec3 = Vec.normalize(Vec.sub(R.hand_r, R.shoulder_r)) ?? [0, -1, 0];
const ARM_REST_ORTHO: Vec3 = Vec.normalize(Vec.cross(ARM_REST_AXIS, [1, 0, 0])) ?? [0, 1, 0];

const FIBER_UV_BY_GROUP: globalThis.Record<
  FiberGroup,
  (x: number, y: number, z: number, az: number) => readonly [number, number]
> = {
  armor: (x, y, _z, az) => [az, y + x * 0.1],
  chest: (_x, y, _z, az) => [
    Math.atan2(y - 1.335, -(az - 0.168)) * 0.12,
    Math.hypot(az - 0.168, y - 1.335),
  ],
  lats: (_x, y, _z, az) => [
    Math.atan2(y - 1.33, -(az - 0.17)) * 0.15,
    Math.hypot(az - 0.17, y - 1.33),
  ],
  traps: (_x, y, _z, az) => [
    Math.atan2(y - 1.33, -(az - 0.17)) * 0.15,
    Math.hypot(az - 0.17, y - 1.33),
  ],
  neck: (x, y, z) => [z * 0.9 + x * 0.25, y],
  glutes: (_x, y, _z, az) => [0.65 * y + 0.76 * az, -0.76 * y + 0.65 * az],
  abs: (_x, y, _z, az) => [az, y],
  oblique: (x, y) => [0.72 * x - 0.68 * y, 0.68 * x + 0.72 * y],
  arm: (x, y, _z, az) => {
    const sh = R.shoulder_r;
    const px = x - sh[0];
    const py = y - sh[1];
    const pz = az - sh[2];
    const along = px * ARM_REST_AXIS[0] + py * ARM_REST_AXIS[1] + pz * ARM_REST_AXIS[2];
    const lat = px * ARM_REST_ORTHO[0] + py * ARM_REST_ORTHO[1] + pz * ARM_REST_ORTHO[2];
    return [Math.atan2(lat, px) * 0.044, along];
  },
  rod: (x, y, _z, az) => {
    const legZ = y < 0.94 ? Vec.lerp(0.09, 0.145, Vec.clamp((0.93 - y) / 0.86, 0, 1)) : 0.036;
    return [Math.atan2(az - legZ, x) * 0.062, y];
  },
};

export function computeFiberUV(
  fg: FiberGroup,
  x: number,
  y: number,
  z: number,
): readonly [number, number] {
  return FIBER_UV_BY_GROUP[fg](x, y, z, Math.abs(z));
}

type BoneFrame = { readonly origin: Vec3; readonly x: Vec3; readonly y: Vec3; readonly z: Vec3 };

function orthoVec(v: Vec3, axis: Vec3, fallback: Vec3): Vec3 {
  return Vec.normalize(Vec.sub(v, Vec.scale(axis, Vec.dot(v, axis)))) ?? fallback;
}

function swingRotateVec(vec: Vec3, fromU: Vec3, toU: Vec3): Vec3 {
  const c = Vec.dot(fromU, toU);
  if (c > 0.99995) {
    return vec;
  }
  if (c < -0.99995) {
    const ref: Vec3 = Math.abs(fromU[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const ortho = Vec.normalize(Vec.cross(fromU, ref)) ?? [0, 1, 0];
    return Vec.sub(Vec.scale(ortho, 2 * Vec.dot(ortho, vec)), vec);
  }
  const axis = Vec.cross(fromU, toU);
  const av = Vec.cross(axis, vec);
  return Vec.add(Vec.add(vec, av), Vec.scale(Vec.cross(axis, av), 1 / (1 + c)));
}

type HandBoneQuad = readonly [BoneFrame, BoneFrame, BoneFrame, BoneFrame];

function buildRestHandBoneQuad(side: 'l' | 'r'): HandBoneQuad {
  const h = side === 'l' ? REST_HAND_L : REST_HAND_R;
  const palmZ = Vec.normalize(Vec.cross(h.palmN, h.u)) ?? [0, 0, 1];
  return [
    { origin: h.wrist, x: h.palmN, y: h.u, z: palmZ },
    { origin: h.knuckles, x: h.palmN, y: h.u, z: palmZ },
    { origin: h.pipKnuckles, x: h.palmN, y: h.u, z: palmZ },
    { origin: h.thumbCmc, x: h.palmN, y: h.u, z: palmZ },
  ];
}

function buildPosedHandBoneQuad(side: 'l' | 'r', target: HandGrip.HandPoseTarget): HandBoneQuad {
  const s = side === 'l' ? -1 : 1;
  const { wristPos, palmX, palmY, palmZ, fingerCurlRad, thumbCurlRad } = target;
  const palmFrame: BoneFrame = { origin: wristPos, x: palmX, y: palmY, z: palmZ };

  // Two-segment MCP + PIP phalanx C-arc curl (supports negative MCP dorsiflexion for flat floor planks)
  const isDorsiflex = fingerCurlRad < 0;
  const mcpRad = isDorsiflex ? fingerCurlRad : fingerCurlRad * 0.72;
  const cosM = Math.cos(mcpRad);
  const sinM = Math.sin(mcpRad);
  const proxX = Vec.sub(Vec.scale(palmX, cosM), Vec.scale(palmY, sinM));
  const proxY = Vec.add(Vec.scale(palmY, cosM), Vec.scale(palmX, sinM));
  const knucklesPos = Vec.add(
    Vec.add(wristPos, Vec.scale(palmY, 0.07 - (isDorsiflex ? 0 : 0.008 * (1 - cosM)))),
    Vec.scale(palmX, -0.009 + (isDorsiflex ? 0.004 * sinM : 0.01 * sinM)),
  );
  const proxFrame: BoneFrame = { origin: knucklesPos, x: proxX, y: proxY, z: palmZ };

  const pipTotalRad = isDorsiflex ? fingerCurlRad : fingerCurlRad * 1.54;
  const cosP = Math.cos(pipTotalRad);
  const sinP = Math.sin(pipTotalRad);
  const distX = Vec.sub(Vec.scale(palmX, cosP), Vec.scale(palmY, sinP));
  const distY = Vec.add(Vec.scale(palmY, cosP), Vec.scale(palmX, sinP));
  const pipPos = Vec.add(Vec.add(knucklesPos, Vec.scale(proxY, 0.031)), Vec.scale(proxX, -0.002));
  const distFrame: BoneFrame = { origin: pipPos, x: distX, y: distY, z: palmZ };

  const posedRadial = Vec.scale(palmZ, -s);
  if (thumbCurlRad < 0) {
    // Floor plant: pitch thumb upward into the horizontal floor plane alongside index finger
    const liftRad = thumbCurlRad;
    const cL = Math.cos(liftRad);
    const sL = Math.sin(liftRad);
    const tX = Vec.sub(Vec.scale(palmX, cL), Vec.scale(palmY, sL));
    const tY = Vec.add(Vec.scale(palmY, cL), Vec.scale(palmX, sL));
    const thumbCmcPos = Vec.add(
      Vec.add(wristPos, Vec.scale(palmY, 0.024)),
      Vec.add(Vec.scale(posedRadial, 0.026), Vec.scale(palmX, -0.002)),
    );
    const thumbFrame: BoneFrame = { origin: thumbCmcPos, x: tX, y: tY, z: palmZ };
    return [palmFrame, proxFrame, distFrame, thumbFrame];
  }

  const cosT = Math.cos(thumbCurlRad * 0.65);
  const sinT = Math.sin(thumbCurlRad * 0.65);
  // Oppose thumb inward (-posedRadial) and across the bar (+palmX)
  const newRad = Vec.sub(Vec.scale(posedRadial, cosT), Vec.scale(palmX, sinT));
  const tX = Vec.add(Vec.scale(palmX, cosT), Vec.scale(posedRadial, sinT));
  const tZ = Vec.scale(newRad, -s);
  const thumbCmcPos = Vec.add(
    Vec.add(wristPos, Vec.scale(palmY, 0.022 + 0.004 * sinT)),
    Vec.add(Vec.scale(posedRadial, 0.027 - 0.004 * sinT), Vec.scale(palmX, 0.003 + 0.009 * sinT)),
  );
  const thumbFrame: BoneFrame = { origin: thumbCmcPos, x: tX, y: palmY, z: tZ };

  return [palmFrame, proxFrame, distFrame, thumbFrame];
}

function buildFloorArmPair(
  pose: Pose,
  side: 'l' | 'r',
  sh: Vec3,
  el: Vec3,
  u1: Vec3,
  u2: Vec3,
  swingArmX: Vec3,
  thorZ: Vec3,
): readonly [BoneFrame, BoneFrame] {
  const s = side === 'l' ? -1 : 1;
  const bodyDx = (pose.chest[0] + pose.head[0]) * 0.5 - (pose.ankle_l[0] + pose.ankle_r[0]) * 0.5;
  const bodyDz = (pose.chest[2] + pose.head[2]) * 0.5 - (pose.ankle_l[2] + pose.ankle_r[2]) * 0.5;
  const plankFwd = Vec.normalize([bodyDx, 0, bodyDz]) ?? [1, 0, 0];
  const armX = orthoVec(Vec.add(plankFwd, Vec.scale(thorZ, -s * 0.34)), u1, swingArmX);
  const armZ = Vec.normalize(Vec.cross(u1, armX)) ?? thorZ;
  const foreX = orthoVec(Vec.add(plankFwd, Vec.scale(thorZ, -s * 0.22)), u2, armX);
  const foreZ = Vec.normalize(Vec.cross(u2, foreX)) ?? armZ;
  return [
    { origin: sh, x: armX, y: u1, z: armZ },
    { origin: el, x: foreX, y: u2, z: foreZ },
  ];
}

function buildArmAndHandFrames(
  pose: Pose,
  scene: PropScene | null,
  isRest: boolean,
  side: 'l' | 'r',
  thorX: Vec3,
  spineUp: Vec3,
  thorZ: Vec3,
): {
  readonly armPair: readonly [BoneFrame, BoneFrame];
  readonly handQuad: HandBoneQuad;
} {
  const rSh = side === 'l' ? R.shoulder_l : R.shoulder_r;
  const rEl = side === 'l' ? R.elbow_l : R.elbow_r;
  const uRest = Vec.normalize(Vec.sub(rEl, rSh)) ?? [0, -1, 0];
  const xRest = orthoVec([1, 0, 0], uRest, [1, 0, 0]);
  const toThor = (v: Vec3): Vec3 =>
    Vec.normalize([
      thorX[0] * v[0] + spineUp[0] * v[1] + thorZ[0] * v[2],
      thorX[1] * v[0] + spineUp[1] * v[1] + thorZ[1] * v[2],
      thorX[2] * v[0] + spineUp[2] * v[1] + thorZ[2] * v[2],
    ]) ?? [1, 0, 0];

  const sh = side === 'l' ? pose.shoulder_l : pose.shoulder_r;
  const el = side === 'l' ? pose.elbow_l : pose.elbow_r;
  const u1 = Vec.normalize(Vec.sub(el, sh)) ?? [0, -1, 0];
  const swingArmX = orthoVec(swingRotateVec(toThor(xRest), toThor(uRest), u1), u1, thorX);

  if (isRest) {
    const armZ = Vec.normalize(Vec.cross(u1, swingArmX)) ?? thorZ;
    const restH = side === 'l' ? REST_HAND_L : REST_HAND_R;
    const foreX = orthoVec(swingRotateVec(swingArmX, u1, restH.u), restH.u, swingArmX);
    const foreZ = Vec.normalize(Vec.cross(restH.u, foreX)) ?? armZ;
    return {
      armPair: [
        { origin: sh, x: swingArmX, y: u1, z: armZ },
        { origin: el, x: foreX, y: restH.u, z: foreZ },
      ],
      handQuad: buildRestHandBoneQuad(side),
    };
  }

  const rawHand = side === 'l' ? pose.hand_l : pose.hand_r;
  const rawU2 = Vec.normalize(Vec.sub(rawHand, el)) ?? u1;
  const handTarget = HandGrip.resolveHandPoseTarget(side, pose, scene, swingArmX, thorZ, thorX);
  const u2 = Vec.normalize(Vec.sub(handTarget.wristPos, el)) ?? rawU2;
  if (handTarget.palmX[1] < -0.78) {
    return {
      armPair: buildFloorArmPair(pose, side, sh, el, u1, u2, swingArmX, thorZ),
      handQuad: buildPosedHandBoneQuad(side, handTarget),
    };
  }

  // Anatomical elbow hinge law: engage smoothly above 19° bend so near-straight arms never spin on noise
  const s = side === 'l' ? -1 : 1;
  const bendSin = Vec.length(Vec.cross(u1, rawU2));
  const hingeW = Ecorche.smoothstep(0.32, 0.64, bendSin);
  const hingeArmX = orthoVec(rawU2, u1, swingArmX);
  const armX = orthoVec(Vec.lerpVec(swingArmX, hingeArmX, hingeW), u1, swingArmX);
  const armZ = Vec.normalize(Vec.cross(u1, armX)) ?? thorZ;

  const swingForeX = orthoVec(swingRotateVec(armX, u1, u2), u2, armX);
  const swingForeZ = Vec.normalize(Vec.cross(u2, swingForeX)) ?? armZ;
  // Bias 180° antipodal pronation toward anatomical medial radius-over-ulna rotation to prevent ±π snaps
  const palmProj = orthoVec(handTarget.palmX, u2, swingForeX);
  const biasedProj = Vec.normalize(Vec.add(palmProj, Vec.scale(swingForeZ, -s * 0.24))) ?? palmProj;
  const twistAngle = Math.atan2(Vec.dot(biasedProj, swingForeZ), Vec.dot(biasedProj, swingForeX));
  const foreAngle = twistAngle * 0.56;
  const pronatedForeX = Vec.add(
    Vec.scale(swingForeX, Math.cos(foreAngle)),
    Vec.scale(swingForeZ, Math.sin(foreAngle)),
  );
  const foreZ = Vec.normalize(Vec.cross(u2, pronatedForeX)) ?? armZ;

  return {
    armPair: [
      { origin: sh, x: armX, y: u1, z: armZ },
      { origin: el, x: pronatedForeX, y: u2, z: foreZ },
    ],
    handQuad: buildPosedHandBoneQuad(side, handTarget),
  };
}

function resolveFootSupportSurfaceY(scene: PropScene | null, toe: Vec3): number {
  if (!scene) {
    return 0;
  }
  for (const prop of scene.props) {
    if (prop.type === 'pilates_board') {
      const localToe = Vec.turnPoint(toe, -scene.heading);
      const [lx, h, lz] = prop.size;
      const [bx, bz] = prop.at;
      if (
        Math.abs(localToe[0] - bx) <= lx * 0.5 + 0.14 &&
        Math.abs(localToe[2] - bz) <= lz * 0.5 + 0.12
      ) {
        return h + 0.026;
      }
    }
  }
  return 0;
}

function computeRestFootFrame(side: 'l' | 'r'): BoneFrame {
  const ankle = side === 'l' ? R.ankle_l : R.ankle_r;
  const toe = side === 'l' ? R.toe_l : R.toe_r;
  const footFwd = Vec.normalize(Vec.sub(toe, ankle)) ?? [1, 0, 0];
  const footUp = orthoVec([0, 1, 0], footFwd, [0, 1, 0]);
  const footZ = Vec.normalize(Vec.cross(footFwd, footUp)) ?? [0, 0, 1];
  return { origin: ankle, x: footFwd, y: footUp, z: footZ };
}

const REST_FOOT_L = computeRestFootFrame('l');
const REST_FOOT_R = computeRestFootFrame('r');

function evalPosedSoleMinY(side: 'l' | 'r', footFrame: BoneFrame): number {
  const rf = side === 'l' ? REST_FOOT_L : REST_FOOT_R;
  const z0 = rf.origin[2];
  let minY = 1e6;
  const solePts: ReadonlyArray<Vec3> = [
    [-0.038, 0.002, z0],
    [0.075, 0.001, z0],
    [0.148, 0.001, z0],
    [0.205, 0.004, z0],
  ];
  for (const pt of solePts) {
    const rel = Vec.sub(pt, rf.origin);
    const lx = Vec.dot(rel, rf.x);
    const ly = Vec.dot(rel, rf.y);
    const lz = Vec.dot(rel, rf.z);
    const wy =
      footFrame.origin[1] + lx * footFrame.x[1] + ly * footFrame.y[1] + lz * footFrame.z[1];
    if (wy < minY) {
      minY = wy;
    }
  }
  return minY;
}

function buildLegFrames(
  pose: Pose,
  scene: PropScene | null,
  isRest: boolean,
  side: 'l' | 'r',
  pelvX: Vec3,
  pelvZ: Vec3,
): readonly [BoneFrame, BoneFrame, BoneFrame] {
  const hip = side === 'l' ? pose.hip_l : pose.hip_r;
  const knee = side === 'l' ? pose.knee_l : pose.knee_r;
  const rawAnkle = side === 'l' ? pose.ankle_l : pose.ankle_r;
  const rawToe = side === 'l' ? pose.toe_l : pose.toe_r;

  const rawFootFwd = Vec.normalize(Vec.sub(rawToe, rawAnkle)) ?? [1, 0, 0];
  // Natural MTP toe dorsiflexion when standing steeply on balls of feet (planks, pikes, lunges)
  const steepToe = isRest ? 0 : Ecorche.smoothstep(-0.38, -0.88, rawFootFwd[1]);
  const footFwd =
    Vec.normalize([rawFootFwd[0], rawFootFwd[1] * (1 - steepToe * 0.46), rawFootFwd[2]]) ??
    rawFootFwd;

  const surfaceY = isRest ? 0 : resolveFootSupportSurfaceY(scene, rawToe);
  let planted =
    Ecorche.smoothstep(0.08, 0.036, rawToe[1]) * Ecorche.smoothstep(0.135, 0.085, rawAnkle[1]);
  if (isRest) {
    planted = 1;
  } else if (surfaceY > 0.01) {
    planted = 0.25;
  }
  const shinRawU = Vec.normalize(Vec.sub(rawAnkle, knee)) ?? [0, -1, 0];
  const upGuide = Vec.lerpVec(Vec.scale(shinRawU, -1), [0, 1, 0], planted * 0.94);
  const footUp = orthoVec(upGuide, footFwd, [0, 1, 0]);
  const footZ = Vec.normalize(Vec.cross(footFwd, footUp)) ?? pelvZ;

  const prelimFoot: BoneFrame = { origin: rawAnkle, x: footFwd, y: footUp, z: footZ };
  const soleClearanceLift = isRest
    ? 0
    : Math.max(0, surfaceY - evalPosedSoleMinY(side, prelimFoot));
  const ankle: Vec3 = [rawAnkle[0], rawAnkle[1] + soleClearanceLift, rawAnkle[2]];

  const femurU = Vec.normalize(Vec.sub(knee, hip)) ?? [0, -1, 0];
  const shinU = Vec.normalize(Vec.sub(ankle, knee)) ?? [0, -1, 0];
  const rawAnt = Vec.add(footFwd, Vec.scale(Vec.sub(femurU, shinU), 0.85));
  const thighX = orthoVec(rawAnt, femurU, pelvX);
  const thighZ = Vec.normalize(Vec.cross(femurU, thighX)) ?? pelvZ;
  const shinX = orthoVec(rawAnt, shinU, thighX);
  const shinZ = Vec.normalize(Vec.cross(shinU, shinX)) ?? thighZ;

  return [
    { origin: hip, x: thighX, y: femurU, z: thighZ },
    { origin: knee, x: shinX, y: shinU, z: shinZ },
    { origin: ankle, x: footFwd, y: footUp, z: footZ },
  ];
}

function computeBoneFrames(pose: Pose, scene: PropScene | null, isRest: boolean): BoneFrame[] {
  const spineUp = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const thorZ = orthoVec(Vec.sub(pose.shoulder_r, pose.shoulder_l), spineUp, [0, 0, 1]);
  const thorX = Vec.normalize(Vec.cross(spineUp, thorZ)) ?? [1, 0, 0];

  const legUpL = Vec.normalize(Vec.sub(pose.hip_l, pose.knee_l)) ?? [0, 1, 0];
  const legUpR = Vec.normalize(Vec.sub(pose.hip_r, pose.knee_r)) ?? [0, 1, 0];
  const avgLegUp = Vec.normalize(Vec.add(legUpL, legUpR)) ?? [0, 1, 0];
  const pelvUp =
    Vec.normalize(Vec.add(Vec.scale(spineUp, 0.65), Vec.scale(avgLegUp, 0.35))) ?? spineUp;
  const pelvZ = orthoVec(Vec.sub(pose.hip_r, pose.hip_l), pelvUp, thorZ);
  const pelvX = Vec.normalize(Vec.cross(pelvUp, pelvZ)) ?? thorX;
  const lumUp = Vec.normalize(Vec.add(pelvUp, spineUp)) ?? spineUp;
  const lumZ = orthoVec(Vec.lerpVec(pelvZ, thorZ, 0.5), lumUp, thorZ);
  const lumX = Vec.normalize(Vec.cross(lumUp, lumZ)) ?? thorX;
  const headUp = Vec.normalize(Vec.sub(pose.head, pose.chest)) ?? spineUp;
  const headZ = orthoVec(thorZ, headUp, thorZ);
  const headX = Vec.normalize(Vec.cross(headUp, headZ)) ?? thorX;

  const leftArm = buildArmAndHandFrames(pose, scene, isRest, 'l', thorX, spineUp, thorZ);
  const rightArm = buildArmAndHandFrames(pose, scene, isRest, 'r', thorX, spineUp, thorZ);

  return [
    { origin: pose.pelvis, x: pelvX, y: pelvUp, z: pelvZ },
    { origin: Vec.lerpVec(pose.pelvis, pose.chest, 0.45), x: lumX, y: lumUp, z: lumZ },
    { origin: pose.chest, x: thorX, y: spineUp, z: thorZ },
    { origin: Vec.lerpVec(pose.chest, pose.head, 0.35), x: headX, y: headUp, z: headZ },
    ...leftArm.armPair,
    ...rightArm.armPair,
    ...buildLegFrames(pose, scene, isRest, 'l', pelvX, pelvZ),
    ...buildLegFrames(pose, scene, isRest, 'r', pelvX, pelvZ),
    ...leftArm.handQuad,
    ...rightArm.handQuad,
  ];
}

const REST_BONE_FRAMES: ReadonlyArray<BoneFrame> = computeBoneFrames(R, null, true);

/** Returns 66 vec4 rows (264 floats) representing 22 3x4 Linear Blend Skinning matrices. */
export function computeSkinBoneRows(
  pose: Pose,
  scene: PropScene | null = null,
  out: Float32Array = new Float32Array(NUM_BONES * 12),
): Float32Array {
  const poseFrames = computeBoneFrames(pose, scene, false);
  for (let b = 0; b < NUM_BONES; b += 1) {
    const r = REST_BONE_FRAMES[b];
    const p = poseFrames[b];
    if (!r || !p) {
      continue;
    }
    for (const axis of [0, 1, 2] as const) {
      const m0 = p.x[axis] * r.x[0] + p.y[axis] * r.y[0] + p.z[axis] * r.z[0];
      const m1 = p.x[axis] * r.x[1] + p.y[axis] * r.y[1] + p.z[axis] * r.z[1];
      const m2 = p.x[axis] * r.x[2] + p.y[axis] * r.y[2] + p.z[axis] * r.z[2];
      const o = b * 12 + axis * 4;
      out[o] = m0;
      out[o + 1] = m1;
      out[o + 2] = m2;
      out[o + 3] = p.origin[axis] - (m0 * r.origin[0] + m1 * r.origin[1] + m2 * r.origin[2]);
    }
  }
  return out;
}

export function mapMuscleChannelHeat(
  muscles: MuscleActivationProfile,
  config: KineticCut3dConfig,
  out: Float32Array = new Float32Array(16),
): Float32Array {
  const h = (v: number) => Vec.clamp(v * config.tensionGain, 0, 1);
  out[Ecorche.CH_ARMOR] = 0;
  out[Ecorche.CH_CHEST] = h(Math.min(muscles.upper[2], muscles.upper[3]) * 0.26);
  out[Ecorche.CH_CORE] = h(muscles.trunk[3]);
  out[Ecorche.CH_BACK] = h(muscles.trunk[2]);
  out[Ecorche.CH_LAT_L] = h(muscles.upper[0]);
  out[Ecorche.CH_LAT_R] = h(muscles.upper[1]);
  out[Ecorche.CH_ARM_L] = h(Math.max(muscles.upper[2], muscles.upper[0] * 0.64));
  out[Ecorche.CH_ARM_R] = h(Math.max(muscles.upper[3], muscles.upper[1] * 0.64));
  out[Ecorche.CH_GLUTE_L] = h(muscles.trunk[0]);
  out[Ecorche.CH_GLUTE_R] = h(muscles.trunk[1]);
  out[Ecorche.CH_QUAD_L] = h(muscles.legs[0]);
  out[Ecorche.CH_QUAD_R] = h(muscles.legs[1]);
  out[Ecorche.CH_HAM_L] = h(muscles.legs[2]);
  out[Ecorche.CH_HAM_R] = h(muscles.legs[3]);
  out[Ecorche.CH_CALF_L] = h(Math.max(muscles.legs[0], muscles.legs[2]) * 0.22);
  out[Ecorche.CH_CALF_R] = h(Math.max(muscles.legs[1], muscles.legs[3]) * 0.22);
  return out;
}
