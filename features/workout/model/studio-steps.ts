import type { PlaybackStep } from '@repo/workout/types/workout';

const MAX_ARC_MOVEMENTS = 6;

export function buildSessionArcSteps(
  exerciseSteps: ReadonlyArray<PlaybackStep>,
): ReadonlyArray<PlaybackStep> {
  const seenMovements = new Set<string>();
  const distinct: PlaybackStep[] = [];
  for (const step of exerciseSteps) {
    const identity =
      step.rideTarget === undefined
        ? (step.exerciseId ?? step.title)
        : `ride:${step.rideTarget.type}:${step.rideTarget.position}`;
    if (seenMovements.has(identity)) {
      continue;
    }
    seenMovements.add(identity);
    distinct.push(step);
  }
  if (distinct.length <= MAX_ARC_MOVEMENTS) {
    return distinct;
  }
  const sampled: PlaybackStep[] = [];
  for (let slot = 0; slot < MAX_ARC_MOVEMENTS; slot += 1) {
    const idx = Math.round((slot * (distinct.length - 1)) / (MAX_ARC_MOVEMENTS - 1));
    const item = distinct[idx];
    if (item !== undefined) {
      sampled.push(item);
    }
  }
  return sampled;
}

export function intensityUnits(step: PlaybackStep): 2 | 2.5 | 3.5 | 5 | 6 {
  if (step.blockKind === 'cool_down' || step.blockKind === 'hold_sequence') {
    return 2;
  }
  if (step.blockKind === 'warm_up') {
    return 2.5;
  }
  if (step.blockKind === 'flow') {
    return 3.5;
  }
  if (step.blockKind === 'circuit' || step.blockKind === 'conditioning') {
    return 5;
  }
  return 6;
}

export function formatHeroMetric(step: PlaybackStep): string {
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    const sets = step.totalSets === undefined ? '' : `${step.totalSets}×`;
    return `${sets}${step.targetReps}`;
  }
  const totalSec = Math.max(0, Math.round(step.plannedSeconds));
  const mins = Math.floor(totalSec / 60);
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}
