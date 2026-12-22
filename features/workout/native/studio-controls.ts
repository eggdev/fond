import * as StudioSteps from '@features/workout/model/studio-steps';
import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { PlaybackStep } from '@repo/workout/types/workout';
import { ChevronLeft, ChevronRight, X, Zap } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;
const shortPass = 'Low energy 15m';

export function activeWorkout(derived: DerivedWorkoutView, model: WorkoutModel.WorkoutModelState) {
  return derived.snapshot?.queuedWorkouts.find((item) => item.id === model.activeQueuedWorkoutId);
}

function loadingToday(model: WorkoutModel.WorkoutModelState, derived: DerivedWorkoutView) {
  return (
    derived.loading ||
    model.todayDate === '' ||
    (derived.todayWorkout === null && model.busyAction === 'generating')
  );
}

export function sessionState(model: WorkoutModel.WorkoutModelState, derived: DerivedWorkoutView) {
  const { todayWorkout } = derived;
  const loading = loadingToday(model, derived);
  const remote = derived.remoteLiveAvailable ? derived.snapshot?.livePlayback : null;
  const local =
    model.liveState?.status === 'completed' && !activeWorkout(derived, model)
      ? null
      : model.liveState;
  const needsLog = local?.status === 'completed';
  const join = !local && remote?.queuedWorkoutId === todayWorkout?.id ? remote : null;
  const active = Boolean(local || join);
  const playable = todayWorkout !== null && derived.exerciseSteps.length > 0;
  const generate = !playable || todayWorkout.status === 'completed';
  const canAdjust =
    !loading &&
    !generate &&
    !needsLog &&
    !join &&
    (!local || model.activeQueuedWorkoutId === todayWorkout.id);
  return { loading, remote, local, needsLog, join, active, canAdjust, generate };
}

export function heroMetric<M>(h: ThemedH<M>, value: string) {
  return Typography.metric(h, { size: h.reads.theme.isWide ? 'hero' : 'display' })
    .style({ flexShrink: 1 })
    .children(value);
}

export function notice<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
  adjustOpen = model.adjustDrawerOpen,
) {
  const message = model.errorMessage ?? model.statusNotice;
  if (message === null || adjustOpen) {
    return null;
  }
  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing }).children(
    h.view
      .style({ flex: 1 })
      .prop('accessibilityLiveRegion', 'polite')
      .children(
        NativeAlert.alert(h, {
          ...(model.errorMessage === null ? { tone: 'accent' } : { variant: 'destructive' }),
          description: message,
          size: 'sm',
        }),
      ),
    iconButton(h, {
      ariaLabel: 'Dismiss notice',
      size: 'xl',
      onPress: mapMsg(Message.DismissedAlert()),
    }).children(icon(h, { icon: X, size: m.textTitle, color: h.reads.theme.fg })),
  );
}

export function sessionArc<M>(
  h: ThemedH<M>,
  steps: ReadonlyArray<PlaybackStep>,
  active: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  if (steps.length < 2) {
    return null;
  }
  const select = (index: number) => mapMsg(Message.SelectedPreview({ index }));
  const previous = active === 0 ? steps.length - 1 : active - 1;
  const next = (active + 1) % steps.length;
  return h.view.style({ gap: m.spacing }).children(
    Studio.row(h).children(
      iconButton(h, {
        ariaLabel: 'Previous preview',
        size: 'xl',
        onPress: select(previous),
      }).children(icon(h, { icon: ChevronLeft, size: m.textHeading, color: t.fg })),
      Typography.metric(h, { size: 'muted' }).children(`Move ${active + 1} of ${steps.length}`),
      iconButton(h, {
        ariaLabel: 'Next preview',
        size: 'xl',
        onPress: select(next),
      }).children(icon(h, { icon: ChevronRight, size: m.textHeading, color: t.fg })),
    ),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing }).children(
      ...steps.map((step, index) => {
        const selected = index === active;
        return iconButton(h, {
          element: h.view.style({ minHeight: m.rowHeight }),
          ariaLabel: `Preview ${index + 1}. ${step.title}`,
          variant: selected ? 'secondary' : 'ghost',
          size: 'xl',
          onPress: select(index),
        })
          .key(step.id)
          .prop('accessibilityState', { selected })
          .style({ flexGrow: 1 })
          .children(
            h.view.style({ flex: 1, alignItems: 'center', gap: m.spacing }).children(
              h.view.style({ height: m.spacing * 6, justifyContent: 'flex-end' }).children(
                h.view.style({
                  width: m.spacing * (selected ? 3 : 1.5),
                  height: m.spacing * StudioSteps.intensityUnits(step),
                  borderRadius: m.radiusPill,
                  backgroundColor: selected ? t.accent : t.fgMuted,
                }),
              ),
              Typography.small(h)
                .style({ maxWidth: '100%' })
                .prop('numberOfLines', 1)
                .children(String(index + 1)),
            ),
          );
      }),
    ),
  );
}

export function shortPassBar<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  streak: DerivedWorkoutView['streak'],
  workout: QueuedWorkout,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  return h.view
    .style({
      gap: m.spacing,
      borderTopWidth: m.hairline,
      borderTopColor: t.line,
      paddingTop: m.spacing * 3,
    })
    .children(
      Studio.row(h).children(
        h.view.style({ gap: m.spacing }).children(
          Studio.choices(h)
            .style({ alignItems: 'center' })
            .children(
              Typography.large(h).children(
                workout.shortened ? 'Short pass active' : 'Short passes',
              ),
              ...globalThis.Array.from({ length: streak.maxTokens }, (_, i) =>
                h.view.key(`pass-${i}`).style({
                  height: m.spacing * 2,
                  width: m.spacing * 2,
                  borderRadius: m.radiusPill,
                  ...(i < streak.tokens
                    ? { backgroundColor: t.successFg }
                    : { borderColor: t.fgMuted, borderWidth: m.hairline }),
                }),
              ),
            ),
          Typography.metric(h, { size: 'muted' }).children(
            `${streak.tokens}/${streak.maxTokens} banked`,
          ),
        ),
        !workout.shortened &&
          button(h, {
            element: h.view.style({ minHeight: m.controlHeight }),
            variant: 'secondary',
            label: shortPass,
            icon: Zap,
            loadingLabel: 'Shortening…',
            loading: model.busyAction === 'adjusting' && model.constraintText === shortPass,
            disabled: model.busyAction !== null,
            onPress: mapMsg(
              Message.ClickedAdjust({ queuedWorkoutId: workout.id, prompt: shortPass }),
            ),
          }),
      ),
      streak.tokens < streak.maxTokens &&
        Typography.muted(h).children(
          `${streak.towardNext}/${streak.perToken} workouts toward the next pass`,
        ),
    );
}
