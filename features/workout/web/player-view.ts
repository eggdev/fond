import * as WorkoutModel from '@features/workout/model/workout';
import * as BikeStats from '@features/workout/model/workout-bike-stats';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { artDirectedStageCanvas } from '@features/workout/web/art-stage';
import { audioCoachRegion } from '@features/workout/web/audio-coach';
import * as PelotonDeck from '@features/workout/web/peloton-stats-deck';
import * as PlayerControls from '@features/workout/web/player-controls';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { separator } from '@repo/design-system/ui/web/separator';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { LiveWorkoutState, PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, Check, CheckCircle2, Pause, Play, SkipBack, SkipForward } from 'lucide';

const { Message } = WorkoutModel;

function finishWorkout(workout: QueuedWorkout) {
  return Message.ClickedFinishWorkout({
    queuedWorkoutId: workout.id,
    date: workout.date,
    archetype: workout.archetype,
    title: workout.title,
    durationMinutes: workout.durationMinutes,
    shortened: workout.shortened,
    planJson: workout.planJson,
  });
}

function resolvePlayerPrimary(
  live: LiveWorkoutState,
  step: PlaybackStep,
  workout: QueuedWorkout | undefined,
) {
  if (live.status === 'completed') {
    return workout
      ? { label: 'Finish & log workout', icon: CheckCircle2, onPress: finishWorkout(workout) }
      : {
          label: 'Back to Today',
          icon: ArrowLeft,
          onPress: Message.SwitchedView({ mode: 'today' }),
        };
  }
  if (live.status === 'paused') {
    return { label: 'Resume', icon: Play, onPress: Message.ToggledPause() };
  }
  if (live.status === 'waiting_for_rep' || step.pacing === 'self_paced') {
    return { label: 'Done · Next', icon: Check, onPress: Message.CompletedRepStep() };
  }
  return { label: 'Pause', icon: Pause, onPress: Message.ToggledPause() };
}

function renderPlayerStage<M>(
  h: Html.H<M>,
  live: LiveWorkoutState,
  model: WorkoutModel.WorkoutModelState,
  currentStep: PlaybackStep,
  nextStep: PlaybackStep | null,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const paused = live.status === 'paused' || live.status === 'completed';
  const hasVisual = currentStep.rideTarget !== undefined || Boolean(currentStep.motionId);
  const liveCadenceRpm =
    live.bikeStats?.sensorStatus === 'connected' ? live.bikeStats.cadenceRpm : null;
  return h.div
    .class(
      'flex min-w-0 flex-col border-b border-line bg-surface @4xl:col-span-8 @4xl:border-r @4xl:border-b-0',
    )
    .children(
      hasVisual
        ? artDirectedStageCanvas(h, {
            step: currentStep,
            nextStep,
            preloadSteps: Helpers.upcomingPlayerSteps(live.steps, live.currentStepIndex),
            darkMode: model.studioDark,
            heightClass: 'min-h-56 @xl:min-h-76 @4xl:min-h-112',
            paused,
            slowMo: model.stageSlowMo,
            liveCadenceRpm,
            onToggleSlowMo: mapMsg(Message.ToggledStageSlowMo()),
            rounded: false,
          })
        : h.div
            .class(
              'flex min-h-44 flex-1 flex-col justify-center gap-3 px-6 py-8 @4xl:min-h-112 @4xl:px-12',
            )
            .children(
              h.span
                .class('text-label font-medium text-accent-text')
                .children(currentStep.stepKind === 'rest' ? 'Rest' : 'Form guide'),
              h.div
                .class(
                  'max-w-md text-heading font-semibold tracking-display text-fg @4xl:text-display',
                )
                .children(currentStep.cues[0] ?? currentStep.audio.introCue),
            ),
      hasVisual &&
        live.status !== 'completed' &&
        h.div
          .class(
            'hidden min-h-16 items-center border-t border-line px-6 py-3 text-body text-fg @4xl:flex',
          )
          .children(currentStep.cues[0] ?? currentStep.audio.introCue),
      live.bikeStats !== undefined &&
        BikeStats.shouldShowBikeStatsDeck(currentStep, live.bikeStats, false) &&
        PelotonDeck.webPelotonStatsDeck(h, {
          stats: live.bikeStats,
          step: currentStep,
          steps: live.steps,
          currentStepIndex: live.currentStepIndex,
          mapMsg,
        }),
    );
}

