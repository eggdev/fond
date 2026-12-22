import * as StudioSteps from '@features/workout/model/studio-steps';
import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { Flame, Play, Plus, RefreshCw, Sparkles, Zap } from 'lucide';

const { Message } = WorkoutModel;

const intensityHeights = { 2: 'h-2', 2.5: 'h-2.5', 3.5: 'h-3.5', 5: 'h-5', 6: 'h-6' };

const SHORT_PASS_PROMPT = 'Low energy 15m';

function parseStepIndex(raw: string | ReadonlyArray<string>, fallback: number): number {
  const text = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (text.length === 0) {
    return fallback;
  }
  const parsed = Math.trunc(Number(text));
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function activePlayback(derived: DerivedWorkoutView, model: WorkoutModel.WorkoutModelState) {
  const { liveState, activeQueuedWorkoutId } = model;
  if (!liveState || !activeQueuedWorkoutId) {
    return null;
  }
  if (liveState.status === 'completed') {
    const workout = derived.snapshot?.queuedWorkouts.find(
      (item) => item.id === activeQueuedWorkoutId,
    );
    if (!workout && !derived.loading) {
      return null;
    }
  }
  return liveState;
}

export function resolvePrimaryAction(
  derived: DerivedWorkoutView,
  model: WorkoutModel.WorkoutModelState,
) {
  const active = activePlayback(derived, model);
  if (active && model.activeQueuedWorkoutId) {
    const complete = active.status === 'completed';
    return {
      label: complete ? 'Review & finish' : 'Resume workout',
      icon: Play,
      loading: false,
      loadingLabel: 'Resuming…',
      onPress: complete
        ? Message.SwitchedView({ mode: 'player' })
        : Message.StartedWorkout({
            queuedWorkoutId: model.activeQueuedWorkoutId,
            steps: [...active.steps],
          }),
    };
  }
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
  return {
    label: 'Start workout',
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
  const { todayWorkout } = derived;
  const activeHere = activePlayback(derived, model) !== null;
  const activeElsewhere =
    derived.remoteLiveAvailable && remoteLive?.queuedWorkoutId === todayWorkout?.id;
  return h.div.class('ml-auto flex items-center gap-2').children(
    button(h, {
      accessibleName: 'New session',
      loadingLabel: 'Building…',
      loading: model.busyAction === 'generating',
      variant: 'ghost',
      size: 'icon',
      icon: RefreshCw,
      disabled: todayWorkout === null || model.busyAction !== null || activeHere || activeElsewhere,
      onPress: mapMsg(Message.ClickedGenerate({})),
    }).attr('title', 'New session'),
    button(h, {
      label: 'Gear & streak',
      variant: 'secondary',
      size: 'sm',
      onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
    }),
    button(h, {
      accessibleName: 'Quick actions',
      variant: 'secondary',
      size: 'icon',
      icon: Plus,
      onPress: mapMsg(Message.ToggledQuickActions({ open: true })),
    }).attr('aria-haspopup', 'dialog'),
  );
}

export function liveSessionAction<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const remoteLive = derived.snapshot?.livePlayback;
  if (!derived.remoteLiveAvailable || !remoteLive || activePlayback(derived, model)) {
    return null;
  }
  return button(h, {
    label: 'Join live session',
    variant: 'secondary',
    icon: Flame,
    className: 'w-full @lg:w-auto',
    onPress: mapMsg(
      Message.SyncedFromRemote({
        queuedWorkoutId: remoteLive.queuedWorkoutId,
        stateJson: remoteLive.stateJson,
        updatedAt: remoteLive.updatedAt,
      }),
    ),
  });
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
  return h.div.class('-mx-2 @sm:mx-0').children(
    toggleGroup(h, {
      key: `today-arc-${queuedWorkoutId}-${arcSteps.length}`,
      type: 'single',
      spacing: '0',
      value: String(activeIdx),
      attrs: { 'aria-label': 'Scrub workout timeline' },
      onValueChange: (val) =>
        mapMsg(Message.SelectedPreview({ index: parseStepIndex(val, activeIdx) })),
      view: (g) =>
        g.root({ className: 'flex w-full @sm:gap-1' }).children(
          arcSteps.map((step, idx) => {
            const barH = intensityHeights[StudioSteps.intensityUnits(step)];
            return g
              .item(String(idx), {
                label: `${idx + 1}. ${step.title}`,
                attrs: { title: step.title },
                className: 'min-h-control min-w-0 flex-1 justify-center px-1 py-1',
              })
              .key(step.id)
              .children(
                h.span
                  .class('flex h-6 items-center justify-center gap-1.5')
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(
                        `rounded-pill ${idx === activeIdx ? 'w-2.5 bg-accent' : 'w-1.5 bg-current'} ${barH}`,
                      ),
                    h.span.class('text-label tabular-nums').children(String(idx + 1)),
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
      'flex flex-wrap items-center justify-between gap-2 rounded-surface border border-line bg-surface px-2.5 py-2.5 @md:px-3',
    )
    .children(
      h.div.class('flex min-w-36 flex-1 flex-col gap-1').children(
        h.div.class('flex flex-wrap items-center gap-2').children(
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
          .class('flex flex-wrap items-center gap-x-1.5 text-caption text-fg-muted tabular-nums')
          .children(
            h.span.children(`${streak.tokens}/${streak.maxTokens} banked`),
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
          h.div.class('flex flex-wrap items-center gap-x-2 gap-y-3').children(
            button(h, {
              label: 'Apply adjustment',
              loadingLabel: 'Adjusting…',
              loading: model.busyAction === 'adjusting',
              variant: 'secondary',
              size: 'sm',
              disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
              type: 'submit',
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
