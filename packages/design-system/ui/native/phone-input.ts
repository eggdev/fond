import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { phoneInput as phoneInputStyles } from '@repo/design-system/ui/native/styles/phone-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { PhoneInputOptions } from '@repo/design-system/ui/phone-input-options';
import * as PhoneInputState from '@repo/design-system/ui/phone-input-state';
import { ChevronDown } from 'lucide';

const Control = Native.component({
  ...PhoneInputState.phoneInputSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...PhoneInputState.phoneInputState,
  view: (h, model) => {
    const { value, placeholder, disabled, className } = h.props;
    const styles = phoneInputStyles(h.reads.theme);
    const country = PhoneInputState.countryOf(model.country);
    const dim = disabled ? styles.disabled.view : {};
    return h.view
      .prop('className', className)
      .style(styles.root.view)
      .children(
        Pressable(h, { onPress: PhoneInputState.PhoneMessage.Toggled(), props: { disabled } })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Country code ${country.dial}`)
          .prop('accessibilityState', { disabled, expanded: model.open })
          .style({ ...styles.selector.view, ...dim })
          .children(
            h.text
              .style({ ...styles.selector.text, ...(disabled && styles.disabled.text) })
              .children(country.dial),
            icon(h, {
              icon: ChevronDown,
              size: 14,
              color: disabled ? h.reads.theme.disabledFg : h.reads.theme.fgMuted,
            }),
          ),
        h.input
          .value(value)
          .prop('placeholder', placeholder)
          .prop('placeholderTextColor', styles.field.placeholderTextColor)
          .prop('accessibilityLabel', placeholder)
          .prop('keyboardType', 'phone-pad')
          .prop('textContentType', 'telephoneNumber')
          .prop('editable', !disabled)
          .style({
            ...styles.field.view,
            ...styles.field.text,
            ...dim,
            ...(disabled && styles.disabled.text),
          })
          .on('input', ({ value: next }: { value: string }) =>
            PhoneInputState.PhoneMessage.Typed({ value: next }),
          ),
        model.open &&
          h.view
            .forward((node) =>
              Modal(h, {
                onRequestClose: PhoneInputState.PhoneMessage.PressedOutside(),
                animationType: 'fade',
                transparent: true,
              }).children(node),
            )
            .style(styles.modal.view)
            .children(
              Pressable(h, { onPress: PhoneInputState.PhoneMessage.PressedOutside() })
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Close country list')
                .style(styles.backdrop.view),
              h.view.style(styles.list.view).children(
                h.scroll.style(styles.scroll.view).children(
                  PhoneInputState.countries.map((c) =>
                    Pressable(h, {
                      onPress: PhoneInputState.PhoneMessage.Selected({ code: c.code }),
                    })
                      .key(c.code)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', `${c.name} ${c.dial}`)
                      .prop('accessibilityState', { selected: country.code === c.code })
                      .style(styles.item.view)
                      .children(
                        h.text.style(styles.dial.text).children(c.dial),
                        h.text
                          .style({
                            ...styles.item.text,
                            ...(country.code === c.code && styles.selected.text),
                          })
                          .children(c.name),
                      ),
                  ),
                ),
              ),
            ),
      );
  },
});

/**
 * Phone number input with a country code selector. `value` is the number: the
 * component only reports `onChange`. On native the country list opens as a
 * modal that a press outside it, or the back request, closes.
 */
export function phoneInput<M>(h: ThemedH<M>, options: PhoneInputOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value ?? '',
      defaultCountry: options.defaultCountry ?? 'US',
      placeholder: options.placeholder ?? 'Phone number',
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { Changed: ({ value }) => options.onChange?.(value) },
  });
}
