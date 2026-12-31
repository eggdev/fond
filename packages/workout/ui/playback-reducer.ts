import type {
  AudioCue,
  LiveWorkoutState,
  LiveWorkoutStatus,
  PlaybackStep,
} from '@repo/workout/types/workout';
import { Match } from 'effect';

export type LiveWorkoutAction =
  | { readonly type: 'start' }
  | { readonly type: 'pause' }
  | { readonly type: 'resume' }
  | { readonly type: 'tick'; readonly deltaMs: number }
  | { readonly type: 'completeRepStep' }
  | { readonly type: 'next' }
  | { readonly type: 'previous' }
  | { readonly type: 'jumpTo'; readonly stepIndex: number }
  | { readonly type: 'applyLiveSwap'; readonly newSteps: ReadonlyArray<PlaybackStep> }
  | { readonly type: 'consumeAudioQueue' };

export function createLiveWorkoutState(
  sessionId: string,
  steps: ReadonlyArray<PlaybackStep>,
): LiveWorkoutState {
  return {
    sessionId,
    status: 'idle',
    currentStepIndex: 0,
    stepElapsedMs: 0,
    totalElapsedMs: 0,
    steps,
    emittedAudioCues: [],
    pendingAudioQueue: [],
    lastCountdownFired: null,
    midpointFired: false,
    version: 0,
  };
}

function statusForStep(step: PlaybackStep): LiveWorkoutStatus {
  return step.pacing === 'self_paced' ? 'waiting_for_rep' : 'running';
}

function entryCuesForStep(step: PlaybackStep): ReadonlyArray<AudioCue> {
  const cues: AudioCue[] = [];
  if (step.stepKind === 'rest') {
    cues.push({
      kind: 'rest',
      stepId: step.id,
      text: step.audio.restCue ?? step.audio.introCue,
      atSecond: 0,
    });
    return cues;
  }
  if (step.audio.sideSwitchCue !== undefined) {
    cues.push({
      kind: 'side_switch',
      stepId: step.id,
      text: step.audio.sideSwitchCue,
      atSecond: 0,
    });
  }
  cues.push({
    kind: 'intro',
    stepId: step.id,
    text: step.audio.introCue,
    atSecond: 0,
  });
  return cues;
}

function enterStep(
  state: LiveWorkoutState,
  targetIndex: number,
  extraCues: ReadonlyArray<AudioCue> = [],
  preservePaused = false,
): LiveWorkoutState {
  if (state.steps.length === 0 || targetIndex >= state.steps.length) {
    const completeCue: AudioCue = {
      kind: 'complete',
      stepId: 'session-complete',
      text: 'Workout complete. Great work today.',
    };
    const appended = [...extraCues, completeCue];
    return {
      ...state,
      status: 'completed',
      currentStepIndex: Math.max(0, state.steps.length - 1),
      stepElapsedMs: 0,
      lastCountdownFired: null,
      midpointFired: false,
      emittedAudioCues: [...state.emittedAudioCues, ...appended],
      pendingAudioQueue: [...state.pendingAudioQueue, ...appended],
      version: state.version + 1,
    };
  }

  const clampedIndex = Math.max(0, Math.min(state.steps.length - 1, targetIndex));
  const step = state.steps[clampedIndex];
  if (step === undefined) {
    return state;
  }
  const appended = [...extraCues, ...entryCuesForStep(step)];

  return {
    ...state,
    status: preservePaused && state.status === 'paused' ? 'paused' : statusForStep(step),
    currentStepIndex: clampedIndex,
    stepElapsedMs: 0,
    lastCountdownFired: null,
    midpointFired: false,
    emittedAudioCues: [...state.emittedAudioCues, ...appended],
    pendingAudioQueue: [...state.pendingAudioQueue, ...appended],
    version: state.version + 1,
  };
}

