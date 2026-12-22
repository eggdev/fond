import * as StudioSteps from '@features/workout/model/studio-steps';
import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAdjustSheet } from '@features/workout/native/adjust-sheet';
import * as HrTodayCard from '@features/workout/native/hr-today-card';
import { nativeMannequinStage } from '@features/workout/native/mannequin-stage';
import * as Controls from '@features/workout/native/studio-controls';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { PlaybackStep } from '@repo/workout/types/workout';
import { Flame, Play, RefreshCw, SlidersHorizontal, Sparkles } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function sessionActions<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout, steps } = derived;
  const { loading, remote, local, needsLog, join, active, canAdjust, generate } =
    Controls.sessionState(model, derived);
  const primary = () => {
    if (join) {
      return {
        label: 'Join live session',
        icon: Flame,
        action: Message.SyncedFromRemote({
          queuedWorkoutId: join.queuedWorkoutId,
          stateJson: join.stateJson,
          updatedAt: join.updatedAt,
        }),
      };
    }
    if (needsLog) {
      return {
        label: 'Finish & log workout',
        icon: Play,
        action: Message.SwitchedView({ mode: 'player' }),
      };
    }
    // A household session can be different from this device's queued workout.
    if (local && model.activeQueuedWorkoutId) {
      return {
        label: 'Resume workout',
        icon: Play,
        action: Message.StartedWorkout({
          queuedWorkoutId: model.activeQueuedWorkoutId,
          steps: [...local.steps],
        }),
      };
    }
    if (todayWorkout && !generate) {
      return {
        label: 'Start workout',
        icon: Play,
        action: Message.StartedWorkout({
          queuedWorkoutId: todayWorkout.id,
          steps: [...steps],
        }),
      };
    }
    if (!todayWorkout) {
      return { label: 'Generate workout', icon: Sparkles, action: Message.ClickedGenerate({}) };
    }
    return {
      label: todayWorkout.status === 'completed' ? 'Queue next session' : 'New session',
      icon: RefreshCw,
      action: Message.ClickedGenerate({}),
    };
  };
  const { label, icon: glyph, action } = primary();
  const busy = model.busyAction !== null;
  const row = h.view
    .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
    .children(
      h.view.style({ flex: 1 }).children(
        button(h, {
          element: h.view.style({ minHeight: m.rowHeight }),
          label,
          icon: glyph,
          variant: 'primary',
          loadingLabel: 'Building workout…',
          loading: model.busyAction === 'generating',
          disabled: busy,
          onPress: mapMsg(action),
        }).style({ flexShrink: 1 }),
      ),
      canAdjust &&
        iconButton(h, {
          element: h.view.style({ minWidth: m.rowHeight, minHeight: m.rowHeight }),
          ariaLabel: 'Adjust workout',
          variant: 'secondary',
          size: 'xl',
          disabled: busy,
          onPress: mapMsg(Message.ToggledAdjustDrawer({ open: true })),
        }).children(
          icon(h, { icon: SlidersHorizontal, size: m.textTitle, color: h.reads.theme.fg }),
        ),
    );
  const otherSession =
    remote &&
    !active &&
    button(h, {
      element: h.view.style({ minHeight: m.controlHeight }),
      label: 'Join live session',
      icon: Flame,
      variant: 'secondary',
      disabled: busy,
      onPress: mapMsg(
        Message.SyncedFromRemote({
          queuedWorkoutId: remote.queuedWorkoutId,
          stateJson: remote.stateJson,
          updatedAt: remote.updatedAt,
        }),
      ),
    });
  return { loading, row, otherSession, active, canAdjust };
}

function sessionSummary<M>(
  h: ThemedH<M>,
  workout: QueuedWorkout,
  step: PlaybackStep,
  derived: DerivedWorkoutView,
) {
  const constraints = Helpers.parseConstraintsList(workout.constraintsJson);
  return h.view.style({ gap: m.spacing * 2 }).children(
    Studio.row(h).children(
      Studio.choices(h)
        .style({ maxWidth: '100%' })
        .children(
          HrTodayCard.readinessBadge(h, derived.hrReadiness),
          workout.status === 'completed' &&
            badge(h, { label: 'Completed today', variant: 'success-light' }),
          (derived.snapshot?.pendingCount ?? 0) > 0 &&
            badge(h, { label: 'Waiting to sync', variant: 'warning-light' }),
        ),
      Typography.metric(h, { size: 'muted' }).children(`${workout.durationMinutes} min`),
    ),
    Typography.h3(h).children(workout.title),
    Studio.row(h).children(
      h.view
        .style({ flexGrow: 1, flexShrink: 1, flexBasis: m.spacing * 40, gap: m.spacing })
        .children(
          Typography.large(h).children(step.title),
          Typography.muted(h).children(Helpers.formatStepTarget(step)),
        ),
      Controls.heroMetric(h, StudioSteps.formatHeroMetric(step)),
    ),
    HrTodayCard.nativeStepHrBadge(h, step),
    constraints.length > 0 &&
      Studio.choices(h).children(
        ...constraints.map((constraint, i) =>
          Typography.muted(h).key(`constraint-${i}`).style({ flexShrink: 1 }).children(constraint),
        ),
      ),
  );
}

