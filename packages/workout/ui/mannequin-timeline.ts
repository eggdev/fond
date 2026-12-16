import type {
  BasePoses,
  MannequinWorkoutInput,
  MannequinWorkoutStep,
  MotionClip,
  MotionFile,
  Pose,
  PropScene,
  PropWorld,
  StationaryBikePropInput,
  TimelineEntry,
  TimelineFrame,
  TransitionPlan,
  Vec2,
  WorkoutTimeline,
} from '@repo/workout/types/mannequin-core';
import * as Clips from '@repo/workout/ui/mannequin-clips';
import * as Motion from '@repo/workout/ui/mannequin-motion';
import * as PropsWorld from '@repo/workout/ui/mannequin-props-world';
import * as RideTrackModule from '@repo/workout/ui/mannequin-ride-track';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const FACING_SIDEWAYS = new Set<string>(['side_plank', 'side_lying']);
const LYING_HEAD_OFFSET_M = 0.3;

export function cameraYaw(
  clip: Pick<MotionClip, 'camera' | 'mirrored'>,
  step: Pick<MannequinWorkoutStep, 'position'>,
): number {
  const yaw = Skeleton.CAMERA_YAW[clip.camera];
  return clip.mirrored && step.position !== undefined && FACING_SIDEWAYS.has(step.position)
    ? 180 - yaw
    : yaw;
}

function spineHorizontal(pose: Pose): Vec2 {
  const d = Vec.sub(pose.head, pose.pelvis);
  return [d[0], d[2]];
}

function isLyingVector(v: Vec2): boolean {
  return Math.hypot(v[0], v[1]) > LYING_HEAD_OFFSET_M;
}

function closerHeading(fromPose: Pose, toPose: Pose, previousHeading: number): number {
  const a = spineHorizontal(fromPose);
  const b = spineHorizontal(Skeleton.rotatePose(toPose, previousHeading));
  const opposite = a[0] * b[0] + a[1] * b[1] < 0;
  return (
    (isLyingVector(a) && isLyingVector(b) && opposite ? previousHeading + 180 : previousHeading) %
    360
  );
}

function shortestAngle(a: number, b: number): number {
  return ((((b - a) % 360) + 540) % 360) - 180;
}

function rideTransition(
  previous: TimelineEntry,
  clip: MotionClip,
  fromPose: Pose,
  toPose: Pose,
  heading: number,
): TransitionPlan {
  const into = Boolean(clip.ride);
  const bikeHeading = into ? heading : previous.heading;
  const stand = Skeleton.ground(Skeleton.rotatePose(Skeleton.RIDER.standBeside(), bikeHeading));
  const legs: readonly [
    readonly [Pose, Pose, PropWorld | null, boolean],
    readonly [Pose, Pose, PropWorld | null, boolean],
  ] = into
    ? [
        [fromPose, stand, null, false],
        [stand, toPose, Motion.RIDE_WORLD, true],
      ]
    : [
        [fromPose, stand, Motion.RIDE_WORLD, true],
        [stand, toPose, null, false],
      ];
  const filtered = legs.filter(([a, b]) => Skeleton.meanJointDistance(a, b) >= Motion.SAME_POSE_M);
  const kept = filtered.length > 0 ? filtered : [into ? legs[1] : legs[0]];
  const firstKept = kept[0] ?? legs[0];
  const plan = Motion.planTransition(
    [firstKept[0], ...kept.map((leg) => leg[1])],
    kept.map((leg) => leg[2]),
  );
  const crank = into
    ? (clip.stateAt?.(0).crank ?? 0)
    : (previous.clip?.stateAt?.(previous.step.end_s - previous.clipStart).crank ?? 0);
  plan.bikeLegs = kept.map((leg) => leg[3]);
  plan.bike = { id: 'bike', type: 'stationary_bike', crank, heading: bikeHeading };
  return plan;
}

function transitionScene(entry: TimelineEntry, into: number): PropScene | null {
  const { clip, transition: plan } = entry;
  if (!clip) {
    return null;
  }
  const held = PropsWorld.propScene(clip.propsAt(0), entry.heading, true);
  if (!plan || !plan.bikeLegs || !plan.bike) {
    return held;
  }
  let t = Vec.clamp(into, 0, plan.seconds);
  let leg = 0;
  while (leg + 1 < plan.legs.length) {
    const legObj = plan.legs[leg];
    if (!legObj || t <= legObj.seconds) {
      break;
    }
    t -= legObj.seconds;
    leg += 1;
  }
  if (!plan.bikeLegs[leg]) {
    return held;
  }
  const bikeProp: StationaryBikePropInput = plan.bike;
  return PropsWorld.propScene([bikeProp, ...(held ? held.props : [])], entry.heading);
}

function attachStepTransition(
  entry: TimelineEntry,
  previous: TimelineEntry,
  clip: MotionClip,
  step: MannequinWorkoutStep,
  basePoses: BasePoses,
  transitionStart: number,
): void {
  if (!previous.clip || !previous.endPose) {
    return;
  }
  const fromPose = previous.endPose;
  const first = clip.poseAt(0);
  const rideChange = Boolean(clip.ride || previous.clip.ride);
  entry.heading = rideChange ? previous.heading : closerHeading(fromPose, first, previous.heading);
  if (rideChange) {
    entry.transition = rideTransition(
      previous,
      clip,
      fromPose,
      Skeleton.rotatePose(first, entry.heading),
      entry.heading,
    );
  } else {
    const waypoints: Pose[] = [fromPose];
    const switchesSide =
      previous.step.exercise_id === step.exercise_id && previous.step.side !== step.side;
    if (switchesSide && clip.sideSwitchVia) {
      waypoints.push(
        Skeleton.rotatePose(Motion.basePose(clip.sideSwitchVia, basePoses), entry.heading),
      );
    }
    waypoints.push(Skeleton.rotatePose(first, entry.heading));
    entry.transition = Motion.planTransition(waypoints);
  }
  entry.clipStart = Math.max(step.start_s, transitionStart + entry.transition.seconds);
}

