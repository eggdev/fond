import type { InputGroupOptions } from '@repo/design-system/ui/input-group-options';
import { inputGroup as inputGroupStyles } from '@repo/design-system/ui/styles/input-group';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function inputGroup<M, R = never>(
  h: Html.H<M>,
  options: InputGroupOptions<View.Input<M, R>, ReturnType<Html.H<M>['input']['attr']>>,
) {
  const size = options.size === 'sm' ? 'compact' : 'regular';
  const control = options.error ? options.children.attr('aria-invalid', 'true') : options.children;
  const addon = (side: 'leading' | 'trailing', content: View.Input<M, R>) =>
    h.span
      .class(
        stylex.props(inputGroupStyles.addon, inputGroupStyles[side], inputGroupStyles[size])
          .className,
      )
      .children(content);
  return h.label
    .class(
      stylex.props(
        inputGroupStyles.frame,
        options.size === 'sm' && inputGroupStyles.small,
        options.error && inputGroupStyles.error,
        options.disabled && inputGroupStyles.disabled,
      ).className,
      options.className,
    )
    .attrs(options.attrs ?? {})
    .children(
      options.prefix && addon('leading', options.prefix),
      h.span
        .class(
          stylex.props(inputGroupStyles.input, options.disabled && inputGroupStyles.inputDisabled)
            .className,
        )
        .children(
          control.class(stylex.props(inputGroupStyles.control).className).style({
            width: '100%',
            height: '100%',
            backgroundColor: 'transparent',
            borderWidth: '0',
            boxShadow: 'none',
            borderRadius: '0',
          }),
        ),
      options.suffix && addon('trailing', options.suffix),
    );
}