function formatTimerValue(step: PlaybackStep, remainingSec: number): string {
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    return `${step.targetReps} reps`;
  }
  return Helpers.formatDurationSeconds(remainingSec);
}

function renderNextStep<M>(
  h: Html.H<M>,
  nextStep: PlaybackStep | null,
  workout: QueuedWorkout | undefined,
) {
  const end = workout ? 'Finish & log' : 'End of session';
  return h.div
    .class('flex flex-col gap-1.5')
    .children(
      separator(h),
      Typography.small(h).children('Next up'),
      Typography.muted(h).children(
        nextStep ? `${nextStep.title} · ${Helpers.formatStepTarget(nextStep)}` : end,
      ),
    );
}

function renderCompletedBody<M>(
  h: Html.H<M>,
  live: LiveWorkoutState,
  currentStep: PlaybackStep,
  workout: QueuedWorkout | undefined,
) {
  const { bikeStats } = live;
  const showSummary =
    bikeStats !== undefined && BikeStats.shouldShowBikeStatsDeck(currentStep, bikeStats, true);
  return h.div
    .class('flex flex-col gap-3')
    .children(
      Typography.muted(h).children(
        workout
          ? 'Log your workout to update your streak.'
          : 'This session is no longer in your queue.',
      ),
      showSummary && PelotonDeck.webPelotonRideSummary(h, bikeStats),
    );
}

function renderTimingBadges<M>(
  h: Html.H<M>,
  live: LiveWorkoutState,
  currentStep: PlaybackStep,
  remainingSec: number,
  completed: boolean,
) {
  const prepMs = Math.max(0, (currentStep.prepSeconds ?? 0) * 1000);
  const inPrep = prepMs > 0 && live.stepElapsedMs < prepMs && !completed;
  const prepRemaining = Math.max(1, Math.ceil((prepMs - live.stepElapsedMs) / 1000));
  const finishingSoon =
    !inPrep &&
    live.status === 'running' &&
    currentStep.pacing === 'timed' &&
    remainingSec >= 1 &&
    remainingSec <= 3;
  if (!inPrep && !finishingSoon) {
    return false;
  }
  return h.div.class('flex flex-wrap gap-2').children(
    inPrep &&
      badge(h, {
        variant: 'info',
        label: `Get into position · ${prepRemaining}s`,
        className: 'tabular-nums',
      }),
    finishingSoon &&
      badge(h, {
        variant: 'warning-light',
        label: `Finishing in ${remainingSec}s`,
        className: 'tabular-nums',
      }),
  );
}

