import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeMannequinStage } from '@features/workout/native/mannequin-stage';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { field } from '@repo/design-system/ui/native/field';
import { input } from '@repo/design-system/ui/native/input';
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
    return 'Ready to log';
  }
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    return `${step.targetReps} reps`;
  }
  return Helpers.formatDurationSeconds(remainingSec);
}

function renderNativePlayerHeader<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  hasTodayWorkout: boolean,
  stepNum: number,
  totalSteps: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return h.view
    .style({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: m.spacing * 2,
    })
    .children(
      button(h, {
        label: 'Today',
        variant: 'ghost',
        size: 'sm',
        icon: ArrowLeft,
        onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
      }),
      badge(h, { variant: 'secondary', label: `Step ${stepNum} of ${totalSteps}` }),
      button(h, {
        label: model.voiceEnabled ? 'Voice on' : 'Voice off',
        variant: 'ghost',
        size: 'sm',
        icon: model.voiceEnabled ? Volume2 : VolumeX,
        onPress: mapMsg(Message.ToggledVoice({ enabled: !model.voiceEnabled })),
      }),
      hasTodayWorkout &&
        button(h, {
          label: model.adjustDrawerOpen ? 'Hide adjust' : 'Adjust',
          variant: 'secondary',
          size: 'sm',
          icon: SlidersHorizontal,
          onPress: mapMsg(Message.ToggledAdjustDrawer({ open: !model.adjustDrawerOpen })),
        }),
    );
}

function renderNativeAdjustDrawer<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  queuedWorkoutId: string,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return NativeCard.card(h, { size: 'sm' }).children(
    NativeCard.cardContent(h, { size: 'sm' }).children(
      h.view.style({ gap: m.spacing * 2 }).children(
        field(h, {
          label: 'Adjust mid-workout',
          children: input(h, { disabled: model.busyAction !== null })
            .value(model.constraintText)
            .placeholder('My calf is sore or no jumping')
            .on('input', ({ value }) => mapMsg(Message.UpdatedConstraint({ text: value }))),
        }),
        button(h, {
          label: 'Swap now',
          loadingLabel: 'Updating…',
          loading: model.busyAction === 'adjusting',
          variant: 'secondary',
          size: 'sm',
          disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
          onPress: mapMsg(Message.ClickedAdjust({ queuedWorkoutId })),
        }),
      ),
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

  const nextStep = live.steps[live.currentStepIndex + 1] ?? null;
  const remainingSec = Math.max(
    0,
    Math.ceil(currentStep.plannedSeconds - live.stepElapsedMs / 1000),
  );
  const stepNum = Math.min(live.steps.length, live.currentStepIndex + 1);
  const primary = resolveNativePrimary(live, currentStep, derived, model);

  return screen(h).children(
    h.scroll.prop('keyboardShouldPersistTaps', 'handled').children(
      h.view.style({ padding: m.spacing * 4, gap: m.spacing * 4 }).children(
        renderNativePlayerHeader(
          h,
          model,
          todayWorkout !== null,
          stepNum,
          live.steps.length,
          mapMsg,
        ),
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
        model.adjustDrawerOpen &&
          todayWorkout !== null &&
          renderNativeAdjustDrawer(h, model, todayWorkout.id, mapMsg),
        live.status !== 'completed' &&
          nativeMannequinStage(h, {
            step: currentStep,
            paused: live.status === 'paused',
          }),
        NativeCard.card(h).children(
          NativeCard.cardHeader(h).children(
            badge(h, {
              variant: 'outline',
              label: Helpers.formatPhaseLabel(currentStep.blockKind),
            }),
            Typography.h1(h).children(
              live.status === 'completed' ? 'Workout complete' : currentStep.title,
            ),
          ),
          NativeCard.cardContent(h).children(
            h.view
              .style({ gap: m.spacing * 2 })
              .children(
                Typography.h2(h).children(formatNativeCounter(live, currentStep, remainingSec)),
                Typography.muted(h).children(Helpers.formatStepTarget(currentStep)),
                ...(currentStep.cues.length > 0
                  ? currentStep.cues.map((cue, idx) =>
                      Typography.p(h).key(`cue-${idx}`).children(cue),
                    )
                  : [Typography.p(h).children(currentStep.audio.introCue)]),
              ),
          ),
        ),
        button(h, {
          label: primary.label,
          loadingLabel: primary.loadingLabel,
          loading: primary.loading,
          variant: 'primary',
          size: 'lg',
          icon: primary.icon,
          onPress: mapMsg(primary.onPress),
        }),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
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
        Typography.muted(h).children(
          nextStep
            ? `Next up: ${nextStep.title} · ${Helpers.formatStepTarget(nextStep)}`
            : 'Next up: Finish & log',
        ),
      ),
    ),
  );
}
