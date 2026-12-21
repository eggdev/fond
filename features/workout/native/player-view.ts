import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAdjustSheet } from '@features/workout/native/adjust-sheet';
import { nativeMannequinStage } from '@features/workout/native/mannequin-stage';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { progress } from '@repo/design-system/ui/native/progress';
import { screen } from '@repo/design-system/ui/native/screen';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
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

function resolveNativePrimary(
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

function formatNativeCounter(
  live: LiveWorkoutState,
  step: PlaybackStep,
  remainingSec: number,
): string {
  if (live.status === 'completed') {
    return 'Done';
  }
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    return `${step.targetReps} reps`;
  }
  return Helpers.formatDurationSeconds(remainingSec);
}

function renderTopBar<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  hasTodayWorkout: boolean,
  stepNum: number,
  totalSteps: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  return h.view
    .style({ gap: m.spacing * 2 })
    .pipe(NativeMotion.easeOutEnter({ reducedMotion: t.reducedMotion, fromY: -10 }))
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          iconButton(h, {
            variant: 'ghost',
            ariaLabel: 'Today',
            onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
          }).children(icon(h, { icon: ArrowLeft, size: m.spacing * 5, color: t.fg })),
          Typography.muted(h).children(`Step ${stepNum} of ${totalSteps}`),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing }).children(
            iconButton(h, {
              variant: 'ghost',
              ariaLabel: model.voiceEnabled ? 'Voice on' : 'Voice off',
              onPress: mapMsg(Message.ToggledVoice({ enabled: !model.voiceEnabled })),
            }).children(
              icon(h, {
                icon: model.voiceEnabled ? Volume2 : VolumeX,
                size: m.spacing * 5,
                color: model.voiceEnabled ? t.fg : t.fgMuted,
              }),
            ),
            hasTodayWorkout &&
              iconButton(h, {
                variant: 'secondary',
                ariaLabel: 'Adjust',
                onPress: mapMsg(Message.ToggledAdjustDrawer({ open: true })),
              }).children(icon(h, { icon: SlidersHorizontal, size: m.spacing * 4.5, color: t.fg })),
          ),
        ),
      progress(h, {
        value: stepNum,
        max: totalSteps,
        size: 'sm',
        label: `Workout progress: step ${stepNum} of ${totalSteps}`,
      }),
    );
}

