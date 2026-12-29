import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as PlaybackAudio from '@repo/workout/service/playback-audio';
import type { RawDraftStep } from '@repo/workout/service/playback-audio';
import type {
  CircuitBlock,
  ConditioningBlock,
  CoolDownBlock,
  FlowBlock,
  HoldSequenceBlock,
  PlanItem,
  PlaybackStep,
  RideBlock,
  SessionPlan,
  StrengthSetsBlock,
  WarmUpBlock,
} from '@repo/workout/types/workout';

function linearPrepSeconds(
  library: SanitizedLibrary,
  prevEndPos: string | null,
  currPos: string,
): number {
  if (prevEndPos === null) {
    return 5;
  }
  if (prevEndPos === currPos) {
    return 4;
  }
  const transitionS = library.transitions[prevEndPos]?.[currPos]?.seconds ?? 4;
  return Math.max(5, Math.min(8, Math.round(transitionS) + 3));
}

function compileRideBlock(
  drafts: RawDraftStep[],
  block: RideBlock,
  library: SanitizedLibrary,
): void {
  const bikeEx = library.byId.get(block.exerciseId);
  for (let sIdx = 0; sIdx < block.segments.length; sIdx++) {
    const seg = block.segments[sIdx];
    if (seg === undefined) {
      continue;
    }
    const prevSeg = sIdx > 0 ? block.segments[sIdx - 1] : undefined;
    const nextSeg = block.segments[sIdx + 1];
    const segLabel = seg.type.replaceAll('_', ' ');
    drafts.push({
      id: `${block.id}-seg-${sIdx + 1}`,
      blockId: block.id,
      blockKind: block.kind,
      blockTitle: block.title,
      stepKind: 'ride_segment',
      pacing: 'timed',
      title: `${segLabel.charAt(0).toUpperCase()}${segLabel.slice(1)} (${seg.position})`,
      exerciseId: block.exerciseId,
      motionId: bikeEx?.animation.motionId ?? 'bike-erg',
      animationStatus: bikeEx?.animation.status ?? 'done',
      side: 'both',
      plannedSeconds: Math.round(seg.seconds),
      cues: seg.note === undefined ? (bikeEx?.cues ?? []) : [seg.note],
      rideTarget: seg,
      ...(prevSeg === undefined ? {} : { prevRideTarget: prevSeg }),
      ...(nextSeg === undefined ? {} : { nextRideTarget: nextSeg }),
    });
  }
}

function compileWarmUpBlock(
  drafts: RawDraftStep[],
  block: WarmUpBlock,
  library: SanitizedLibrary,
): void {
  const rounds = block.rounds ?? 1;
  let prevEndPos: string | null = null;
  for (let r = 1; r <= rounds; r++) {
    for (let i = 0; i < block.items.length; i++) {
      const item = block.items[i];
      const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
      if (item === undefined || ex === undefined) {
        continue;
      }
      PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
        stepKey: `r${r}-i${i + 1}`,
        round: r,
        totalRounds: rounds,
        forceTimed: true,
        prepSeconds: linearPrepSeconds(library, prevEndPos, ex.position),
      });
      prevEndPos = ex.endPosition;
    }
  }
}

function compileLinearBlock(
  drafts: RawDraftStep[],
  block: FlowBlock | HoldSequenceBlock | CoolDownBlock,
  library: SanitizedLibrary,
): void {
  let prevEndPos: string | null = null;
  for (let i = 0; i < block.items.length; i++) {
    const item = block.items[i];
    const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
    if (item === undefined || ex === undefined) {
      continue;
    }
    PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
      stepKey: `i${i + 1}`,
      forceTimed: true,
      prepSeconds: linearPrepSeconds(library, prevEndPos, ex.position),
    });
    prevEndPos = ex.endPosition;
  }
}

function compileStrengthBlock(
  drafts: RawDraftStep[],
  block: StrengthSetsBlock,
  library: SanitizedLibrary,
): void {
  for (let s = 1; s <= block.sets; s++) {
    for (let i = 0; i < block.items.length; i++) {
      const item = block.items[i];
      const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
      if (item === undefined || ex === undefined) {
        continue;
      }
      PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
        stepKey: `s${s}-i${i + 1}`,
        set: s,
        totalSets: block.sets,
      });
    }
    if (s < block.sets && block.restS > 0) {
      PlaybackAudio.pushRestDraft(drafts, block, `s${s}-rest`, block.restS, `Set ${s} Rest`, {
        set: s,
        totalSets: block.sets,
      });
    }
  }
}

