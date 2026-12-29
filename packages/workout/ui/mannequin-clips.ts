import type {
  BasePoses,
  CreateClipOptions,
  JointName,
  Keyframe,
  MotionClip,
  MotionFile,
  MotionSides,
  Pose,
  PropInput,
  PropScene,
  PropWorld,
  RideInput,
  RideState,
  RideTrack,
  StepMode,
  TransitionPlan,
  Vec3,
  WorkingLimb,
} from '@repo/workout/types/mannequin-core';
import * as Motion from '@repo/workout/ui/mannequin-motion';
import type { InternalClip } from '@repo/workout/ui/mannequin-motion';
import * as PropsWorld from '@repo/workout/ui/mannequin-props-world';
import * as RideTrackModule from '@repo/workout/ui/mannequin-ride-track';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const MIRRORED_SIDES = new Set<string>(['side_b', 'right']);
const ALTERNATING_HOLD_S = 6;
const LIMB_ASYMMETRY_M = 0.08;
const HANDOFF_MIN_S = 0.5;

function bikePropForState(state: RideState): PropInput[] {
  return [{ id: 'bike', type: 'stationary_bike', crank: state.crank }];
}

function generatedClip(
  motion: MotionFile,
  {
    ride = null,
    track = null,
    startS = 0,
  }: { ride?: RideInput | null; track?: RideTrack | null; startS?: number } = {},
): MotionClip {
  const own = track ?? RideTrackModule.singleTrack(ride);
  const stateAt = (seconds: number): RideState => own.stateAt(startS + seconds);
  const turnS = 60 / RideTrackModule.targetRpm(ride);
  const poseAt = (seconds: number): Pose => Skeleton.RIDER.pose(stateAt(seconds));
  const propsAt = (seconds: number): PropInput[] => bikePropForState(stateAt(seconds));
  return {
    playback: 'loop',
    generator: 'ride',
    ride: true,
    track: own,
    startS,
    stateAt,
    firstPose: poseAt(0),
    world: Motion.RIDE_WORLD,
    repS: turnS,
    spanS: turnS,
    keyTimes: [],
    poseAt,
    propsAt,
    content: 'none',
    mirrored: false,
    hasProps: true,
    worldAt: () => Motion.RIDE_WORLD,
    sceneAt: (seconds: number, heading = 0) => PropsWorld.propScene(propsAt(seconds), heading),
    alternates: false,
    limb: null,
    camera: motion.camera ?? Motion.DEFAULT_CAMERA,
    sideSwitchVia: null,
  };
}

function leftHalf(motion: MotionFile): MotionFile {
  const all = motion.keyframes ?? [];
  const filtered = all.filter((k) => k.t < 0.5);
  if (filtered.length <= 1 && all.length >= 2) {
    const first = all[0];
    const second = all[1];
    if (first !== undefined && second !== undefined) {
      return {
        ...motion,
        keyframes: [
          { ...first, t: 0 },
          { ...second, t: 1 },
        ],
        loop: 'pingpong',
        cycle_s: motion.cycle_s,
        hold_key: undefined,
        pulse: undefined,
      };
    }
  }
  const keyframes = filtered.map((k): Keyframe => ({ ...k, t: k.t * 2 }));
  const inRange = (i: number | undefined): number | undefined =>
    i !== undefined && i < keyframes.length ? i : undefined;
  const pulse = motion.pulse
    ? {
        ...motion.pulse,
        at_key: inRange(motion.pulse.at_key),
        toward_key: inRange(motion.pulse.toward_key),
      }
    : undefined;
  return {
    ...motion,
    keyframes,
    loop: keyframes.length > 1 ? motion.loop : 'hold',
    cycle_s: motion.cycle_s / 2,
    hold_key: inRange(motion.hold_key),
    pulse,
  };
}

function workingLimb(motion: MotionFile, basePoses: BasePoses): WorkingLimb {
  const legs: ReadonlyArray<JointName> = ['knee_l', 'ankle_l', 'toe_l'];
  const legsDiffer = (motion.keyframes ?? []).some((keyframe) => {
    const pose = Skeleton.normalizePose(Motion.resolveKeyframe(keyframe, basePoses));
    const mirror = Skeleton.mirrorPose(pose);
    return legs.some((j) => Vec.length(Vec.sub(pose[j], mirror[j])) > LIMB_ASYMMETRY_M);
  });
  return legsDiffer ? 'leg' : 'arm';
}

function endsKey(from: JointName | Vec3, to: JointName | Vec3): string {
  return [from, to]
    .map((a) => JSON.stringify(a))
    .toSorted()
    .join(',');
}

function swapOffsetOf(plan: TransitionPlan | null): number {
  const lastLeg = plan?.legs.at(-1);
  return plan && lastLeg ? plan.seconds - lastLeg.seconds : 0;
}

