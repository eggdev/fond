import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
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
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Dumbbell, Flame, Play, RefreshCw, SlidersHorizontal, Sparkles } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function resolvePrimaryAction(derived: DerivedWorkoutView, model: WorkoutModel.WorkoutModelState) {
  const { todayWorkout, steps } = derived;
  if (!todayWorkout) {
    return {
      label: 'Generate workout',
      loadingLabel: 'Building workout…',
      loading: model.busyAction === 'generating',
      icon: Sparkles,
      onPress: Message.ClickedGenerate({}),
    };
  }
  if (todayWorkout.status === 'completed') {
    return {
      label: 'Queue next session',
      loadingLabel: 'Building workout…',
      loading: model.busyAction === 'generating',
      icon: RefreshCw,
      onPress: Message.ClickedGenerate({}),
    };
  }
  const hasActive =
    model.liveState !== null &&
    model.activeQueuedWorkoutId === todayWorkout.id &&
    model.liveState.status !== 'completed';
  return {
    label: hasActive ? 'Resume workout' : 'Start workout',
    loadingLabel: 'Starting…',
    loading: false,
    icon: Play,
    onPress: Message.StartedWorkout({
      queuedWorkoutId: todayWorkout.id,
      steps: [...steps],
    }),
  };
}

function renderNativeTodayList<M>(
  h: ThemedH<M>,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (!derived.todayWorkout) {
    return emptyState(h, {
      title: 'No workout queued for today',
      description: 'Generate a cohesive session built around your household gear.',
    });
  }
  if (derived.filteredSteps.length === 0) {
    return emptyState(h, {
      title: 'No matching exercises',
      description: 'Clear the filter to see the full workout outline.',
      action: button(h, {
        label: 'Clear filter',
        variant: 'secondary',
        size: 'sm',
        onPress: mapMsg(Message.UpdatedQuery({ query: '' })),
      }),
    });
  }
  return h.scroll.prop('keyboardShouldPersistTaps', 'handled').children(
    derived.filteredSteps.map((step) =>
      Workspace.row(h, {
        title: step.title,
        icon: Dumbbell,
        meta: Typography.muted(h)
          .prop('numberOfLines', 1)
          .children(
            `${Helpers.formatPhaseLabel(step.blockKind)} · ${Helpers.formatStepTarget(step)}`,
          ),
        updated: step.pacing === 'self_paced' ? 'Reps' : `${Math.round(step.plannedSeconds)}s`,
        onOpen: mapMsg(Message.OpenedStep({ id: step.id })),
      }).key(step.id),
    ),
  );
}

export function nativeTodayView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout, exerciseSteps, selectedStep, streak, snapshot } = derived;
  const primary = resolvePrimaryAction(derived, model);
  const remoteLive = snapshot?.livePlayback ?? null;

  return screen(h).children(
    Workspace.collection(h, {
      title: 'Today',
      count: exerciseSteps.length > 0 ? exerciseSteps.length : undefined,
      action: button(h, {
        label: primary.label,
        loadingLabel: primary.loadingLabel,
        loading: primary.loading,
        variant: 'primary',
        icon: primary.icon,
        onPress: mapMsg(primary.onPress),
      }),
      filters: h.view.style({ gap: m.spacing * 3 }).children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: m.spacing * 2,
          })
          .children(
            badge(h, {
              variant: streak.tokens > 0 ? 'success-light' : 'outline',
              label: `${streak.tokens}/${streak.maxTokens} short sessions`,
            }),
            badge(h, {
              variant: 'outline',
              label: `${streak.towardNext}/${streak.perToken} toward next`,
            }),
            button(h, {
              label: 'Gear & streak',
              variant: 'secondary',
              size: 'sm',
              icon: SlidersHorizontal,
              onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
            }),
            derived.remoteLiveAvailable &&
              remoteLive !== null &&
              button(h, {
                label: 'Join live session',
                variant: 'secondary',
                size: 'sm',
                icon: Flame,
                onPress: mapMsg(
                  Message.SyncedFromRemote({
                    queuedWorkoutId: remoteLive.queuedWorkoutId,
                    stateJson: remoteLive.stateJson,
                    updatedAt: remoteLive.updatedAt,
                  }),
                ),
              }),
          ),
        todayWorkout !== null &&
          NativeCard.card(h, { size: 'sm' }).children(
            NativeCard.cardContent(h, { size: 'sm' }).children(
              h.view
                .style({ gap: m.spacing })
                .children(
                  Typography.h3(h).children(todayWorkout.title),
                  Typography.small(h).children(
                    `${Helpers.formatArchetypeLabel(todayWorkout.archetype)} · ${todayWorkout.durationMinutes} min`,
                  ),
                  Typography.muted(h).children(`Gear: ${derived.gearSummary}`),
                ),
            ),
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
        todayWorkout !== null &&
          h.view.style({ gap: m.spacing * 2 }).children(
            field(h, {
              label: "Adjust today's workout",
              children: input(h, { disabled: model.busyAction !== null })
                .value(model.constraintText)
                .placeholder('My calf is sore, no jumping, or only dumbbells')
                .on('input', ({ value }) => mapMsg(Message.UpdatedConstraint({ text: value }))),
            }),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
              button(h, {
                label: 'Apply adjustment',
                loadingLabel: 'Adjusting…',
                loading: model.busyAction === 'adjusting',
                variant: 'secondary',
                size: 'sm',
                disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
                onPress: mapMsg(Message.ClickedAdjust({ queuedWorkoutId: todayWorkout.id })),
              }),
              ...Helpers.QUICK_ADJUSTMENTS.map((preset) =>
                button(h, {
                  label: preset.label,
                  variant: 'outline',
                  size: 'sm',
                  disabled: model.busyAction !== null,
                  onPress: mapMsg(
                    Message.ClickedAdjust({
                      queuedWorkoutId: todayWorkout.id,
                      prompt: preset.prompt,
                    }),
                  ),
                }).key(preset.label),
              ),
            ),
          ),
        exerciseSteps.length > 0 &&
          h.view
            .style({ flexDirection: 'row', alignItems: 'flex-end', gap: m.spacing * 2 })
            .children(
              h.view.style({ flex: 1 }).children(
                field(h, {
                  label: 'Filter exercises',
                  children: input(h)
                    .value(model.query)
                    .placeholder('Filter by movement or block')
                    .prop('autoCorrect', false)
                    .prop('returnKeyType', 'search')
                    .on('input', ({ value }) => mapMsg(Message.UpdatedQuery({ query: value }))),
                }),
              ),
              Boolean(model.query) &&
                button(h, {
                  label: 'Clear filter',
                  variant: 'ghost',
                  onPress: mapMsg(Message.UpdatedQuery({ query: '' })),
                }),
            ),
      ),
      children: renderNativeTodayList(h, derived, mapMsg),
    }),
    selectedStep !== null &&
      Workspace.detail(h, {
        title: selectedStep.title,
        onClose: mapMsg(Message.ClosedStep()),
        children: h.view.style({ gap: m.spacing * 3 }).children(
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
            badge(h, {
              variant: 'secondary',
              label: Helpers.formatPhaseLabel(selectedStep.blockKind),
            }),
            badge(h, { variant: 'outline', label: Helpers.formatStepTarget(selectedStep) }),
          ),
          Typography.h3(h).children('Form cues'),
          ...(selectedStep.cues.length > 0
            ? selectedStep.cues.map((cue, idx) => Typography.p(h).key(`cue-${idx}`).children(cue))
            : [Typography.muted(h).children(selectedStep.audio.introCue)]),
        ),
      }),
  );
}
