import * as Native from '@effect/ui-native/Native';
import type { EventCalendarOptions } from '@repo/design-system/ui/event-calendar-options';
import * as EventCalendarState from '@repo/design-system/ui/event-calendar-state';
import { button } from '@repo/design-system/ui/native/button';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { calendarBody } from '@repo/design-system/ui/native/internal/event-calendar-views';
import * as SchedulingParts from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...EventCalendarState.eventCalendarSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...EventCalendarState.eventCalendarBehavior,
  view: (h, model) => {
    const scene = EventCalendarState.eventCalendarScene(h.props, model);
    const st = scheduling(h.reads.theme);
    const { selected } = scene;
    return h.view
      .style(st.root.view)
      .prop('accessibilityLabel', scene.label)
      .children(
        SchedulingParts.toolbar(h, {
          title: scene.title,
          today: EventCalendarState.eventCalendarMessage.WentToday(),
          step: (direction) => EventCalendarState.eventCalendarMessage.Stepped({ direction }),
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
export function eventCalendar<M>(h: ThemedH<M>, options: EventCalendarOptions<M>) {
  return Control(h, EventCalendarState.eventCalendarBindings(options));
}
