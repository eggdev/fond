import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAdjustSheet } from '@features/workout/native/adjust-sheet';
import { nativeMannequinStage } from '@features/workout/native/mannequin-stage';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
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

function renderHeroCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout } = derived;
  const primary = resolvePrimaryAction(derived, model);
  const primaryButton = button(h, {
    label: primary.label,
    loadingLabel: primary.loadingLabel,
    loading: primary.loading,
    variant: 'primary',
    size: 'lg',
    icon: primary.icon,
    onPress: mapMsg(primary.onPress),
  });
  if (!todayWorkout) {
    return emptyState(h, {
      title: 'No workout queued for today',
      description: 'Generate a cohesive session built around your household gear.',
      action: primaryButton,
    });
  }

  const constraints = Helpers.parseConstraintsList(todayWorkout.constraintsJson);
  const blocks = Helpers.groupStepsByBlock(derived.exerciseSteps);
  const phaseSummary = `${Helpers.formatArchetypeLabel(todayWorkout.archetype)} · ${todayWorkout.durationMinutes} min · ${blocks.length} ${blocks.length === 1 ? 'phase' : 'phases'}`;

  return NativeCard.card(h).children(
    NativeCard.cardHeader(h).children(
      Typography.muted(h).children(phaseSummary),
      NativeCard.cardTitle(h).children(todayWorkout.title),
      constraints.length > 0 &&
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: m.spacing * 1.5,
            paddingTop: m.spacing,
          })
          .children(
            constraints.map((note, idx) =>
              badge(h, { variant: 'info', size: 'sm', label: note }).key(`c-${idx}`),
            ),
          ),
    ),
    NativeCard.cardContent(h).children(
      h.view.style({ gap: m.spacing * 2.5 }).children(
        primaryButton,
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: m.spacing * 2,
          })
          .children(
            button(h, {
              label: 'Adjust workout',
              variant: 'secondary',
              size: 'sm',
              icon: SlidersHorizontal,
              disabled: model.busyAction !== null,
              onPress: mapMsg(Message.ToggledAdjustDrawer({ open: true })),
            }),
            button(h, {
              label: 'New plan',
              variant: 'ghost',
              size: 'sm',
              icon: RefreshCw,
              disabled: model.busyAction !== null,
              onPress: mapMsg(Message.ClickedGenerate({})),
            }),
          ),
      ),
    ),
  );
}

function renderPhaseSections<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (!derived.todayWorkout) {
    return null;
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

  const groups = Helpers.groupStepsByBlock(derived.filteredSteps);

  return h.view.style({ gap: m.spacing * 5 }).children(
    Boolean(model.query) &&
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: m.spacing * 5,
        })
        .children(
          Typography.muted(h).children(
            `${derived.filteredSteps.length} matching "${model.query.trim()}"`,
          ),
          button(h, {
            label: 'Clear filter',
            variant: 'ghost',
            size: 'sm',
            onPress: mapMsg(Message.UpdatedQuery({ query: '' })),
          }),
        ),
    ...groups.map((group) =>
      h.view
        .key(group.blockId)
        .style({ gap: m.spacing })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: m.spacing * 5,
              paddingBottom: m.spacing,
            })
            .children(
              Typography.small(h).children(group.blockTitle),
              Typography.muted(h).children(
                `${group.steps.length} ${group.steps.length === 1 ? 'move' : 'moves'}`,
              ),
            ),
          ...group.steps.map((step) =>
            Workspace.row(h, {
              title: step.title,
              meta: Typography.muted(h)
                .prop('numberOfLines', 1)
                .children(Helpers.formatStepTarget(step)),
              updated:
                step.pacing === 'self_paced' ? 'Reps' : `${Math.round(step.plannedSeconds)}s`,
              onOpen: mapMsg(Message.OpenedStep({ id: step.id })),
            }).key(step.id),
          ),
        ),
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
  const remoteLive = snapshot?.livePlayback ?? null;
  const streakLabel =
    streak.tokens > 0
      ? `${streak.tokens} short ready`
      : `${streak.towardNext}/${streak.perToken} streak`;

  const content = h.scroll
    .prop('keyboardShouldPersistTaps', 'handled')
    .style({ flex: 1 })
    .children(
      h.view.style({ paddingBottom: m.spacing * 6, gap: m.spacing * 5 }).children(
        h.view
          .style({
            paddingHorizontal: m.spacing * 5,
            paddingTop: m.spacing * 4,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: m.spacing * 2,
          })
          .children(
            Typography.h1(h).children('Today'),
            badge(h, {
              variant: streak.tokens > 0 ? 'success-light' : 'outline',
              label: streakLabel,
            }),
          ),
        h.view.style({ paddingHorizontal: m.spacing * 5, gap: m.spacing * 3 }).children(
          derived.remoteLiveAvailable &&
            remoteLive !== null &&
            h.view
              .style({
                backgroundColor: h.reads.theme.surface,
                borderRadius: m.radiusSurface,
                borderWidth: m.hairline,
                borderColor: h.reads.theme.line,
                paddingHorizontal: m.spacing * 4,
                paddingVertical: m.spacing * 3,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: m.spacing * 3,
              })
              .children(
                h.view
                  .style({ flex: 1, gap: m.spacing / 2 })
                  .children(
                    Typography.h4(h).children('Live session'),
                    Typography.muted(h).children('Active on another device'),
                  ),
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
          renderHeroCard(h, model, derived, mapMsg),
        ),
        renderPhaseSections(h, model, derived, mapMsg),
      ),
    );

  return screen(h).children(
    Workspace.workspace(h, {
      name: 'Fond',
      destinations: [
        {
          label: 'Today',
          icon: Dumbbell,
          active: true,
          onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
        },
        {
          label: 'Gear & streak',
          icon: SlidersHorizontal,
          active: false,
          onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
        },
      ],
      ...(exerciseSteps.length > 0
        ? {
            search: {
              open: model.searchOpen,
              query: model.query,
              label: 'Filter exercises',
              onOpen: mapMsg(Message.ToggledSearch({ open: true })),
              onClose: mapMsg(Message.ToggledSearch({ open: false })),
              onUpdate: (query: string) => mapMsg(Message.UpdatedQuery({ query })),
            },
          }
        : {}),
      content,
    }),
    model.adjustDrawerOpen &&
      todayWorkout !== null &&
      nativeAdjustSheet(h, {
        model,
        queuedWorkoutId: todayWorkout.id,
        title: "Adjust today's workout",
        mapMsg,
      }),
    selectedStep !== null &&
      Workspace.detail(h, {
        title: selectedStep.title,
        onClose: mapMsg(Message.ClosedStep()),
        children: h.view.style({ gap: m.spacing * 4 }).children(
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
            badge(h, {
              variant: 'secondary',
              label: Helpers.formatPhaseLabel(selectedStep.blockKind),
            }),
            badge(h, { variant: 'outline', label: Helpers.formatStepTarget(selectedStep) }),
          ),
          nativeMannequinStage(h, { step: selectedStep, paused: false }),
          h.view
            .style({ gap: m.spacing * 2 })
            .children(
              Typography.h4(h).children('Form cues'),
              ...(selectedStep.cues.length > 0
                ? selectedStep.cues.map((cue, idx) =>
                    Typography.p(h).key(`cue-${idx}`).children(cue),
                  )
                : [Typography.muted(h).children(selectedStep.audio.introCue)]),
            ),
        ),
      }),
  );
}
