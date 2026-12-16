import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondModelType,
  WorkoutExerciseEntry,
  WorkoutRunnerState,
} from '@features/fond/model/fond-messages';
import * as TrainHandlers from '@features/fond/model/train-handlers';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Check, CircleAlert, Minus, Plus, Timer } from 'lucide';

function nativeExerciseCard(
  h: NativeFondH,
  exercise: WorkoutExerciseEntry,
  exIndex: number,
  unit: FondModelType['weightUnit'],
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const weightStep = unit === 'kg' ? 2.5 : 5;

  return NativeCard.card(h, { size: 'sm' })
    .key(`native-ex-${exIndex}-${exercise.name}`)
    .children(
      h.view.style({ gap: space * 2 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space * 1.5,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(Typography.h4(h).children(exercise.name)),
            badge(h, { label: exercise.targetReps, variant: 'secondary' }),
          ),
        exercise.sets.map((setRow, setIndex) =>
          h.view
            .key(`native-set-${exIndex}-${setIndex}`)
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space * 1.5,
              paddingVertical: space,
            })
            .children(
              Confirm.mutedTabular(h, `Set ${setIndex + 1}`),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space }).children(
                button(h, {
                  accessibleName: `Decrease weight for ${exercise.name} set ${setIndex + 1}`,
                  icon: Minus,
                  variant: 'outline',
                  size: 'icon-sm',
                  onPress: Messages.FondMessage.AdjustedWorkoutSetWeight({
                    exIndex,
                    setIndex,
                    delta: -weightStep,
                  }),
                }),
                Confirm.mutedTabular(h, `${setRow.weight} ${unit}`),
                button(h, {
                  accessibleName: `Increase weight for ${exercise.name} set ${setIndex + 1}`,
                  icon: Plus,
                  variant: 'outline',
                  size: 'icon-sm',
                  onPress: Messages.FondMessage.AdjustedWorkoutSetWeight({
                    exIndex,
                    setIndex,
                    delta: weightStep,
                  }),
                }),
              ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space }).children(
                button(h, {
                  accessibleName: `Decrease reps for ${exercise.name} set ${setIndex + 1}`,
                  icon: Minus,
                  variant: 'outline',
                  size: 'icon-sm',
                  onPress: Messages.FondMessage.AdjustedWorkoutSetReps({
                    exIndex,
                    setIndex,
                    delta: -1,
                  }),
                }),
                Confirm.mutedTabular(h, `${setRow.reps}r`),
                button(h, {
                  accessibleName: `Increase reps for ${exercise.name} set ${setIndex + 1}`,
                  icon: Plus,
                  variant: 'outline',
                  size: 'icon-sm',
                  onPress: Messages.FondMessage.AdjustedWorkoutSetReps({
                    exIndex,
                    setIndex,
                    delta: 1,
                  }),
                }),
              ),
              button(h, {
                label: setRow.done ? 'Done' : 'Check',
                icon: Check,
                variant: setRow.done ? 'secondary' : 'outline',
                size: 'default',
                onPress: Messages.FondMessage.ToggledWorkoutSet({ exIndex, setIndex }),
              }),
            ),
        ),
      ),
    );
}

export function nativeWorkoutRunnerCard(
  h: NativeFondH,
  model: FondModelType,
  runner: WorkoutRunnerState,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { doneSets, totalSets } = TrainHandlers.countCompletedSets(runner);

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 3 }).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space * 2,
        })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              Typography.h4(h).children(runner.title),
              Confirm.mutedTabular(h, `${doneSets} / ${totalSets} sets · Private to self`),
            ),
          badge(h, { label: `${doneSets}/${totalSets}`, variant: 'secondary' }),
        ),
      runner.restRunning &&
        runner.restSecondsLeft > 0 &&
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space * 1.5,
          })
          .children(
            badge(h, { label: `Rest ${runner.restSecondsLeft}s`, variant: 'default' }),
            h.view.style({ flexDirection: 'row', gap: space * 1.5 }).children(
              button(h, {
                label: '+15s',
                icon: Timer,
                variant: 'outline',
                size: 'sm',
                onPress: Messages.FondMessage.AdjustedWorkoutRest({ deltaSeconds: 15 }),
              }),
              button(h, {
                label: 'Skip',
                variant: 'ghost',
                size: 'sm',
                onPress: Messages.FondMessage.SkippedWorkoutRest(),
              }),
            ),
          ),
      runner.error !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Cannot finish workout',
          description: runner.error,
        }),
      h.view
        .style({ gap: space * 2 })
        .children(
          runner.exercises.map((exercise, exIndex) =>
            nativeExerciseCard(h, exercise, exIndex, model.weightUnit),
          ),
        ),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: space * 2 }).children(
        button(h, {
          label: 'Discard',
          variant: 'ghost',
          size: 'sm',
          onPress: Messages.FondMessage.CancelledWorkout(),
        }),
        button(h, {
          label: 'Finish workout',
          icon: Check,
          variant: 'primary',
          size: 'sm',
          onPress: Messages.FondMessage.FinishedWorkout(),
        }),
      ),
    ),
  );
}
