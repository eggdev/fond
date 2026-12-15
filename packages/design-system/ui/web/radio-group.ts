import type { RadioGroupOptions } from '@repo/design-system/ui/choice-options';
import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { choice } from '@repo/design-system/ui/styles/choice-group';
import { CheckboxInput } from '@repo/design-system/ui/web/internal/checkbox-input';
import * as InternalChoiceControl from '@repo/design-system/ui/web/internal/choice-control';
import type { ChoiceRoot, ChoiceButton } from '@repo/design-system/ui/web/internal/choice-control';
import { groupCaption } from '@repo/design-system/ui/web/internal/group-caption';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function radioGroup<M, R = never>(
  h: Html.H<M>,
  options: RadioGroupOptions<
    M,
    ChoiceRoot<M>,
    ChoiceButton<M>,
    Exclude<View.Content<M, R>, View.Text>
  >,
) {
  const caption = groupCaption(h, options.key, options, options.className);
  const group = InternalChoiceControl.ChoiceControl(h, {
    key: options.key,
    props: ChoiceState.radioProps(options),
    onEmit: {
      Changed: ({ values }) =>
        values[0] === undefined ? undefined : options.onValueChange?.(values[0]),
    },
    view: (p) =>
      options.view({
        value: p.values[0] ?? null,
        root: (root = {}) =>
          h.div
            .attrs({
              role: 'radiogroup',
              'data-choice-group': '',
              'aria-required': options.required ? 'true' : 'false',
              'aria-disabled': options.disabled ? 'true' : undefined,
              tabindex: '0',
              ...caption.attrs,
              ...options.attrs,
            })
            .class(
              stylex.props(choice.radios).className,
              root.className ?? (caption.drawn ? undefined : options.className),
            )
            .onMount(InternalChoiceControl.choiceNavigation({ mode: 'radio' })),
        item: (value, opt = {}) => {
          const checked = p.values.includes(value);
          const disabled = options.disabled === true || opt.disabled === true;
          const state = checked ? 'checked' : 'unchecked';
          if (options.variant === 'card') {
            // The card is the radio button, so the whole card is the hit area. Its title names
            // it and its description describes it.
            const titleId = h.id(`${options.key}-${value}-title`);
            const descriptionId = h.id(`${options.key}-${value}-description`);
            return p
              .button(h.button, value, disabled)
              .class(
                stylex.props(choice.card, checked && choice.cardOn, disabled && choice.disabled)
                  .className,
                opt.className,
              )
              .attrs({
                type: 'button',
                role: 'radio',
                'aria-checked': checked ? 'true' : 'false',
                'aria-labelledby': titleId,
                'aria-describedby': opt.description === undefined ? undefined : descriptionId,
                'data-choice-item': '',
                'data-state': state,
                'data-disabled': disabled ? '' : undefined,
                id: opt.id,
                value,
                tabindex: '-1',
                ...opt.attrs,
              })
              .disabled(disabled)
              .onMount(
                CheckboxInput({
                  type: 'radio',
                  checked,
                  mixed: false,
                  disabled,
                  required: options.required === true,
                  name: options.name,
                  value,
                }),
              )
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(choice.radio).className)
                  .children(
                    h.span
                      .attr('data-state', state)
                      .class(stylex.props(choice.dot, checked && choice.checked).className),
                  ),
                h.span.class(stylex.props(choice.cardCopy).className).children(
                  h.span
                    .id(titleId)
                    .class(
                      stylex.props(choice.cardTitle, disabled && choice.disabledText).className,
                    )
                    .children(opt.label ?? ''),
                  opt.description !== undefined &&
                    h.span
                      .id(descriptionId)
                      .class(
                        stylex.props(choice.cardDescription, disabled && choice.disabledText)
                          .className,
                      )
                      .children(opt.description),
                ),
              );
          }
          return p
            .button(h.button, value, disabled)
            .class(stylex.props(choice.radio, disabled && choice.disabled).className, opt.className)
            .attrs({
              type: 'button',
              role: 'radio',
              'aria-checked': checked ? 'true' : 'false',
              'aria-label': opt.label,
              'data-choice-item': '',
              'data-state': state,
              'data-disabled': disabled ? '' : undefined,
              id: opt.id,
              value,
              tabindex: '-1',
              ...opt.attrs,
            })
            .disabled(disabled)
            .onMount(
              CheckboxInput({
                type: 'radio',
                checked,
                mixed: false,
                disabled,
                required: options.required === true,
                name: options.name,
                value,
              }),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .attr('data-state', state)
                .class(stylex.props(choice.dot, checked && choice.checked).className),
            );
        },
      }),
  });
  return caption.wrap(group);
}
