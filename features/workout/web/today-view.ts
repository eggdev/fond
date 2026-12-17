import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { mannequinStage } from '@features/workout/web/mannequin-stage';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide';

const { Message } = WorkoutModel;

type SectionGroup = {
  readonly id: string;
  readonly label: string;
  readonly steps: ReadonlyArray<PlaybackStep>;
};

function groupStepsByPhase(steps: ReadonlyArray<PlaybackStep>): ReadonlyArray<SectionGroup> {
  const groups: SectionGroup[] = [];
  for (const step of steps) {
    const label = `${Helpers.formatPhaseLabel(step.blockKind)} · ${step.blockTitle}`;
    const last = groups.at(-1);
    if (last && last.id === step.blockId) {
      groups[groups.length - 1] = { ...last, steps: [...last.steps, step] };
    } else {
      groups.push({ id: step.blockId, label, steps: [step] });
    }
  }
  return groups;
}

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

function stepDetailContent<M>(h: Html.H<M>, step: PlaybackStep) {
  return h.div
    .class('flex flex-col gap-5')
    .children(
      mannequinStage(h, { step, paused: false, compact: true }),
      h.div
        .class('flex flex-wrap items-center gap-2')
        .children(
          badge(h, { variant: 'secondary', label: Helpers.formatPhaseLabel(step.blockKind) }),
          badge(h, { variant: 'outline', label: Helpers.formatStepTarget(step) }),
          step.pacing === 'self_paced' && badge(h, { variant: 'info', label: 'Self-paced reps' }),
        ),
      h.div
        .class('flex flex-col gap-2')
        .children(
          Typography.h3(h).children('Form cues'),
          step.cues.length > 0
            ? step.cues.map((cue, index) => Typography.p(h).key(String(index)).children(cue))
            : Typography.muted(h).children(step.audio.introCue),
        ),
    );
}

function renderTodayList<M>(
  h: Html.H<M>,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (derived.loading) {
    return h.div
      .class('flex flex-col gap-3')
      .children(
        skeleton(h, { height: 24, width: 64 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 14 }),
      );
  }
  const { todayWorkout, filteredSteps } = derived;
  if (todayWorkout === null) {
    return emptyState(h, {
      title: 'No workout queued for today',
      description: 'Generate a cohesive session built around your household gear.',
    });
  }
  if (filteredSteps.length === 0) {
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
  const groups = groupStepsByPhase(filteredSteps);
  return h.div.class('flex flex-col gap-5').children(
    groups.map((group) =>
      h.section
        .key(group.id)
        .class('flex flex-col gap-1')
        .children(
          h.div
            .class('flex items-center justify-between pt-2')
            .children(
              Typography.small(h).children(group.label),
              Typography.small(h, { className: 'tabular-nums' }).children(
                `${group.steps.length} ${group.steps.length === 1 ? 'step' : 'steps'}`,
              ),
            ),
          separator(h),
          h.div.attrs({ role: 'list', 'aria-label': group.label }).children(
            group.steps.map((step) =>
              h.div
                .key(step.id)
                .attr('role', 'listitem')
                .children(
                  Workspace.row(h, {
                    title: step.title,
                    icon: todayWorkout.status === 'completed' ? CheckCircle2 : Dumbbell,
                    meta: h.span
                      .class('truncate tabular-nums')
                      .children(Helpers.formatStepTarget(step)),
                    updated:
                      step.pacing === 'self_paced' ? 'Reps' : `${Math.round(step.plannedSeconds)}s`,
                    onOpen: mapMsg(Message.OpenedStep({ id: step.id })),
                  }),
                ),
            ),
          ),
        ),
    ),
  );
}

function renderTodayStatusRow<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout, streak, snapshot } = derived;
  const remoteLive = snapshot?.livePlayback ?? null;
  return h.div
    .class('flex w-full min-w-0 flex-wrap items-center justify-between gap-2 py-2')
    .children(
      h.div.class('flex min-w-0 flex-wrap items-center gap-2').children(
        badge(h, {
          variant: streak.tokens > 0 ? 'success-light' : 'outline',
          label: `${streak.tokens}/${streak.maxTokens} short sessions`,
          className: 'tabular-nums',
        }),
        badge(h, {
          variant: 'outline',
          label: `${streak.towardNext}/${streak.perToken} toward next`,
          className: 'tabular-nums',
        }),
        todayWorkout?.shortened === true &&
          badge(h, { variant: 'info', label: 'Shortened session' }),
        todayWorkout?.status === 'completed' &&
          badge(h, { variant: 'success', label: 'Completed today' }),
        snapshot !== null &&
          snapshot.pendingCount > 0 &&
          badge(h, { variant: 'warning-light', label: 'Saved on this device' }),
      ),
      h.div.class('flex flex-wrap items-center gap-2').children(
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
        button(h, {
          label: 'New session',
          variant: 'ghost',
          size: 'sm',
          icon: RefreshCw,
          disabled: todayWorkout === null || model.busyAction !== null,
          onPress: mapMsg(Message.ClickedGenerate({})),
        }),
        button(h, {
          label: 'Quick actions',
          variant: 'secondary',
          size: 'sm',
          icon: Sparkles,
          onPress: mapMsg(Message.ToggledQuickActions({ open: true })),
        }),
        button(h, {
          label: 'Gear & streak',
          variant: 'secondary',
          size: 'sm',
          icon: SlidersHorizontal,
          onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
        }),
      ),
    );
}

