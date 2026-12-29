import type {
  BasePoses,
  CameraPreset,
  EaseName,
  Keyframe,
  MotionFile,
  MotionLoop,
  PlaybackMode,
  Pose,
  PropInput,
  PropWorld,
  StepMode,
  TransitionLeg,
  TransitionPlan,
} from '@repo/workout/types/mannequin-core';
import * as PoseMath from '@repo/workout/ui/mannequin-pose-math';
import * as PropsWorld from '@repo/workout/ui/mannequin-props-world';
import type { HangingContact } from '@repo/workout/ui/mannequin-props-world';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';
import { Match } from 'effect';

const PULSE_AMPLITUDE = 0.3;
const PULSE_CYCLE_S = 0.8;
export const DEFAULT_EASE: EaseName = 'ease_in_out';
export const DEFAULT_CAMERA: CameraPreset = 'side';
const TRANSITION_BASE_S = 0.6;
const TRANSITION_S_PER_M = 1.6;
const TRANSITION_MIN_S = 0.8;
const TRANSITION_MAX_S = 3.2;
export const SAME_POSE_M = 0.02;

export const RIDE_WORLD: PropWorld = { surfaces: [], grips: {}, walls: {}, props: {} };

const EASINGS: globalThis.Record<EaseName, (t: number) => number> = {
  linear: (t) => t,
  ease_in: (t) => t * t,
  ease_out: (t) => 1 - (1 - t) * (1 - t),
  ease_in_out: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
};

export function ease(name: EaseName | undefined, t: number): number {
  const fn = name ? EASINGS[name] : EASINGS[DEFAULT_EASE];
  return (fn ?? EASINGS[DEFAULT_EASE])(Vec.clamp(t, 0, 1));
}

export function fallbackStandingPose(): Pose {
  return {
    pelvis: [0, 0.93, 0],
    chest: [0, 1.38, 0],
    head: [0, 1.61, 0],
    shoulder_l: [0, 1.38, -0.18],
    elbow_l: [0, 1.09, -0.2],
    hand_l: [0, 0.82, -0.22],
    shoulder_r: [0, 1.38, 0.18],
    elbow_r: [0, 1.09, 0.2],
    hand_r: [0, 0.82, 0.22],
    hip_l: [0, 0.93, -0.09],
    knee_l: [0, 0.49, -0.095],
    ankle_l: [0, 0.07, -0.1],
    toe_l: [0.15, 0.02, -0.105],
    hip_r: [0, 0.93, 0.09],
    knee_r: [0, 0.49, 0.095],
    ankle_r: [0, 0.07, 0.1],
    toe_r: [0.15, 0.02, 0.105],
  };
}

export function resolveKeyframe(keyframe: Keyframe, basePoses: BasePoses): Pose {
  const base = basePoses[keyframe.base] ?? basePoses['standing'];
  const raw = Skeleton.copyPose(base ? base.joints : fallbackStandingPose());
  if (keyframe.joints) {
    for (const [key, p] of Object.entries(keyframe.joints)) {
      if (Skeleton.isJointName(key) && p !== undefined) {
        raw[key] = Vec.cloneVec3(p);
      }
    }
  }
  if (keyframe.shift) {
    for (const [key, d] of Object.entries(keyframe.shift)) {
      if (Skeleton.isJointName(key) && d !== undefined) {
        raw[key] = Vec.add(raw[key], d);
      }
    }
  }
  return raw;
}

export function keyframeContacts(keyframe: Keyframe, basePoses: BasePoses): string[] {
  if (keyframe.contacts) {
    return [...keyframe.contacts];
  }
  const moved = new Set<string>([
    ...Object.keys(keyframe.joints ?? {}),
    ...Object.keys(keyframe.shift ?? {}),
  ]);
  const base = basePoses[keyframe.base];
  return [...(base?.contacts ?? [])].filter((joint) => !moved.has(joint));
}

export function basePose(name: string, basePoses: BasePoses): Pose {
  const entry = basePoses[name] ?? basePoses['standing'];
  return Skeleton.normalizePose(entry ? entry.joints : fallbackStandingPose());
}

type PreparedKey = {
  t: number;
  pose: Pose;
  lift: number;
  hangs: HangingContact[];
  ease: EaseName;
};

