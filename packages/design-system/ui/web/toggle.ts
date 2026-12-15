import type { ToggleOptions } from '@repo/design-system/ui/options';
import { toggle as toggleStyles } from '@repo/design-system/ui/styles/toggle';
import * as ToggleState from '@repo/design-system/ui/toggle-state';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Toggle as KitToggle } from 'effect/ui/kit';

const ToggleControl = Html.component(ToggleState.toggleSpec).make({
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
    return KitToggle(h, {
      props: { pressed, disabled },
      onToggle: () => ToggleState.ToggleMessage.Pressed(),
    })
      .attrs(h.props.attrs ?? {})
      .attr('data-state', pressed ? 'on' : 'off')
      .class(
        stylex.props(
          toggleStyles.base,
          toggleStyles[size],
          outline && toggleStyles.outline,
          pressed && toggleStyles.selected,
          disabled && toggleStyles.disabled,
        ).className,
        h.props.className,
      )
      .children(h.slots.label);
  },
});

export function toggle<M, R = never>(h: Html.H<M>, options: ToggleOptions<M, View.Input<M, R>>) {
  const { key, onPressedChange, children, ...props } = options;
  return ToggleControl(h, {
    key,
    props,
    slots: { label: children },
    onEmit: { Changed: ({ pressed }) => onPressedChange?.(pressed) },
  });
}
