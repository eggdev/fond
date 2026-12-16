import * as Helpers from '@features/workout/model/workout-helpers';
import type { WorkoutSyncSnapshot } from '@features/workout/model/workout-queries';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { LiveWorkoutState, PlaybackStep, SessionPlan } from '@repo/workout/types/workout';
import { AsyncResult } from 'effect/reactivity';

export type DerivedWorkoutModelSlice = {
  readonly todayDate: string;
  readonly query: string;
  readonly selectedStepId: string | null;
  readonly voiceEnabled: boolean;
  readonly liveState: LiveWorkoutState | null;
  readonly appliedRemoteUpdatedAt: string | null;
};

export type DerivedWorkoutView = {
  readonly loading: boolean;
  readonly snapshot: WorkoutSyncSnapshot | null;
  readonly todayWorkout: QueuedWorkout | null;
  readonly plan: SessionPlan | null;
  readonly steps: ReadonlyArray<PlaybackStep>;
  readonly exerciseSteps: ReadonlyArray<PlaybackStep>;
  readonly filteredSteps: ReadonlyArray<PlaybackStep>;
  readonly selectedStep: PlaybackStep | null;
  readonly gearSummary: string;
  readonly streak: ReturnType<typeof Helpers.streakProgress>;
  readonly remoteLiveAvailable: boolean;
  readonly latestAudioCue: { readonly key: string; readonly text: string } | null;
};

function hasRemoteLive(
  snapshot: WorkoutSyncSnapshot | null,
  appliedRemoteUpdatedAt: string | null,
): boolean {
  const remoteLive = snapshot?.livePlayback ?? null;
  return (
    remoteLive !== null &&
    remoteLive.status !== 'finished' &&
    remoteLive.updatedAt !== appliedRemoteUpdatedAt &&
    remoteLive.stateJson.length > 2
  );
}

function readLatestCue(
  voiceEnabled: boolean,
  liveState: LiveWorkoutState | null,
): { readonly key: string; readonly text: string } | null {
  if (!voiceEnabled || liveState === null) {
    return null;
  }
  const lastCue = liveState.emittedAudioCues.at(-1);
  if (!lastCue) {
    return null;
  }
  return {
    key: `${liveState.sessionId}:${liveState.emittedAudioCues.length}:${lastCue.stepId}:${lastCue.kind}`,
    text: lastCue.text,
  };
}

function filterExerciseSteps(
  exerciseSteps: ReadonlyArray<PlaybackStep>,
  rawQuery: string,
): ReadonlyArray<PlaybackStep> {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return exerciseSteps;
  }
  return exerciseSteps.filter(
    (step) =>
      step.title.toLowerCase().includes(query) || step.blockTitle.toLowerCase().includes(query),
  );
}

export function deriveWorkoutView(
  syncResult: AsyncResult.AsyncResult<WorkoutSyncSnapshot, never>,
  model: DerivedWorkoutModelSlice,
): DerivedWorkoutView {
  const snapshot = AsyncResult.isSuccess(syncResult) ? syncResult.value : null;
  const todayWorkout = snapshot
    ? Helpers.selectTodayWorkout(snapshot.queuedWorkouts, model.todayDate)
    : null;
  const decoded = todayWorkout ? Helpers.decodePlanEnvelope(todayWorkout.planJson) : null;
  const steps = decoded?.steps ?? [];
  const exerciseSteps = steps.filter((step) => step.stepKind !== 'rest');
  const selectedStep =
    steps.find((step) => step.id === model.selectedStepId) ??
    model.liveState?.steps.find((step) => step.id === model.selectedStepId) ??
    null;

  return {
    loading: snapshot === null,
    snapshot,
    todayWorkout,
    plan: decoded?.plan ?? null,
    steps,
    exerciseSteps,
    filteredSteps: filterExerciseSteps(exerciseSteps, model.query),
    selectedStep,
    gearSummary: Helpers.summarizeEquipment(snapshot?.equipment ?? []),
    streak: Helpers.streakProgress(snapshot?.streak),
    remoteLiveAvailable: hasRemoteLive(snapshot, model.appliedRemoteUpdatedAt),
    latestAudioCue: readLatestCue(model.voiceEnabled, model.liveState),
  };
}
