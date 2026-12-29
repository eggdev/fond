import * as PlannerTiming from '@repo/workout/service/planner-timing';
import type {
  BlockKind,
  PlanBlock,
  PlanItem,
  PlaybackPacing,
  PlaybackSide,
  PlaybackStep,
  RideSegment,
  SanitizedExercise,
} from '@repo/workout/types/workout';

export type RawDraftStep = {
  readonly id: string;
  readonly blockId: string;
  readonly blockKind: BlockKind;
  readonly blockTitle: string;
  readonly stepKind: PlaybackStep['stepKind'];
  readonly pacing: PlaybackPacing;
  readonly title: string;
  readonly exerciseId: string | null;
  readonly motionId: string | null;
  readonly animationStatus: PlaybackStep['animationStatus'];
  readonly side: PlaybackSide | null;
  readonly round?: number;
  readonly totalRounds?: number;
  readonly set?: number;
  readonly totalSets?: number;
  readonly targetReps?: number;
  readonly plannedSeconds: number;
  readonly prepSeconds?: number;
  readonly workSeconds?: number;
  readonly cues: ReadonlyArray<string>;
  readonly rideTarget?: RideSegment;
  readonly prevRideTarget?: RideSegment;
  readonly nextRideTarget?: RideSegment;
  readonly isRest?: boolean;
};

export function formatDurationSpoken(seconds: number): string {
  const rounded = Math.max(1, Math.round(seconds));
  if (rounded >= 60 && rounded % 60 === 0) {
    const mins = rounded / 60;
    return mins === 1 ? '1 minute' : `${mins} minutes`;
  }
  if (rounded > 60) {
    const mins = Math.floor(rounded / 60);
    const rem = rounded % 60;
    return `${mins} minute${mins === 1 ? '' : 's'} ${rem} seconds`;
  }
  return `${rounded} seconds`;
}

function sidePrefixFor(side: PlaybackSide): string {
  if (side === 'left') {
    return 'Left side: ';
  }
  if (side === 'right') {
    return 'Right side: ';
  }
  if (side === 'alternating') {
    return 'Alternating sides: ';
  }
  return '';
}

function buildMidpointCue(
  name: string,
  pacing: PlaybackPacing,
  plannedSeconds: number,
  secondCue: string | undefined,
): string | undefined {
  if (pacing !== 'timed' || plannedSeconds < 20) {
    return undefined;
  }
  return secondCue === undefined
    ? `Halfway through ${name}. Stay steady.`
    : `Halfway through ${name}. ${secondCue}`;
}

export function buildExerciseAudio(params: {
  readonly name: string;
  readonly pacing: PlaybackPacing;
  readonly side: PlaybackSide;
  readonly plannedSeconds: number;
  readonly prepSeconds?: number;
  readonly workSeconds?: number;
  readonly targetReps?: number;
  readonly cues: ReadonlyArray<string>;
}): PlaybackStep['audio'] {
  const firstCue = params.cues[0];
  const secondCue = params.cues[1] ?? firstCue;
  const spokenSeconds = params.workSeconds ?? params.plannedSeconds;
  const dosePhrase =
    params.pacing === 'self_paced' && params.targetReps !== undefined
      ? `${params.targetReps} reps`
      : formatDurationSpoken(spokenSeconds);

  const sideSwitchPrefix = params.side === 'right' ? 'Switch sides. ' : '';
  const introBase = `${sideSwitchPrefix}${sidePrefixFor(params.side)}${params.name}, ${dosePhrase}.`;
  const introCue = firstCue === undefined ? introBase : `${introBase} ${firstCue}`;

  const midpointCue = buildMidpointCue(params.name, params.pacing, spokenSeconds, secondCue);
  const countdownCue =
    params.pacing === 'timed' && params.plannedSeconds >= 5 ? '3, 2, 1.' : undefined;

  return {
    introCue,
    ...(midpointCue === undefined ? {} : { midpointCue }),
    ...(countdownCue === undefined ? {} : { countdownCue }),
  };
}

function formatRideHrCue(seg: RideSegment): string {
  if (seg.targetHrZone === undefined) {
    return '';
  }
  if (seg.targetHrBpm === undefined) {
    return ` Heart rate Zone ${seg.targetHrZone}.`;
  }
  return ` Heart rate Zone ${seg.targetHrZone}, ${seg.targetHrBpm[0]} to ${seg.targetHrBpm[1]} beats per minute.`;
}

function saddleCalloutFor(seg: RideSegment, prevSeg: RideSegment | undefined): string {
  if (prevSeg !== undefined && prevSeg.position === 'seated' && seg.position === 'standing') {
    return 'Up out of the saddle into third position';
  }
  if (prevSeg !== undefined && prevSeg.position === 'standing' && seg.position === 'seated') {
    return 'Back in the saddle';
  }
  return seg.position === 'standing' ? 'out of the saddle, standing' : 'seated';
}

