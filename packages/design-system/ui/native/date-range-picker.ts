import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DateRangePickerOptions } from '@repo/design-system/ui/date-range-picker-options';
import * as DateRangePickerState from '@repo/design-system/ui/date-range-picker-state';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import { calendar } from '@repo/design-system/ui/native/calendar';
import { icon } from '@repo/design-system/ui/native/icon';
import { label as uiLabel } from '@repo/design-system/ui/native/label';
import { button } from '@repo/design-system/ui/native/styles/button';
import { datePicker } from '@repo/design-system/ui/native/styles/date-picker';
import { field } from '@repo/design-system/ui/native/styles/field';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Calendar as CalendarIcon } from 'lucide';

const Control = Native.component({
  ...DateRangePickerState.dateRangePickerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...DateRangePickerState.dateRangePickerState,
  view: (h, model) => {
    const { labels, presets, disabled, locale, min, max, numberOfMonths, today } = h.props;
    const { theme } = h.reads;
    const s = datePicker(theme);
    const b = button(theme);
    const limits = DateRangePickerState.rangeLimits(min, max);
    const range = DateRangePickerState.shownRange(h.props, model);
    const label = DateRangePickerState.formatDateRange(range, locale, labels);
    const trigger = disabled
      ? h.view
      : Pressable(h, {
          onPress: DateRangePickerState.dateRangePickerMessage.SetOpen({ open: true }),
        });
    const id = h.id('date-range-picker');
    // The label shows above the trigger, as a form field's does.
    return h.view.style(field(theme).item.view).children(
      uiLabel(h, { htmlFor: id, disabled }).children(h.props.label),
      trigger
        .prop('nativeID', id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${h.props.label}, ${label}`)
        .prop('accessibilityState', { disabled, expanded: model.open })
        .style({
          ...b.base.view,
          ...b.secondary.view,
          ...b.regular.view,
          ...s.trigger.view,
          ...s.rangeTrigger.view,
          ...(disabled ? b.disabled.view : {}),
        })
        .children(
          h.view
            .style(s.icon.view)
            .children(icon(h, { icon: CalendarIcon, size: 16, color: theme.fgMuted })),
          h.text
            .style({
              ...b.base.text,
              ...b.secondary.text,
              ...s.trigger.text,
              ...(range?.from === undefined ? s.placeholder.text : {}),
            })
            .children(label),
        ),
      model.open &&
        Modal(h, {
          onRequestClose: DateRangePickerState.dateRangePickerMessage.SetOpen({ open: false }),
          transparent: true,
          animationType: theme.reducedMotion ? 'none' : 'fade',
          statusBarTranslucent: true,
        }).children(
          h.view.style({ flex: 1 }).children(
            Pressable(h, {
              onPress: DateRangePickerState.dateRangePickerMessage.SetOpen({ open: false }),
            })
              .prop('accessible', false)
              .style(s.backdrop.view),
            h.view
              .prop('pointerEvents', 'box-none')
              .style(s.modal.view)
              .children(
                h.view
                  .prop('accessibilityViewIsModal', true)
                  .style({ ...s.sheet.view, ...s.rangeBody.view })
                  .children(
                    presets.length !== 0 &&
                      h.view
                        .prop('accessibilityLabel', labels.presets)
                        .style(s.presets.view)
                        .children(
                          presets.map((preset) => {
                            const on = DateRangePickerState.isPresetRange(range, preset.range);
                            return Pressable(h, {
                              onPress: DateRangePickerState.dateRangePickerMessage.Preset({
                                range: preset.range,
                              }),
                              props: { hitSlop: 6 },
                            })
                              .key(preset.label)
                              .prop('accessible', true)
                              .prop('accessibilityRole', 'button')
                              .prop('accessibilityLabel', preset.label)
                              .prop('accessibilityState', { selected: on })
                              .style({ ...s.preset.view, ...(on ? s.presetOn.view : {}) })
                              .children(
                                h.text
                                  .style({ ...s.preset.text, ...(on ? s.presetOn.text : {}) })
                                  .children(preset.label),
                              );
                          }),
                        ),
                    calendar(h, {
                      key: 'calendar',
                      mode: 'range',
                      today,
                      selected: range,
                      month: model.month,
                      numberOfMonths: numberOfMonths ?? 1,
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
                      h.view.style(s.rangeFooter.view).children(
                        uiButton(h, {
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
    );
  },
});

/**
 * A button that opens a range calendar in a modal, with the caller's presets
 * above it. The first day picked starts the range and the second ends it.
 * The caller owns `value` and hears each change as `onChange`.
 */
export function dateRangePicker<M>(h: ThemedH<M>, options: DateRangePickerOptions<M>) {
  return Control(h, {
    key: options.key ?? 'date-range-picker',
    props: DateRangePickerState.dateRangePickerProps(options),
    onEmit: { Changed: ({ range }) => options.onChange?.(range) },
  });
}
