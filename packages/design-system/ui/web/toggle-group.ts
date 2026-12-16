import type { ToggleGroupOptions } from '@repo/design-system/ui/choice-options';
import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { choice } from '@repo/design-system/ui/styles/choice-group';
import * as InternalChoiceControl from '@repo/design-system/ui/web/internal/choice-control';
import type { ChoiceRoot, ChoiceLabel } from '@repo/design-system/ui/web/internal/choice-control';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function toggleGroup<M, R = never>(
  h: Html.H<M>,
  options: ToggleGroupOptions<
    M,
    ChoiceRoot<M>,
    ChoiceLabel<M>,
    Exclude<View.Content<M, R>, View.Text>
  >,
) {
  const props = ChoiceState.toggleProps(options);
  const single = props.mode === 'single';
  const toolbar = options.variant === 'toolbar';
  const pill = options.variant === 'pill';
  return InternalChoiceControl.ChoiceControl(h, {
    key: options.key,
    props,
    onEmit: {
      Changed: ({ values }) => options.onValueChange?.(single ? (values[0] ?? '') : [...values]),
    },
    view: (p) =>
      options.view({
        value: p.values,
        root: (root = {}) =>
          h.div
            .class(
              stylex.props(
                choice.toggles,
                options.spacing === '0' && choice.together,
                toolbar && choice.toolbarRoot,
                pill && choice.pillRoot,
              ).className,
              root.className ?? options.className,
            )
            .attrs({
              role: single ? 'radiogroup' : 'toolbar',
              'aria-disabled': options.disabled ? 'true' : undefined,
              'data-choice-group': '',
              tabindex: '0',
              ...options.attrs,
            })
            .onMount(InternalChoiceControl.choiceNavigation({ mode: props.mode })),
        item: (value, opt = {}) => {
          const checked = p.values.includes(value);
          const disabled = options.disabled === true || opt.disabled === true;
          const aria = checked ? 'true' : 'false';
          return h.span.class(stylex.props(choice.label).className).forward((label) =>
            p
              .button(h.button, value, disabled)
              .class(
                stylex.props(
                  choice.toggle,
                  toolbar && choice.toolbarItem,
                  pill && choice.pillItem,
                  checked && choice.on,
                  toolbar && checked && choice.toolbarOn,
                  disabled && choice.disabled,
                ).className,
                opt.className,
              )
              .attrs({
                type: 'button',
                role: single ? 'radio' : undefined,
                'aria-label': opt.label,
                'aria-checked': single ? aria : undefined,
                'aria-pressed': single ? undefined : aria,
                'data-choice-item': '',
                'data-disabled': disabled ? '' : undefined,
                'data-state': checked ? 'on' : 'off',
                tabindex: '-1',
                id: opt.id,
                ...opt.attrs,
              })
              .disabled(disabled)
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .attr('data-choice-indicator', '')
                  .class(
                    stylex.props(
                      choice.indicator,
                      toolbar && choice.toolbarIndicator,
                      pill && choice.pillIndicator,
                      checked && choice.checked,
                    ).className,
                  ),
                label,
              ),
          );
        },
      }),
  });
}