export type InternalClip = {
  playback: PlaybackMode;
  firstPose?: Pose | undefined;
  world?: PropWorld | null | undefined;
  repS: number;
  spanS: number;
  keyTimes: number[];
  poseAt: (seconds: number) => Pose;
  propsAt?: ((seconds: number) => PropInput[]) | undefined;
  handoffAt?: ((seconds: number) => number | null) | undefined;
};

function settle(pose: Pose, key: PreparedKey, world: PropWorld | null): Pose {
  return world && key.hangs.length > 0
    ? PropsWorld.hangOn(pose, key.hangs, world)
    : Skeleton.ground(pose, key.lift, world);
}

const HOLD_DEMO_CYCLE_S = 6.5;
const ONCE_WRAP_RESERVE = 0.12;

function choosePlayback(loop: MotionLoop, mode: StepMode): PlaybackMode {
  if (loop === 'hold' || mode === 'hold') {
    return 'hold';
  }
  if (mode === 'pulse') {
    return 'pulse';
  }
  if (loop === 'once') {
    return mode === 'flow' || mode === 'reps' ? 'loop' : 'once';
  }
  return 'loop';
}

function defaultHoldKey(keys: ReadonlyArray<PreparedKey>, loop: MotionLoop): number {
  if (loop === 'hold') {
    return 0;
  }
  if (loop === 'once') {
    return Math.max(0, keys.length - 1);
  }
  let best = 0;
  const first = keys[0];
  if (!first) {
    return 0;
  }
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const bestKey = keys[best];
    if (
      key &&
      bestKey &&
      Skeleton.meanJointDistance(key.pose, first.pose) >
        Skeleton.meanJointDistance(bestKey.pose, first.pose)
    ) {
      best = i;
    }
  }
  return best;
}

function samplePath(
  keys: ReadonlyArray<PreparedKey>,
  loop: MotionLoop,
  s: number,
  world: PropWorld | null = null,
): Pose {
  const wraps = loop === 'cycle' || loop === 'once';
  const first = keys[0];
  const last = keys.at(-1);
  if (
    loop === 'once' &&
    first !== undefined &&
    last !== undefined &&
    keys.length > 1 &&
    Skeleton.meanJointDistance(first.pose, last.pose) > SAME_POSE_M
  ) {
    const returnStart = 1 - ONCE_WRAP_RESERVE;
    if (s >= returnStart) {
      const w = ease(DEFAULT_EASE, (s - returnStart) / ONCE_WRAP_RESERVE);
      return PoseMath.blendOnFloor(
        last.pose,
        first.pose,
        w,
        Vec.lerp(last.lift, first.lift, w),
        world,
      );
    }
    const scaledS = s / returnStart;
    return samplePath(keys, 'cycle', scaledS * Math.max(0.01, last.t), world);
  }
  let i = 0;
  while (i + 1 < keys.length) {
    const next = keys[i + 1];
    if (!next || next.t > s) {
      break;
    }
    i += 1;
  }
  const from = keys[i] ?? first;
  if (!from) {
    return fallbackStandingPose();
  }
  const isLast = i === keys.length - 1;
  if (isLast && !wraps) {
    return settle(from.pose, from, world);
  }
  const to = isLast ? (first ?? from) : (keys[i + 1] ?? from);
  const toT = isLast ? 1 : to.t;
  const denom = Math.max(1e-6, toT - from.t);
  const w = ease(to.ease, (s - from.t) / denom);
  return PoseMath.blendOnFloor(from.pose, to.pose, w, Vec.lerp(from.lift, to.lift, w), world);
}

export function planTransition(
  waypoints: ReadonlyArray<Pose>,
  worlds: ReadonlyArray<PropWorld | null> | null = null,
): TransitionPlan {
  const legs: TransitionLeg[] = [];
  let total = 0;
  for (let i = 0; i + 1 < waypoints.length; i += 1) {
    const from = waypoints[i];
    const to = waypoints[i + 1];
    if (!from || !to) {
      continue;
    }
    const d = Skeleton.meanJointDistance(from, to);
    const seconds = Vec.clamp(
      TRANSITION_BASE_S + TRANSITION_S_PER_M * d,
      TRANSITION_MIN_S,
      TRANSITION_MAX_S,
    );
    legs.push({ from, to, seconds, world: worlds ? (worlds[i] ?? null) : null });
    total += seconds;
  }
  return { legs, seconds: total };
}

