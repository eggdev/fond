import { Pressable, Switch as NativeSwitch } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as CheckboxState from '@repo/design-system/ui/checkbox-state';
import type { CheckboxOptions } from '@repo/design-system/ui/choice-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { choice } from '@repo/design-system/ui/native/styles/choice-group';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const CheckControl = Native.component({
  ...CheckboxState.checkSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...CheckboxState.checkState,
  view: (h, model) => {
    const { props } = h;
    const value = CheckboxState.checkValue(props, model.checked);
    const checked = value === true;
    const mixed = value === 'indeterminate';
    const disabled = props.disabled === true;
    const colors = h.reads.theme;
    const styles = checks(colors);
    const label = props.attrs?.['aria-label'] ?? props.label;
    const id = props.id ?? props.attrs?.['id'];
    const description = props.attrs?.['aria-description'];
    const labelNode =
      props.label === undefined
        ? null
        : h.text
            .style({ ...styles.row.text, ...(disabled && styles.disabled.text) })
            .children(props.label);
    const boxNode = () =>
      h.view
        .style({
          ...styles.base.view,
          ...styles.box.view,
          ...(checked && styles.on.view),
          ...(disabled && styles.disabled.view),
        })
        .children(
          (checked || mixed) &&
            icon(h, {
              size: 16,
              strokeWidth: 24 / 7,
              icon: [['path', { d: 'M3.43 10.29l6.86 6.86 10.29-10.29' }]],
              color: checked ? colors.onAccent : colors.fg,
            }),
        );
    if (props.card === true) {
      // The card is the press target: a tap anywhere on it toggles the box.
      const cardStyles = choice(colors);
      return Pressable(h, {
        props: { disabled },
        onPress: CheckboxState.CheckMessage.Changed({ checked: !checked }),
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'checkbox')
        .prop('accessibilityLabel', label)
        .prop('accessibilityHint', props.description)
        .prop('nativeID', id)
        .prop('accessibilityState', { checked: mixed ? 'mixed' : checked, disabled })
        .style({
          ...cardStyles.card.view,
          ...(checked && cardStyles.cardOn.view),
          ...(disabled && cardStyles.disabled.view),
        })
        .children(
          boxNode(),
          h.view.style(cardStyles.cardCopy.view).children(
            h.text
              .style({ ...cardStyles.cardTitle.text, ...(disabled && cardStyles.disabled.text) })
              .children(props.label ?? ''),
            props.description !== undefined &&
              h.text
                .style({
                  ...cardStyles.cardDescription.text,
                  ...(disabled && cardStyles.disabledText.text),
                })
                .children(props.description),
          ),
        );
    }
    if (props.kind === 'switch') {
      const control = NativeSwitch(h, {
        props: {
          checked,
          disabled,
          trackColor: { false: colors.line, true: colors.accent },
          thumbColor: colors.onAccent,
          iosBackgroundColor: colors.line,
        },
        onToggle: ({ checked: next }) => CheckboxState.CheckMessage.Changed({ checked: next }),
      })
        .prop('nativeID', id)
        .prop('accessibilityLabel', label)
        .prop('accessibilityHint', description);
      return labelNode === null
        ? control
        : h.view.style(styles.row.view).children(
            control,
            Pressable(h, {
              props: { disabled },
              onPress: CheckboxState.CheckMessage.Changed({ checked: !checked }),
            })
              .prop('accessible', false)
              .children(labelNode),
          );
    }
    return Pressable(h, {
      props: {
        disabled,
        ...(colors.reducedMotion ? {} : { pressedStyle: { transform: [{ scale: 0.95 }] } }),
      },
      onPress: CheckboxState.CheckMessage.Changed({ checked: !checked }),
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'checkbox')
      .prop('accessibilityLabel', label)
      .prop('accessibilityHint', description)
      .prop('nativeID', id)
      .prop('accessibilityState', { checked: mixed ? 'mixed' : checked, disabled })
      .prop('hitSlop', { top: 8, right: 8, bottom: 8, left: 8 })
      .style(styles.row.view)
      .children(boxNode(), labelNode);
  },
});

export function checkbox<M>(h: ThemedH<M>, options: CheckboxOptions<M>) {
  return CheckControl(h, CheckboxState.checkOptions('checkbox', options));
}