function handoffWindow(endS: number, seconds: number): [number, number] {
  return [Math.max(0, endS - Math.max(seconds, HANDOFF_MIN_S)), endS];
}

function intoWindow(t: number, w: [number, number] | null): number | null {
  return w && t >= w[0] && t < w[1] ? Vec.smoothstep(w[0], w[1], t) : null;
}

type SideClipResult = InternalClip & { firstPose: Pose; world: PropWorld | null };

function buildSideSwitchTransition(
  from: Pose,
  fromSide: SideClipResult,
  toSide: SideClipResult,
  to: Pose,
  via: Pose | null,
): TransitionPlan | null {
  const rawPoints: [Pose, PropWorld | null][] = [
    [from, fromSide.world],
    [fromSide.firstPose, fromSide.world],
  ];
  if (via !== null) {
    rawPoints.push([via, fromSide.world]);
  }
  rawPoints.push([toSide.firstPose, toSide.world], [to, toSide.world]);

  const points = rawPoints.filter(([pose], i, all) => {
    const prev = all[i - 1];
    return i === 0 || !prev || Skeleton.meanJointDistance(pose, prev[0]) >= Motion.SAME_POSE_M;
  });
  const worlds = points.slice(1).map(([, _world], i) => {
    if (i === points.length - 2) {
      return toSide.world;
    }
    return points[i]?.[1] ?? null;
  });
  return points.length > 1
    ? Motion.planTransition(
        points.map(([pose]) => pose),
        worlds,
      )
    : null;
}

function alternatingClip(
  motion: MotionFile,
  basePoses: BasePoses,
  mode: StepMode,
  durationS: number | null,
): InternalClip {
  const left = Motion.sideClip(motion, basePoses, mode, false);
  const right = Motion.sideClip(motion, basePoses, mode, true);
  const via = motion.side_switch_via ? Motion.basePose(motion.side_switch_via, basePoses) : null;

  const playsOnce = left.playback !== 'loop';
  let sideS = left.repS;
  if (left.playback === 'once') {
    sideS = motion.cycle_s;
  } else if (playsOnce) {
    sideS = durationS ? durationS / 2 : ALTERNATING_HOLD_S;
  }
  const toRight = buildSideSwitchTransition(left.poseAt(sideS), left, right, right.poseAt(0), via);
  const toLeft = buildSideSwitchTransition(right.poseAt(sideS), right, left, left.poseAt(0), via);
  const toRightS = toRight ? toRight.seconds : 0;
  const toLeftS = toLeft ? toLeft.seconds : 0;
  const periodS = 2 * sideS + toRightS + toLeftS;

  function poseAt(seconds: number): Pose {
    let t = Math.max(0, seconds);
    if (!playsOnce) {
      t %= periodS;
    }
    if (t < sideS) {
      return left.poseAt(t);
    }
    t -= sideS;
    if (toRight && t < toRightS) {
      return Motion.transitionPoseAt(toRight, t);
    }
    t -= toRightS;
    if (playsOnce || t < sideS) {
      return right.poseAt(t);
    }
    return toLeft ? Motion.transitionPoseAt(toLeft, t - sideS) : left.poseAt(0);
  }

  const rightStart = sideS + toRightS;
  const leftProps: PropInput[] = motion.props ? [...motion.props] : [];
  const rightProps: PropInput[] = PropsWorld.mirrorProps(motion.props);
  const swapRight = swapOffsetOf(toRight);
  const swapLeft = swapOffsetOf(toLeft);
  const oneHanded = leftProps.filter(
    (prop) => (prop.type === 'dumbbell' || prop.type === 'kettlebell') && prop.hand !== 'both',
  );
  const travels = oneHanded.length === 1;
  const handRight = travels ? handoffWindow(sideS + toRightS, toRightS) : null;
  const handLeft = travels && !playsOnce ? handoffWindow(periodS, toLeftS) : null;

  const mixes = new Map<string, PropInput[]>();
  const mix = (fixedRight: boolean, heldRight: boolean, changing: boolean): PropInput[] => {
    const key = `${fixedRight}${heldRight}${changing}`;
    let existing = mixes.get(key);
    if (!existing) {
      existing = [];
      for (let i = 0; i < leftProps.length; i += 1) {
        const prop = leftProps[i];
        const rightProp = rightProps[i];
        if (!prop || !rightProp) {
          continue;
        }
        const isMovingBand =
          prop.type === 'band' &&
          rightProp.type === 'band' &&
          endsKey(prop.from, prop.to) !== endsKey(rightProp.from, rightProp.to);
        if (changing && isMovingBand) {
          continue;
        }
        const useRight = PropsWorld.isStaticProp(prop) ? fixedRight : heldRight;
        existing.push(useRight ? rightProp : prop);
      }
      mixes.set(key, existing);
    }
    return existing;
  };

  function propsAt(seconds: number): PropInput[] {
    let t = Math.max(0, seconds);
    if (!playsOnce) {
      t %= periodS;
    }
    if (intoWindow(t, handRight) !== null) {
      return mix(t >= sideS + swapRight, false, t >= sideS);
    }
    if (intoWindow(t, handLeft) !== null) {
      return mix(t < 2 * sideS + toRightS + swapLeft, true, t >= 2 * sideS + toRightS);
    }
    if (t < sideS) {
      return leftProps;
    }
    if (t < sideS + toRightS) {
      return mix(t - sideS >= swapRight, travels || t - sideS >= toRightS / 2, true);
    }
    if (playsOnce || t < 2 * sideS + toRightS) {
      return rightProps;
    }
    const u = t - 2 * sideS - toRightS;
    return mix(u < swapLeft, !travels && u < toLeftS / 2, true);
  }

  function handoffAt(seconds: number): number | null {
    let t = Math.max(0, seconds);
    if (!playsOnce) {
      t %= periodS;
    }
    const rightW = intoWindow(t, handRight);
    return rightW === null ? intoWindow(t, handLeft) : rightW;
  }

  return {
    playback: left.playback,
    propsAt,
    handoffAt,
    repS: left.repS,
    spanS: playsOnce ? 2 * sideS + toRightS : periodS,
    keyTimes: [...left.keyTimes, ...right.keyTimes.map((t) => t + rightStart)],
    poseAt,
  };
}

