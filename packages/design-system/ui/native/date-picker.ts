import type { DatePickerOptions } from '@repo/design-system/ui/calendar-options';
import { DatePickerControl } from '@repo/design-system/ui/native/internal/date-picker-control';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * shadcn's Date Picker on native: a button that opens a single-day calendar
 * in a modal. The button shows `value`; without `onChange` the calendar keeps
 * its own selection.
 */
export function datePicker<M>(h: ThemedH<M>, options: DatePickerOptions<M>) {
  const {
    key = 'date-picker',
    today,
    value,
    onChange,
    placeholder = 'Pick a date',
    locale,
    disabled,
  } = options;
  return DatePickerControl(h, {
    key,
    props: {
      id: key,
      today,
      value,
      placeholder,
      locale,
      disabled: disabled === true,
      controlled: onChange !== undefined,
    },
    onEmit: { Changed: ({ date }) => onChange?.(date) },
  });
}
