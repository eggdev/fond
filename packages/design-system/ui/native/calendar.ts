import * as Native from '@effect/ui-native/Native';
import type { CalendarOptions } from '@repo/design-system/ui/calendar-options';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import type {
  NativeCalendarChild,
  NativeCalendarComponents,
  NativeCalendarH,
} from '@repo/design-system/ui/native/internal/calendar-parts';
import type { CalendarNativeParts } from '@repo/design-system/ui/native/internal/calendar-render';
import { renderNativeCalendar } from '@repo/design-system/ui/native/internal/calendar-render';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';

// shadcn's Calendar on native: the same selection, matchers, captions, week
// numbers, locales and time zones as web, drawn with pressable days. A press
// takes the place of the keyboard; a dropdown caption opens an option sheet.

const nativePartsSchema = Schema.declare(
  (input): input is CalendarNativeParts => typeof input === 'object' && input !== null,
);

const Control = Native.component({
  ...CalendarState.calendarSpec,
  props: Schema.Struct({
    settings: CalendarState.calendarSpec.props.fields.settings,
    parts: nativePartsSchema,
  }),
  reads: Theme.nativeThemeReads,
}).make({
  ...CalendarState.calendarState,
  view: (h, model) => renderNativeCalendar(h, h.props.settings, h.props.parts, model),
});

export function calendar<M>(
  h: ThemedH<M>,
  options: CalendarOptions<
    M,
    NativeCalendarComponents,
    (h: NativeCalendarH) => NativeCalendarChild,
    Native.TextStyle
  >,
) {
  const { components, footer, style, styles, modifiersStyles, ...settings } = options;
  return Control(h, {
    key: options.key,
    props: { settings, parts: { components, footer, style, styles, modifiersStyles } },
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