function compileCircuitBlock(
  drafts: RawDraftStep[],
  block: CircuitBlock,
  library: SanitizedLibrary,
): void {
  for (let r = 1; r <= block.rounds; r++) {
    for (let i = 0; i < block.items.length; i++) {
      const item = block.items[i];
      const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
      if (item === undefined || ex === undefined) {
        continue;
      }
      PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
        stepKey: `r${r}-i${i + 1}`,
        round: r,
        totalRounds: block.rounds,
      });
      if (i < block.items.length - 1 && block.restBetweenItemsS > 0) {
        PlaybackAudio.pushRestDraft(
          drafts,
          block,
          `r${r}-i${i + 1}-rest`,
          block.restBetweenItemsS,
          'Transition Rest',
          { round: r, totalRounds: block.rounds },
        );
      }
    }
    if (r < block.rounds && block.restBetweenRoundsS > 0) {
      PlaybackAudio.pushRestDraft(
        drafts,
        block,
        `r${r}-round-rest`,
        block.restBetweenRoundsS,
        `Round ${r} Rest`,
        { round: r, totalRounds: block.rounds },
      );
    }
  }
}

function compileConditioningIntervals(
  drafts: RawDraftStep[],
  block: ConditioningBlock,
  library: SanitizedLibrary,
): void {
  const rounds = block.rounds ?? 3;
  const workS = block.workS ?? 30;
  const restS = block.restS ?? 15;
  for (let r = 1; r <= rounds; r++) {
    for (let i = 0; i < block.items.length; i++) {
      const item = block.items[i];
      const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
      if (item === undefined || ex === undefined) {
        continue;
      }
      PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
        stepKey: `r${r}-i${i + 1}`,
        round: r,
        totalRounds: rounds,
        overrideWorkS: workS,
        forceTimed: true,
      });
      const isVeryLast = r === rounds && i === block.items.length - 1;
      if (!isVeryLast && restS > 0) {
        PlaybackAudio.pushRestDraft(drafts, block, `r${r}-i${i + 1}-rest`, restS, 'Interval Rest', {
          round: r,
          totalRounds: rounds,
        });
      }
    }
  }
}

function compileConditioningEmom(
  drafts: RawDraftStep[],
  block: ConditioningBlock,
  library: SanitizedLibrary,
): void {
  const intervalS = block.intervalS ?? 60;
  const durationS = block.durationS ?? 600;
  const intervals = Math.max(1, Math.floor(durationS / intervalS));
  for (let n = 0; n < intervals; n++) {
    const itemsForInterval =
      block.alternate === true
        ? [block.items[n % block.items.length]].filter((x): x is PlanItem => x !== undefined)
        : block.items;
    for (let i = 0; i < itemsForInterval.length; i++) {
      const item = itemsForInterval[i];
      const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
      if (item === undefined || ex === undefined) {
        continue;
      }
      PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
        stepKey: `int${n + 1}-i${i + 1}`,
        round: n + 1,
        totalRounds: intervals,
        overrideWorkS: Math.floor(intervalS / itemsForInterval.length),
        forceTimed: true,
      });
    }
  }
}

function compileConditioningBlock(
  drafts: RawDraftStep[],
  block: ConditioningBlock,
  library: SanitizedLibrary,
): void {
  if (block.format === 'intervals') {
    compileConditioningIntervals(drafts, block, library);
    return;
  }
  if (block.format === 'emom') {
    compileConditioningEmom(drafts, block, library);
    return;
  }
  if (block.format === 'for_time') {
    const scheme = block.repScheme;
    const rounds = scheme === undefined ? (block.rounds ?? 3) : scheme.length;
    for (let r = 0; r < rounds; r++) {
      const overrideReps = scheme?.[r];
      for (let i = 0; i < block.items.length; i++) {
        const item = block.items[i];
        const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
        if (item === undefined || ex === undefined) {
          continue;
        }
        PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
          stepKey: `r${r + 1}-i${i + 1}`,
          round: r + 1,
          totalRounds: rounds,
          ...(overrideReps === undefined ? {} : { overrideReps }),
        });
      }
    }
    return;
  }
  const durationS = block.durationS ?? 600;
  const perItemS = Math.max(20, Math.floor(durationS / Math.max(1, block.items.length)));
  for (let i = 0; i < block.items.length; i++) {
    const item = block.items[i];
    const ex = item === undefined ? undefined : library.byId.get(item.exerciseId);
    if (item === undefined || ex === undefined) {
      continue;
    }
    PlaybackAudio.pushExerciseItemSteps(drafts, block, item, ex, {
      stepKey: `amrap-i${i + 1}`,
      overrideWorkS: perItemS,
      forceTimed: true,
    });
  }
}

function audioForDraft(draft: RawDraftStep, nextTitle: string | undefined): PlaybackStep['audio'] {
  if (draft.isRest === true) {
    return PlaybackAudio.buildRestAudio(draft.plannedSeconds, nextTitle, draft.title);
  }
  if (draft.rideTarget === undefined) {
    return PlaybackAudio.buildExerciseAudio({
      name: draft.title.replace(/\s+\((Left|Right)\)$/u, ''),
      pacing: draft.pacing,
      side: draft.side ?? 'both',
      plannedSeconds: draft.plannedSeconds,
      ...(draft.prepSeconds === undefined ? {} : { prepSeconds: draft.prepSeconds }),
      ...(draft.workSeconds === undefined ? {} : { workSeconds: draft.workSeconds }),
      ...(draft.targetReps === undefined ? {} : { targetReps: draft.targetReps }),
      cues: draft.cues,
    });
  }
  return PlaybackAudio.buildRideSegmentAudio(
    draft.rideTarget,
    draft.prevRideTarget,
    draft.nextRideTarget,
  );
}

