import type { PasswordInputOptions } from '@repo/design-system/ui/field-options';
import * as SpecialtyInput from '@repo/design-system/ui/specialty-input';
import { specialty } from '@repo/design-system/ui/styles/specialty-input';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Eye, EyeOff } from 'lucide';

const Control = Html.component(SpecialtyInput.passwordSpec).make({
  ...SpecialtyInput.passwordState,
  view: (h, show) =>
    h.div.class(stylex.props(specialty.relative).className).children(
      h.input
        .attr('type', show ? 'text' : 'password')
        .attrs(h.props.attrs)
        .class(stylex.props(specialty.input, specialty.password).className, h.props.className),
      h.button
        .attrs({
          type: 'button',
          'aria-label': show ? 'Hide password' : 'Show password',
          'aria-pressed': show ? 'true' : 'false',
        })
        .class(stylex.props(specialty.adorn, specialty.right).className)
        .on('click', SpecialtyInput.passwordMessage.Toggled())
        .children(icon(h, { icon: show ? EyeOff : Eye, size: 16 })),
    ),
});
export function passwordInput<M>(h: Html.H<M>, options: PasswordInputOptions = {}) {
  return Control(h, {
    key: options.key,
    props: { className: options.className, attrs: options.attrs ?? {} },
  });
}
