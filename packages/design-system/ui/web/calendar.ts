import type { CalendarOptions } from '@repo/design-system/ui/calendar-options';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import type { CalendarWebParts } from '@repo/design-system/ui/web/internal/calendar-day';
import type {
  CalendarChild,
  CalendarComponents,
  CalendarH,
} from '@repo/design-system/ui/web/internal/calendar-parts';
import { renderCalendar } from '@repo/design-system/ui/web/internal/calendar-render';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

// shadcn's Calendar over react-day-picker 9: one, several or a range of days,
// dropdown captions, week numbers, locales and time zones, keyboard focus
// that walks the grid, and parts a caller can redraw through `components`.

const webPartsSchema = Schema.declare(
  (input): input is CalendarWebParts => typeof input === 'object' && input !== null,
);

const Control = Html.component({
  ...CalendarState.calendarSpec,
  props: Schema.Struct({
    settings: CalendarState.calendarSpec.props.fields.settings,
    web: webPartsSchema,
  }),
}).make({
  ...CalendarState.calendarState,
  view: (h, model) => renderCalendar(h, h.props.settings, h.props.web, model),
});

/**
 * ```ts
 * Calendar(h, {
 *   today,
 *   mode: 'single',
 *   selected: model.date,
 *   onSelect: (date) => Message.PickedDate({ date }),
 * })
 * ```
 */
export function calendar<M>(
  h: Html.H<M>,
  options: CalendarOptions<M, CalendarComponents, (h: CalendarH) => CalendarChild>,
) {
  const { components, footer, className, style, styles, modifiersStyles, ...settings } = options;
  return Control(h, {
    key: options.key,
    props: { settings, web: { components, footer, className, style, styles, modifiersStyles } },
    onEmit: {
      Selected: ({ value, date, modifiers, key }) =>
        options.onSelect?.(value, date, modifiers, { key }),
      MonthChanged: ({ month }) => options.onMonthChange?.(month),
      PreviousClicked: ({ month }) => options.onPrevClick?.(month),
      NextClicked: ({ month }) => options.onNextClick?.(month),
      DayClicked: ({ date, modifiers, key }) => options.onDayClick?.(date, modifiers, { key }),
      DayFocused: ({ date, modifiers }) => options.onDayFocus?.(date, modifiers),
      DayBlurred: ({ date, modifiers }) => options.onDayBlur?.(date, modifiers),
      DayKeyDown: ({ date, modifiers, key }) => options.onDayKeyDown?.(date, modifiers, { key }),
      DayMouseEnter: ({ date, modifiers, key }) =>
        options.onDayMouseEnter?.(date, modifiers, { key }),
      DayMouseLeave: ({ date, modifiers, key }) =>
        options.onDayMouseLeave?.(date, modifiers, { key }),
    },
  });
}