function defaultPropsFor(motion: MotionFile, mirrored: boolean): PropInput[] {
  if (mirrored) {
    return PropsWorld.mirrorProps(motion.props);
  }
  return motion.props ? [...motion.props] : [];
}

function selectInternalClip(
  view: MotionFile,
  basePoses: BasePoses,
  content: MotionSides,
  wantsBothSides: boolean,
  mode: StepMode,
  durationS: number | null,
  mirrored: boolean,
): InternalClip {
  if (content === 'none' || (content === 'both' && wantsBothSides)) {
    return Motion.sideClip(view, basePoses, mode, false);
  }
  if (wantsBothSides) {
    return alternatingClip(view, basePoses, mode, durationS);
  }
  return Motion.sideClip(view, basePoses, mode, mirrored);
}

export function createClip(
  motion: MotionFile,
  basePoses: BasePoses,
  options: CreateClipOptions = {},
): MotionClip {
  const {
    mode = 'reps',
    side = 'both',
    durationS = null,
    ride = null,
    track = null,
    startS = 0,
  } = options;
  if (motion.generator === 'ride') {
    return generatedClip(motion, { ride, track, startS });
  }
  const content: MotionSides = motion.sides ?? 'none';
  const wantsBothSides = side === 'alternating' || side === 'both';
  const mirrored = content !== 'none' && MIRRORED_SIDES.has(side);
  const view = content === 'both' && !wantsBothSides ? leftHalf(motion) : motion;
  const clip = selectInternalClip(
    view,
    basePoses,
    content,
    wantsBothSides,
    mode,
    durationS,
    mirrored,
  );

  const defaultProps = defaultPropsFor(motion, mirrored);
  const propsAt = clip.propsAt ?? (() => defaultProps);
  const worlds = new Map<PropInput[], PropWorld | null>();
  const worldOf = (props: PropInput[]): PropWorld | null => {
    if (!worlds.has(props)) {
      worlds.set(props, PropsWorld.buildWorld(props));
    }
    return worlds.get(props) ?? null;
  };

  return {
    playback: clip.playback,
    firstPose: clip.firstPose,
    world: clip.world,
    repS: clip.repS,
    spanS: clip.spanS,
    keyTimes: clip.keyTimes,
    poseAt: clip.poseAt,
    propsAt,
    handoffAt: clip.handoffAt,
    content,
    mirrored,
    hasProps: Boolean(motion.props && motion.props.length > 0),
    worldAt: (seconds: number) => worldOf(propsAt(seconds)),
    sceneAt: (seconds: number, heading = 0): PropScene | null => {
      const scene = PropsWorld.propScene(propsAt(seconds), heading);
      const handoff = clip.handoffAt ? clip.handoffAt(seconds) : null;
      return scene && handoff !== null ? { ...scene, handoff } : scene;
    },
    alternates: content !== 'none' && wantsBothSides,
    limb: content === 'none' ? null : workingLimb(view, basePoses),
    camera: motion.camera ?? Motion.DEFAULT_CAMERA,
    sideSwitchVia: motion.side_switch_via ?? null,
  };
}