function attachRideTrackClip(
  entry: TimelineEntry,
  clip: MotionClip,
  motion: MotionFile,
  previous: TimelineEntry | null,
  rideGoesOn: boolean,
  basePoses: BasePoses,
): MotionClip {
  if (!clip.ride) {
    return clip;
  }
  const ride = entry.step.ride ?? null;
  const track =
    rideGoesOn && previous?.clip?.track ? previous.clip.track : RideTrackModule.createTrack();
  track.add(entry.clipStart, ride);
  const nextClip = Clips.createClip(motion, basePoses, { ride, track, startS: entry.clipStart });
  entry.clip = nextClip;
  return nextClip;
}

function buildTimelineEntry(
  step: MannequinWorkoutStep,
  index: number,
  previous: TimelineEntry | null,
  motions: globalThis.Record<string, MotionFile | undefined>,
  basePoses: BasePoses,
): TimelineEntry {
  const motion = motions[step.exercise_id];
  const durationS = step.end_s - step.start_s;
  const ride = step.ride ?? null;
  let clip: MotionClip | null = motion
    ? Clips.createClip(motion, basePoses, { mode: step.mode, side: step.side, durationS, ride })
    : null;
  const transitionStart = previous ? previous.step.end_s : step.start_s;
  const entry: TimelineEntry = {
    step,
    index,
    clip,
    heading: 0,
    transition: null,
    transitionStart,
    clipStart: step.start_s,
    endPose: null,
    yaw: null,
  };

  const rideGoesOn = Boolean(clip?.ride && previous?.clip?.ride);
  if (clip && previous && !rideGoesOn) {
    attachStepTransition(entry, previous, clip, step, basePoses, transitionStart);
  } else if (rideGoesOn && previous) {
    entry.heading = previous.heading;
  }

  if (clip && motion) {
    clip = attachRideTrackClip(entry, clip, motion, previous, rideGoesOn, basePoses);
  }

  entry.endPose = clip
    ? Skeleton.rotatePose(clip.poseAt(step.end_s - entry.clipStart), entry.heading)
    : null;
  entry.yaw = clip ? cameraYaw(clip, step) + entry.heading : null;
  return entry;
}

export function createTimeline(
  workout: MannequinWorkoutInput,
  motions: globalThis.Record<string, MotionFile | undefined>,
  basePoses: BasePoses,
): WorkoutTimeline {
  const entries: TimelineEntry[] = [];
  let previous: TimelineEntry | null = null;

  for (let index = 0; index < workout.steps.length; index += 1) {
    const step = workout.steps[index];
    if (!step) {
      continue;
    }
    const entry = buildTimelineEntry(step, index, previous, motions, basePoses);
    entries.push(entry);
    previous = entry;
  }

  const emptyEntry: TimelineEntry = {
    step: { exercise_id: '', start_s: 0, end_s: 0 },
    index: 0,
    clip: null,
    heading: 0,
    transition: null,
    transitionStart: 0,
    clipStart: 0,
    endPose: null,
    yaw: null,
  };

  function entryAt(t: number): TimelineEntry {
    if (entries.length === 0) {
      return emptyEntry;
    }
    let i = 0;
    while (i + 1 < entries.length) {
      const next = entries[i + 1];
      if (!next || next.transitionStart > t) {
        break;
      }
      i += 1;
    }
    return entries[i] ?? emptyEntry;
  }

  function frameAt(t: number): TimelineFrame {
    const entry = entryAt(t);
    if (!entry.clip) {
      return { entry, pose: null, yaw: null, scene: null };
    }
    if (entry.transition && t < entry.clipStart) {
      const into = t - entry.transitionStart;
      const before = entries[entry.index - 1];
      const w = Motion.ease(Motion.DEFAULT_EASE, into / Math.max(1e-6, entry.transition.seconds));
      const beforeYaw = before?.yaw ?? 0;
      const entryYaw = entry.yaw ?? 0;
      return {
        entry,
        pose: Motion.transitionPoseAt(entry.transition, into),
        yaw: beforeYaw + shortestAngle(beforeYaw, entryYaw) * w,
        scene: transitionScene(entry, into),
      };
    }
    const clipT = t - entry.clipStart;
    return {
      entry,
      pose: Skeleton.rotatePose(entry.clip.poseAt(clipT), entry.heading),
      yaw: entry.yaw,
      scene: entry.clip.sceneAt(clipT, entry.heading),
    };
  }

  function firstPose(index: number): Pose | null {
    const entry = entries[index];
    return entry?.clip ? Skeleton.rotatePose(entry.clip.poseAt(0), entry.heading) : null;
  }

  function firstScene(index: number): PropScene | null {
    const entry = entries[index];
    return entry?.clip ? entry.clip.sceneAt(0, entry.heading) : null;
  }

  return { entries, totalS: workout.total_s, entryAt, frameAt, firstPose, firstScene };
}
