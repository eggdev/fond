import type { PhoneInputOptions } from '@repo/design-system/ui/phone-input-options';
import * as PhoneInputState from '@repo/design-system/ui/phone-input-state';
import { phoneInput as phoneInputStyles } from '@repo/design-system/ui/styles/phone-input';
import { icon } from '@repo/design-system/ui/web/icon';
import { OutsidePress } from '@repo/design-system/ui/web/internal/phone-input-outside';
import { phoneInputWeb } from '@repo/design-system/ui/web/internal/phone-input.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown } from 'lucide';

const Control = Html.component(PhoneInputState.phoneInputSpec).make({
  ...PhoneInputState.phoneInputState,
  view: (h, model) => {
    const { value, placeholder, label, disabled, className } = h.props;
    const country = PhoneInputState.countryOf(model.country);
    const listId = h.id('countries');
    return h.div
      .class(stylex.props(phoneInputStyles.root).className, className)
      .onMount(OutsidePress({}))
      .children(
        h.button
          .attrs({
            type: 'button',
            'aria-haspopup': 'true',
            'aria-expanded': model.open ? 'true' : 'false',
            'aria-controls': model.open ? listId : undefined,
          })
          .disabled(disabled)
          .class(
            stylex.props(phoneInputStyles.selector, disabled && phoneInputStyles.disabled)
              .className,
          )
          .on('click', PhoneInputState.PhoneMessage.Toggled())
          .children(
            h.span.children(country.dial),
            h.span
              .class(stylex.props(phoneInputStyles.chevron).className)
              .children(icon(h, { icon: ChevronDown, size: 14 })),
          ),
        h.input
          .attrs({
            type: 'tel',
            autocomplete: 'tel',
            'aria-label': label ?? placeholder,
            placeholder,
          })
          .value(value)
          .disabled(disabled)
          .class(
            stylex.props(phoneInputStyles.field, disabled && phoneInputStyles.disabled).className,
          )
          .on('input', ({ value: next }) => PhoneInputState.PhoneMessage.Typed({ value: next })),
        model.open &&
          h.div
            .attr('id', listId)
            .class(stylex.props(phoneInputStyles.list, phoneInputWeb.list).className)
            .children(
              PhoneInputState.countries.map((c) =>
                h.button
                  .key(c.code)
                  .attr('type', 'button')
                  .class(
                    stylex.props(
                      phoneInputStyles.item,
                      country.code === c.code && phoneInputStyles.selected,
                    ).className,
                  )
                  .on('click', PhoneInputState.PhoneMessage.Selected({ code: c.code }))
                  .children(
                    h.span.class(stylex.props(phoneInputStyles.dial).className).children(c.dial),
                    h.span
                      .class(stylex.props(phoneInputStyles.name, phoneInputWeb.name).className)
                      .children(c.name),
                  ),
              ),
            ),
      );
  },
});

/**
 * Phone number input with a country code selector. `value` is the number: the
 * component only reports `onChange`. The country and the open list are its own state.
 *
 * ```ts
 * PhoneInput(h, { value: model.phone, onChange: (value) => Message.ChangedPhone({ value }) })
 * ```
 */
export function phoneInput<M>(h: Html.H<M>, options: PhoneInputOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value ?? '',
      defaultCountry: options.defaultCountry ?? 'US',
      placeholder: options.placeholder ?? 'Phone number',
      ...(options.label === undefined ? {} : { label: options.label }),
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { Changed: ({ value }) => options.onChange?.(value) },
  });
}
