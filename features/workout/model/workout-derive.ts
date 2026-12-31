import * as Helpers from '@features/workout/model/workout-helpers';
import type { WorkoutSyncSnapshot } from '@features/workout/model/workout-queries';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type {
  HeartRateProfile,
  HeartRateZoneBand,
  HrvStatistic,
  ReadinessAssessment,
  WeeklyZoneBudget,
} from '@repo/workout/types/heart-rate';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as HeartRateScheduler from '@repo/workout/types/heart-rate-scheduler';
import type { RecentSessionSummary } from '@repo/workout/types/recent-load';
import type { LiveWorkoutState, PlaybackStep, SessionPlan } from '@repo/workout/types/workout';
import type { PersonalGoals } from '@repo/workout/ui/health-bridge';
import type { ExternalHealthWorkout } from '@repo/workout/ui/health-workouts';
import * as HealthWorkouts from '@repo/workout/ui/health-workouts';
import { AsyncResult } from 'effect/reactivity';

export type DerivedHealthDaySlice = {
  readonly date: string;
  readonly restingHrBpm?: number | undefined;
  readonly rhrSourceId?: string | undefined;
  readonly hrvMs?: number | undefined;
  readonly hrvStatistic?: HrvStatistic | undefined;
  readonly hrvSourceId?: string | undefined;
  readonly sleepHours?: number | undefined;
  readonly peakHrBpm?: number | undefined;
  readonly workouts?: ReadonlyArray<ExternalHealthWorkout> | undefined;
};

export type DerivedWorkoutModelSlice = {
  readonly todayDate: string;
  readonly awaitingPlan: boolean;
  readonly query: string;
  readonly selectedStepId: string | null;
  readonly voiceEnabled: boolean;
  readonly liveState: LiveWorkoutState | null;
  readonly appliedRemoteUpdatedAt: string | null;
  readonly goals: PersonalGoals;
  readonly healthDays: ReadonlyArray<DerivedHealthDaySlice>;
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
  readonly hrProfile: HeartRateProfile;
  readonly hrZones: ReadonlyArray<HeartRateZoneBand>;
  readonly hrReadiness: ReadinessAssessment;
  readonly hrWeeklyBudget: WeeklyZoneBudget;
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
  const lastCue = liveState.emittedAudioCues.findLast((cue) => cue.kind !== 'countdown');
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

function buildDerivedRecentSessions(
  snapshot: WorkoutSyncSnapshot | null,
  healthDays: ReadonlyArray<DerivedHealthDaySlice>,
): ReadonlyArray<RecentSessionSummary> {
  const fondSessions: RecentSessionSummary[] = (snapshot?.sessions ?? [])
    .slice(0, 10)
    .map((session) => {
      const plan = Helpers.decodePlanEnvelope(session.planJson)?.plan ?? null;
      const rideBlock = plan?.blocks.find((block) => block.kind === 'ride');
      const targetZone = plan?.hrPrescription?.targetZone;
      return {
        date: session.date,
        completedAt: session.completedAt,
        archetype: session.archetype,
        durationMinutes: session.durationMinutes,
        ...(targetZone === undefined ? {} : { targetZone }),
        ...(rideBlock === undefined ? {} : { rideStyle: rideBlock.rideStyle }),
      };
    });
  return HealthWorkouts.mergeFondAndHealthSessions(fondSessions, healthDays);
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

  const vitals = HealthWorkouts.toRecentVitalDays(model.healthDays);
  const hrProfile = HeartRate.resolveHeartRateProfile(
    {
      ageYears: model.goals.ageYears,
      restingHrBpm: model.goals.manualRestingHrBpm,
      maxHrBpm: model.goals.manualMaxHrBpm,
      splitModel: model.goals.hrSplitModel,
      autoAdapt: model.goals.hrAutoAdapt,
    },
    vitals,
  );
  const hrZones = HeartRate.computeKarvonenZones(hrProfile);
  const hrReadiness = HeartRate.assessDailyReadiness(vitals);
  const recentSummaries = buildDerivedRecentSessions(snapshot, model.healthDays);
  const hrWeeklyBudget = HeartRateScheduler.summarizeWeeklyZoneBudget(
    recentSummaries,
    hrProfile.splitModel,
    model.todayDate,
  );

  return {
    loading: snapshot === null || (todayWorkout === null && model.awaitingPlan),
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
    hrProfile,
    hrZones,
    hrReadiness,
    hrWeeklyBudget,
  };
}
