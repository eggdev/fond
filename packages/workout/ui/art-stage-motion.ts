import type {
  JointName,
  MotionClip,
  Pose,
  PropScene,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as StageMuscles from '@repo/workout/ui/art-stage-muscles';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as PoseMath from '@repo/workout/ui/mannequin-pose-math';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type MovementPhaseSnapshot = {
  readonly repProgress: number;
  readonly phaseLabel: string;
  readonly breathCue: 'Inhale' | 'Brace' | 'Exhale';
  readonly power: number;
  readonly groundForce: number;
  readonly muscles: MuscleActivationProfile;
};

export type RefinedStageSample = {
  readonly pose: Pose;
  readonly scene: PropScene | null;
  readonly phase: MovementPhaseSnapshot;
};

const SYMMETRIC_DRIVE_PEAK = 0.43;
const UPPER_FOLLOW_JOINTS: ReadonlyArray<JointName> = [
  'elbow_l',
  'hand_l',
  'elbow_r',
  'hand_r',
  'head',
];

function quinticSmooth(x: number): number {
  const t = Vec.clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function isSymmetricPingpong(clip: MotionClip): boolean {
  return (
    clip.playback === 'loop' &&
    !clip.ride &&
    !clip.alternates &&
    clip.repS > 0.2 &&
    clip.spanS > 0.1 &&
    clip.spanS < clip.repS * 0.75
  );
}

export function naturalCycleSeconds(clip: MotionClip): number {
  if (clip.ride) {
    return clip.repS > 0 ? clip.repS : 1.2;
  }
  const raw = Math.max(0.8, clip.repS || clip.spanS || 2.4);
  if (isSymmetricPingpong(clip)) {
    return Math.max(3.15, raw * 1.48);
  }
  if (raw <= 2.6) {
    return raw * 1.42;
  }
  return raw * 1.08;
}

/**
 * Maps wall-clock elapsed seconds into an organic biomechanical clip timestamp:
 * - Symmetric pingpong reps use an asymmetric C2 ballistic/muscular curve:
 *   cushioned eccentric pocket -> explosive concentric drive -> weightless apex float
 *   -> gravity-assisted return, eliminating sharp V-turnaround bounces.
 */
export function remapClipSeconds(
  clip: MotionClip,
  elapsedS: number,
): {
  readonly clipT: number;
  readonly repProgress: number;
  readonly driveFraction: number;
} {
  const t = Math.max(0, elapsedS);
  const cycleS = naturalCycleSeconds(clip);

  if (clip.ride) {
    const repProgress = (t % cycleS) / cycleS;
    return {
      clipT: t,
      repProgress,
      driveFraction: 0.5 - 0.5 * Math.cos(repProgress * Math.PI * 2),
    };
  }

  if (isSymmetricPingpong(clip)) {
    const u = (t % cycleS) / cycleS;
    if (u <= SYMMETRIC_DRIVE_PEAK) {
      const p = u / SYMMETRIC_DRIVE_PEAK;
      const s = quinticSmooth(p);
      return {
        clipT: s * clip.spanS,
        repProgress: u,
        driveFraction: s,
      };
    }
    const q = (u - SYMMETRIC_DRIVE_PEAK) / (1 - SYMMETRIC_DRIVE_PEAK);
    const s = 1 - quinticSmooth(q);
    return {
      clipT: s * clip.spanS,
      repProgress: u,
      driveFraction: s,
    };
  }

  const totalPeriod = clip.alternates ? Math.max(cycleS, clip.spanS * 1.18) : cycleS;
  const rawPeriod = Math.max(0.4, clip.alternates ? clip.spanS : clip.repS || clip.spanS || 2.4);
  const scaledT = (t * rawPeriod) / totalPeriod;
  const repPeriod = clip.alternates ? totalPeriod / 2 : cycleS;
  const repProgress = (((t % repPeriod) + repPeriod) % repPeriod) / repPeriod;
  const wave = 0.5 - 0.5 * Math.cos(repProgress * Math.PI * 2);
  return { clipT: scaledT, repProgress, driveFraction: wave };
}

function rawSmoothedPose(clip: MotionClip, clipT: number): Pose {
  if (clip.ride || clip.playback === 'hold') {
    return clip.poseAt(clipT);
  }
  const span = Math.max(0.25, clip.spanS || clip.repS || 2);
  const delta = isSymmetricPingpong(clip) ? span * 0.065 : 0.045;
  const tPrev = isSymmetricPingpong(clip)
    ? Vec.clamp(clipT - delta, 0, span)
    : Math.max(0, clipT - delta);
  const tNext = isSymmetricPingpong(clip) ? Vec.clamp(clipT + delta, 0, span) : clipT + delta;

  const center = clip.poseAt(clipT);
  const before = clip.poseAt(tPrev);
  const after = clip.poseAt(tNext);
  const world = clip.worldAt(clipT);
  const midNeighbors = PoseMath.blendOnFloor(before, after, 0.5, 0, world);
  return PoseMath.blendOnFloor(center, midNeighbors, 0.36, 0, world);
}

function handsTouchFloor(pose: Pose): boolean {
  return (
    pose.hand_l[1] - Skeleton.CONTACT_RADIUS.hand_l < Skeleton.PIN_TOUCH_M * 1.2 ||
    pose.hand_r[1] - Skeleton.CONTACT_RADIUS.hand_r < Skeleton.PIN_TOUCH_M * 1.2
  );
}

function pushJointOutOfTorso(
  pt: Vec3,
  pelvis: Vec3,
  spineDir: Vec3,
  spineLen: number,
  across: Vec3,
  forward: Vec3,
  rLat: number,
  rFwd: number,
): Vec3 {
  const rel = Vec.sub(pt, pelvis);
  const s = Vec.dot(rel, spineDir);
  if (s < -0.02 || s > spineLen + 0.03) {
    return pt;
  }
  const lat = Vec.dot(rel, across);
  const fwd = Vec.dot(rel, forward);
  const normSq = (lat * lat) / (rLat * rLat) + (fwd * fwd) / (rFwd * rFwd);
  if (normSq >= 1 || normSq < 1e-6) {
    return pt;
  }
  const scale = 1 / Math.sqrt(normSq);
  return Vec.add(
    Vec.add(pelvis, Vec.scale(spineDir, s)),
    Vec.add(Vec.scale(across, lat * scale), Vec.scale(forward, fwd * scale)),
  );
}

function applyLivingBiomechanics(
  primary: Pose,
  lagged: Pose,
  elapsedS: number,
  driveFraction: number,
): Pose {
  const out = Skeleton.copyPose(primary);
  const spineVec = Vec.sub(primary.chest, primary.pelvis);
  const spineLen = Math.max(0.28, Vec.length(spineVec));
  const spine = Vec.scale(spineVec, 1 / spineLen);
  const across = Vec.normalize(Vec.sub(primary.shoulder_r, primary.shoulder_l)) ?? [0, 0, 1];
  const forward = Skeleton.bodyForward(primary);
  const floorHands = handsTouchFloor(primary);

  // Subtle thoracic breath coupled to effort + idle respiration (damped on shoulders when hands lock to floor)
  const breathWave = 0.008 * Math.sin(elapsedS * 1.85) + 0.007 * (1 - driveFraction * 0.65);
  const ribLift = Vec.add(Vec.scale(spine, breathWave), Vec.scale(forward, breathWave * 0.45));
  const shScale = floorHands ? 0.15 : 1;
  out.chest = Vec.add(out.chest, Vec.scale(ribLift, shScale));
  out.shoulder_l = Vec.add(
    out.shoulder_l,
    Vec.scale(Vec.add(ribLift, Vec.scale(across, -breathWave * 0.35)), shScale),
  );
  out.shoulder_r = Vec.add(
    out.shoulder_r,
    Vec.scale(Vec.add(ribLift, Vec.scale(across, breathWave * 0.35)), shScale),
  );
  out.head = Vec.add(out.head, Vec.scale(ribLift, shScale));

  // Secondary overlapping action (hip snap leads upper extremities by ~55ms) when hands are free
  if (!floorHands) {
    for (const joint of UPPER_FOLLOW_JOINTS) {
      const weight = joint === 'head' ? 0.16 : 0.22;
      out[joint] = Vec.lerpVec(out[joint], lagged[joint], weight);
    }
  }

  // Prevent rowed or interpolated elbows/hands from cutting inside the solid ribcage & abdominal wall
  if (!floorHands) {
    for (const [j, rL, rF] of [
      ['elbow_l', 0.185, 0.115],
      ['elbow_r', 0.185, 0.115],
      ['hand_l', 0.188, 0.128],
      ['hand_r', 0.188, 0.128],
    ] as const) {
      out[j] = pushJointOutOfTorso(out[j], out.pelvis, spine, spineLen, across, forward, rL, rF);
    }
  }

  // Horizon gaze stabilization during standing hip hinges & squats
  const standingHeight = primary.pelvis[1] > 0.38;
  const spineTilt = 1 - Vec.clamp(spine[1], 0, 1);
  if (standingHeight && spineTilt > 0.08 && !floorHands) {
    const neckVec = Vec.sub(out.head, out.chest);
    const horizonBias: Vec3 = [forward[0] * 0.14, 0.22, forward[2] * 0.14];
    const stabilizedDir = Vec.normalize(Vec.lerpVec(neckVec, horizonBias, spineTilt * 0.24));
    if (stabilizedDir) {
      out.head = Vec.add(out.chest, Vec.scale(stabilizedDir, Skeleton.BONE_LENGTH.head));
    }
  }

  const lowestBefore = Skeleton.floorClearance(primary);
  return Skeleton.ground(Skeleton.correctBones(out), Math.max(0, lowestBefore));
}

function clipDescendsToPeak(clip: MotionClip): boolean {
  const startPose = clip.poseAt(0);
  const peakPose = clip.poseAt(Math.max(0.1, clip.spanS));
  return peakPose.pelvis[1] < startPose.pelvis[1] - 0.08;
}

export function sampleMovementPhase(
  clip: MotionClip,
  repProgress: number,
  power: number,
  muscles: MuscleActivationProfile,
): MovementPhaseSnapshot {
  if (clip.ride) {
    const downPhase = repProgress < 0.25 || (repProgress >= 0.5 && repProgress < 0.75);
    return {
      repProgress,
      phaseLabel: downPhase ? 'Power downstroke' : 'Pedal sweep',
      breathCue: downPhase ? 'Exhale' : 'Brace',
      power,
      groundForce: downPhase ? 0.92 : 0.76,
      muscles,
    };
  }

  if (isSymmetricPingpong(clip)) {
    if (clipDescendsToPeak(clip)) {
      if (repProgress < 0.12 || repProgress > 0.9) {
        return {
          repProgress,
          phaseLabel: 'Tall stance',
          breathCue: 'Inhale',
          power,
          groundForce: 0.62,
          muscles,
        };
      }
      if (repProgress < SYMMETRIC_DRIVE_PEAK - 0.05) {
        return {
          repProgress,
          phaseLabel: 'Tempo descent',
          breathCue: 'Inhale',
          power,
          groundForce: 0.84,
          muscles,
        };
      }
      if (repProgress < SYMMETRIC_DRIVE_PEAK + 0.1) {
        return {
          repProgress,
          phaseLabel: 'Bottom pocket',
          breathCue: 'Brace',
          power,
          groundForce: 0.96,
          muscles,
        };
      }
      return {
        repProgress,
        phaseLabel: 'Concentric drive',
        breathCue: 'Exhale',
        power,
        groundForce: 0.92,
        muscles,
      };
    }

    if (repProgress < 0.14 || repProgress > 0.88) {
      return {
        repProgress,
        phaseLabel: 'Load pocket',
        breathCue: 'Inhale',
        power,
        groundForce: 0.78,
        muscles,
      };
    }
    if (repProgress < SYMMETRIC_DRIVE_PEAK - 0.06) {
      return {
        repProgress,
        phaseLabel: 'Concentric drive',
        breathCue: 'Exhale',
        power,
        groundForce: 0.96,
        muscles,
      };
    }
    if (repProgress < SYMMETRIC_DRIVE_PEAK + 0.1) {
      return {
        repProgress,
        phaseLabel: 'Apex lockout',
        breathCue: 'Brace',
        power,
        groundForce: 0.42,
        muscles,
      };
    }
    return {
      repProgress,
      phaseLabel: 'Eccentric return',
      breathCue: 'Inhale',
      power,
      groundForce: 0.58,
      muscles,
    };
  }

  if (repProgress < 0.34) {
    return {
      repProgress,
      phaseLabel: 'Lengthen & load',
      breathCue: 'Inhale',
      power,
      groundForce: 0.68,
      muscles,
    };
  }
  if (repProgress < 0.68) {
    return {
      repProgress,
      phaseLabel: 'Peak contraction',
      breathCue: 'Exhale',
      power,
      groundForce: 0.82,
      muscles,
    };
  }
  return {
    repProgress,
    phaseLabel: 'Controlled switch',
    breathCue: 'Inhale',
    power,
    groundForce: 0.64,
    muscles,
  };
}

/**
 * Resolves the active 3D kinetic focal point for motion-ribbon choreography:
 * 1. If a held kettlebell or dumbbell is moving, tracks the faster-moving bell/weight center
 *    (preventing unilateral rows from averaging a moving bell with a parked floor bell).
 * 2. Otherwise tracks the dominant moving extremity (hand or foot) or pelvis depth arc.
 */
export function resolveKineticFocalPoint(
  pose: Pose,
  scene: PropScene | null,
  referencePose?: Pose,
): Vec3 {
  if (scene !== null && scene.props.length > 0) {
    const shapes = PropsShapes.propShapes(scene, pose);
    const balls = shapes.filter(
      (s): s is Extract<typeof s, { shape: 'ball' }> => s.shape === 'ball' && s.layer === 'held',
    );
    if (balls.length === 1 && balls[0]) {
      return balls[0].c;
    }
    if (balls.length >= 2 && referencePose) {
      const moveL = Vec.length(Vec.sub(pose.hand_l, referencePose.hand_l));
      const moveR = Vec.length(Vec.sub(pose.hand_r, referencePose.hand_r));
      const chosen = moveL >= moveR ? balls[0] : balls[1];
      if (chosen) {
        return chosen.c;
      }
    }
  }

  if (referencePose) {
    const dL = Vec.length(Vec.sub(pose.hand_l, referencePose.hand_l));
    const dR = Vec.length(Vec.sub(pose.hand_r, referencePose.hand_r));
    if (Math.max(dL, dR) > 0.008) {
      if (dL > dR * 1.55) {
        return pose.hand_l;
      }
      if (dR > dL * 1.55) {
        return pose.hand_r;
      }
    }
  }

  return [
    (pose.hand_l[0] + pose.hand_r[0]) / 2,
    (pose.hand_l[1] + pose.hand_r[1]) / 2,
    (pose.hand_l[2] + pose.hand_r[2]) / 2,
  ];
}

export function evaluateRefinedStageSample(clip: MotionClip, elapsedS: number): RefinedStageSample {
  const now = remapClipSeconds(clip, elapsedS);
  const lag = remapClipSeconds(clip, Math.max(0, elapsedS - 0.055));
  const prev = remapClipSeconds(clip, Math.max(0, elapsedS - 0.035));

  const primaryPose = rawSmoothedPose(clip, now.clipT);
  const laggedPose = rawSmoothedPose(clip, lag.clipT);
  const prevPose = rawSmoothedPose(clip, prev.clipT);

  const pose = clip.ride
    ? primaryPose
    : applyLivingBiomechanics(primaryPose, laggedPose, elapsedS, now.driveFraction);
  const scene = clip.sceneAt(now.clipT);

  const focalNow = resolveKineticFocalPoint(pose, scene, prevPose);
  const focalPrev = resolveKineticFocalPoint(prevPose, clip.sceneAt(prev.clipT), prevPose);
  const speedMps = Vec.length(Vec.sub(focalNow, focalPrev)) / 0.035;
  const power = Vec.clamp(speedMps / 3.4, 0.08, 1);
  const muscles = StageMuscles.evaluateMuscleActivation(pose, prevPose, scene, 0.035);

  return {
    pose,
    scene,
    phase: sampleMovementPhase(clip, now.repProgress, power, muscles),
  };
}

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
}

export function lerpFraming(
  from: ClipFraming | null,
  to: ClipFraming | null,
  w: number,
): ClipFraming | null {
  if (!from) {
    return to;
  }
  if (!to) {
    return from;
  }
  const t = quinticSmooth(w);
  return {
    anchorX: Vec.lerp(from.anchorX, to.anchorX, t),
    anchorZ: Vec.lerp(from.anchorZ, to.anchorZ, t),
    maxSpanX: Vec.lerp(from.maxSpanX, to.maxSpanX, t),
    hi: Vec.lerp(from.hi, to.hi, t),
    lo: Vec.lerp(from.lo, to.lo, t),
  };
}

export function blendTransitionPose(fromPose: Pose, toPose: Pose, progress01: number): Pose {
  const eased = 1 - (1 - Vec.clamp(progress01, 0, 1)) ** 3;
  return PoseMath.blendOnFloor(fromPose, toPose, eased, 0, null);
}