export function buildRideSegmentAudio(
  seg: RideSegment,
  prevSeg?: RideSegment,
  nextSeg?: RideSegment,
): PlaybackStep['audio'] {
  const posText = saddleCalloutFor(seg, prevSeg);
  const typeText = seg.type.replaceAll('_', ' ');
  const cadText = `${seg.cadenceRpm[0]} to ${seg.cadenceRpm[1]} cadence`;
  const resText = `resistance ${seg.resistance[0]} to ${seg.resistance[1]}`;
  const hrText = formatRideHrCue(seg);
  const noteSuffix = seg.note === undefined ? '' : ` ${seg.note}`;
  const introCue = `${typeText} for ${formatDurationSpoken(seg.seconds)}, ${posText}. Target ${cadText}, ${resText}, ${seg.effort.replaceAll('_', ' ')} effort.${hrText}${noteSuffix}`;

  const preTransitionCue =
    seg.seconds >= 45 && nextSeg !== undefined
      ? `15 seconds left. Next up: ${nextSeg.position === 'standing' ? 'standing' : 'seated'} ${nextSeg.type.replaceAll('_', ' ')}, ${nextSeg.cadenceRpm[0]} to ${nextSeg.cadenceRpm[1]} cadence, resistance ${nextSeg.resistance[0]} to ${nextSeg.resistance[1]}.`
      : undefined;

  return {
    introCue,
    ...(seg.seconds >= 30
      ? { midpointCue: `Halfway through this ${typeText}. Hold ${cadText}.` }
      : {}),
    ...(preTransitionCue === undefined ? {} : { preTransitionCue }),
    ...(seg.seconds >= 5 ? { countdownCue: '3, 2, 1.' } : {}),
  };
}

export function buildRestAudio(
  seconds: number,
  nextTitle?: string,
  restTitle?: string,
): PlaybackStep['audio'] {
  const nextSuffix = nextTitle === undefined ? '' : ` Up next: ${nextTitle}.`;
  const restCue =
    restTitle === 'Unclip & come to the mat'
      ? `Great ride. Unclip from the pedals and come to the mat for ${formatDurationSpoken(seconds)}.${nextSuffix}`
      : `Rest for ${formatDurationSpoken(seconds)}.${nextSuffix}`;
  return {
    introCue: restCue,
    restCue,
    ...(seconds >= 5 ? { countdownCue: '3, 2, 1.' } : {}),
  };
}

function determinePacing(block: PlanBlock, item: PlanItem): PlaybackPacing {
  if (block.kind === 'strength_sets' && item.mode === 'reps') {
    return 'self_paced';
  }
  if (block.kind === 'circuit' && item.mode === 'reps') {
    return 'self_paced';
  }
  if (block.kind === 'conditioning' && block.format === 'for_time' && item.mode === 'reps') {
    return 'self_paced';
  }
  return 'timed';
}

function perSideSecondsForItem(
  item: PlanItem,
  exercise: SanitizedExercise,
  overrideReps?: number,
  overrideWorkS?: number,
): number {
  if (overrideWorkS !== undefined) {
    return Math.max(5, Math.round(overrideWorkS));
  }
  if (overrideReps !== undefined || item.mode === 'reps') {
    const reps = overrideReps ?? item.reps ?? exercise.typical.reps?.[0] ?? 10;
    const repS = exercise.repS ?? 3;
    return Math.max(5, Math.round(reps * repS));
  }
  if (item.mode === 'hold') {
    return Math.max(5, Math.round(item.holdS ?? exercise.typical.holdS?.[0] ?? 30));
  }
  if (item.mode === 'work_time') {
    return Math.max(5, Math.round(item.workS ?? exercise.typical.workS?.[0] ?? 40));
  }
  if (item.mode === 'distance') {
    return Math.max(15, Math.round((item.distanceM ?? 100) * 1.5));
  }
  return Math.max(15, Math.round((item.calories ?? 15) * 4));
}

function expandSidesFor(sides: 'both' | 'each' | 'alternating'): ReadonlyArray<PlaybackSide> {
  if (sides === 'each') {
    return ['left', 'right'];
  }
  if (sides === 'alternating') {
    return ['alternating'];
  }
  return ['both'];
}

function sideLabelTitle(
  name: string,
  side: PlaybackSide,
): { readonly suffix: string; readonly title: string } {
  if (side === 'left') {
    return { suffix: '-left', title: `${name} (Left)` };
  }
  if (side === 'right') {
    return { suffix: '-right', title: `${name} (Right)` };
  }
  return { suffix: '', title: name };
}

