import type { TimePickerOptions } from '@repo/design-system/ui/calendar-options';
import { timePicker as styles } from '@repo/design-system/ui/styles/time-picker';
import * as TimePickerState from '@repo/design-system/ui/time-picker-state';
import { numberField } from '@repo/design-system/ui/web/internal/time-picker.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Control = Html.component(TimePickerState.timePickerSpec).make({
  ...TimePickerState.timePickerState,
  view: (h, model) => {
    const { disabled, className, labels } = h.props;
    const time = TimePickerState.shownTime(h.props, model);
    const field = (label: string, min: string, max: string, value: number) =>
      h.input
        .attrs({
          type: 'number',
          min,
          max,
          'aria-label': label,
          disabled: disabled ? '' : undefined,
          class: stylex.props(styles.field, numberField.plain).className,
        })
        .value(TimePickerState.twoDigits(value));
    return h.div
      .attrs({ role: 'group', 'aria-label': labels.group })
      .class(stylex.props(styles.root, disabled && styles.disabled).className, className)
      .children(
        field(labels.hours, '1', '12', time.hours).on('input', ({ value }) =>
          TimePickerState.timePickerMessage.TypedHours({ value }),
        ),
        h.span.class(stylex.props(styles.colon).className).children(':'),
        field(labels.minutes, '0', '59', time.minutes).on('input', ({ value }) =>
          TimePickerState.timePickerMessage.TypedMinutes({ value }),
        ),
        h.button
          .attrs({
            type: 'button',
            disabled: disabled ? '' : undefined,
            class: stylex.props(styles.period).className,
          })
          .on('click', TimePickerState.timePickerMessage.TogglePeriod())
          .children(time.period === 'AM' ? labels.am : labels.pm),
      );
  },
});

/**
 * An `HH:MM` field with an AM/PM toggle. A caller that passes `value` and
 * `onChange` owns the time; with `value` alone it seeds the picker's own.
 */
export function timePicker<M>(h: Html.H<M>, options: TimePickerOptions<M>) {
  return Control(h, {
    key: options.key,
    props: TimePickerState.timePickerProps(options),
    onEmit: { Changed: ({ value }) => options.onChange?.(value) },
  });
}
