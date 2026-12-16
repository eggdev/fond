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

    const newCues: AudioCue[] = [];
    let { midpointFired, lastCountdownFired } = currentState;

    if (
      !midpointFired &&
      step.audio.midpointCue !== undefined &&
      nextStepElapsedMs >= plannedMs / 2 &&
      nextStepElapsedMs < plannedMs
    ) {
      midpointFired = true;
      newCues.push({
        kind: 'midpoint',
        stepId: step.id,
        text: step.audio.midpointCue,
        atSecond: Math.round(step.plannedSeconds / 2),
      });
    }

    const remainingAfterAdvance = plannedMs - nextStepElapsedMs;
    if (
      lastCountdownFired === null &&
      step.audio.countdownCue !== undefined &&
      remainingAfterAdvance <= 3000 &&
      remainingAfterAdvance > 0
    ) {
      lastCountdownFired = 3;
      newCues.push({
        kind: 'countdown',
        stepId: step.id,
        text: step.audio.countdownCue,
        atSecond: Math.max(0, step.plannedSeconds - 3),
      });
    }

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
