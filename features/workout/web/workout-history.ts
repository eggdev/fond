import * as Helpers from '@features/workout/model/workout-helpers';
import * as PaginationState from '@repo/design-system/ui/pagination-state';
import { badge } from '@repo/design-system/ui/web/badge';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import * as WebList from '@repo/design-system/ui/web/list';
import * as Pagination from '@repo/design-system/ui/web/pagination';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import type { WorkoutSession } from '@repo/workout/contract/workout';
import type { Html } from 'effect/ui/html';

const HISTORY_PAGE_SIZE = 8;

export function workoutHistory<M>(
  h: Html.H<M>,
  sessions: ReadonlyArray<WorkoutSession>,
  requestedPage: number,
  onPageChange: (page: number) => M,
) {
  const count = Math.ceil(sessions.length / HISTORY_PAGE_SIZE);
  const page = PaginationState.clampPage(requestedPage, count);
  const start = (page - 1) * HISTORY_PAGE_SIZE;
  return h.section.class('flex flex-col gap-3').children(
    sectionHeader(h, {
      title: 'Completed workouts',
      description: `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} logged`,
    }),
    sessions.length === 0
      ? emptyState(h, {
          title: 'No completed sessions yet',
          description: 'Finish a workout from Today to start your streak.',
        })
      : WebList.list(h).children(
          sessions.slice(start, start + HISTORY_PAGE_SIZE).map((session) =>
            WebList.listItem(h)
              .key(session.id)
              .children(
                h.div
                  .class(
                    'flex w-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3',
                  )
                  .children(
                    h.div
                      .class('flex min-w-0 flex-col gap-1')
                      .children(
                        h.span.class('text-body font-medium wrap-anywhere').children(session.title),
                        h.span
                          .class('text-caption text-fg-muted tabular-nums')
                          .children(
                            `${session.date} · ${Helpers.formatArchetypeLabel(session.archetype)} · ${session.durationMinutes} min`,
                          ),
                      ),
                    h.div
                      .class('flex items-center gap-2')
                      .children(
                        session.shortened &&
                          badge(h, { variant: 'info', size: 'sm', label: 'Shortened' }),
                        badge(h, { variant: 'success-light', size: 'sm', label: 'Completed' }),
                      ),
                  ),
              ),
          ),
        ),
    count > 1 &&
      Pagination.pagination(h, {
        count,
        page,
        siblings: 0,
        boundaries: 0,
        onPageChange,
        labels: { nav: 'Workout history pages', previous: '', next: '' },
      }),
  );
}
