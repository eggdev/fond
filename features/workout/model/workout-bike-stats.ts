import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import type { BikeRideStats, PelotonSensorReading } from '@repo/workout/types/bike-telemetry';
import type { LiveWorkoutState, PlaybackStep } from '@repo/workout/types/workout';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';

export const PELOTON_POLL_INTERVAL_MS = 500;
const PELOTON_SYNC_EVERY_SAMPLES = 10;

export function resolveStartedWorkout(
  currentLive: LiveWorkoutState | null,
  activeQueuedWorkoutId: string | null,
  queuedWorkoutId: string,
  steps: ReadonlyArray<PlaybackStep>,
  resumeIndex: number | undefined,
): { readonly resumed: boolean; readonly liveState: LiveWorkoutState } {
  const canResume =
    currentLive !== null &&
    activeQueuedWorkoutId === queuedWorkoutId &&
    currentLive.status !== 'completed' &&
    resumeIndex === undefined;
  if (canResume && currentLive !== null) {
    const liveState =
      currentLive.status === 'paused'
        ? PlaybackReducer.reduceLiveWorkoutState(currentLive, { type: 'resume' })
        : currentLive;
    return { resumed: true, liveState };
  }
  const created = PlaybackReducer.createLiveWorkoutState(queuedWorkoutId, steps);
  const liveState = PlaybackReducer.reduceLiveWorkoutState(
    created,
    resumeIndex !== undefined && resumeIndex > 0
      ? { type: 'jumpTo', stepIndex: resumeIndex }
      : { type: 'start' },
  );
  return { resumed: false, liveState };
}

export function hasRideSteps(steps: ReadonlyArray<PlaybackStep>): boolean {
  return steps.some((step) => step.rideTarget !== undefined || step.blockKind === 'ride');
}

export function isActiveRideWorkout(live: LiveWorkoutState | null): boolean {
  return live !== null && live.status !== 'completed' && hasRideSteps(live.steps);
}

export function applyPelotonSample(
  live: LiveWorkoutState,
  reading: PelotonSensorReading,
  deltaMs: number,
): { readonly nextLive: LiveWorkoutState; readonly shouldSyncRemote: boolean } {
  const step = live.steps[live.currentStepIndex];
  const accumulate =
    live.status === 'running' &&
    step !== undefined &&
    (step.rideTarget !== undefined || step.blockKind === 'ride');

  // If no Peloton sensor hardware exists and we have no prior bike stats, leave state untouched.
  if (!reading.available && live.bikeStats === undefined) {
    return { nextLive: live, shouldSyncRemote: false };
  }
  // If remote synced stats exist on a non-Peloton device (e.g. phone viewing a Peloton ride), preserve them.
  if (!reading.available && live.bikeStats !== undefined) {
    return { nextLive: live, shouldSyncRemote: false };
  }

  const nextStats = BikeTelemetry.applyBikeReading(
    live.bikeStats,
    reading,
    deltaMs / 1000,
    accumulate,
  );
  const prevStatus = live.bikeStats?.sensorStatus;
  const statusChanged = prevStatus !== nextStats.sensorStatus;
  const sampleMilestone =
    nextStats.sampleCount > 0 &&
    nextStats.sampleCount !== (live.bikeStats?.sampleCount ?? 0) &&
    nextStats.sampleCount % PELOTON_SYNC_EVERY_SAMPLES === 0;

  return {
    nextLive: {
      ...live,
      bikeStats: nextStats,
    },
    shouldSyncRemote: statusChanged || sampleMilestone,
  };
}

export function recordedActiveKcalFromLive(live: LiveWorkoutState | null): number | undefined {
  const kj = live?.bikeStats?.totalOutputKj;
  if (kj === undefined || !Number.isFinite(kj) || kj < 1) {
    return undefined;
  }
  // In cycling physiology, 1 kJ mechanical work at ~24% gross efficiency equals ~1 kcal active energy.
  return Math.max(1, Math.round(kj));
}

export function shouldShowBikeStatsDeck(
  step: PlaybackStep | undefined,
  bikeStats: BikeRideStats | undefined,
  completed: boolean,
): boolean {
  if (completed) {
    return BikeTelemetry.hasRecordedBikeOutput(bikeStats);
  }
  const isRide = step !== undefined && (step.rideTarget !== undefined || step.blockKind === 'ride');
  if (!isRide) {
    return false;
  }
  if (bikeStats === undefined) {
    return false;
  }
  return bikeStats.sensorStatus !== 'unavailable' || BikeTelemetry.hasRecordedBikeOutput(bikeStats);
}