function renderTodayAdjustForm<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  queuedWorkoutId: string,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return h.form
    .class('flex flex-col gap-3')
    .on('submit', mapMsg(Message.ClickedAdjust({ queuedWorkoutId })), {
      preventDefault: true,
    })
    .children(
      h.div.class('flex flex-col gap-2 @xl:flex-row @xl:items-end').children(
        h.div.class('min-w-0 grow').children(
          field(h, {
            label: "Adjust today's workout",
            htmlFor: 'today-adjust-input',
            children: input(h, { disabled: model.busyAction !== null })
              .attr('type', 'text')
              .attr('placeholder', 'My calf is sore, no jumping, or only dumbbells')
              .value(model.constraintText)
              .on('input', ({ value }) => mapMsg(Message.UpdatedConstraint({ text: value }))),
          }),
        ),
        button(h, {
          label: 'Apply adjustment',
          loadingLabel: 'Adjusting…',
          loading: model.busyAction === 'adjusting',
          variant: 'secondary',
          disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
          onPress: mapMsg(Message.ClickedAdjust({ queuedWorkoutId })),
        }),
      ),
      h.div.class('flex flex-wrap items-center gap-2').children(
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
    );
}

function renderDesktopPreviewCard<M>(
  h: Html.H<M>,
  step: PlaybackStep,
  previewIndex: number,
  totalExercises: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.div.class('flex flex-col gap-3 pt-4').children(
        mannequinStage(h, { step, paused: false, compact: true }),
        h.div.class('flex items-center justify-between gap-3').children(
          h.div
            .class('min-w-0 flex-1')
            .children(
              Typography.h3(h).children(step.title),
              Typography.muted(h).children(
                `Preview ${previewIndex + 1}/${totalExercises} · ${Helpers.formatPhaseLabel(step.blockKind)} · ${Helpers.formatStepTarget(step)}`,
              ),
            ),
          totalExercises > 1 &&
            h.div.class('flex items-center gap-1.5').children(
              button(h, {
                label: 'Prev',
                accessibleName: 'Previous preview',
                variant: 'secondary',
                size: 'sm',
                icon: ChevronLeft,
                onPress: mapMsg(Message.CycledPreview({ delta: -1, total: totalExercises })),
              }),
              button(h, {
                label: 'Next',
                accessibleName: 'Next preview',
                variant: 'secondary',
                size: 'sm',
                icon: ChevronRight,
                onPress: mapMsg(Message.CycledPreview({ delta: 1, total: totalExercises })),
              }),
            ),
        ),
      ),
    ),
  );
}

