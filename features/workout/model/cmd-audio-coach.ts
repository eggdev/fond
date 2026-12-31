import * as WorkoutTypes from '@repo/workout/types/workout';
import * as AudioCoachBridge from '@repo/workout/ui/audio-coach-bridge';
import type { LiveWorkoutAction } from '@repo/workout/ui/playback-reducer';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class CoachAudioCommand extends Command.Service<CoachAudioCommand>()(
  'workout/CoachAudioCommand',
  {
    args: {
      action: Schema.Literals(['dispatch', 'stop', 'set-enabled']),
      enabled: Schema.optional(Schema.Boolean),
      playFeedbackBeep: Schema.optional(Schema.Boolean),
      cues: Schema.optional(Schema.Array(WorkoutTypes.AudioCueSchema)),
      stepTransitioned: Schema.optional(Schema.Boolean),
      completed: Schema.optional(Schema.Boolean),
    },
    success: Schema.Void,
    mode: 'queue',
  },
) {
  static readonly layer = this.toLayer(
    Effect.succeed((args) =>
      Effect.sync(() => {
        if (args.action === 'stop') {
          AudioCoachBridge.stopCoachAudio();
          return;
        }
        if (args.action === 'set-enabled') {
          const enabled = args.enabled !== false;
          AudioCoachBridge.saveVoiceCoachEnabled(enabled);
          if (!enabled) {
            AudioCoachBridge.stopCoachAudio();
          } else if (args.playFeedbackBeep === true) {
            AudioCoachBridge.playCoachBeep('countdown');
          }
          return;
        }
        const cues = args.cues ?? [];
        if (cues.length === 0 && args.stepTransitioned !== true) {
          return;
        }
        AudioCoachBridge.dispatchCoachAudioCues(cues, {
          ...(args.stepTransitioned === undefined
            ? {}
            : { stepTransitioned: args.stepTransitioned }),
          ...(args.completed === undefined ? {} : { completed: args.completed }),
        });
      }),
    ),
  );
}

export const stopCoachAudioCommand = CoachAudioCommand.make({ action: 'stop' }).pipe(
  Command.asNoop,
);

export function setVoiceCoachEnabledCommand(enabled: boolean, playFeedbackBeep: boolean) {
  return CoachAudioCommand.make({
    action: 'set-enabled',
    enabled,
    playFeedbackBeep,
  }).pipe(Command.asNoop);
}

export function drainAudio(
  voiceEnabled: boolean,
  liveState: WorkoutTypes.LiveWorkoutState,
  options?: { readonly stepTransitioned?: boolean; readonly completed?: boolean },
) {
  const cues = liveState.pendingAudioQueue;
  const cleared =
    cues.length === 0
      ? liveState
      : PlaybackReducer.reduceLiveWorkoutState(liveState, { type: 'consumeAudioQueue' });
  const command =
    voiceEnabled && (cues.length > 0 || options?.stepTransitioned === true)
      ? CoachAudioCommand.make({
          action: 'dispatch',
          cues: [...cues],
          ...(options?.stepTransitioned === undefined
            ? {}
            : { stepTransitioned: options.stepTransitioned }),
          ...(options?.completed === undefined ? {} : { completed: options.completed }),
        }).pipe(Command.asNoop)
      : null;
  return { liveState: cleared, command };
}

export function stepLivePlayback(
  prev: WorkoutTypes.LiveWorkoutState,
  action: LiveWorkoutAction,
  voiceEnabled: boolean,
  detectTransition: boolean,
) {
  const rawNext = PlaybackReducer.reduceLiveWorkoutState(prev, action);
  const completed = rawNext.status === 'completed';
  const changed =
    rawNext.currentStepIndex !== prev.currentStepIndex || rawNext.status !== prev.status;
  const stepTransitioned =
    detectTransition && (rawNext.currentStepIndex !== prev.currentStepIndex || completed);
  const { liveState, command: audioCmd } = drainAudio(voiceEnabled, rawNext, {
    stepTransitioned,
    completed,
  });
  return { liveState, audioCmd, changed, completed };
}
