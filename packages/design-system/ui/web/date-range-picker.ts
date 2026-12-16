import type { DateRangePickerOptions } from '@repo/design-system/ui/date-range-picker-options';
import * as DateRangePickerState from '@repo/design-system/ui/date-range-picker-state';
import { datePicker as styles } from '@repo/design-system/ui/styles/date-picker';
import { field } from '@repo/design-system/ui/styles/field';
import { button } from '@repo/design-system/ui/web/button';
import { calendar } from '@repo/design-system/ui/web/calendar';
import { icon } from '@repo/design-system/ui/web/icon';
import { dateRangePickerWeb as web } from '@repo/design-system/ui/web/internal/date-range-picker.stylex';
import { pickerPopover } from '@repo/design-system/ui/web/internal/picker-popover';
import { label } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Calendar as CalendarIcon } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const Control = Html.component(DateRangePickerState.dateRangePickerSpec).make({
  ...DateRangePickerState.dateRangePickerState,
  view: (c, model) => {
    const { labels, presets, disabled, locale, min, max, numberOfMonths, className } = c.props;
    const key = c.id('date-range-picker');
    const trigger = `${key}-trigger`;
    const limits = DateRangePickerState.rangeLimits(min, max);
    const range = DateRangePickerState.shownRange(c.props, model);
    // The label shows above the trigger, as a form field's does, and names it.
    return c.div.class(css(field.item)).children(
      label(c, { htmlFor: trigger, disabled }).children(c.props.label),
      pickerPopover(c, {
        key: `${key}-popover`,
        align: 'start',
        view: (p) =>
          c.div.style({ display: 'contents' }).children(
            p
              .trigger(
                button(c, {
                  variant: 'secondary',
                  disabled,
                  className: css(
                    styles.trigger,
                    styles.rangeTrigger,
                    range?.from === undefined && styles.placeholder,
                  ),
                }),
                { disabled },
              )
              .class(className)
              .attr('id', trigger)
              .attr(
                'aria-label',
                `${c.props.label}, ${DateRangePickerState.formatDateRange(range, locale, labels)}`,
              )
              .children(
                icon(c, { icon: CalendarIcon, size: 16, className: css(styles.icon) }),
                DateRangePickerState.formatDateRange(range, locale, labels),
              ),
            p.content()?.children(
              c.div.class(css(styles.rangeBody, web.body)).children(
                presets.length !== 0 &&
                  c.div
                    .attrs({ role: 'group', 'aria-label': labels.presets })
                    .class(css(styles.presets, web.presets))
                    .children(
                      presets.map((preset) => {
                        const on = DateRangePickerState.isPresetRange(range, preset.range);
                        return c.button
                          .key(preset.label)
                          .attrs({ type: 'button', 'aria-pressed': on ? 'true' : 'false' })
                          .class(css(styles.preset, web.preset, on && styles.presetOn))
                          .on(
                            'click',
                            DateRangePickerState.dateRangePickerMessage.Preset({
                              range: preset.range,
                            }),
                          )
                          .children(preset.label);
                      }),
                    ),
                c.div.children(
                  calendar(c, {
                    key: `${key}-calendar`,
                    mode: 'range',
                    today: c.props.today,
                    selected: range,
                    month: model.month,
                    numberOfMonths: numberOfMonths ?? 2,
                    ...(limits.length === 0 ? {} : { disabled: limits }),
                    ...(min === undefined ? {} : { startMonth: min }),
                    ...(max === undefined ? {} : { endMonth: max }),
                    onMonthChange: (month) =>
                      DateRangePickerState.dateRangePickerMessage.Paged({ month }),
                    onSelect: (selected) =>
                      DateRangePickerState.dateRangePickerMessage.Picked({
                        range: DateRangePickerState.asPickedRange(selected),
                      }),
                  }),
                  range?.from !== undefined &&
                    c.div.class(css(styles.rangeFooter, web.footer)).children(
                      button(c, {
                        label: labels.clear,
                        variant: 'ghost',
                        size: 'sm',
                        onPress: DateRangePickerState.dateRangePickerMessage.Picked({
                          range: undefined,
                        }),
                      }),
                    ),
                ),
              ),
            ),
          ),
      }),
    );
  },
});

/**
 * A button that opens a range calendar in a popover, with the caller's
 * presets in a row above it. The first day
 * picked starts the range and the second ends it. The caller owns `value`
 * and hears each change as `onChange`; `min` and `max` bound the days.
 */
export function dateRangePicker<M>(h: Html.H<M>, options: DateRangePickerOptions<M>) {
  const key = options.key ?? 'date-range-picker';
  return Control(h, {
    key,
    props: DateRangePickerState.dateRangePickerProps(options),
    onEmit: { Changed: ({ range }) => options.onChange?.(range) },
  });
}
