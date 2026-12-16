import type { EventCalendarOptions } from '@repo/design-system/ui/event-calendar-options';
import * as EventCalendarState from '@repo/design-system/ui/event-calendar-state';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { button } from '@repo/design-system/ui/web/button';
import * as DataState from '@repo/design-system/ui/web/internal/data-state';
import { calendarBody } from '@repo/design-system/ui/web/internal/event-calendar-views';
import * as SchedulingParts from '@repo/design-system/ui/web/internal/scheduling-parts';
import { Html } from 'effect/ui/html';

const Control = Html.component(EventCalendarState.eventCalendarSpec).make({
  ...EventCalendarState.eventCalendarBehavior,
  view: (h, model) => {
    const scene = EventCalendarState.eventCalendarScene(h.props, model);
    const { selected } = scene;
    return h.div
      .class(SchedulingParts.cls(s.root))
      .attrs({ role: 'region', 'aria-label': scene.label })
      .children(
        SchedulingParts.toolbar(h, {
          title: scene.title,
          today: EventCalendarState.eventCalendarMessage.WentToday(),
          step: (direction) => EventCalendarState.eventCalendarMessage.Stepped({ direction }),
          viewsLabel: scene.labels.views,
          words: scene.labels,
          views: (['month', 'week', 'day', 'agenda'] as const).map((view) => ({
            label: scene.labels[view],
            active: view === scene.view,
            press: EventCalendarState.eventCalendarMessage.ViewChosen({ view }),
          })),
          extra: h.props.canCreate
            ? [
                button(h, {
                  variant: 'primary',
                  size: 'sm',
                  label: scene.labels.newEvent,
                  onPress: EventCalendarState.eventCalendarMessage.Created(),
                }),
              ]
            : [],
        }),
        h.props.status === 'error' &&
          DataState.dataError(h, {
            message: h.props.errorMessage === '' ? scene.labels.error : h.props.errorMessage,
            retryLabel: scene.labels.retry,
            onRetry: h.props.canRetry
              ? EventCalendarState.eventCalendarMessage.Retried()
              : undefined,
          }),
        h.props.status === 'loading' &&
          SchedulingParts.loadingBody(
            h,
            scene.labels.loading,
            EventCalendarState.eventCalendarLoadingShape(
              scene.view,
              h.props.dayStartHour,
              h.props.dayEndHour,
            ),
          ),
        h.props.status === 'ready' && calendarBody(h, scene),
        selected !== null &&
          SchedulingParts.detail(h, {
            color: selected.color,
            title: selected.title,
            lines: [scene.formatFull(selected.start), selected.range],
            close: EventCalendarState.eventCalendarMessage.Selected({ id: selected.id }),
            words: scene.labels,
          }),
      );
  },
});

/**
 * An event calendar: a toolbar with Today, Previous and Next, a Month, Week,
 * Day and Agenda switch and a New event button over the days of the range.
 * Selecting an event opens its details under the calendar.
 */
export function eventCalendar<M>(h: Html.H<M>, options: EventCalendarOptions<M>) {
  return Control(h, EventCalendarState.eventCalendarBindings(options));
}
