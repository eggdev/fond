import type { FondUpdate } from '@features/fond/model/fond-def';
import type * as Messages from '@features/fond/model/fond-messages';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import * as HealthCommands from '@features/fond/model/health-commands';
import * as TrainHandlers from '@features/fond/model/train-handlers';

type Msg = typeof Messages.FondMessage.cases;

const healthCmd = (action: typeof HealthCommands.HealthCommandAction.Type) =>
  HealthCommands.RunHealthAction.make({ action });

export const trainFondUpdateHandlers = {
  StartedWorkout: ($: FondUpdate, { dayKey }: { readonly dayKey: string }) => {
    const { state } = UpdateHelpers.deriveFondContent($.model, $.queries);
    const runner = TrainHandlers.startWorkoutRunner($.model, state, dayKey);
    return runner ? $.evolve({ workoutRunner: runner, trainBanner: null }) : $.model;
  },
  CancelledWorkout: ($: FondUpdate) => $.evolve({ workoutRunner: null }),
  ToggledWorkoutSet: ($: FondUpdate, { exIndex, setIndex }: Msg['ToggledWorkoutSet']['Type']) => {
    const runner = $.model.workoutRunner;
    return runner
      ? $.evolve({ workoutRunner: TrainHandlers.toggleWorkoutSetDone(runner, exIndex, setIndex) })
      : $.model;
  },
  AdjustedWorkoutSetWeight: (
    $: FondUpdate,
    { exIndex, setIndex, delta }: Msg['AdjustedWorkoutSetWeight']['Type'],
  ) => {
    const runner = $.model.workoutRunner;
    return runner
      ? $.evolve({
          workoutRunner: TrainHandlers.stepWorkoutSetValue(
            runner,
            exIndex,
            setIndex,
            'weight',
            delta,
          ),
        })
      : $.model;
  },
  AdjustedWorkoutSetReps: (
    $: FondUpdate,
    { exIndex, setIndex, delta }: Msg['AdjustedWorkoutSetReps']['Type'],
  ) => {
    const runner = $.model.workoutRunner;
    return runner
      ? $.evolve({
          workoutRunner: TrainHandlers.stepWorkoutSetValue(
            runner,
            exIndex,
            setIndex,
            'reps',
            delta,
          ),
        })
      : $.model;
  },
  TickedWorkoutRestTimer: ($: FondUpdate) => {
    const runner = $.model.workoutRunner;
    if (!runner || !runner.restRunning) {
      return $.model;
    }
    const nextLeft = Math.max(0, runner.restSecondsLeft - 1);
    return $.evolve({
      workoutRunner: { ...runner, restSecondsLeft: nextLeft, restRunning: nextLeft > 0 },
    });
  },
  AdjustedWorkoutRest: ($: FondUpdate, { deltaSeconds }: { readonly deltaSeconds: number }) => {
    const runner = $.model.workoutRunner;
    if (!runner) {
      return $.model;
    }
    const nextLeft = Math.max(0, runner.restSecondsLeft + deltaSeconds);
    return $.evolve({
      workoutRunner: { ...runner, restSecondsLeft: nextLeft, restRunning: nextLeft > 0 },
    });
  },
  SkippedWorkoutRest: ($: FondUpdate) => {
    const runner = $.model.workoutRunner;
    return runner
      ? $.evolve({ workoutRunner: { ...runner, restSecondsLeft: 0, restRunning: false } })
      : $.model;
  },
  FinishedWorkout: ($: FondUpdate) => {
    const runner = $.model.workoutRunner;
    const result = TrainHandlers.buildFinishWorkoutAction($.model, $.queries);
    if (!runner || !result) {
      return $.model;
    }
    if (!result.ok) {
      return $.evolve({ workoutRunner: { ...runner, error: result.error } });
    }
    const { kind: _ignored, ...vitalsWithoutKind } = result.action.vitals;
    return $.evolve({
      workoutRunner: null,
      trainBanner: `Saved ${result.title} (${result.durationMinutes} min) to your private training log.`,
    }).run(
      healthCmd({
        ...result.action,
        vitals: vitalsWithoutKind,
      }),
    );
  },
  CopiedCalendarFeed: ($: FondUpdate, { url }: { readonly url: string }) =>
    $.run(healthCmd({ kind: 'copy-calendar', url })),
  CopyCalendarFinished: ($: FondUpdate, { message }: { readonly message: string }) =>
    $.evolve({ trainBanner: message }),
};