function renderTodayBody<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout, exerciseSteps } = derived;
  const activeConstraints = todayWorkout
    ? Helpers.parseConstraintsList(todayWorkout.constraintsJson)
    : [];
  const clampedPreviewIndex =
    exerciseSteps.length > 0 ? model.previewIndex % exerciseSteps.length : 0;
  const previewStep = exerciseSteps[clampedPreviewIndex] ?? null;

  if (derived.loading || (todayWorkout === null && model.busyAction === 'generating')) {
    return h.div
      .class('flex min-w-0 flex-col gap-5 pt-4')
      .children(
        skeleton(h, { height: 28 }),
        skeleton(h, { height: 24 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 14 }),
      );
  }

  const leftColumn = h.div
    .class('flex min-w-0 flex-col gap-5 @4xl:sticky @4xl:top-6')
    .children(
      todayWorkout !== null &&
        WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
          WebCard.cardContent(h, { size: 'sm' }).children(
            h.div
              .class('flex min-w-0 flex-col gap-3 pt-4')
              .children(
                h.div
                  .class('flex min-w-0 flex-wrap items-baseline justify-between gap-2')
                  .children(
                    Typography.h2(h, { className: 'min-w-0' }).children(todayWorkout.title),
                    Typography.small(h, { className: 'tabular-nums' }).children(
                      `${Helpers.formatArchetypeLabel(todayWorkout.archetype)} · ${todayWorkout.durationMinutes} min`,
                    ),
                  ),
                h.div
                  .class('flex min-w-0 flex-wrap items-center gap-2')
                  .children(Typography.muted(h).children(`Gear: ${derived.gearSummary}`)),
                activeConstraints.length > 0 &&
                  h.div
                    .class('flex flex-wrap items-center gap-2')
                    .children(
                      activeConstraints.map((item, idx) =>
                        badge(h, { variant: 'outline', size: 'sm', label: item }).key(
                          `constraint-${idx}`,
                        ),
                      ),
                    ),
              ),
          ),
        ),
      previewStep !== null &&
        renderDesktopPreviewCard(h, previewStep, clampedPreviewIndex, exerciseSteps.length, mapMsg),
      todayWorkout !== null && renderTodayAdjustForm(h, model, todayWorkout.id, mapMsg),
    );

  const rightColumn = h.div.class('flex min-w-0 flex-col gap-5').children(
    exerciseSteps.length > 0 &&
      h.div.class('flex min-w-0 items-end gap-2').children(
        h.div.class('min-w-0 grow').children(
          field(h, {
            label: 'Filter exercises',
            htmlFor: 'today-filter-input',
            children: input(h)
              .attr('type', 'text')
              .attr('placeholder', 'Filter by movement or block')
              .value(model.query)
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
    renderTodayList(h, derived, mapMsg),
  );

  return h.div.class('flex min-w-0 flex-col gap-5 pt-4').children(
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
    h.div
      .class('grid grid-cols-1 items-start gap-6 @4xl:grid-cols-2')
      .children(leftColumn, rightColumn),
  );
}

export function todayView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { exerciseSteps, selectedStep } = derived;
  const primary = resolvePrimaryAction(derived, model);

  return h.div.class('@container w-full min-w-0').children(
    Workspace.collection(h, {
      title: 'Today',
      count: exerciseSteps.length > 0 ? exerciseSteps.length : undefined,
      action: button(h, {
        label: primary.label,
        loadingLabel: primary.loadingLabel,
        loading: primary.loading,
        variant: 'primary',
        icon: primary.icon,
        className: 'min-w-40',
        onPress: mapMsg(primary.onPress),
      }),
      filters: renderTodayStatusRow(h, model, derived, mapMsg),
      children: renderTodayBody(h, model, derived, mapMsg),
    }).attr('aria-hidden', selectedStep ? 'true' : undefined),
    selectedStep !== null &&
      Workspace.detail(h, {
        title: selectedStep.title,
        onClose: mapMsg(Message.ClosedStep()),
        children: stepDetailContent(h, selectedStep),
      }),
  );
}
