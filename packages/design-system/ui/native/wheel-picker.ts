import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { advancedPickers } from '@repo/design-system/ui/native/styles/advanced-pickers';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { WheelPickerOptions } from '@repo/design-system/ui/wheel-picker-options';
import * as WheelPickerState from '@repo/design-system/ui/wheel-picker-state';
import { ChevronDown, ChevronUp } from 'lucide';

const Control = Native.component({
  ...WheelPickerState.wheelSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...WheelPickerState.wheelState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = advancedPickers(theme);
    const { columns, label, className } = h.props;
    const pressed = { backgroundColor: theme.hover };
    const root = h.view.prop('accessibilityLabel', label).style(s.wpRoot.view);
    return (className ? root.prop('className', className) : root).children(
      ...columns.map((column) => {
        const chosen = model.indexes[column.id] ?? 0;
        const step = (name: string, delta: number, icon: typeof ChevronUp) =>
          Pressable(h, {
            onPress: WheelPickerState.wheelMessage.Step({ column: column.id, delta }),
            props: { pressedStyle: pressed },
          })
            .key(name)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${name} ${column.label}`)
            .style(s.wpStep.view)
            .children(uiIcon(h, { icon, size: 14, color: theme.fgMuted }));
        return h.view
          .key(column.id)
          .prop('accessibilityLabel', column.label)
          .style(s.wpColumn.view)
          .children(
            step('Previous', -1, ChevronUp),
            h.view
              .key('window')
              .style(s.wpWindow.view)
              .children(
                ...WheelPickerState.windowRows(column, chosen).map((row) => {
                  const option = row.index === null ? undefined : column.options[row.index];
                  const selected = row.offset === 0;
                  const style = {
                    ...s.wpRow.view,
                    ...(!selected && Math.abs(row.offset) === 1 && s.wpRowNear.view),
                    ...(!selected && Math.abs(row.offset) > 1 && s.wpRowFar.view),
                    ...(selected && s.wpRowSelected.view),
                    ...(option?.disabled && s.dim.view),
                  };
                  if (option === undefined || row.index === null) {
                    return h.view.key(`row${row.offset}`).style(style);
                  }
                  return Pressable(h, {
                    onPress: WheelPickerState.wheelMessage.Jump({
                      column: column.id,
                      index: row.index,
                    }),
                    props: { disabled: option.disabled },
                  })
                    .key(`row${row.offset}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `${column.label} ${option.label}`)
                    .prop('accessibilityState', { selected, disabled: option.disabled })
                    .style(style)
                    .children(
                      h.text
                        .style({
                          ...s.wpRowText.text,
                          ...(selected && s.wpRowSelectedText.text),
                        })
                        .children(option.label),
                    );
                }),
              ),
            step('Next', 1, ChevronDown),
          );
      }),
    );
  },
});

/**
 * Columns of options. Press Previous or Next to step a column, or press a
 * nearby row to jump to it. A column can loop (hours) or stop at its ends
 * (AM and PM).
 */
export function wheelPicker<M>(h: ThemedH<M>, options: WheelPickerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      columns: options.columns.map((column) => ({
        id: column.id,
        label: column.label,
        options: column.options.map((option) => ({
          value: option.value,
          label: option.label,
          disabled: option.disabled === true,
        })),
        infinite: column.infinite === true,
        defaultValue: column.defaultValue ?? column.options[0]?.value ?? '',
      })),
      label: options.label ?? 'Picker',
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { ValueChanged: ({ values }) => options.onValueChange?.(values) },
  });
}
