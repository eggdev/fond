import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as ArtStage from '@features/workout/web/art-stage';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { Flame, Play, RefreshCw, SlidersHorizontal, Sparkles, Zap } from 'lucide';

const { Message } = WorkoutModel;

const SHORT_PASS_PROMPT = 'Low energy 15m';

function parseStepIndex(raw: string | ReadonlyArray<string>, fallback: number): number {
  const text = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (text.length === 0) {
    return fallback;
  }
  const parsed = Math.trunc(Number(text));
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function resolvePrimaryAction(
  derived: DerivedWorkoutView,
  model: WorkoutModel.WorkoutModelState,
) {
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

export function renderHeaderActions<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const remoteLive = derived.snapshot?.livePlayback ?? null;
  return h.div.class('ml-auto flex shrink-0 items-center gap-2').children(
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
      loadingLabel: 'Building…',
      loading: model.busyAction === 'generating',
      variant: 'ghost',
      size: 'sm',
      icon: RefreshCw,
      disabled: derived.todayWorkout === null || model.busyAction !== null,
      onPress: mapMsg(Message.ClickedGenerate({})),
    }),
    button(h, {
      label: 'Gear & streak',
      variant: 'secondary',
      size: 'sm',
      icon: SlidersHorizontal,
      onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
    }),
  );
}

function timelineColsClass(stepCount: number): string {
  if (stepCount <= 3) {
    return 'grid-cols-3';
  }
  if (stepCount === 4) {
    return 'grid-cols-4';
  }
  if (stepCount === 6) {
    return 'grid-cols-3 @sm:grid-cols-6';
  }
  return 'grid-cols-3 @sm:grid-cols-5';
}

export function renderPhaseTimelineRibbon<M>(
  h: Html.H<M>,
  queuedWorkoutId: string,
  arcSteps: ReadonlyArray<PlaybackStep>,
  activeIdx: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (arcSteps.length === 0) {
    return null;
  }
  const colsClass = timelineColsClass(arcSteps.length);
  return h.div.class('flex flex-col gap-2').children(
    h.div
      .class('flex items-center justify-between gap-2')
      .children(
        Typography.small(h).children('Scrub session arc'),
        Typography.muted(h, { className: 'tabular-nums' }).children(
          `Move ${activeIdx + 1} of ${arcSteps.length}`,
        ),
      ),
    toggleGroup(h, {
      key: `today-arc-${queuedWorkoutId}-${arcSteps.length}`,
      type: 'single',
      value: String(activeIdx),
      attrs: { 'aria-label': 'Scrub workout timeline' },
      onValueChange: (val) =>
        mapMsg(Message.SelectedPreview({ index: parseStepIndex(val, activeIdx) })),
      view: (g) =>
        g.root({ className: `grid w-full ${colsClass} gap-1.5` }).children(
          arcSteps.map((step, idx) => {
            const barH = ArtStage.stepIntensityBarClass(step);
            const shortWord = ArtStage.shortStepWord(step.title);
            return g
              .item(String(idx), {
                label: `${idx + 1}. ${step.title}`,
                className: 'min-h-control w-full justify-center px-1 py-2',
              })
              .key(step.id)
              .children(
                h.span
                  .class('flex flex-col items-center gap-1')
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(`w-1.5 rounded-pill bg-current ${barH}`),
                    h.span
                      .class('max-w-full truncate text-caption tabular-nums')
                      .children(shortWord),
                  ),
              );
          }),
        ),
    }),
  );
}

export function renderShortPassBar<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  todayWorkout: QueuedWorkout,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { streak } = derived;
  return h.div
    .class(
      'flex items-center justify-between gap-3 rounded-surface border border-line bg-surface px-3.5 py-2.5',
    )
    .children(
      h.div.class('flex min-w-0 flex-col gap-0.5').children(
        h.div.class('flex items-center gap-2').children(
          Typography.small(h, { className: 'tabular-nums' }).children(
            todayWorkout.shortened ? 'Short pass active' : 'Short passes',
          ),
          h.div
            .attr('aria-hidden', 'true')
            .class('flex items-center gap-1')
            .children(
              globalThis.Array.from({ length: streak.maxTokens }, (_, slot) =>
                h.span
                  .key(`pass-dot-${slot}`)
                  .class(
                    slot < streak.tokens
                      ? 'h-2 w-2 rounded-pill bg-success-fill'
                      : 'h-2 w-2 rounded-pill border border-fg-muted',
                  ),
              ),
            ),
        ),
        h.div
          .class('flex flex-wrap items-center gap-1.5 text-caption text-fg-muted tabular-nums')
          .children(
            h.span.children(`${streak.tokens}/${streak.maxTokens} banked`),
            h.span.attr('aria-hidden', 'true').children('·'),
            h.span.children(`${streak.towardNext}/${streak.perToken} toward next`),
          ),
      ),
      button(h, {
        label: SHORT_PASS_PROMPT,
        loadingLabel: 'Shortening…',
        loading: model.busyAction === 'adjusting' && model.constraintText === SHORT_PASS_PROMPT,
        variant: 'secondary',
        size: 'sm',
        icon: Zap,
        className: 'tabular-nums',
        disabled: model.busyAction !== null || todayWorkout.shortened,
        onPress: mapMsg(
          Message.ClickedAdjust({
            queuedWorkoutId: todayWorkout.id,
            prompt: SHORT_PASS_PROMPT,
          }),
        ),
      }),
    );
}

export function renderStudioAdjustCard<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  queuedWorkoutId: string,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const swapPresets = Helpers.QUICK_ADJUSTMENTS.filter(
    (preset) => preset.label !== SHORT_PASS_PROMPT,
  );
  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.form
        .class('flex flex-col gap-3')
        .on('submit', mapMsg(Message.ClickedAdjust({ queuedWorkoutId })), {
          preventDefault: true,
        })
        .children(
          field(h, {
            label: "Adjust today's workout",
            htmlFor: 'today-adjust-input',
            error: model.errorMessage ?? undefined,
            children: input(h, { disabled: model.busyAction !== null })
              .attr('type', 'text')
              .attr('placeholder', 'My calf is sore, no jumping, or only dumbbells')
              .value(model.constraintText)
              .on('input', ({ value }) => mapMsg(Message.UpdatedConstraint({ text: value }))),
          }),
          h.div.class('flex flex-wrap items-center gap-2').children(
            button(h, {
              label: 'Apply adjustment',
              loadingLabel: 'Adjusting…',
              loading: model.busyAction === 'adjusting',
              variant: 'secondary',
              size: 'sm',
              disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
              onPress: mapMsg(Message.ClickedAdjust({ queuedWorkoutId })),
            }),
            swapPresets.map((preset) =>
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
