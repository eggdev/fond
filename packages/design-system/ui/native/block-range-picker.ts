import type { BlockRangePickerOptions } from '@repo/design-system/ui/block-range-picker-options';
import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { ChoiceControl } from '@repo/design-system/ui/native/internal/choice-control';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** Pill buttons in one radio group: the chosen pill is filled. */
export function blockRangePicker<M>(h: ThemedH<M>, options: BlockRangePickerOptions<M>) {
  const styles = blockChrome(h.reads.theme);
  return ChoiceControl(h, {
    key: options.key,
    props: ChoiceState.toggleProps({ type: 'single', value: options.value }),
    onEmit: {
      Changed: ({ values }) => {
        const [value = ''] = values;
        return value === '' ? undefined : options.onChange(value);
      },
    },
    view: (p) =>
      h.view
        .prop('accessibilityRole', 'radiogroup')
        .prop('accessibilityLabel', options.label)
        .style(styles.picker.view)
        .children(
          options.options.map((option) => {
            const checked = p.values.includes(option.value);
            return p
              .button(h.view, option.value, false)
              .key(option.value)
              .prop('accessibilityRole', 'radio')
              .prop('accessibilityLabel', option.label)
              .prop('accessibilityState', { checked })
              .style({ ...styles.pickerItem.view, ...(checked && styles.pickerItemOn.view) })
              .children(
                h.view.prop('accessible', false).style({
                  ...styles.pickerIndicator.view,
                  ...(checked && styles.pickerIndicatorOn.view),
                }),
                h.text
                  .style({
                    ...styles.pickerLabel.text,
                    ...(checked && styles.pickerLabelOn.text),
                  })
                  .children(option.label),
              );
          }),
        ),
  });
}
