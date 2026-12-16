import * as Messages from '@features/fond/model/fond-messages';
import type {
  FondMessageType,
  FondModelType,
  WorkoutExerciseEntry,
  WorkoutRunnerState,
} from '@features/fond/model/fond-messages';
import * as TrainHandlers from '@features/fond/model/train-handlers';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import type { Html } from 'effect/ui/html';
import { Check, CircleAlert, Minus, Plus, Timer } from 'lucide';

type FondH = Html.H<FondMessageType>;

function exerciseCard(
  h: FondH,
  exercise: WorkoutExerciseEntry,
  exIndex: number,
  unit: FondModelType['weightUnit'],
) {
  const weightStep = unit === 'kg' ? 2.5 : 5;
  return WebCard.card(h, { size: 'sm' })
    .key(`web-ex-${exIndex}-${exercise.name}`)
    .children(
      h.div.class('flex flex-col gap-3').children(
        h.div
          .class('flex flex-wrap items-center justify-between gap-2')
          .children(
            h.span.class('text-label font-semibold text-fg').children(exercise.name),
            badge(h, { label: exercise.targetReps, variant: 'secondary' }),
          ),
        WebList.list(h)
          .attr('aria-label', `${exercise.name} sets`)
          .children(
            exercise.sets.map((setRow, setIndex) =>
              WebList.listItem(h)
                .key(`web-ex-${exIndex}-set-${setIndex}`)
                .children(
                  h.div
                    .class('flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-2')
                    .children(
                      h.span
                        .class('text-caption font-medium text-fg-muted tabular-nums')
                        .children(`Set ${setIndex + 1}`),
                      h.div.class('flex flex-wrap items-center gap-2').children(
                        h.div.class('flex items-center gap-1').children(
                          button(h, {
                            accessibleName: `Decrease weight for ${exercise.name} set ${setIndex + 1}`,
                            icon: Minus,
                            variant: 'outline',
                            size: 'sm',
                            onPress: Messages.FondMessage.AdjustedWorkoutSetWeight({
                              exIndex,
                              setIndex,
                              delta: -weightStep,
                            }),
                          }),
                          h.span
                            .class('px-1.5 font-mono text-caption text-fg tabular-nums')
                            .children(`${setRow.weight} ${unit}`),
                          button(h, {
                            accessibleName: `Increase weight for ${exercise.name} set ${setIndex + 1}`,
                            icon: Plus,
                            variant: 'outline',
                            size: 'sm',
                            onPress: Messages.FondMessage.AdjustedWorkoutSetWeight({
                              exIndex,
                              setIndex,
                              delta: weightStep,
                            }),
                          }),
                        ),
                        h.div.class('flex items-center gap-1').children(
                          button(h, {
                            accessibleName: `Decrease reps for ${exercise.name} set ${setIndex + 1}`,
                            icon: Minus,
                            variant: 'outline',
                            size: 'sm',
                            onPress: Messages.FondMessage.AdjustedWorkoutSetReps({
                              exIndex,
                              setIndex,
                              delta: -1,
                            }),
                          }),
                          h.span
                            .class('px-1.5 font-mono text-caption text-fg tabular-nums')
                            .children(`${setRow.reps} reps`),
                          button(h, {
                            accessibleName: `Increase reps for ${exercise.name} set ${setIndex + 1}`,
                            icon: Plus,
                            variant: 'outline',
                            size: 'sm',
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
                          size: 'sm',
                          onPress: Messages.FondMessage.ToggledWorkoutSet({ exIndex, setIndex }),
                        }).attr('aria-pressed', setRow.done ? 'true' : 'false'),
                      ),
                    ),
                ),
            ),
          ),
      ),
    );
}

export function webWorkoutRunnerCard(h: FondH, model: FondModelType, runner: WorkoutRunnerState) {
  const { doneSets, totalSets } = TrainHandlers.countCompletedSets(runner);

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-4').children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        sectionHeader(h, {
          size: 'sm',
          title: `Active session · ${runner.title}`,
          description: `${doneSets} of ${totalSets} sets checked off · Private to self`,
        }),
        badge(h, { label: `${doneSets}/${totalSets} sets`, variant: 'secondary' }),
      ),
      runner.restRunning &&
        runner.restSecondsLeft > 0 &&
        h.div
          .attr('role', 'status')
          .class(
            'flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface-raised px-3 py-2',
          )
          .children(
            h.div
              .class('flex items-center gap-2')
              .children(
                badge(h, { label: `Rest ${runner.restSecondsLeft}s`, variant: 'default' }),
                h.span
                  .class('text-caption text-fg-muted')
                  .children('Catch your breath before the next set.'),
              ),
            h.div.class('flex items-center gap-1.5').children(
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
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Cannot finish workout',
          description: runner.error,
        }),
      h.div
        .class('flex flex-col gap-3')
        .children(
          runner.exercises.map((exercise, exIndex) =>
            exerciseCard(h, exercise, exIndex, model.weightUnit),
          ),
        ),
      h.div.class('flex flex-wrap items-center justify-end gap-2').children(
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
