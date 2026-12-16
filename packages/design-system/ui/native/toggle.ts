import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { toggle as toggleStyles } from '@repo/design-system/ui/native/styles/toggle';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ToggleOptions } from '@repo/design-system/ui/options';
import * as ToggleState from '@repo/design-system/ui/toggle-state';
import type { View } from 'effect/ui';

const ToggleControl = Native.component({
  ...ToggleState.toggleSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({ pressed: $.props.defaultPressed ?? false }),
  update: {
    Pressed: ($) => {
      if ($.props.disabled) {
        return $.model;
      }
      const pressed = !($.props.pressed ?? $.model.pressed);
      return ($.props.pressed === undefined ? $.evolve({ pressed }) : $).emit(
        ToggleState.ToggleEvent.Changed({ pressed }),
      );
    },
  },
  view: (h, model) => {
    const pressed = h.props.pressed ?? model.pressed;
    const disabled = h.props.disabled ?? false;
    const outline = h.props.variant === 'outline';
    const size = h.props.size === 'default' ? 'regular' : (h.props.size ?? 'regular');
    const styles = toggleStyles(h.reads.theme);
    return Pressable(h, { props: { disabled }, onPress: ToggleState.ToggleMessage.Pressed() })
      .prop('accessible', true)
      .prop('accessibilityRole', 'togglebutton')
      .prop('accessibilityState', { checked: pressed, disabled })
      .prop('accessibilityLabel', h.props.attrs?.['aria-label'])
      .style({
        ...styles.base.view,
        ...styles[size].view,
        ...(outline && styles.outline.view),
        ...(pressed && styles.selected.view),
        ...(disabled && styles.disabled.view),
      })
      .children(
        h.text
          .style({
            ...styles.base.text,
            ...(pressed && styles.selected.text),
            ...(disabled && styles.disabled.text),
          })
          .children(h.slots.label),
      );
  },
});

export function toggle<M, R = never>(h: ThemedH<M>, options: ToggleOptions<M, View.Input<M, R>>) {
  const { key, onPressedChange, children, ...props } = options;
  return ToggleControl(h, {
    key,
    props,
    slots: { label: children },
    onEmit: { Changed: ({ pressed }) => onPressedChange?.(pressed) },
  });
}
