import type { JointName, MotionClip, Pose, Vec3 } from '@repo/workout/types/mannequin-core';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type BreathPhase = 'inhale' | 'brace' | 'exhale';
export type HandGripMode = 'grip' | 'open' | 'relaxed';

export type BreathSnapshot = {
  readonly phase: BreathPhase;
  readonly fill: number;
  readonly label: string;
};

export type ClipCoachingMeta = {
  readonly isRide: boolean;
  readonly hasDumbbells: boolean;
  readonly handPose: HandGripMode;
  readonly trailJoint: JointName | null;
  readonly plantedAnchors: ReadonlyArray<JointName>;
  readonly anchor: Vec3;
};

const SUPPORT_CANDIDATES: ReadonlyArray<JointName> = ['ankle_l', 'ankle_r', 'hand_l', 'hand_r'];
const TRAIL_CANDIDATES: ReadonlyArray<JointName> = ['toe_l', 'toe_r', 'hand_l', 'hand_r', 'pelvis'];

function touchesFloor(pose: Pose, joint: JointName): boolean {
  return pose[joint][1] - Skeleton.CONTACT_RADIUS[joint] < Skeleton.PIN_TOUCH_M;
}

function collectSampleStats(clip: MotionClip): {
  readonly poses: ReadonlyArray<Pose>;
  readonly plantedCounts: ReadonlyMap<JointName, number>;
  readonly anchor: Vec3;
} {
  const span = clip.spanS || clip.repS || 2;
  const samples = 20;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const plantedCounts = new Map<JointName, number>();
  const poses: Pose[] = [];

  for (let i = 0; i <= samples; i += 1) {
    const pose = clip.poseAt((span * i) / samples);
    poses.push(pose);
    for (const joint of Skeleton.JOINTS) {
      const [x, y, z] = pose[joint];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    for (const candidate of SUPPORT_CANDIDATES) {
      if (touchesFloor(pose, candidate)) {
        plantedCounts.set(candidate, (plantedCounts.get(candidate) ?? 0) + 1);
      }
    }
  }

  const anchor: Vec3 = [
    Number.isFinite(minX) ? (minX + maxX) / 2 : 0,
    Number.isFinite(minY) ? Vec.clamp((minY + maxY + 0.16) * 0.48, 0.55, 0.96) : 0.85,
    Number.isFinite(minZ) ? (minZ + maxZ) / 2 : 0,
  ];
  return { poses, plantedCounts, anchor };
}

function pickTrailJoint(poses: ReadonlyArray<Pose>): JointName | null {
  let trailJoint: JointName | null = null;
  let bestScore = 0;
  for (const candidate of TRAIL_CANDIDATES) {
    let travel = 0;
    let prev: Vec3 | null = null;
    for (const pose of poses) {
      const pt = pose[candidate];
      if (prev) {
        travel += Vec.length(Vec.sub(pt, prev));
      }
      prev = pt;
    }
    const score = candidate === 'pelvis' ? travel * 0.65 : travel;
    if (score > bestScore) {
      bestScore = score;
      trailJoint = candidate;
    }
  }
  return bestScore < 0.45 ? null : trailJoint;
}

function resolveHandPose(
  isRide: boolean,
  hasDumbbells: boolean,
  handsPlanted: boolean,
): HandGripMode {
  if (isRide || hasDumbbells) {
    return 'grip';
  }
  if (handsPlanted) {
    return 'open';
  }
  return 'relaxed';
}

export function analyzeClipCoaching(
  clip: MotionClip,
  options: { readonly isRide: boolean; readonly motionId?: string },
): ClipCoachingMeta {
  const { poses, plantedCounts, anchor } = collectSampleStats(clip);
  const plantedAnchors = SUPPORT_CANDIDATES.filter((c) => (plantedCounts.get(c) ?? 0) >= 16);
  const handsPlanted =
    (plantedCounts.get('hand_l') ?? 0) >= 12 || (plantedCounts.get('hand_r') ?? 0) >= 12;

  const firstProps = clip.propsAt?.(0) ?? null;
  const hasDumbbells = Boolean(
    firstProps?.some((item) => item.type === 'dumbbell' || item.type === 'kettlebell') ||
    (options.motionId && /dumbbell|kettlebell|curl|press|row|goblet/u.test(options.motionId)),
  );

  return {
    isRide: options.isRide,
    hasDumbbells,
    handPose: resolveHandPose(options.isRide, hasDumbbells, handsPlanted),
    trailJoint: options.isRide ? null : pickTrailJoint(poses),
    plantedAnchors,
    anchor,
  };
}

export function sampleBreathState(
  clip: MotionClip,
  elapsedS: number,
  isRide: boolean,
): BreathSnapshot {
  if (isRide) {
    const cycle = 3.4;
    const u = (((elapsedS % cycle) + cycle) % cycle) / cycle;
    const fill = 0.5 - 0.5 * Math.cos(u * 2 * Math.PI);
    return u < 0.5
      ? { phase: 'inhale', fill, label: 'Inhale · 2 smooth strokes' }
      : { phase: 'exhale', fill, label: 'Exhale · 2 smooth strokes' };
  }
  const repS = Math.max(0.8, clip.repS || clip.spanS || 2.6);
  const u = (((elapsedS % repS) + repS) % repS) / repS;
  if (u < 0.46) {
    const fill = u / 0.46;
    return { phase: 'inhale', fill, label: 'Inhale · Control the load' };
  }
  if (u < 0.56) {
    return { phase: 'brace', fill: 1, label: 'Brace · Hold steady core' };
  }
  const drive = (u - 0.56) / 0.44;
  return { phase: 'exhale', fill: 1 - drive, label: 'Exhale · Drive smoothly' };
}