function collectTickCues(
  step: PlaybackStep,
  state: LiveWorkoutState,
  nextStepElapsedMs: number,
  plannedMs: number,
): {
  readonly newCues: AudioCue[];
  readonly midpointFired: boolean;
  readonly lastCountdownFired: number | null;
} {
  const newCues: AudioCue[] = [];
  let { midpointFired, lastCountdownFired } = state;

  const prepMs = Math.max(0, (step.prepSeconds ?? 0) * 1000);
  const workMs = Math.max(1000, plannedMs - prepMs);
  if (
    !midpointFired &&
    step.audio.midpointCue !== undefined &&
    nextStepElapsedMs >= prepMs + workMs / 2 &&
    nextStepElapsedMs < plannedMs
  ) {
    midpointFired = true;
    newCues.push({
      kind: 'midpoint',
      stepId: step.id,
      text: step.audio.midpointCue,
      atSecond: Math.round((prepMs + workMs / 2) / 1000),
    });
  }

  const remainingAfterAdvance = plannedMs - nextStepElapsedMs;
  if (
    step.audio.preTransitionCue !== undefined &&
    remainingAfterAdvance <= 15_000 &&
    remainingAfterAdvance > 4000 &&
    !state.emittedAudioCues.some((cue) => cue.stepId === step.id && cue.kind === 'pre_transition')
  ) {
    newCues.push({
      kind: 'pre_transition',
      stepId: step.id,
      text: step.audio.preTransitionCue,
      atSecond: Math.max(0, step.plannedSeconds - 15),
    });
  }

  if (
    step.audio.countdownCue !== undefined &&
    remainingAfterAdvance <= 3000 &&
    remainingAfterAdvance > 0
  ) {
    const secLeft = Math.max(1, Math.min(3, Math.ceil(remainingAfterAdvance / 1000)));
    if (lastCountdownFired === null || secLeft < lastCountdownFired) {
      lastCountdownFired = secLeft;
      newCues.push({
        kind: 'countdown',
        stepId: step.id,
        text: String(secLeft),
        atSecond: Math.max(0, step.plannedSeconds - secLeft),
      });
    }
  }

  return { newCues, midpointFired, lastCountdownFired };
}

function reduceTick(state: LiveWorkoutState, rawDeltaMs: number): LiveWorkoutState {
  const deltaMs = Math.max(0, rawDeltaMs);
  if (deltaMs === 0 || state.status !== 'running') {
    return state;
  }

  let currentState = state;
  let remainingMs = deltaMs;
  let guard = 0;

  while (remainingMs > 0 && currentState.status === 'running' && guard < 128) {
    guard++;
    const step = currentState.steps[currentState.currentStepIndex];
    if (step === undefined) {
      currentState = enterStep(currentState, currentState.steps.length);
      break;
    }
    if (step.pacing === 'self_paced') {
      currentState = {
        ...currentState,
        status: 'waiting_for_rep',
        version: currentState.version + 1,
      };
      break;
    }

    const plannedMs = Math.max(1000, step.plannedSeconds * 1000);
    const msToEnd = plannedMs - currentState.stepElapsedMs;
    const advanceMs = Math.min(remainingMs, msToEnd);
    const nextStepElapsedMs = currentState.stepElapsedMs + advanceMs;
    const nextTotalElapsedMs = currentState.totalElapsedMs + advanceMs;
    remainingMs -= advanceMs;

    const { newCues, midpointFired, lastCountdownFired } = collectTickCues(
      step,
      currentState,
      nextStepElapsedMs,
      plannedMs,
    );

    currentState = {
      ...currentState,
      stepElapsedMs: nextStepElapsedMs,
      totalElapsedMs: nextTotalElapsedMs,
      midpointFired,
      lastCountdownFired,
      emittedAudioCues:
        newCues.length > 0
          ? [...currentState.emittedAudioCues, ...newCues]
          : currentState.emittedAudioCues,
      pendingAudioQueue:
        newCues.length > 0
          ? [...currentState.pendingAudioQueue, ...newCues]
          : currentState.pendingAudioQueue,
      version: currentState.version + 1,
    };

    if (nextStepElapsedMs >= plannedMs) {
      currentState = enterStep(currentState, currentState.currentStepIndex + 1);
    }
  }

  return currentState;
}

