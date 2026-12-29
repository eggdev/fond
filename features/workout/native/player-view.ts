import * as WorkoutModel from '@features/workout/model/workout';
import * as BikeStats from '@features/workout/model/workout-bike-stats';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAdjustSheet } from '@features/workout/native/adjust-sheet';
import * as HrTodayCard from '@features/workout/native/hr-today-card';
import { nativeMannequinStage } from '@features/workout/native/mannequin-stage';
import * as PelotonDeck from '@features/workout/native/peloton-stats-deck';
import * as Controls from '@features/workout/native/studio-controls';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { progress } from '@repo/design-system/ui/native/progress';
import { screen } from '@repo/design-system/ui/native/screen';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { LiveWorkoutState, PlaybackStep } from '@repo/workout/types/workout';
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
const { nativeMetrics: m } = NativeTokens;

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

function primaryAction(
  live: LiveWorkoutState,
  step: PlaybackStep,
  workout: QueuedWorkout | undefined,
) {
  if (live.status === 'completed') {
    return workout
      ? { label: 'Finish & log workout', icon: CheckCircle2, action: finishWorkout(workout) }
      : {
          label: 'Back to Today',
          icon: ArrowLeft,
          action: Message.SwitchedView({ mode: 'today' }),
        };
  }
  if (live.status === 'paused') {
    return { label: 'Resume', icon: Play, action: Message.ToggledPause() };
  }
  if (live.status === 'waiting_for_rep' || step.pacing === 'self_paced') {
    return { label: 'Done · Next', icon: Check, action: Message.CompletedRepStep() };
  }
  return { label: 'Pause', icon: Pause, action: Message.ToggledPause() };
}

function renderTopBar<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  live: LiveWorkoutState,
  canAdjust: boolean,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const step = Math.min(live.steps.length, live.currentStepIndex + 1);
  const stepCount = `Step ${step} of ${live.steps.length}`;
  const busy = model.busyAction !== null;
  return h.view.style({ gap: m.spacing * 2 }).children(
    Studio.row(h).children(
      iconButton(h, {
        variant: 'ghost',
        size: 'xl',
        ariaLabel: 'Today',
        disabled: busy,
        onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
      }).children(icon(h, { icon: ArrowLeft, size: m.textHeading, color: t.fg })),
      Typography.metric(h, { size: 'body' }).children(stepCount),
      live.status !== 'completed' &&
        Studio.choices(h).children(
          iconButton(h, {
            variant: model.voiceEnabled ? 'secondary' : 'ghost',
            size: 'xl',
            ariaLabel: model.voiceEnabled ? 'Voice coach on' : 'Voice coach off',
            onPress: mapMsg(Message.ToggledVoice({ enabled: !model.voiceEnabled })),
          })
            .prop('accessibilityState', { selected: model.voiceEnabled })
            .children(
              icon(h, {
                icon: model.voiceEnabled ? Volume2 : VolumeX,
                size: m.textTitle,
                color: model.voiceEnabled ? t.fg : t.fgMuted,
              }),
            ),
          canAdjust &&
            iconButton(h, {
              variant: 'secondary',
              size: 'xl',
              ariaLabel: 'Adjust',
              disabled: busy,
              onPress: mapMsg(Message.ToggledAdjustDrawer({ open: true })),
            }).children(icon(h, { icon: SlidersHorizontal, size: m.textTitle, color: t.fg })),
        ),
    ),
    progress(h, {
      value: step,
      max: live.steps.length,
      size: 'sm',
      label: `Workout progress. ${stepCount}`,
    }),
  );
}