function renderPhaseSections<M>(
  h: ThemedH<M>,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const groups = Helpers.groupStepsByBlock(derived.exerciseSteps);

  return h.view.style({ gap: m.spacing * 5 }).children(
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

export function nativeTodayTab<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { todayWorkout, selectedStep } = derived;
  const split = t.isWide === true && (t.viewportWidth ?? 1280) >= 1024;
  const steps = StudioSteps.buildSessionArcSteps(derived.exerciseSteps);
  const index = Math.max(0, Math.min(model.previewIndex, steps.length - 1));
  const step = steps[index];
  const actions = sessionActions(h, model, derived, mapMsg);
  const { loading } = actions;
  const adjustOpen = model.adjustDrawerOpen && actions.canAdjust && todayWorkout !== null;
  const status = Controls.notice(h, model, mapMsg, adjustOpen);
  const main = () => {
    if (loading) {
      return h.view
        .key('loading')
        .style({ gap: m.spacing * 4 })
        .prop('accessible', true)
        .prop('accessibilityState', { busy: true })
        .prop('accessibilityLabel', 'Loading workout')
        .children(
          skeleton(h, { height: split ? 105 : 64 }),
          skeleton(h, { width: '68%', height: 8 }),
          skeleton(h, { height: 13 }),
        );
    }
    if (!todayWorkout || !step) {
      return Studio.panel(h)
        .key('empty')
        .children(
          status,
          emptyState(h, {
            tone: todayWorkout ? 'error' : undefined,
            title: todayWorkout ? 'Could not load workout steps' : 'No workout queued for today',
            description: todayWorkout
              ? 'This session has no playable movements. Generate a fresh session to continue.'
              : 'Take a rest day or build a session with your gear.',
          }),
          actions.row,
        );
    }
    return h.view
      .key('session')
      .style({ flexDirection: split ? 'row' : 'column', gap: m.spacing * (split ? 5 : 3) })
      .children(
        h.view.style({ ...(split ? { width: '44%' as const } : {}), gap: m.spacing * 2 }).children(
          nativeMannequinStage(h, {
            step,
            paused: selectedStep !== null || adjustOpen,
            compact: !split,
            size: split ? 'hero' : 'compact',
            badgeLabel: `Preview ${index + 1}/${steps.length}`,
            preloadSteps: steps,
            nextStep: steps[index + 1] ?? null,
            slowMo: model.stageSlowMo,
            onToggleSlowMo: mapMsg(Message.ToggledStageSlowMo()),
          }),
          split && Typography.muted(h).children(`Gear · ${derived.gearSummary}`),
        ),
        h.view
          .style({ ...(split ? { flex: 1, minWidth: m.spacing * 78 } : {}), gap: m.spacing * 3 })
          .children(
            sessionSummary(h, todayWorkout, step, derived),
            Controls.sessionArc(h, steps, index, mapMsg),
            split && actions.row,
            status,
            actions.canAdjust &&
              Controls.shortPassBar(h, model, derived.streak, todayWorkout, mapMsg),
          ),
      );
  };
  return {
    content: h.scroll
      .prop('keyboardShouldPersistTaps', 'handled')
      .style({ flex: 1 })
      .children(
        Studio.page(h)
          .style({ gap: m.spacing * 4, maxWidth: '100%' })
          .children(
            Studio.row(h).children(Typography.h1(h).children('Today'), actions.otherSession),
            main(),
            !loading &&
              Studio.columns(h).children(
                Studio.column(h).children(
                  HrTodayCard.nativeHeartRateTodayCard(h, model, derived, actions.active, mapMsg),
                ),
                step &&
                  Studio.column(h).children(
                    Typography.h3(h).children('Workout outline'),
                    renderPhaseSections(h, derived, mapMsg),
                  ),
              ),
          ),
      ),
    footer:
      split || loading || !step
        ? undefined
        : h.view
            .style({
              paddingHorizontal: m.spacing * 4,
              paddingVertical: m.spacing * 2,
              borderTopWidth: m.hairline,
              borderTopColor: t.line,
            })
            .children(actions.row),
    overlays: [
      adjustOpen &&
        nativeAdjustSheet(h, {
          model,
          queuedWorkoutId: todayWorkout.id,
          title: "Adjust today's workout",
          allowRegenerate: !actions.active,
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
              HrTodayCard.nativeStepHrBadge(h, selectedStep),
            ),
            nativeMannequinStage(h, {
              step: selectedStep,
              paused: false,
              slowMo: model.stageSlowMo,
              onToggleSlowMo: mapMsg(Message.ToggledStageSlowMo()),
            }),
            h.view
              .style({ gap: m.spacing * 2 })
              .children(
                Typography.h4(h).children('Form cues'),
                ...(selectedStep.cues.length > 0
                  ? selectedStep.cues.map((cue, idx) =>
                      Typography.lead(h).key(`cue-${idx}`).children(cue),
                    )
                  : [Typography.muted(h).children(selectedStep.audio.introCue)]),
              ),
          ),
        }),
    ],
  };
}
