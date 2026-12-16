import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TrainHandlers from '@features/fond/model/train-handlers';
import type { ScheduledWeekDay } from '@features/fond/model/train-handlers';
import * as WorkoutRunnerCard from '@features/fond/web/workout-runner-card';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { Calendar, Check, Copy, Dumbbell, Play } from 'lucide';

type FondH = Html.H<FondMessageType>;

function dayCard(h: FondH, scheduled: ScheduledWeekDay, isToday: boolean) {
  const dayLabel = PantryState.WEEKDAY_LABELS[scheduled.weekday] ?? scheduled.weekday;
  let dayBadge = scheduled.optional ? 'Optional' : scheduled.kind;
  let badgeVariant: 'outline' | 'secondary' | 'success-light' = scheduled.optional
    ? 'outline'
    : 'secondary';
  if (scheduled.completedSession !== null) {
    dayBadge = 'Logged';
    badgeVariant = 'success-light';
  }

  return WebCard.card(h, { size: 'sm' })
    .key(`train-day-${scheduled.weekday}-${scheduled.dayId}`)
    .children(
      h.div.class('flex flex-col gap-3').children(
        h.div.class('flex items-start justify-between gap-2').children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-0.5')
            .children(
              h.span
                .class('text-caption text-fg-muted')
                .children(isToday ? `${dayLabel} · Today` : dayLabel),
              h.span.class('text-label font-medium text-fg').children(scheduled.title),
            ),
          h.div.class('flex shrink-0 items-center gap-1.5').children(
            badge(h, { label: dayBadge, variant: badgeVariant }),
            button(h, {
              label: scheduled.completedSession ? 'Again' : 'Start',
              icon: Play,
              variant: 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.StartedWorkout({ dayKey: scheduled.weekday }),
            }),
          ),
        ),
        h.span.class('text-caption text-fg-muted').children(`Focus: ${scheduled.detail.muscles}`),
        Array.isReadonlyArrayNonEmpty(scheduled.detail.exercises) &&
          WebList.list(h)
            .attr('aria-label', `${scheduled.title} exercises`)
            .children(
              scheduled.detail.exercises.map((exercise) =>
                WebList.listItem(h)
                  .key(`${scheduled.dayId}-${exercise.name}`)
                  .children(
                    h.div
                      .class(
                        'flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-2',
                      )
                      .children(
                        h.div
                          .class('flex min-w-0 flex-1 flex-col gap-0.5')
                          .children(
                            h.span.class('text-label text-fg').children(exercise.name),
                            h.span.class('text-caption text-fg-muted').children(exercise.muscles),
                          ),
                        h.span
                          .class('font-mono text-caption text-fg-muted tabular-nums')
                          .children(exercise.setsReps),
                      ),
                  ),
              ),
            ),
      ),
    );
}

function trainLoadingGrid(h: FondH) {
  return h.section
    .attr('role', 'status')
    .attr('aria-label', 'Training program')
    .class('grid grid-cols-1 gap-3 @xl:grid-cols-2')
    .children(
      [0, 1, 2, 3].map((index) =>
        skeleton(h, { height: 40, className: 'w-full' }).key(`train-day-skel-${index}`),
      ),
    );
}

function todayHeroCard(h: FondH, todayDay: ScheduledWeekDay) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:justify-between').children(
      h.div
        .class('flex min-w-0 flex-1 flex-col gap-1')
        .children(
          h.div
            .class('flex flex-wrap items-center gap-2')
            .children(
              h.span.class('text-heading font-semibold text-fg').children(todayDay.title),
              todayDay.completedSession !== null &&
                badge(h, { label: 'Done today', variant: 'success-light' }),
            ),
          h.span
            .class('text-caption text-fg-muted')
            .children(`${todayDay.detail.muscles} · ${todayDay.detail.exercises.length} movements`),
        ),
      button(h, {
        label: todayDay.completedSession ? 'Log another round' : 'Start today’s workout',
        icon: Play,
        variant: 'primary',
        size: 'sm',
        onPress: Messages.FondMessage.StartedWorkout({ dayKey: todayDay.weekday }),
      }),
    ),
  );
}

function weekStripCard(h: FondH, days: ReadonlyArray<ScheduledWeekDay>, todayWeekday: string) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-2').children(
      h.span.class('text-label font-medium text-fg').children('This week’s schedule'),
      h.div.class('flex flex-wrap gap-1.5').children(
        days.map((d) => {
          const dayLabel = PantryState.WEEKDAY_LABELS[d.weekday] ?? d.weekday;
          const label = d.completedSession ? `${dayLabel} ✓` : dayLabel;
          return button(h, {
            label,
            variant: d.weekday === todayWeekday ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.StartedWorkout({ dayKey: d.weekday }),
          });
        }),
      ),
    ),
  );
}

export function trainPanel(h: FondH, model: FondModelType, state: FondViewState, loading = false) {
  if (loading) {
    return trainLoadingGrid(h);
  }
  const program = state.activeProgram;
  const profileName = state.activeProfile?.name ?? state.activeProfileId;

  if (!program) {
    return emptyState(h, {
      icon: icon(h, { icon: Dumbbell, size: 24 }),
      title: 'No training program loaded yet',
      description: 'Reload the Fond catalog to view your assigned home training plan.',
    });
  }

  const weekDays = TrainHandlers.resolveScheduledWeekDays(state);
  const todayWeekday = TrainHandlers.weekdayKeyForYmd(state.selectedDate);
  const todayDay = weekDays.find((d) => d.weekday === todayWeekday) ?? weekDays[0] ?? null;

  return h.section
    .attr('aria-label', 'Training program')
    .class('flex flex-col gap-4')
    .children(
      h.div.class('flex flex-wrap items-start justify-between gap-3').children(
        sectionHeader(h, {
          size: 'sm',
          title: `${profileName} · ${program.name}`,
          description: program.description,
        }),
        h.div.class('flex flex-wrap items-center gap-1.5').children(
          button(h, {
            label: 'Copy calendar URL',
            icon: Copy,
            variant: 'outline',
            size: 'sm',
            onPress: Messages.FondMessage.CopiedCalendarFeed({ url: '/api/fond/calendar.ics' }),
          }),
          button(h, {
            label: 'Calendar feed',
            variant: 'outline',
            size: 'sm',
            icon: Calendar,
            element: h.a.attr('href', '/api/fond/calendar.ics'),
          }),
        ),
      ),
      model.trainBanner !== null &&
        WebAlert.alert(h, {
          tone: 'accent',
          size: 'sm',
          icon: Check,
          title: 'Training updated',
          description: model.trainBanner,
        }),
      weekStripCard(h, weekDays, todayWeekday),
      model.workoutRunner
        ? WorkoutRunnerCard.webWorkoutRunnerCard(h, model, model.workoutRunner)
        : todayDay !== null && todayHeroCard(h, todayDay),
      h.div
        .class('grid grid-cols-1 gap-3 @xl:grid-cols-2')
        .children(weekDays.map((day) => dayCard(h, day, day.weekday === todayWeekday))),
    );
}