export function reduceLiveWorkoutState(
  state: LiveWorkoutState,
  action: LiveWorkoutAction,
): LiveWorkoutState {
  return Match.value(action).pipe(
    Match.discriminatorsExhaustive('type')({
      start: (): LiveWorkoutState => (state.status === 'idle' ? enterStep(state, 0) : state),
      pause: (): LiveWorkoutState =>
        state.status === 'running' || state.status === 'waiting_for_rep'
          ? { ...state, status: 'paused', version: state.version + 1 }
          : state,
      resume: (): LiveWorkoutState => {
        if (state.status !== 'paused') {
          return state;
        }
        const step = state.steps[state.currentStepIndex];
        if (step === undefined) {
          return { ...state, status: 'completed', version: state.version + 1 };
        }
        return { ...state, status: statusForStep(step), version: state.version + 1 };
      },
      consumeAudioQueue: (): LiveWorkoutState =>
        state.pendingAudioQueue.length === 0
          ? state
          : { ...state, pendingAudioQueue: [], version: state.version + 1 },
      completeRepStep: (): LiveWorkoutState => {
        const current = state.steps[state.currentStepIndex];
        if (current === undefined || state.status === 'idle' || state.status === 'completed') {
          return state;
        }
        if (state.status !== 'waiting_for_rep' && current.pacing !== 'self_paced') {
          return state;
        }
        return enterStep(state, state.currentStepIndex + 1);
      },
      next: (): LiveWorkoutState =>
        state.status === 'completed' || state.steps.length === 0
          ? state
          : enterStep(state, state.currentStepIndex + 1),
      previous: (): LiveWorkoutState =>
        state.steps.length === 0
          ? state
          : enterStep(state, Math.max(0, state.currentStepIndex - 1)),
      jumpTo: ({ stepIndex }): LiveWorkoutState => {
        if (state.steps.length === 0) {
          return state;
        }
        const clamped = Math.max(0, Math.min(state.steps.length - 1, Math.floor(stepIndex)));
        return enterStep(state, clamped);
      },
      applyLiveSwap: ({ newSteps }): LiveWorkoutState => {
        const reindexed = newSteps.map((step, index): PlaybackStep => ({ ...step, index }));
        const nextIndex = Math.max(0, Math.min(reindexed.length - 1, state.currentStepIndex));
        const transitionCue: AudioCue = {
          kind: 'transition',
          stepId: reindexed[nextIndex]?.id ?? 'swap',
          text: 'Workout updated. Switching to your adjusted plan.',
        };
        const swappedBase: LiveWorkoutState = { ...state, steps: reindexed };
        if (state.status === 'idle') {
          return {
            ...swappedBase,
            currentStepIndex: 0,
            stepElapsedMs: 0,
            version: state.version + 1,
          };
        }
        return enterStep(swappedBase, nextIndex, [transitionCue], true);
      },
      tick: ({ deltaMs }): LiveWorkoutState => reduceTick(state, deltaMs),
    }),
  );
}

const MAX_CLOCK_PROJECTION_MS = 3_600_000;
const DEFAULT_DRIFT_TOLERANCE_MS = 2500;

/**
 * Advances a running live workout snapshot from its last sync anchor timestamp
 * to `nowMs` without re-emitting historical audio cues. Paused, rep-gated,
 * idle, and completed states are returned unchanged (with cleared audio queue).
 */
export function projectLiveWorkoutState(
  state: LiveWorkoutState,
  anchorMs: number | undefined,
  nowMs: number,
): LiveWorkoutState {
  const cleanBase: LiveWorkoutState =
    state.pendingAudioQueue.length === 0 ? state : { ...state, pendingAudioQueue: [] };
  if (cleanBase.status !== 'running') {
    return cleanBase;
  }
  const resolvedAnchor = cleanBase.syncedAtMs ?? anchorMs;
  if (
    resolvedAnchor === undefined ||
    !Number.isFinite(resolvedAnchor) ||
    !Number.isFinite(nowMs) ||
    nowMs <= resolvedAnchor
  ) {
    return cleanBase;
  }
  const deltaMs = Math.min(
    MAX_CLOCK_PROJECTION_MS,
    Math.max(0, Math.round(nowMs - resolvedAnchor)),
  );
  if (deltaMs === 0) {
    return cleanBase;
  }
  const advanced = reduceTick(cleanBase, deltaMs);
  return {
    ...advanced,
    pendingAudioQueue: [],
    syncedAtMs: nowMs,
  };
}

