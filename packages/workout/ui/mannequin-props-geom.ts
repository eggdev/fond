import type { JointName, Pose, Vec3, WorldPropShape } from '@repo/workout/types/mannequin-core';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const KETTLEBELL_TURN: readonly [number, number] = [0, 0.75];
const KETTLEBELL_REST_DOWN = 0.75;
const KETTLEBELL_REST_OUT = 0.65;
const KETTLEBELL_OVERHEAD_M = 0.25;
const CLEAR_BODY_MAX_M = 0.3;
const TORSO_HALF_WIDTH_M: readonly [number, number] = [0.145, 0.18];
export const TORSO_HALF_DEPTH_M = 0.1;
const TORSO_BELOW_HIPS_M = 0.055;
const TORSO_ABOVE_CHEST_M = 0.085;

function sumVecs(list: ReadonlyArray<Vec3>): Vec3 {
  let acc: Vec3 = [0, 0, 0];
  for (const v of list) {
    acc = Vec.add(acc, v);
  }
  return acc;
}

export function otherSide(s: 'l' | 'r'): 'l' | 'r' {
  return s === 'l' ? 'r' : 'l';
}

export function blendLines(v1: Vec3, w1: number, v2: Vec3, w2: number): Vec3 {
  if (w2 <= 0) {
    return v1;
  }
  if (w1 <= 0) {
    return v2;
  }
  const c = Vec.dot(v1, v2);
  const along = c < 0 ? Vec.scale(v2, -1) : v2;
  const e = Vec.normalize(Vec.sub(along, Vec.scale(v1, Math.abs(c))));
  if (!e) {
    return v1;
  }
  const theta = Math.acos(Vec.clamp(Math.abs(c), 0, 1));
  const phi = 0.5 * Math.atan2(w2 * Math.sin(2 * theta), w1 + w2 * Math.cos(2 * theta));
  return Vec.add(Vec.scale(v1, Math.cos(phi)), Vec.scale(e, Math.sin(phi)));
}

export function dumbbellAxis(pose: Pose, side: 'l' | 'r', grip: 'neutral' | 'across'): Vec3 {
  const handJoint: JointName = side === 'l' ? 'hand_l' : 'hand_r';
  const elbowJoint: JointName = side === 'l' ? 'elbow_l' : 'elbow_r';
  const forearm = Vec.normalize(Vec.sub(pose[handJoint], pose[elbowJoint])) ?? [0, -1, 0];
  const across = Vec.normalize(Vec.sub(pose.shoulder_r, pose.shoulder_l)) ?? [0, 0, 1];
  const wanted = grip === 'across' ? across : Skeleton.bodyForward(pose);
  const square = (d: Vec3): Vec3 | null =>
    Vec.normalize(Vec.sub(d, Vec.scale(forearm, Vec.dot(d, forearm))));
  return (
    square(wanted) ?? square(grip === 'across' ? Skeleton.bodyForward(pose) : across) ?? [1, 0, 0]
  );
}

export function kettlebellReach(pose: Pose, arms: ReadonlyArray<'l' | 'r'>): Vec3 {
  const down: Vec3 = [0, -1, 0];
  const forearmVecs: Vec3[] = [];
  const handVecs: Vec3[] = [];
  for (const s of arms) {
    const h = pose[s === 'l' ? 'hand_l' : 'hand_r'];
    const e = pose[s === 'l' ? 'elbow_l' : 'elbow_r'];
    forearmVecs.push(Vec.sub(h, e));
    handVecs.push(h);
  }
  const forearm = Vec.normalize(sumVecs(forearmVecs)) ?? down;
  const hand = Vec.scale(sumVecs(handVecs), 1 / Math.max(1, arms.length));
  let over: Vec3;
  if (arms.length === 2) {
    const aboveShoulders = hand[1] - (pose.shoulder_l[1] + pose.shoulder_r[1]) / 2;
    over = Vec.lerpVec(down, forearm, Vec.smoothstep(0, KETTLEBELL_OVERHEAD_M, aboveShoulders));
  } else {
    const side = arms[0] ?? 'l';
    const centre = Vec.lerpVec(pose.shoulder_l, pose.shoulder_r, 0.5);
    const outward = Vec.sub(hand, centre);
    const outside = Vec.normalize(
      Vec.sub(outward, Vec.scale(forearm, Vec.dot(outward, forearm))),
    ) ??
      Vec.normalize(Vec.sub(pose[side === 'l' ? 'shoulder_l' : 'shoulder_r'], centre)) ?? [0, 0, 1];
    over = Vec.add(Vec.scale(down, KETTLEBELL_REST_DOWN), Vec.scale(outside, KETTLEBELL_REST_OUT));
  }
  const up = Vec.smoothstep(KETTLEBELL_TURN[0], KETTLEBELL_TURN[1], forearm[1]);
  return Vec.normalize(Vec.lerpVec(forearm, Vec.normalize(over) ?? down, up)) ?? down;
}