function renderPlayerDock<M>(
  h: ThemedH<M>,
  live: LiveWorkoutState,
  nextStep: PlaybackStep | null,
  primary: ReturnType<typeof resolveNativePrimary>,
  derived: DerivedWorkoutView,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { todayWorkout } = derived;

  return h.view
    .style({ gap: m.spacing * 2.5 })
    .pipe(
      NativeMotion.springEnter({
        reducedMotion: t.reducedMotion,
        fromY: 16,
        fromScale: 0.98,
        fromOpacity: 0.7,
        stiffness: 350,
        damping: 28,
      }),
    )
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: m.spacing * 2.5,
        })
        .children(
          iconButton(h, {
            variant: 'secondary',
            size: 'lg',
            ariaLabel: 'Previous',
            disabled: live.currentStepIndex === 0,
            onPress: mapMsg(Message.ClickedPreviousStep()),
          }).children(icon(h, { icon: SkipBack, size: m.spacing * 5, color: t.fg })),
          h.view.style({ flex: 1 }).children(
            button(h, {
              label: primary.label,
              loadingLabel: primary.loadingLabel,
              loading: primary.loading,
              variant: 'primary',
              size: 'lg',
              icon: primary.icon,
              onPress: mapMsg(primary.onPress),
            }),
          ),
          iconButton(h, {
            variant: 'secondary',
            size: 'lg',
            ariaLabel: 'Skip step',
            disabled: live.status === 'completed',
            onPress: mapMsg(Message.ClickedNextStep()),
          }).children(icon(h, { icon: SkipForward, size: m.spacing * 5, color: t.fg })),
        ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          Typography.muted(h)
            .prop('numberOfLines', 1)
            .style({ flex: 1 })
            .children(nextStep ? `Next: ${nextStep.title}` : 'Next: Finish & log'),
          live.status !== 'completed' &&
            todayWorkout !== null &&
            button(h, {
              label: 'Finish early',
              variant: 'ghost',
              size: 'sm',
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
    );
}

export function nativePlayerView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const live = model.liveState;
  const { todayWorkout } = derived;

  if (live === null || live.steps.length === 0) {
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

  const currentStep = live.steps[live.currentStepIndex] ?? live.steps[0];
  if (!currentStep) {
    return screen(h);
  }

  const t = h.reads.theme;
  const isWide = t.isWide === true;
  const nextStep = live.steps[live.currentStepIndex + 1] ?? null;
  const remainingSec = Math.max(
    0,
    Math.ceil(currentStep.plannedSeconds - live.stepElapsedMs / 1000),
  );
  const stepNum = Math.min(live.steps.length, live.currentStepIndex + 1);
  const primary = resolveNativePrimary(live, currentStep, derived, model);
  const leadCue = currentStep.cues[0] ?? currentStep.audio.introCue;

  const mannequin =
    live.status !== 'completed' &&
    h.view
      .pipe(
        NativeMotion.springEnter({
          reducedMotion: t.reducedMotion,
          fromY: 14,
          fromScale: 0.94,
          fromOpacity: 0.85,
          stiffness: 300,
          damping: 27,
          mass: 0.9,
        }),
      )
      .children(
        nativeMannequinStage(h, {
          step: currentStep,
          paused: live.status === 'paused',
          size: isWide ? 'fullscreen' : 'default',
          preloadSteps: Helpers.upcomingPlayerSteps(live.steps, live.currentStepIndex),
        }),
      );

  const stepFocus = h.view
    .key(`step-focus-${currentStep.id}`)
    .style({
      flex: 1,
      justifyContent: 'center',
      gap: m.spacing * 2,
    })
    .pipe(
      NativeMotion.springEnter({
        reducedMotion: t.reducedMotion,
        fromY: 20,
        stiffness: 330,
        damping: 28,
      }),
    )
    .children(
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: m.spacing * 2,
        })
        .children(
          badge(h, {
            variant: 'outline',
            size: 'sm',
            label: Helpers.formatPhaseLabel(currentStep.blockKind),
          }),
          currentStep.targetHrZone !== undefined &&
            currentStep.targetHrBpm !== undefined &&
            badge(h, {
              variant: currentStep.targetHrZone >= 4 ? 'warning-light' : 'info',
              size: 'sm',
              label: `Zone ${currentStep.targetHrZone} · ${currentStep.targetHrBpm[0]}-${currentStep.targetHrBpm[1]} bpm`,
            }),
          Typography.muted(h)
            .prop('numberOfLines', 1)
            .children(Helpers.formatStepTarget(currentStep)),
        ),
      Typography.h2(h)
        .prop('numberOfLines', 2)
        .children(live.status === 'completed' ? 'Workout complete' : currentStep.title),
      Typography.h1(h).children(formatNativeCounter(live, currentStep, remainingSec)),
      Typography.muted(h).prop('numberOfLines', 2).children(leadCue),
    );

  const playerDock = renderPlayerDock(h, live, nextStep, primary, derived, model, mapMsg);

  return screen(h).children(
    h.view
      .style({
        flex: 1,
        paddingHorizontal: isWide ? m.spacing * 7 : m.spacing * 5,
        paddingTop: m.spacing * 2,
        paddingBottom: m.spacing * 4,
        gap: m.spacing * 3,
      })
      .children(
        renderTopBar(h, model, todayWorkout !== null, stepNum, live.steps.length, mapMsg),
        model.errorMessage !== null &&
          NativeAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            description: model.errorMessage,
          }),
        model.statusNotice !== null &&
          NativeAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            description: model.statusNotice,
          }),
        isWide
          ? h.view
              .style({
                flex: 1,
                flexDirection: 'row',
                alignItems: 'stretch',
                gap: m.spacing * 6,
              })
              .children(
                h.view.style({ flex: 1.6, justifyContent: 'center' }).children(mannequin),
                h.view
                  .style({ flex: 1, justifyContent: 'space-between', gap: m.spacing * 4 })
                  .children(stepFocus, playerDock),
              )
          : h.view
              .style({ flex: 1, gap: m.spacing * 3 })
              .children(mannequin, stepFocus, playerDock),
      ),
    model.adjustDrawerOpen &&
      todayWorkout !== null &&
      nativeAdjustSheet(h, {
        model,
        queuedWorkoutId: todayWorkout.id,
        title: 'Adjust mid-workout',
        mapMsg,
      }),
  );
}