function mergeBikeStats(
  local: LiveWorkoutState['bikeStats'],
  remote: LiveWorkoutState['bikeStats'],
): LiveWorkoutState['bikeStats'] {
  if (remote === undefined) {
    return local;
  }
  if (local === undefined) {
    return remote;
  }
  if (remote.sensorStatus === 'unavailable' && local.sensorStatus !== 'unavailable') {
    return local;
  }
  return remote.sampleCount >= local.sampleCount ? remote : local;
}

function stepsDiffer(
  localSteps: ReadonlyArray<PlaybackStep>,
  remoteSteps: ReadonlyArray<PlaybackStep>,
): boolean {
  if (localSteps.length !== remoteSteps.length) {
    return true;
  }
  for (let i = 0; i < localSteps.length; i += 1) {
    const a = localSteps[i];
    const b = remoteSteps[i];
    if (a?.id !== b?.id || a?.plannedSeconds !== b?.plannedSeconds) {
      return true;
    }
  }
  return false;
}

export type RemoteMergeResult = {
  readonly state: LiveWorkoutState;
  readonly changed: boolean;
  readonly stepTransitioned: boolean;
  readonly paused: boolean;
};

/**
 * Merges a remote `LiveWorkoutState` update into an active local session:
 * ignores own echoes, projects running timers to `nowMs`, adopts step/status/plan
 * transitions immediately, merges fresher Peloton bike telemetry without timer
 * jitter, and corrects timer drift above `driftToleranceMs`.
 */
export function mergeRemoteLiveWorkoutState(
  local: LiveWorkoutState,
  remote: LiveWorkoutState,
  options: {
    readonly nowMs: number;
    readonly remoteUpdatedAtMs?: number;
    readonly localClientId: string;
    readonly driftToleranceMs?: number;
  },
): RemoteMergeResult {
  if (remote.originClientId !== undefined && remote.originClientId === options.localClientId) {
    return { state: local, changed: false, stepTransitioned: false, paused: false };
  }
  const projected = projectLiveWorkoutState(remote, options.remoteUpdatedAtMs, options.nowMs);
  const bikeStats = mergeBikeStats(local.bikeStats, projected.bikeStats);
  const statusChanged = projected.status !== local.status;
  const stepChanged = projected.currentStepIndex !== local.currentStepIndex;
  const planChanged = stepsDiffer(local.steps, projected.steps);
  const driftToleranceMs = options.driftToleranceMs ?? DEFAULT_DRIFT_TOLERANCE_MS;
  const clockDrifted =
    projected.status === 'running' &&
    Math.abs(projected.stepElapsedMs - local.stepElapsedMs) > driftToleranceMs;
  const nextVersion = Math.max(local.version, projected.version);

  if (!statusChanged && !stepChanged && !planChanged && !clockDrifted) {
    const bikeChanged = bikeStats !== local.bikeStats;
    if (!bikeChanged) {
      return { state: local, changed: false, stepTransitioned: false, paused: false };
    }
    return {
      state: {
        ...local,
        ...(bikeStats === undefined ? {} : { bikeStats }),
        version: nextVersion,
      },
      changed: true,
      stepTransitioned: false,
      paused: false,
    };
  }

  const targetStep = projected.steps[projected.currentStepIndex];
  const transitionCues: ReadonlyArray<AudioCue> =
    stepChanged && projected.status !== 'completed' && targetStep !== undefined
      ? entryCuesForStep(targetStep)
      : [];

  return {
    state: {
      ...projected,
      ...(bikeStats === undefined ? {} : { bikeStats }),
      pendingAudioQueue: [...transitionCues],
      version: nextVersion,
    },
    changed: true,
    stepTransitioned: stepChanged || (statusChanged && projected.status === 'completed'),
    paused: projected.status === 'paused' && local.status !== 'paused',
  };
}
