import { Link, Pressable } from '@effect/ui-native/kit';
import type { IconButtonOptions } from '@repo/design-system/ui/icon-button-options';
import { iconButton as iconButtonStyles } from '@repo/design-system/ui/native/styles/icon-button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Target<M> = ReturnType<ThemedH<M>['view']['style']>;
export function iconButton<M>(h: ThemedH<M>, options: IconButtonOptions<M, Target<M>> = {}) {
  const styles = iconButtonStyles(h.reads.theme);
  const disabled = options.disabled === true;
  const target = options.element ?? h.view;
  const variant = options.variant ?? 'ghost';
  const size = options.size ?? 'default';
  const pressable =
    options.href !== undefined && !disabled
      ? Link(h, { href: options.href, onPress: options.onPress })
      : Pressable(h, {
          element: target,
          onPress: disabled ? undefined : options.onPress,
          props: { disabled, pressedStyle: { opacity: 0.82 } },
        });
  const control = pressable
    .prop('accessible', true)
    .prop('accessibilityRole', options.href === undefined ? 'button' : 'link')
    .prop('accessibilityState', { disabled })
    .style({
      ...styles.base.view,
      ...styles[variant].view,
      ...styles[size === 'default' ? 'defaultSize' : size].view,
      ...(options.corners === 'circle' ? styles.circle.view : {}),
      ...(disabled ? styles.disabled.view : {}),
    });
  const labelled =
    options.ariaLabel === undefined
      ? control
      : control.prop('accessibilityLabel', options.ariaLabel);
  if (options.className) {
    return labelled.prop('className', options.className);
  }
  return labelled;
}
