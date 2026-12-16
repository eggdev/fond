import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TrainHandlers from '@features/fond/model/train-handlers';
import type { ScheduledWeekDay } from '@features/fond/model/train-handlers';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeWorkoutRunnerCard from '@features/fond/native/workout-runner-card';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import * as NativeList from '@repo/design-system/ui/native/list';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { statCard } from '@repo/design-system/ui/native/stat-card';
import { text } from '@repo/design-system/ui/native/text';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Array } from 'effect';
import { Check, Copy, Dumbbell, Play } from 'lucide';

type LoadingFlags = {
  readonly loadingSync: boolean;
  readonly catalogLoading: boolean;
};

function skeletonCards(h: NativeFondH) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view.style({ gap: space * 3 }).children(
    Array.makeBy(3, (index) =>
      NativeCard.card(h, { size: 'sm' })
        .key(`native-train-skel-${index}`)
        .children(
          h.view
            .style({ gap: space * 2 })
            .children(
              skeleton(h, { height: 4, width: 40 }),
              skeleton(h, { height: 6, width: 56 }),
              skeleton(h, { height: 3, width: 72 }),
            ),
        ),
    ),
  );
}

function nativeDayCard(h: NativeFondH, day: ScheduledWeekDay, isToday: boolean) {
  const space = NativeTokens.nativeMetrics.spacing;
  const dayLabel = PantryState.WEEKDAY_LABELS[day.weekday] ?? day.weekday;
  let dayBadge = day.optional ? 'Optional' : day.kind;
  let badgeVariant: 'outline' | 'secondary' | 'success-light' = day.optional
    ? 'outline'
    : 'secondary';
  if (day.completedSession !== null) {
    dayBadge = 'Logged';
    badgeVariant = 'success-light';
  }

  return NativeCard.card(h, { size: 'sm' })
    .key(`native-train-${day.weekday}-${day.dayId}`)
    .children(
      h.view.style({ gap: space * 2 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space * 2,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(
                Typography.h4(h).children(
                  `${isToday ? `${dayLabel} · Today` : dayLabel} · ${day.title}`,
                ),
              ),
            badge(h, { label: dayBadge, variant: badgeVariant }),
          ),
        Typography.muted(h).children(`Focus: ${day.detail.muscles}`),
        Array.isReadonlyArrayNonEmpty(day.detail.exercises) &&
          NativeList.list(h).children(
            day.detail.exercises.map((ex) =>
              NativeList.listItem(h)
                .key(`${day.dayId}-${ex.name}`)
                .children(
                  h.view
                    .style({
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: space * 2,
                    })
                    .children(
                      h.view.style({ flex: 1, minWidth: 0 }).children(text(h).children(ex.name)),
                      Confirm.mutedTabular(h, ex.setsReps),
                    ),
                ),
            ),
          ),
        h.view.style({ flexDirection: 'row', justifyContent: 'flex-end' }).children(
          button(h, {
            label: day.completedSession ? 'Log again' : 'Start',
            icon: Play,
            variant: 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.StartedWorkout({ dayKey: day.weekday }),
          }),
        ),
      ),
    );
}

export function nativeTrainPanel(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
  loading: LoadingFlags,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  if (loading.loadingSync || loading.catalogLoading) {
    return skeletonCards(h);
  }
  const program = state.activeProgram;
  if (!program) {
    return emptyState(h, {
      title: 'No training program loaded yet',
      description: 'Reload the Fond catalog to view your assigned home program.',
      action: button(h, {
        label: 'Reload catalog',
        variant: 'secondary',
        size: 'sm',
        onPress: Messages.FondMessage.RequestedCatalogReload(),
      }),
    });
  }

  const weekDays = TrainHandlers.resolveScheduledWeekDays(state);
  const todayWeekday = TrainHandlers.weekdayKeyForYmd(state.selectedDate);
  const todayDay = weekDays.find((d) => d.weekday === todayWeekday) ?? weekDays[0] ?? null;

  return h.view.style({ gap: space * 3 }).children(
    statCard(h, {
      label: `${state.activeProfile?.name ?? state.activeProfileId} program`,
      value: program.name,
      description: program.description,
      icon: Dumbbell,
    }),
    model.trainBanner !== null &&
      NativeAlert.alert(h, {
        variant: 'default',
        tone: 'accent',
        size: 'sm',
        icon: Check,
        title: 'Training updated',
        description: model.trainBanner,
      }),
    h.scroll
      .horizontal()
      .prop('showsHorizontalScrollIndicator', false)
      .prop('keyboardShouldPersistTaps', 'handled')
      .children(
        h.view.style({ flexDirection: 'row', gap: space * 1.5 }).children(
          weekDays.map((d) => {
            const dayLabel = PantryState.WEEKDAY_LABELS[d.weekday] ?? d.weekday;
            return button(h, {
              label: d.completedSession ? `${dayLabel} ✓` : dayLabel,
              variant: d.weekday === todayWeekday ? 'secondary' : 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.StartedWorkout({ dayKey: d.weekday }),
            });
          }),
        ),
      ),
    model.workoutRunner
      ? NativeWorkoutRunnerCard.nativeWorkoutRunnerCard(h, model, model.workoutRunner)
      : todayDay !== null &&
          NativeCard.card(h, { size: 'sm' }).children(
            h.view.style({ gap: space * 2 }).children(
              Typography.h4(h).children(todayDay.title),
              Typography.muted(h).children(
                `${todayDay.detail.muscles} · ${todayDay.detail.exercises.length} movements`,
              ),
              button(h, {
                label: todayDay.completedSession ? 'Log another round' : 'Start today’s workout',
                icon: Play,
                variant: 'primary',
                size: 'sm',
                onPress: Messages.FondMessage.StartedWorkout({ dayKey: todayDay.weekday }),
              }),
            ),
          ),
    NativeCard.card(h, { size: 'sm' }).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space * 2,
        })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              Typography.h4(h).children('Calendar sync'),
              Typography.muted(h).children('Subscribe to workouts in Apple Calendar.'),
            ),
          button(h, {
            label: 'Copy URL',
            icon: Copy,
            variant: 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.CopiedCalendarFeed({ url: '/api/fond/calendar.ics' }),
          }),
        ),
    ),
    weekDays.map((day) => nativeDayCard(h, day, day.weekday === todayWeekday)),
  );
}