function resolveStepHrMetadata(
  draft: RawDraftStep,
  rx: SessionPlan['hrPrescription'],
): {
  readonly targetHrZone?: PlaybackStep['targetHrZone'];
  readonly targetHrBpm?: PlaybackStep['targetHrBpm'];
  readonly extraCues: ReadonlyArray<string>;
} {
  const isWarmOrCool =
    draft.blockKind === 'warm_up' || draft.blockKind === 'cool_down' || draft.isRest === true;
  const targetHrZone = draft.rideTarget?.targetHrZone ?? (isWarmOrCool ? 1 : rx?.targetZone);

  let targetHrBpm = draft.rideTarget?.targetHrBpm;
  if (targetHrBpm === undefined && rx !== undefined) {
    if (isWarmOrCool && rx.recoveryRestCeilingBpm !== undefined) {
      targetHrBpm = [Math.max(80, rx.recoveryRestCeilingBpm - 28), rx.recoveryRestCeilingBpm];
    } else if (!isWarmOrCool) {
      targetHrBpm = [rx.minBpm, rx.maxBpm];
    }
  }

  const extraCues =
    draft.isRest === true &&
    draft.blockKind === 'strength_sets' &&
    rx?.recoveryRestCeilingBpm !== undefined
      ? [`Let heart rate recover below ${rx.recoveryRestCeilingBpm} bpm before the next set.`]
      : [];

  return {
    ...(targetHrZone === undefined ? {} : { targetHrZone }),
    ...(targetHrBpm === undefined ? {} : { targetHrBpm }),
    extraCues,
  };
}

function finalizeDraftStep(
  draft: RawDraftStep,
  index: number,
  nextTitle: string | undefined,
  rx: SessionPlan['hrPrescription'],
): PlaybackStep {
  const audio = audioForDraft(draft, nextTitle);
  const { targetHrZone, targetHrBpm, extraCues } = resolveStepHrMetadata(draft, rx);
  return {
    index,
    id: draft.id,
    blockId: draft.blockId,
    blockKind: draft.blockKind,
    blockTitle: draft.blockTitle,
    stepKind: draft.stepKind,
    pacing: draft.pacing,
    title: draft.title,
    exerciseId: draft.exerciseId,
    motionId: draft.motionId,
    animationStatus: draft.animationStatus,
    side: draft.side,
    ...(draft.round === undefined ? {} : { round: draft.round }),
    ...(draft.totalRounds === undefined ? {} : { totalRounds: draft.totalRounds }),
    ...(draft.set === undefined ? {} : { set: draft.set }),
    ...(draft.totalSets === undefined ? {} : { totalSets: draft.totalSets }),
    ...(draft.targetReps === undefined ? {} : { targetReps: draft.targetReps }),
    plannedSeconds: draft.plannedSeconds,
    ...(draft.prepSeconds === undefined ? {} : { prepSeconds: draft.prepSeconds }),
    ...(draft.workSeconds === undefined ? {} : { workSeconds: draft.workSeconds }),
    cues: extraCues.length > 0 ? [...draft.cues, ...extraCues] : draft.cues,
    ...(targetHrZone === undefined ? {} : { targetHrZone }),
    ...(targetHrBpm === undefined ? {} : { targetHrBpm }),
    ...(draft.rideTarget === undefined ? {} : { rideTarget: draft.rideTarget }),
    audio,
  };
}

export function compilePlaybackSteps(
  plan: SessionPlan,
  library: SanitizedLibrary,
): ReadonlyArray<PlaybackStep> {
  const drafts: RawDraftStep[] = [];

  for (let bIdx = 0; bIdx < plan.blocks.length; bIdx++) {
    const block = plan.blocks[bIdx];
    if (block === undefined) {
      continue;
    }

    if (block.kind === 'ride') {
      compileRideBlock(drafts, block, library);
    } else if (block.kind === 'warm_up') {
      compileWarmUpBlock(drafts, block, library);
    } else if (
      block.kind === 'flow' ||
      block.kind === 'hold_sequence' ||
      block.kind === 'cool_down'
    ) {
      compileLinearBlock(drafts, block, library);
    } else if (block.kind === 'strength_sets') {
      compileStrengthBlock(drafts, block, library);
    } else if (block.kind === 'circuit') {
      compileCircuitBlock(drafts, block, library);
    } else {
      compileConditioningBlock(drafts, block, library);
    }

    if (bIdx < plan.blocks.length - 1 && block.restAfterS !== undefined && block.restAfterS > 0) {
      PlaybackAudio.pushRestDraft(
        drafts,
        block,
        'after-block-rest',
        block.restAfterS,
        block.kind === 'ride' ? 'Unclip & come to the mat' : 'Block Transition Rest',
      );
    }
  }

  return drafts.map((draft, index) =>
    finalizeDraftStep(draft, index, drafts[index + 1]?.title, plan.hrPrescription),
  );
}
