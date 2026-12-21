import type {
  JointName,
  NonRootJointName,
  Pose,
  PropWorld,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const PIN_MAX_SLIDE_M = 0.15;

type PinJoint = 'hand_l' | 'hand_r' | 'ankle_l' | 'ankle_r';
type LimbEndJoint = PinJoint | 'toe_l' | 'toe_r';

const PIN_CHAINS: globalThis.Record<
  PinJoint,
  readonly [JointName, NonRootJointName, NonRootJointName]
> = {
  hand_l: ['shoulder_l', 'elbow_l', 'hand_l'],
  hand_r: ['shoulder_r', 'elbow_r', 'hand_r'],
  ankle_l: ['hip_l', 'knee_l', 'ankle_l'],
  ankle_r: ['hip_r', 'knee_r', 'ankle_r'],
};

const LIMB_ENDS: ReadonlyArray<LimbEndJoint> = [
  'hand_l',
  'hand_r',
  'ankle_l',
  'ankle_r',
  'toe_l',
  'toe_r',
];

function touchesFloor(pose: Pose, joint: JointName): boolean {
  return pose[joint][1] - Skeleton.CONTACT_RADIUS[joint] < Skeleton.PIN_TOUCH_M;
}

function lowestClearance(pose: Pose, joints: ReadonlyArray<JointName>): number {
  let lowest = Infinity;
  for (const joint of joints) {
    lowest = Math.min(lowest, pose[joint][1] - Skeleton.CONTACT_RADIUS[joint]);
  }
  return lowest;
}

function shiftUp(pose: Pose, dy: number): void {
  for (const joint of Skeleton.JOINTS) {
    pose[joint][1] += dy;
  }
}

function smooth01(value: number): number {
  const s = Vec.clamp(value, 0, 1);
  return s * s * (3 - 2 * s);
}

function stableBendPole(
  a: Pose,
  b: Pose,
  [root, middle, end]: readonly [JointName, NonRootJointName, NonRootJointName],
  isArm: boolean,
): Vec3 {
  const bendOf = (p: Pose): Vec3 => {
    const u = Vec.normalize(Vec.sub(p[end], p[root]));
    if (!u) {
      return [0, 0, 0];
    }
    const m = Vec.sub(p[middle], p[root]);
    return Vec.sub(m, Vec.scale(u, Vec.dot(m, u)));
  };
  const ba = bendOf(a);
  const bb = bendOf(b);
  const better = Vec.length(ba) >= Vec.length(bb) ? ba : bb;
  const norm = Vec.normalize(better);
  if (norm && Vec.length(better) > 0.015) {
    return norm;
  }
  const fwd = Skeleton.bodyForward(a);
  return isArm ? Vec.scale(fwd, -1) : fwd;
}

function moveLimbEnd(
  pose: Pose,
  [root, middle, end]: readonly [JointName, NonRootJointName, NonRootJointName],
  target: Vec3,
  refPole?: Vec3,
): void {
  const l1 = Skeleton.BONE_LENGTH[middle];
  const l2 = Skeleton.BONE_LENGTH[end];
  const toTarget = Vec.sub(target, pose[root]);
  const u = Vec.normalize(toTarget);
  if (!u) {
    return;
  }
  const dist = Vec.clamp(Vec.length(toTarget), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const bend = Vec.sub(pose[middle], pose[root]);
  const p = Vec.sub(bend, Vec.scale(u, Vec.dot(bend, u)));
  const pLen = Vec.length(p);
  const fallback =
    (refPole ? Vec.normalize(Vec.sub(refPole, Vec.scale(u, Vec.dot(refPole, u)))) : null) ??
    Vec.perpendicularToward(u, Skeleton.bodyForward(pose));
  const pNorm = pLen > 1e-5 ? Vec.scale(p, 1 / pLen) : fallback;
  const aligned = Vec.dot(pNorm, fallback) < -0.6 ? fallback : pNorm;
  const pole =
    Vec.normalize(Vec.lerpVec(fallback, aligned, smooth01((pLen - 0.002) / 0.018))) ?? fallback;
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  pose[middle] = Vec.add(Vec.add(pose[root], Vec.scale(u, along)), Vec.scale(pole, out));
  pose[end] = Vec.add(
    pose[middle],
    Vec.scale(Vec.normalize(Vec.sub(target, pose[middle])) ?? u, l2),
  );
}

function toeForAnkle(end: PinJoint): 'toe_l' | 'toe_r' | null {
  if (end === 'ankle_l') {
    return 'toe_l';
  }
  if (end === 'ankle_r') {
    return 'toe_r';
  }
  return null;
}

function placeLimbEnd(pose: Pose, end: LimbEndJoint, target: Vec3, refA: Pose, refB: Pose): void {
  if (end === 'toe_l' || end === 'toe_r') {
    const ankle: PinJoint = end === 'toe_l' ? 'ankle_l' : 'ankle_r';
    const foot = Vec.sub(pose[end], pose[ankle]);
    const pole = stableBendPole(refA, refB, PIN_CHAINS[ankle], false);
    moveLimbEnd(pose, PIN_CHAINS[ankle], Vec.sub(target, foot), pole);
    pose[end] = Vec.add(pose[ankle], foot);
    return;
  }
  const toe = toeForAnkle(end);
  const foot = toe ? Vec.sub(pose[toe], pose[end]) : null;
  const isArm = end === 'hand_l' || end === 'hand_r';
  const pole = stableBendPole(refA, refB, PIN_CHAINS[end], isArm);
  moveLimbEnd(pose, PIN_CHAINS[end], target, pole);
  if (toe && foot) {
    pose[toe] = Vec.add(pose[end], foot);
  }
}

export function gripPoint(
  grip: { points: Vec3[]; segment?: undefined } | { segment: [Vec3, Vec3]; points?: undefined },
  p: Vec3,
): Vec3 {
  if (grip.points) {
    let best = grip.points[0] ?? [0, 0, 0];
    for (let i = 1; i < grip.points.length; i += 1) {
      const q = grip.points[i];
      if (q && Vec.length(Vec.sub(q, p)) < Vec.length(Vec.sub(best, p))) {
        best = q;
      }
    }
    return best;
  }
  const [a, b] = grip.segment;
  const ab = Vec.sub(b, a);
  return Vec.add(a, Vec.scale(ab, Vec.clamp(Vec.dot(Vec.sub(p, a), ab) / Vec.dot(ab, ab), 0, 1)));
}

export function blendPoses(a: Pose, b: Pose, w: number): Pose {
  if (w <= 0) {
    return Skeleton.copyPose(a);
  }
  if (w >= 1) {
    return Skeleton.copyPose(b);
  }
  const hint =
    Vec.normalize(Vec.add(Skeleton.bodyForward(a), Skeleton.bodyForward(b))) ??
    Skeleton.bodyForward(a);
  const out = Skeleton.copyPose(a);
  out.pelvis = Vec.lerpVec(a.pelvis, b.pelvis, w);
  for (const [joint, parent, len] of Skeleton.BONES) {
    const da = Vec.normalize(Vec.sub(a[joint], a[parent])) ?? [0, -1, 0];
    const db = Vec.normalize(Vec.sub(b[joint], b[parent])) ?? [0, -1, 0];
    const swing: Vec3 = Math.abs(Vec.dot(da, hint)) > 0.9 ? [0, -1, 0] : hint;
    out[joint] = Vec.add(out[parent], Vec.scale(Vec.slerpDirection(da, db, w, swing), len));
  }
  return out;
}

function restsOn(world: PropWorld, pose: Pose, end: JointName): boolean {
  if (Skeleton.clearanceOf(pose, end, world) < Skeleton.PIN_TOUCH_M) {
    return true;
  }
  return Object.values(world.grips).some(
    (g) => Vec.length(Vec.sub(gripPoint(g, pose[end]), pose[end])) < Skeleton.PIN_TOUCH_M,
  );
}

function blendInWorld(a: Pose, b: Pose, w: number, world: PropWorld): Pose {
  if (w <= 0 || w >= 1) {
    return Skeleton.copyPose(w <= 0 ? a : b);
  }
  const planted = LIMB_ENDS.filter(
    (end) =>
      restsOn(world, a, end) &&
      restsOn(world, b, end) &&
      Math.hypot(a[end][0] - b[end][0], a[end][2] - b[end][2]) <= PIN_MAX_SLIDE_M,
  );
  const out = blendPoses(a, b, w);
  const targets = planted.map((end) => Vec.lerpVec(a[end], b[end], w));
  if (planted.length > 0) {
    let maxDy = -Infinity;
    for (let i = 0; i < planted.length; i += 1) {
      const end = planted[i];
      const target = targets[i];
      if (end && target) {
        const dy = target[1] - out[end][1];
        if (dy > maxDy) {
          maxDy = dy;
        }
      }
    }
    if (Number.isFinite(maxDy)) {
      shiftUp(out, maxDy);
    }
  }
  for (let i = 0; i < planted.length; i += 1) {
    const end = planted[i];
    const target = targets[i];
    if (end && target) {
      placeLimbEnd(out, end, target, a, b);
    }
  }
  for (const end of LIMB_ENDS) {
    if (planted.includes(end)) {
      continue;
    }
    const below = -Skeleton.clearanceOf(out, end, world);
    if (below > 0) {
      placeLimbEnd(out, end, Vec.add(out[end], [0, below, 0]), a, b);
    }
  }
  const clearance = Skeleton.floorClearance(out, world);
  if (clearance < 0) {
    shiftUp(out, -clearance);
  }
  return out;
}

export function blendOnFloor(
  a: Pose,
  b: Pose,
  w: number,
  lift = 0,
  world: PropWorld | null = null,
): Pose {
  if (world) {
    return blendInWorld(a, b, w, world);
  }
  if (w <= 0 || w >= 1) {
    return Skeleton.ground(w <= 0 ? a : b, lift);
  }
  const planted = LIMB_ENDS.filter(
    (end) =>
      touchesFloor(a, end) &&
      touchesFloor(b, end) &&
      Math.hypot(a[end][0] - b[end][0], a[end][2] - b[end][2]) <= PIN_MAX_SLIDE_M,
  );
  const out = blendPoses(a, b, w);
  shiftUp(out, lift - lowestClearance(out, planted.length > 0 ? planted : Skeleton.JOINTS));
  for (const end of planted) {
    placeLimbEnd(out, end, Vec.lerpVec(a[end], b[end], w), a, b);
  }
  for (const end of LIMB_ENDS) {
    const below = Skeleton.CONTACT_RADIUS[end] - out[end][1];
    if (below > 0) {
      placeLimbEnd(out, end, Vec.add(out[end], [0, below, 0]), a, b);
    }
  }
  const clearance = Skeleton.floorClearance(out);
  if (clearance < lift) {
    shiftUp(out, lift - clearance);
  }
  return out;
}