function renderPlayerDock<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  live: LiveWorkoutState,
  step: PlaybackStep,
  nextStep: PlaybackStep | null,
  workout: QueuedWorkout | undefined,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const complete = live.status === 'completed';
  const primary = primaryAction(live, step, workout);
  const busy = model.busyAction !== null;
  const atStart = live.currentStepIndex === 0;
  const height = t.isWide ? m.spacing * 16 : m.rowHeight;
  return h.view
    .style({
      gap: m.spacing * 2,
      borderTopColor: t.line,
      borderTopWidth: m.hairline,
      paddingTop: m.spacing * 3,
    })
    .children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 }).children(
        (!complete || !atStart) &&
          iconButton(h, {
            variant: 'secondary',
            size: 'xl',
            element: h.view.style({ minWidth: height, minHeight: height }),
            ariaLabel: 'Previous',
            disabled: busy || atStart,
            onPress: mapMsg(Message.ClickedPreviousStep()),
          }).children(
            icon(h, { icon: SkipBack, size: m.textTitle, color: atStart ? t.disabledFg : t.fg }),
          ),
        h.view.style({ flex: 1 }).children(
          button(h, {
            element: h.view.style({ minHeight: height }),
            label: primary.label,
            icon: primary.icon,
            variant: 'primary',
            loading: complete && model.busyAction === 'completing',
            loadingLabel: 'Logging workout…',
            disabled: busy,
            onPress: mapMsg(primary.action),
          }).style({ flexShrink: 1 }),
        ),
        !complete &&
          iconButton(h, {
            variant: 'secondary',
            size: 'xl',
            element: h.view.style({ minWidth: height, minHeight: height }),
            ariaLabel: 'Skip step',
            disabled: busy,
            onPress: mapMsg(Message.ClickedNextStep()),
          }).children(icon(h, { icon: SkipForward, size: m.textTitle, color: t.fg })),
      ),
      !complete &&
        Studio.row(h).children(
          h.view.style({ flex: 1, gap: m.spacing }).children(
            Typography.muted(h).children('Up next'),
            Typography.large(h)
              .prop('numberOfLines', 2)
              .children(nextStep?.title ?? (workout ? 'Finish & log' : 'End of session')),
          ),
          workout &&
            button(h, {
              element: h.view.style({ minHeight: m.controlHeight }),
              label: 'Finish early',
              variant: 'ghost',
              disabled: busy,
              loading: model.busyAction === 'completing',
              loadingLabel: 'Logging…',
              onPress: mapMsg(finishWorkout(workout)),
            }),
        ),
    );
}

function renderStepFocus<M>(
  h: ThemedH<M>,
  live: LiveWorkoutState,
  step: PlaybackStep,
  derived: DerivedWorkoutView,
) {
  const t = h.reads.theme;
  const remaining = Math.max(0, Math.ceil(step.plannedSeconds - live.stepElapsedMs / 1000));
  const prepMs = Math.max(0, (step.prepSeconds ?? 0) * 1000);
  const inPrep = prepMs > 0 && live.stepElapsedMs < prepMs && live.status !== 'completed';
  const prepRemaining = Math.max(1, Math.ceil((prepMs - live.stepElapsedMs) / 1000));
  const finishingSoon =
    !inPrep &&
    live.status === 'running' &&
    step.pacing === 'timed' &&
    remaining >= 1 &&
    remaining <= 3;
  const reps = step.pacing === 'self_paced' ? step.targetReps : undefined;
  const metric =
    reps === undefined
      ? Helpers.formatDurationSeconds(remaining)
      : `${reps} ${reps === 1 ? 'rep' : 'reps'}`;
  const cue = step.cues[0] ?? step.audio.introCue;
  const coaching = derived.latestAudioCue?.text;
  return h.view
    .key(step.id)
    .style({ gap: m.spacing * (t.isWide ? 4 : 2) })
    .pipe(NativeMotion.easeOutEnter({ reducedMotion: t.reducedMotion, fromY: m.spacing * 2 }))
    .children(
      Studio.choices(h).children(
        live.status === 'paused' && badge(h, { variant: 'warning-light', label: 'Paused' }),
        inPrep && badge(h, { variant: 'info', label: `Get into position · ${prepRemaining}s` }),
        finishingSoon &&
          badge(h, { variant: 'warning-light', label: `Finishing in ${remaining}s` }),
        badge(h, { variant: 'outline', label: Helpers.formatPhaseLabel(step.blockKind) }),
        HrTodayCard.nativeStepHrBadge(h, step),
      ),
      (t.isWide ? Typography.h1(h) : Typography.h3(h)).children(step.title),
      Controls.heroMetric(h, metric),
      Typography.metric(h, { size: 'body' }).children(Helpers.formatStepTarget(step)),
      Typography.lead(h).children(cue),
      coaching !== undefined &&
        coaching !== cue &&
        Typography.large(h).prop('accessibilityLiveRegion', 'polite').children(coaching),
    );
}