function intoTorso(pose: Pose, q: Vec3, radius: number): number {
  const across = Vec.normalize(Vec.sub(pose.shoulder_r, pose.shoulder_l)) ?? [0, 0, 1];
  const spine = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const forward = Vec.normalize(Vec.cross(spine, across)) ?? [1, 0, 0];
  const spineLength = Vec.length(Vec.sub(pose.chest, pose.pelvis));
  const d = Vec.sub(q, pose.pelvis);
  const x = Math.abs(Vec.dot(d, across));
  const y = Vec.dot(d, spine);
  const z = Vec.dot(d, forward);
  const half =
    TORSO_HALF_WIDTH_M[0] +
    (TORSO_HALF_WIDTH_M[1] - TORSO_HALF_WIDTH_M[0]) * Vec.clamp(y / spineLength, 0, 1);
  const depth = Math.min(
    half + radius - x,
    y + TORSO_BELOW_HIPS_M + radius,
    spineLength + TORSO_ABOVE_CHEST_M + radius - y,
  );
  const through = TORSO_HALF_DEPTH_M + radius - Math.abs(z);
  return depth > 0 && through > 0 ? through * (z < 0 ? -1 : 1) : 0;
}

export function clearOfBody(
  pose: Pose,
  centre: Vec3,
  offsets: ReadonlyArray<Vec3>,
  radius: number,
): Vec3 {
  const forward = Skeleton.bodyForward(pose);
  const points: ReadonlyArray<Vec3> = offsets.length > 0 ? offsets : [[0, 0, 0]];
  let c = centre;
  let moved = 0;
  for (let step = 0; step < 6 && moved < CLEAR_BODY_MAX_M; step += 1) {
    let push = 0;
    let headInto = -Infinity;
    for (const o of points) {
      const worldPt = Vec.add(c, o);
      const into = intoTorso(pose, worldPt, radius);
      if (Math.abs(into) > Math.abs(push)) {
        push = into;
      }
      const headDepth = Skeleton.HEAD_RADIUS + radius - Vec.length(Vec.sub(worldPt, pose.head));
      if (headDepth > headInto) {
        headInto = headDepth;
      }
    }
    let dir = push < 0 ? Vec.scale(forward, -1) : forward;
    let amount = Math.abs(push);
    if (headInto > amount) {
      dir = Vec.normalize(Vec.sub(c, pose.head)) ?? [0, 1, 0];
      amount = headInto;
    }
    if (amount <= 1e-4) {
      break;
    }
    const by = Math.min(amount, CLEAR_BODY_MAX_M - moved);
    c = Vec.add(c, Vec.scale(dir, by));
    moved += by;
  }
  return c;
}

function lowestOf(shape: WorldPropShape): number {
  if (shape.shape === 'line') {
    return Math.min(shape.a[1], shape.b[1]) - shape.width / 2;
  }
  if (shape.shape === 'ball') {
    return shape.c[1] - shape.r;
  }
  if (shape.shape === 'arch') {
    return shape.bell[1];
  }
  if (shape.shape === 'cylinder') {
    const axis = Vec.normalize(Vec.sub(shape.b, shape.a)) ?? [0, 1, 0];
    return (
      Math.min(shape.a[1], shape.b[1]) - shape.r * Math.sqrt(Math.max(0, 1 - axis[1] * axis[1]))
    );
  }
  const width = shape.shape === 'poly' ? shape.width : 0;
  return Math.min(...shape.points.map((q) => q[1])) - width / 2;
}

export function liftOffFloor(shapes: WorldPropShape[]): void {
  if (shapes.length === 0) {
    return;
  }
  const low = Math.min(...shapes.map(lowestOf));
  if (low >= 0) {
    return;
  }
  const up = (q: Vec3): Vec3 => [q[0], q[1] - low, q[2]];
  for (const shape of shapes) {
    if (shape.shape === 'line' || shape.shape === 'cylinder') {
      shape.a = up(shape.a);
      shape.b = up(shape.b);
    } else if (shape.shape === 'ball') {
      shape.c = up(shape.c);
    } else if (shape.shape === 'arch') {
      shape.hand = up(shape.hand);
      shape.bell = up(shape.bell);
    } else {
      shape.points = shape.points.map(up);
    }
  }
}