export function transitionPoseAt(plan: TransitionPlan, seconds: number): Pose {
  let t = Vec.clamp(seconds, 0, plan.seconds);
  for (const leg of plan.legs) {
    if (t <= leg.seconds) {
      return PoseMath.blendOnFloor(
        leg.from,
        leg.to,
        ease(DEFAULT_EASE, t / leg.seconds),
        0,
        leg.world,
      );
    }
    t -= leg.seconds;
  }
  const last = plan.legs.at(-1);
  if (!last) {
    return fallbackStandingPose();
  }
  return last.world ? Skeleton.copyPose(last.to) : Skeleton.ground(last.to);
}

const HOLD_ENTRY_FALLBACK: globalThis.Record<string, string> = {
  childs_pose: 'all_fours',
  downward_dog: 'all_fours',
  plank: 'all_fours',
  kneeling: 'all_fours',
  side_plank: 'plank',
  prone: 'plank',
  supine: 'seated',
  seated: 'seated',
};

function fallbackEntryBaseName(baseName: string): string {
  return HOLD_ENTRY_FALLBACK[baseName] ?? 'standing';
}

function resolveHoldEntryPose(
  baseName: string,
  basePoses: BasePoses,
  held: PreparedKey,
  world: PropWorld | null,
  mirrored: boolean,
): Pose {
  const pickPose = (name: string): Pose => {
    const raw = basePose(name, basePoses);
    return Skeleton.ground(mirrored ? Skeleton.mirrorPose(raw) : raw, 0, world);
  };
  for (const name of [
    baseName,
    fallbackEntryBaseName(baseName),
    baseName === 'standing' ? 'chair' : 'standing',
  ]) {
    const pose = pickPose(name);
    if (Skeleton.meanJointDistance(pose, held.pose) >= 0.06) {
      return pose;
    }
  }
  return held.pose;
}

function repDurationFor(playback: PlaybackMode, pulseCycle: number, cycle: number): number {
  if (playback === 'hold') {
    return HOLD_DEMO_CYCLE_S;
  }
  return playback === 'pulse' ? pulseCycle : cycle;
}

function loopProgress(loop: MotionLoop, u: number): number {
  if (loop !== 'pingpong') {
    return u;
  }
  return u < 0.5 ? u * 2 : 2 - u * 2;
}

function prepareMotionKeys(
  motion: MotionFile,
  basePoses: BasePoses,
  writtenWorld: PropWorld | null,
  mirrored: boolean,
  fallbackKey: PreparedKey,
): PreparedKey[] {
  const rawKeyframes = motion.keyframes ?? [];
  if (rawKeyframes.length === 0) {
    return [fallbackKey];
  }
  return rawKeyframes.map((keyframe) => {
    const lift = keyframe.airborne ?? 0;
    const contacts = writtenWorld ? keyframeContacts(keyframe, basePoses) : [];
    const pose = PropsWorld.placePose(
      resolveKeyframe(keyframe, basePoses),
      lift,
      writtenWorld,
      contacts,
    );
    const hangs = PropsWorld.hangingContacts(contacts, writtenWorld);
    return {
      t: keyframe.t,
      pose: mirrored ? Skeleton.mirrorPose(pose) : pose,
      lift,
      hangs: mirrored
        ? hangs.map((h) => ({ joint: Skeleton.MIRROR_JOINT[h.joint], prop: h.prop }))
        : hangs,
      ease: keyframe.ease ?? DEFAULT_EASE,
    };
  });
}

function sampleHoldPose(
  entryPose: Pose,
  held: PreparedKey,
  world: PropWorld | null,
  t: number,
): Pose {
  const u = (((t % HOLD_DEMO_CYCLE_S) + HOLD_DEMO_CYCLE_S) % HOLD_DEMO_CYCLE_S) / HOLD_DEMO_CYCLE_S;
  if (u < 0.22) {
    return PoseMath.blendOnFloor(
      entryPose,
      held.pose,
      ease('ease_in_out', u / 0.22),
      held.lift,
      world,
    );
  }
  if (u < 0.84) {
    const breathPhase = (u - 0.22) / 0.62;
    const sink = 0.9 + 0.1 * (0.5 - 0.5 * Math.cos(breathPhase * Math.PI * 4));
    return PoseMath.blendOnFloor(
      entryPose,
      settle(Skeleton.breathe(held.pose, t), held, world),
      sink,
      held.lift,
      world,
    );
  }
  return PoseMath.blendOnFloor(
    held.pose,
    entryPose,
    ease('ease_in_out', (u - 0.84) / 0.16),
    held.lift,
    world,
  );
}