function renderCompletePanel<M>(
  h: ThemedH<M>,
  step: PlaybackStep,
  live: LiveWorkoutState,
  workout: QueuedWorkout | undefined,
) {
  const t = h.reads.theme;
  const { bikeStats } = live;
  const showRideSummary =
    bikeStats !== undefined && BikeStats.shouldShowBikeStatsDeck(step, bikeStats, true);
  return Studio.panel(h).children(
    icon(h, { icon: CheckCircle2, size: m.rowHeight, color: t.successFg }),
    Typography.h1(h).children('Workout complete'),
    Typography.lead(h).children(
      workout
        ? 'Log your workout to update your streak.'
        : 'This session is no longer in your queue.',
    ),
    showRideSummary && PelotonDeck.nativePelotonRideSummary(h, bikeStats),
  );
}

function renderPlayerBody<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  live: LiveWorkoutState,
  step: PlaybackStep,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const complete = live.status === 'completed';
  const workout = Controls.activeWorkout(derived, model);
  const next = live.steps[live.currentStepIndex + 1] ?? null;
  const showStage = (step.rideTarget !== undefined || Boolean(step.motionId)) && !complete;
  const split = t.isWide === true && showStage;
  const { bikeStats } = live;
  const liveCadenceRpm = bikeStats?.sensorStatus === 'connected' ? bikeStats.cadenceRpm : null;
  const stage =
    showStage &&
    nativeMannequinStage(h, {
      step,
      nextStep: next,
      paused: live.status === 'paused',
      size: split ? 'fullscreen' : 'default',
      slowMo: model.stageSlowMo,
      liveCadenceRpm,
      onToggleSlowMo: mapMsg(Message.ToggledStageSlowMo()),
      preloadSteps: Helpers.upcomingPlayerSteps(live.steps, live.currentStepIndex),
    });
  const bikeDeck =
    bikeStats !== undefined &&
    BikeStats.shouldShowBikeStatsDeck(step, bikeStats, false) &&
    PelotonDeck.nativePelotonStatsDeck(h, {
      stats: bikeStats,
      step,
      steps: live.steps,
      currentStepIndex: live.currentStepIndex,
      mapMsg,
    });
  const focus = complete
    ? renderCompletePanel(h, step, live, workout)
    : renderStepFocus(h, live, step, derived);

  return h.view
    .style({ flex: 1, flexDirection: split ? 'row' : 'column', gap: m.spacing * 5 })
    .children(
      split &&
        h.view
          .style({ flex: 2, gap: m.spacing * 3 })
          .children(h.view.style({ flex: 1 }).children(stage), bikeDeck),
      h.view
        .style({
          flex: 1,
          ...(split ? { minWidth: m.spacing * 83 } : {}),
          gap: m.spacing * 3,
        })
        .children(
          h.scroll
            .style({ flex: 1 })
            .children(
              h.view
                .style({ gap: m.spacing * 3, paddingBottom: m.spacing * 2 })
                .children(
                  Controls.notice(h, model, mapMsg),
                  !split && stage,
                  !split && bikeDeck,
                  focus,
                ),
            ),
          renderPlayerDock(h, model, live, step, next, workout, mapMsg),
        ),
    );
}

export function nativePlayerView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const live = model.liveState;
  const step = live?.steps[live.currentStepIndex];
  if (!live || !step) {
    return screen(h).children(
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
  const t = h.reads.theme;
  const workout = Controls.activeWorkout(derived, model);
  const canAdjust = workout !== undefined && live.status !== 'completed';
  return screen(h).children(
    h.view
      .style({
        flex: 1,
        paddingHorizontal: m.spacing * (t.isWide ? 6 : 4),
        paddingTop: m.spacing * 2,
        paddingBottom: m.spacing * 3,
        gap: m.spacing * 3,
      })
      .children(
        renderTopBar(h, model, live, canAdjust, mapMsg),
        renderPlayerBody(h, model, live, step, derived, mapMsg),
      ),
    model.adjustDrawerOpen &&
      canAdjust &&
      nativeAdjustSheet(h, {
        model,
        queuedWorkoutId: workout.id,
        title: 'Adjust mid-workout',
        includeShortPass: !workout.shortened,
        mapMsg,
      }),
  );
}
