import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { audioCoachRegion } from '@features/workout/web/audio-coach';
import { mannequinStage } from '@features/workout/web/mannequin-stage';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { progress } from '@repo/design-system/ui/web/progress';
import { separator } from '@repo/design-system/ui/web/separator';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { LiveWorkoutState, PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide';

const { Message } = WorkoutModel;

function resolvePlayerPrimary(
  live: LiveWorkoutState,
  step: PlaybackStep,
  derived: DerivedWorkoutView,
  model: WorkoutModel.WorkoutModelState,
) {
  const { todayWorkout } = derived;
  if (live.status === 'completed' && todayWorkout !== null) {
    return {
      label: 'Finish & log workout',
      loadingLabel: 'Logging workout…',
      loading: model.busyAction === 'completing',
      icon: CheckCircle2,
      onPress: Message.ClickedFinishWorkout({
        queuedWorkoutId: todayWorkout.id,
        date: todayWorkout.date,
        archetype: todayWorkout.archetype,
        title: todayWorkout.title,
        durationMinutes: todayWorkout.durationMinutes,
        shortened: todayWorkout.shortened,
        planJson: todayWorkout.planJson,
      }),
    };
  }
  if (live.status === 'waiting_for_rep' || step.pacing === 'self_paced') {
    return {
      label: 'Done · Next',
      loadingLabel: 'Advancing…',
      loading: false,
      icon: Check,
      onPress: Message.CompletedRepStep(),
    };
  }
  if (live.status === 'paused') {
    return {
      label: 'Resume',
      loadingLabel: 'Resuming…',
      loading: false,
      icon: Play,
      onPress: Message.ToggledPause(),
    };
  }
  return {
    label: 'Pause',
    loadingLabel: 'Pausing…',
    loading: false,
    icon: Pause,
    onPress: Message.ToggledPause(),
  };
}

function renderPlayerHeader<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  currentStep: PlaybackStep,
  stepNum: number,
  totalSteps: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout, snapshot } = derived;
  return h.header.class('flex flex-wrap items-center justify-between gap-2').children(
    button(h, {
      label: 'Today',
      variant: 'ghost',
      size: 'sm',
      icon: ArrowLeft,
      onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
    }),
    h.div.class('flex flex-wrap items-center gap-2').children(
      badge(h, {
        variant: 'secondary',
        label: `Step ${stepNum} of ${totalSteps}`,
        className: 'tabular-nums',
      }),
      badge(h, { variant: 'outline', label: Helpers.formatPhaseLabel(currentStep.blockKind) }),
      snapshot !== null &&
        badge(h, {
          variant: snapshot.pendingCount > 0 ? 'warning-light' : 'success-light',
          label: snapshot.pendingCount > 0 ? 'Saving on this device' : 'Synced live',
        }),
    ),
    h.div.class('flex items-center gap-2').children(
      button(h, {
        label: model.voiceEnabled ? 'Voice on' : 'Voice off',
        variant: 'ghost',
        size: 'sm',
        icon: model.voiceEnabled ? Volume2 : VolumeX,
        onPress: mapMsg(Message.ToggledVoice({ enabled: !model.voiceEnabled })),
      }),
      todayWorkout !== null &&
        button(h, {
          label: model.adjustDrawerOpen ? 'Hide adjust' : 'Adjust',
          variant: 'secondary',
          size: 'sm',
          icon: SlidersHorizontal,
          onPress: mapMsg(Message.ToggledAdjustDrawer({ open: !model.adjustDrawerOpen })),
        }),
    ),
  );
}