function renderPlayerDetails<M>(
  h: Html.H<M>,
  live: LiveWorkoutState,
  currentStep: PlaybackStep,
  nextStep: PlaybackStep | null,
  remainingSec: number,
  model: WorkoutModel.WorkoutModelState,
  workout: QueuedWorkout | undefined,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const primary = resolvePlayerPrimary(live, currentStep, workout);
  const completed = live.status === 'completed';
  const hasVisual = currentStep.rideTarget !== undefined || Boolean(currentStep.motionId);
  const timer = formatTimerValue(currentStep, remainingSec);
  const target = Helpers.formatStepTarget(currentStep);
  return h.div
    .class('flex min-w-0 flex-col justify-between gap-5 p-4 @4xl:col-span-4 @4xl:p-6')
    .children(
      h.div.class('flex flex-col gap-2 wrap-anywhere').children(
        h.span.class('text-caption font-medium text-accent-text').children(currentStep.blockTitle),
        Typography.h1(h).children(completed ? 'Workout complete' : currentStep.title),
        completed
          ? renderCompletedBody(h, live, currentStep, workout)
          : h.div.class('flex flex-col gap-3').children(
              renderTimingBadges(h, live, currentStep, remainingSec, completed),
              h.div
                .class(
                  'flex flex-wrap items-end gap-x-3 gap-y-1 pt-1 @4xl:flex-col @4xl:items-start',
                )
                .children(
                  Typography.metric(h, { size: 'hero' }).children(timer),
                  h.span
                    .class('pb-1 text-caption text-fg-muted')
                    .children(currentStep.pacing === 'self_paced' ? 'Target' : 'Time remaining'),
                ),
              target !== timer &&
                Typography.muted(h, { className: 'tabular-nums' }).children(target),
              currentStep.targetHrZone !== undefined &&
                currentStep.targetHrBpm !== undefined &&
                h.div.children(
                  badge(h, {
                    variant: currentStep.targetHrZone >= 4 ? 'warning-light' : 'info',
                    label: `Zone ${currentStep.targetHrZone} · ${currentStep.targetHrBpm[0]}–${currentStep.targetHrBpm[1]} bpm`,
                    className: 'tabular-nums',
                  }),
                ),
              hasVisual &&
                h.div
                  .class('text-label text-fg @4xl:hidden')
                  .children(currentStep.cues[0] ?? currentStep.audio.introCue),
            ),
      ),
      h.div.class('flex flex-col gap-3').children(
        button(h, {
          label: primary.label,
          loadingLabel: 'Logging workout…',
          loading: completed && model.busyAction === 'completing',
          variant: 'primary',
          size: 'lg',
          className: 'w-full',
          disabled: model.busyAction !== null,
          icon: primary.icon,
          onPress: mapMsg(primary.onPress),
        }),
        h.div.class('grid grid-cols-2 gap-x-2 gap-y-3').children(
          button(h, {
            label: 'Previous',
            variant: 'secondary',
            icon: SkipBack,
            size: 'sm',
            disabled: live.currentStepIndex === 0 || model.busyAction !== null,
            onPress: mapMsg(Message.ClickedPreviousStep()),
          }),
          button(h, {
            label: 'Skip step',
            variant: 'secondary',
            icon: SkipForward,
            size: 'sm',
            disabled: completed || model.busyAction !== null,
            onPress: mapMsg(Message.ClickedNextStep()),
          }),
          !completed &&
            workout &&
            button(h, {
              label: 'Finish early',
              variant: 'ghost',
              className: 'col-span-2',
              loading: model.busyAction === 'completing',
              loadingLabel: 'Logging workout…',
              disabled: model.busyAction !== null,
              onPress: mapMsg(finishWorkout(workout)),
            }),
        ),
      ),
      !completed &&
        currentStep.cues.length > 1 &&
        h.div.class('flex flex-col gap-1').children(
          Typography.small(h).children('Coaching cues'),
          currentStep.cues
            .slice(1)
            .map((cue, idx) => Typography.muted(h).key(`cue-${idx}`).children(cue)),
        ),
      !completed && renderNextStep(h, nextStep, workout),
    );
}

export function playerView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const live = model.liveState;
  const currentStep = live && (live.steps[live.currentStepIndex] ?? live.steps[0]);
  if (!live || !currentStep) {
    return h.main
      .attr('data-studio-theme', model.studioDark ? 'nocturne' : 'sunlit')
      .class('workspace-collection @container flex flex-col gap-6 text-fg')
      .children(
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

  const nextStep = live.steps[live.currentStepIndex + 1] ?? null;
  const remainingSec = Math.max(
    0,
    Math.ceil(currentStep.plannedSeconds - live.stepElapsedMs / 1000),
  );
  const workout = derived.snapshot?.queuedWorkouts.find(
    (item) => item.id === model.activeQueuedWorkoutId,
  );
  const canAdjust = workout !== undefined && live.status !== 'completed';
  const stepNum = Math.min(live.steps.length, live.currentStepIndex + 1);
  const showAdjust = model.adjustDrawerOpen && canAdjust;
  return h.main
    .attr('data-studio-theme', model.studioDark ? 'nocturne' : 'sunlit')
    .class('workspace-collection @container flex w-full min-w-0 flex-col gap-4 text-fg')
    .children(
      audioCoachRegion(h, {
        cueKey: derived.latestAudioCue?.key ?? '',
        text: derived.latestAudioCue?.text ?? '',
        enabled: model.voiceEnabled,
      }),
      PlayerControls.renderPlayerHeader(
        h,
        model,
        canAdjust,
        derived.snapshot,
        currentStep,
        stepNum,
        live.steps.length,
        mapMsg,
      ),
      !showAdjust &&
        model.errorMessage !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      model.statusNotice !== null &&
        h.div.attr('role', 'status').class('text-label text-fg-muted').children(model.statusNotice),
      showAdjust && PlayerControls.renderPlayerAdjustDrawer(h, model, workout.id, mapMsg),
      h.div
        .class(
          'overflow-hidden rounded-surface border border-line bg-surface-raised shadow-card @4xl:grid @4xl:grid-cols-12',
        )
        .children(
          renderPlayerStage(h, live, model, currentStep, nextStep, mapMsg),
          renderPlayerDetails(h, live, currentStep, nextStep, remainingSec, model, workout, mapMsg),
        ),
    );
}
