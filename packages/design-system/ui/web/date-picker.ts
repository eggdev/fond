import type { DatePickerOptions } from '@repo/design-system/ui/calendar-options';
import * as DatePickerState from '@repo/design-system/ui/date-picker-state';
import { datePicker as styles } from '@repo/design-system/ui/styles/date-picker';
import { button } from '@repo/design-system/ui/web/button';
import { calendar } from '@repo/design-system/ui/web/calendar';
import { icon } from '@repo/design-system/ui/web/icon';
import { pickerPopover } from '@repo/design-system/ui/web/internal/picker-popover';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Calendar as CalendarIcon } from 'lucide';

/**
 * shadcn's Date Picker: a button that opens a single-day calendar in a
 * popover. The button shows `value`; without `onChange` the calendar keeps
 * its own selection, as react-day-picker does without `onSelect`.
 */
export function datePicker<M>(h: Html.H<M>, options: DatePickerOptions<M>) {
  const {
    key = 'date-picker',
    today,
    value,
    onChange,
    placeholder = 'Pick a date',
    locale,
    disabled,
    className,
  } = options;
  return pickerPopover(h, {
    key,
    align: 'start',
    view: (p) =>
      h.div.style({ display: 'contents' }).children(
        p
          .trigger(
            button(h, {
              variant: 'secondary',
              disabled: disabled === true,
              className: stylex.props(styles.trigger, value === undefined && styles.placeholder)
                .className,
            }),
            { disabled },
          )
          .class(className)
          .children(
            icon(h, {
              icon: CalendarIcon,
              size: 16,
              className: stylex.props(styles.icon).className,
            }),
            value === undefined ? placeholder : DatePickerState.formatLongDate(value, locale),
          ),
        p.content()?.children(
          calendar(h, {
            key: `${key}-calendar`,
            mode: 'single',
            today,
            selected: value,
            ...(onChange === undefined
              ? {}
              : { onSelect: (date) => onChange(date instanceof Date ? date : undefined) }),
          }),
        ),
      ),
  });
}