function renderPlayerAdjustDrawer<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  queuedWorkoutId: string,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.form
        .class('flex flex-col gap-3')
        .on('submit', mapMsg(Message.ClickedAdjust({ queuedWorkoutId })), {
          preventDefault: true,
        })
        .children(
          h.div.class('flex flex-col gap-2 @xl:flex-row @xl:items-end').children(
            h.div.class('min-w-0 grow').children(
              field(h, {
                label: 'Adjust mid-workout',
                htmlFor: 'player-adjust-input',
                children: input(h, { disabled: model.busyAction !== null })
                  .attr('type', 'text')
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
              onPress: mapMsg(Message.ClickedAdjust({ queuedWorkoutId })),
            }),
          ),
          h.div.class('flex flex-wrap gap-2').children(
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

function renderPlayerStage<M>(
  h: Html.H<M>,
  currentStep: PlaybackStep,
  paused: boolean,
  preloadSteps: ReadonlyArray<PlaybackStep>,
) {
  const hasHrTarget =
    currentStep.targetHrZone !== undefined && currentStep.targetHrBpm !== undefined;
  return h.div.class('flex flex-col gap-3').children(
    mannequinStage(h, { step: currentStep, paused, preloadSteps }),
    (hasHrTarget || currentStep.rideTarget !== undefined) &&
      h.div.class('flex flex-wrap gap-2').children(
        hasHrTarget &&
          badge(h, {
            variant: currentStep.targetHrZone >= 4 ? 'warning-light' : 'info',
            label: `Zone ${currentStep.targetHrZone} · ${currentStep.targetHrBpm[0]}-${currentStep.targetHrBpm[1]} bpm`,
            className: 'tabular-nums',
          }),
        currentStep.rideTarget !== undefined &&
          badge(h, {
            variant: 'primary',
            label: `Cadence ${currentStep.rideTarget.cadenceRpm[0]}–${currentStep.rideTarget.cadenceRpm[1]} RPM`,
            className: 'tabular-nums',
          }),
        currentStep.rideTarget !== undefined &&
          badge(h, {
            variant: 'secondary',
            label: `Resistance ${currentStep.rideTarget.resistance[0]}–${currentStep.rideTarget.resistance[1]}`,
            className: 'tabular-nums',
          }),
        currentStep.rideTarget !== undefined &&
          badge(h, { variant: 'outline', label: currentStep.rideTarget.position }),
      ),
  );
}

function formatTimerValue(step: PlaybackStep, remainingSec: number): string {
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    return `${step.targetReps} reps`;
  }
  return Helpers.formatDurationSeconds(remainingSec);
}

function renderPlayerDetails<M>(
  h: Html.H<M>,
  live: LiveWorkoutState,
  currentStep: PlaybackStep,
  nextStep: PlaybackStep | null,
  remainingSec: number,
  primary: ReturnType<typeof resolvePlayerPrimary>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout } = derived;
  return h.div.class('flex flex-col gap-5').children(
    h.div
      .class('flex flex-col gap-2')
      .children(
        Typography.small(h).children(currentStep.blockTitle),
        Typography.h1(h).children(
          live.status === 'completed' ? 'Workout complete' : currentStep.title,
        ),
        Typography.muted(h).children(
          live.status === 'completed'
            ? 'Save this session to update your training streak and progress toward an earned short session.'
            : Helpers.formatStepTarget(currentStep),
        ),
      ),
    live.status !== 'completed' &&
      WebCard.card(h, { flat: true, className: 'w-full' }).children(
        WebCard.cardContent(h).children(
          h.div
            .class('flex flex-col gap-2 pt-5')
            .children(
              Typography.small(h).children(
                currentStep.pacing === 'self_paced' ? 'Target' : 'Time remaining',
              ),
              h.div
                .class('font-mono text-heading font-semibold text-fg tabular-nums')
                .children(formatTimerValue(currentStep, remainingSec)),
              Typography.muted(h).children(currentStep.cues[0] ?? currentStep.audio.introCue),
            ),
        ),
      ),
    h.div.class('flex flex-col gap-3').children(
      button(h, {
        label: primary.label,
        loadingLabel: primary.loadingLabel,
        loading: primary.loading,
        variant: 'primary',
        size: 'lg',
        className: 'w-full',
        icon: primary.icon,
        onPress: mapMsg(primary.onPress),
      }),
      h.div.class('flex flex-wrap items-center gap-2').children(
        button(h, {
          label: 'Previous',
          variant: 'secondary',
          icon: SkipBack,
          disabled: live.currentStepIndex === 0,
          onPress: mapMsg(Message.ClickedPreviousStep()),
        }),
        button(h, {
          label: 'Skip step',
          variant: 'secondary',
          icon: SkipForward,
          disabled: live.status === 'completed',
          onPress: mapMsg(Message.ClickedNextStep()),
        }),
        live.status !== 'completed' &&
          todayWorkout !== null &&
          button(h, {
            label: 'Finish early',
            variant: 'ghost',
            disabled: model.busyAction === 'completing',
            onPress: mapMsg(
              Message.ClickedFinishWorkout({
                queuedWorkoutId: todayWorkout.id,
                date: todayWorkout.date,
                archetype: todayWorkout.archetype,
                title: todayWorkout.title,
                durationMinutes: todayWorkout.durationMinutes,
                shortened: todayWorkout.shortened,
                planJson: todayWorkout.planJson,
              }),
            ),
          }),
      ),
    ),
    currentStep.cues.length > 1 &&
      h.div.class('flex flex-col gap-1').children(
        Typography.small(h).children('Coaching cues'),
        currentStep.cues.map((cue, idx) => Typography.muted(h).key(`cue-${idx}`).children(cue)),
      ),
    separator(h),
    h.div
      .class('flex items-center justify-between gap-2')
      .children(
        Typography.small(h).children('Next up'),
        Typography.muted(h).children(
          nextStep ? `${nextStep.title} · ${Helpers.formatStepTarget(nextStep)}` : 'Finish & log',
        ),
      ),
  );
}

export function playerView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const live = model.liveState;
  const { todayWorkout } = derived;

  if (live === null || live.steps.length === 0) {
    return h.main.class('@container flex flex-col gap-6 p-6').children(
      emptyState(h, {
        title: 'No active session',
        description: 'Return to Today to start your queued workout.',
        action: button(h, {
          label: 'Back to Today',
          variant: 'secondary',
          onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
        }),
      }),
    );
  }

  const currentStep = live.steps[live.currentStepIndex] ?? live.steps[0];
  if (!currentStep) {
    return h.main.class('p-6');
  }

  const nextStep = live.steps[live.currentStepIndex + 1] ?? null;
  const remainingSec = Math.max(
    0,
    Math.ceil(currentStep.plannedSeconds - live.stepElapsedMs / 1000),
  );
  const primary = resolvePlayerPrimary(live, currentStep, derived, model);
  const stepNum = Math.min(live.steps.length, live.currentStepIndex + 1);
  const paused = live.status === 'paused' || live.status === 'completed';

  return h.main
    .class(
      '@container mx-auto flex w-full flex-col gap-5 px-4 pt-4 pb-28 @xl:px-6 @xl:pt-6 @4xl:pb-6',
    )
    .children(
      audioCoachRegion(h, {
        cueKey: derived.latestAudioCue?.key ?? '',
        text: derived.latestAudioCue?.text ?? '',
        enabled: model.voiceEnabled,
      }),
      renderPlayerHeader(h, model, derived, currentStep, stepNum, live.steps.length, mapMsg),
      progress(h, {
        value: stepNum,
        max: live.steps.length,
        size: 'sm',
        label: 'Workout progress',
      }),
      model.errorMessage !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      model.statusNotice !== null &&
        WebAlert.alert(h, {
          tone: 'accent',
          size: 'sm',
          description: model.statusNotice,
        }),
      model.adjustDrawerOpen &&
        todayWorkout !== null &&
        renderPlayerAdjustDrawer(h, model, todayWorkout.id, mapMsg),
      h.div
        .class('grid grid-cols-1 gap-6 @4xl:grid-cols-12 @4xl:items-start')
        .children(
          h.div
            .class('@4xl:col-span-7')
            .children(
              renderPlayerStage(
                h,
                currentStep,
                paused,
                Helpers.upcomingPlayerSteps(live.steps, live.currentStepIndex),
              ),
            ),
          h.div
            .class('@4xl:col-span-5')
            .children(
              renderPlayerDetails(
                h,
                live,
                currentStep,
                nextStep,
                remainingSec,
                primary,
                model,
                derived,
                mapMsg,
              ),
            ),
        ),
    );
}
