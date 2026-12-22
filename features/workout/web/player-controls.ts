import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { studioThemeButton } from '@features/workout/web/studio-theme-button';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { progress } from '@repo/design-system/ui/web/progress';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, SlidersHorizontal, Volume2, VolumeX } from 'lucide';

const { Message } = WorkoutModel;

export function renderPlayerHeader<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  canAdjust: boolean,
  snapshot: DerivedWorkoutView['snapshot'],
  currentStep: PlaybackStep,
  stepNum: number,
  totalSteps: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return h.header.class('flex flex-col gap-2').children(
    h.div.class('flex min-h-16 flex-wrap items-center justify-between gap-2').children(
      button(h, {
        label: 'Today',
        variant: 'ghost',
        size: 'sm',
        icon: ArrowLeft,
        onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
      }),
      h.div.class('flex flex-wrap items-center gap-2').children(
        button(h, {
          label: model.voiceEnabled ? 'Voice on' : 'Voice off',
          variant: 'ghost',
          size: 'sm',
          icon: model.voiceEnabled ? Volume2 : VolumeX,
          onPress: mapMsg(Message.ToggledVoice({ enabled: !model.voiceEnabled })),
        }).attr('aria-pressed', model.voiceEnabled ? 'true' : 'false'),
        canAdjust &&
          button(h, {
            label: model.adjustDrawerOpen ? 'Hide adjust' : 'Adjust',
            variant: 'secondary',
            size: 'sm',
            icon: SlidersHorizontal,
            onPress: mapMsg(Message.ToggledAdjustDrawer({ open: !model.adjustDrawerOpen })),
          }).attr('aria-expanded', model.adjustDrawerOpen ? 'true' : 'false'),
        studioThemeButton(h, model.studioDark, mapMsg(Message.ToggledStudioTheme())),
      ),
    ),
    h.div
      .class('flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-caption tabular-nums')
      .children(
        h.span.class('font-medium text-accent-text').children(`Step ${stepNum} of ${totalSteps}`),
        h.span.class('text-fg-muted').children(Helpers.formatPhaseLabel(currentStep.blockKind)),
        h.span
          .attr('role', 'status')
          .class('ml-auto text-fg-muted')
          .children((snapshot?.pendingCount ?? 0) > 0 && 'Waiting to sync'),
      ),
    progress(h, { value: stepNum, max: totalSteps, size: 'sm', label: 'Workout progress' }),
  );
}

export function renderPlayerAdjustDrawer<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  queuedWorkoutId: string,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.form
        .class('flex flex-col gap-4')
        .on('submit', mapMsg(Message.ClickedAdjust({ queuedWorkoutId })), {
          preventDefault: true,
        })
        .children(
          h.div.class('flex flex-col gap-3 @xl:flex-row @xl:items-start').children(
            h.div.class('min-w-0 grow').children(
              field(h, {
                label: 'Adjust mid-workout',
                htmlFor: 'player-adjust-input',
                error: model.errorMessage ?? undefined,
                children: input(h, { disabled: model.busyAction !== null })
                  .attr('type', 'text')
                  .attr('name', 'adjustment')
                  .attr('placeholder', 'My calf is sore, no jumping, or low energy 15m')
                  .value(model.constraintText)
                  .on('input', ({ value }) => mapMsg(Message.UpdatedConstraint({ text: value }))),
              }),
            ),
            button(h, {
              label: 'Swap now',
              loadingLabel: 'Updating…',
              loading: model.busyAction === 'adjusting',
              variant: 'secondary',
              disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
              className: '@xl:mt-5',
              type: 'submit',
            }),
          ),
          h.div.class('flex flex-wrap gap-x-2 gap-y-3').children(
            Helpers.QUICK_ADJUSTMENTS.map((preset) =>
              button(h, {
                label: preset.label,
                variant: 'outline',
                size: 'sm',
                disabled: model.busyAction !== null,
                onPress: mapMsg(
                  Message.ClickedAdjust({
                    queuedWorkoutId,
                    prompt: preset.prompt,
                  }),
                ),
              }).key(preset.label),
            ),
          ),
        ),
    ),
  );
}
