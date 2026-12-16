import type { FondProgramDay } from '@features/fond/model/catalog-types';
import type { FondMessageType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as ProgramDetails from '@features/fond/model/program-details';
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
import { Calendar, Dumbbell } from 'lucide';

type FondH = Html.H<FondMessageType>;

function dayCard(h: FondH, weekday: string, day: FondProgramDay) {
  const details = ProgramDetails.PROGRAM_DAY_DETAILS[day.id];
  const dayBadge = day.optional === true ? 'Optional' : day.kind;
  const badgeVariant = day.optional === true ? 'outline' : 'secondary';

  return WebCard.card(h, { size: 'sm' })
    .key(`train-day-${weekday}-${day.id}`)
    .children(
      h.div.class('flex flex-col gap-3').children(
        h.div
          .class('flex flex-wrap items-center justify-between gap-2')
          .children(
            h.div
              .class('flex flex-col gap-0.5')
              .children(
                h.span
                  .class('text-caption text-fg-muted')
                  .children(PantryState.WEEKDAY_LABELS[weekday] ?? weekday),
                h.span.class('text-label font-medium text-fg').children(day.name),
              ),
            badge(h, { label: dayBadge, variant: badgeVariant }),
          ),
        details !== undefined &&
          h.span.class('text-caption text-fg-muted').children(`Target muscles: ${details.muscles}`),
        details !== undefined &&
          Array.isReadonlyArrayNonEmpty(details.exercises) &&
          WebList.list(h)
            .attr('aria-label', `${day.name} exercises`)
            .children(
              details.exercises.map((exercise) =>
                WebList.listItem(h)
                  .key(`${day.id}-${exercise.name}`)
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

export function trainPanel(h: FondH, state: FondViewState, loading = false) {
  if (loading) {
    return trainLoadingGrid(h);
  }
  const program = state.activeProgram;
  const profileName = state.activeProfile?.name ?? state.activeProfileId;

  if (!program) {
    return emptyState(h, {
      icon: icon(h, { icon: Dumbbell, size: 24 }),
      title: 'No training program loaded yet',
      description: 'Reload the Fond catalog to view your assigned 4-day home training plan.',
    });
  }

  const scheduledDays = PantryState.WEEKDAY_ORDER.flatMap((weekday) => {
    const dayKey = program.schedule[weekday];
    if (!dayKey || dayKey === 'rest') {
      return [];
    }
    const day = program.days[dayKey];
    return day ? [{ weekday, day }] : [];
  });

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
        button(h, {
          label: 'Calendar feed',
          variant: 'outline',
          size: 'sm',
          icon: Calendar,
          element: h.a.attr('href', '/api/fond/calendar.ics'),
        }),
      ),
      h.div
        .class('grid grid-cols-1 gap-3 @xl:grid-cols-2')
        .children(scheduledDays.map(({ weekday, day }) => dayCard(h, weekday, day))),
    );
}