function resolveStepPrepSeconds(
  pacing: PlaybackPacing,
  side: PlaybackSide,
  prepSeconds: number | undefined,
): number | undefined {
  if (pacing !== 'timed' || prepSeconds === undefined) {
    return undefined;
  }
  return side === 'right' ? 5 : prepSeconds;
}

function resolveStepWorkSeconds(
  expandSidesCount: number,
  sides: ReturnType<typeof PlannerTiming.resolveItemSides>,
  mode: PlanItem['mode'],
  perSideS: number,
): number {
  return expandSidesCount === 1 && sides === 'alternating' && mode === 'reps'
    ? perSideS * 2
    : perSideS;
}

function buildStepAnimationFields(exercise: SanitizedExercise) {
  const fallbackMotionId =
    exercise.position === 'standing' ? 'standing-toe-touches-with-rotation' : 'easy-pose';
  return {
    motionId: exercise.animation.motionId ?? fallbackMotionId,
    animationStatus: exercise.animation.motionId ? exercise.animation.status : 'approximate',
  };
}

export function pushExerciseItemSteps(
  drafts: RawDraftStep[],
  block: PlanBlock,
  item: PlanItem,
  exercise: SanitizedExercise,
  meta: {
    readonly stepKey: string;
    readonly round?: number;
    readonly totalRounds?: number;
    readonly set?: number;
    readonly totalSets?: number;
    readonly overrideReps?: number;
    readonly overrideWorkS?: number;
    readonly forceTimed?: boolean;
    readonly prepSeconds?: number;
  },
): void {
  const sides = PlannerTiming.resolveItemSides(item, exercise);
  const pacing: PlaybackPacing = meta.forceTimed === true ? 'timed' : determinePacing(block, item);
  const repsValue =
    meta.overrideReps ??
    (item.mode === 'reps' ? (item.reps ?? exercise.typical.reps?.[0] ?? 10) : undefined);
  const expandSides = expandSidesFor(sides);
  const perSideS = perSideSecondsForItem(item, exercise, meta.overrideReps, meta.overrideWorkS);
  const workSeconds = resolveStepWorkSeconds(expandSides.length, sides, item.mode, perSideS);
  const anim = buildStepAnimationFields(exercise);

  for (const side of expandSides) {
    const { suffix, title } = sideLabelTitle(exercise.name, side);
    const resolvedPrepSeconds = resolveStepPrepSeconds(pacing, side, meta.prepSeconds);
    const plannedSeconds =
      resolvedPrepSeconds === undefined ? workSeconds : workSeconds + resolvedPrepSeconds;
    drafts.push({
      id: `${block.id}-${meta.stepKey}${suffix}`,
      blockId: block.id,
      blockKind: block.kind,
      blockTitle: block.title,
      stepKind: 'exercise',
      pacing,
      title,
      exerciseId: exercise.id,
      ...anim,
      side,
      ...(meta.round === undefined ? {} : { round: meta.round }),
      ...(meta.totalRounds === undefined ? {} : { totalRounds: meta.totalRounds }),
      ...(meta.set === undefined ? {} : { set: meta.set }),
      ...(meta.totalSets === undefined ? {} : { totalSets: meta.totalSets }),
      ...(repsValue === undefined ? {} : { targetReps: Math.round(repsValue) }),
      plannedSeconds,
      ...(resolvedPrepSeconds === undefined
        ? {}
        : { prepSeconds: resolvedPrepSeconds, workSeconds }),
      cues: exercise.cues,
    });
  }
}

export function pushRestDraft(
  drafts: RawDraftStep[],
  block: PlanBlock,
  stepKey: string,
  seconds: number,
  title: string,
  meta?: {
    readonly round?: number;
    readonly totalRounds?: number;
    readonly set?: number;
    readonly totalSets?: number;
  },
): void {
  if (seconds <= 0) {
    return;
  }
  drafts.push({
    id: `${block.id}-${stepKey}`,
    blockId: block.id,
    blockKind: block.kind,
    blockTitle: block.title,
    stepKind: 'rest',
    pacing: 'timed',
    title,
    exerciseId: null,
    motionId: null,
    animationStatus: null,
    side: null,
    ...(meta?.round === undefined ? {} : { round: meta.round }),
    ...(meta?.totalRounds === undefined ? {} : { totalRounds: meta.totalRounds }),
    ...(meta?.set === undefined ? {} : { set: meta.set }),
    ...(meta?.totalSets === undefined ? {} : { totalSets: meta.totalSets }),
    plannedSeconds: Math.round(seconds),
    cues: [],
    isRest: true,
  });
}