function resolvePulseConfig(
  motion: MotionFile,
  keys: PreparedKey[],
  holdIndex: number,
  held: PreparedKey,
) {
  const pulse = motion.pulse ?? {};
  const pulseIndex = pulse.at_key ?? holdIndex;
  return {
    at: keys[pulseIndex] ?? held,
    toward: keys[pulse.toward_key ?? (pulseIndex === 0 ? 1 : 0)] ?? keys[pulseIndex] ?? held,
    amplitude: pulse.amplitude ?? PULSE_AMPLITUDE,
    cycleS: pulse.cycle_s ?? PULSE_CYCLE_S,
  };
}

function spanDurationFor(
  playback: PlaybackMode,
  loop: MotionLoop,
  pulseCycle: number,
  cycle: number,
): number {
  if (playback === 'hold') {
    return HOLD_DEMO_CYCLE_S;
  }
  if (playback === 'pulse') {
    return pulseCycle;
  }
  return loop === 'pingpong' ? cycle / 2 : cycle;
}

export function sideClip(
  motion: MotionFile,
  basePoses: BasePoses,
  mode: StepMode,
  mirrored: boolean,
): InternalClip & { firstPose: Pose; world: PropWorld | null } {
  const writtenWorld = PropsWorld.buildWorld(motion.props);
  const world =
    mirrored && writtenWorld
      ? PropsWorld.buildWorld(PropsWorld.mirrorProps(motion.props))
      : writtenWorld;
  const fallbackKey: PreparedKey = {
    t: 0,
    pose: basePose('standing', basePoses),
    lift: 0,
    hangs: [],
    ease: DEFAULT_EASE,
  };
  const keys = prepareMotionKeys(motion, basePoses, writtenWorld, mirrored, fallbackKey);
  const firstKey = keys[0] ?? fallbackKey;
  const lastKey = keys.at(-1) ?? firstKey;
  const playback = choosePlayback(motion.loop, mode);
  const holdIndex = motion.hold_key ?? defaultHoldKey(keys, motion.loop);
  const held = keys[holdIndex] ?? firstKey;
  const pulse = resolvePulseConfig(motion, keys, holdIndex, held);
  const cycle = Math.max(0.1, motion.cycle_s);
  const rawKey = motion.keyframes?.[holdIndex] ?? motion.keyframes?.[0];
  const entryPose =
    playback === 'hold'
      ? resolveHoldEntryPose(rawKey?.base ?? 'standing', basePoses, held, world, mirrored)
      : held.pose;

  function poseAt(seconds: number): Pose {
    const t = Math.max(0, seconds);
    return Match.value(playback).pipe(
      Match.when('hold', () => sampleHoldPose(entryPose, held, world, t)),
      Match.when('pulse', () =>
        PoseMath.blendOnFloor(
          pulse.at.pose,
          pulse.toward.pose,
          pulse.amplitude * 0.5 * (1 - Math.cos((2 * Math.PI * t) / pulse.cycleS)),
          pulse.at.lift,
          world,
        ),
      ),
      Match.when('once', () =>
        t >= cycle
          ? settle(Skeleton.breathe(lastKey.pose, t - cycle), lastKey, world)
          : samplePath(keys, motion.loop, t / cycle, world),
      ),
      Match.when('loop', () =>
        samplePath(keys, motion.loop, loopProgress(motion.loop, (t / cycle) % 1), world),
      ),
      Match.exhaustive,
    );
  }
  const keyed = playback === 'loop' || playback === 'once';
  const spanS = spanDurationFor(playback, motion.loop, pulse.cycleS, cycle);
  return {
    playback,
    firstPose: settle(firstKey.pose, firstKey, world),
    world,
    repS: repDurationFor(playback, pulse.cycleS, cycle),
    spanS,
    keyTimes: keyed ? keys.map((k) => k.t * spanS) : [],
    poseAt,
  };
}
