import { button } from '@repo/design-system/ui/styles/button';
import { onboardingPanel as s } from '@repo/design-system/ui/web/internal/onboarding-panel.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const kinds = {
  step: [button.primary, s.stepButton],
  skip: [button.primary, s.skip],
  back: [button.outline, s.back],
  next: [button.primary, s.next],
} as const;

/**
 * A button of the onboarding card, such as Next or a reached step. It takes the
 * Button styles and its own in one `stylex.props` call, so its own always win.
 * Two separate classes for one property would leave the winner to the order of
 * the style sheet.
 */
export function onboardingButton<M>(
  h: Html.H<M>,
  kind: keyof typeof kinds,
  options: { readonly disabled?: boolean } = {},
) {
  const disabled = options.disabled === true;
  const [variant, own] = kinds[kind];
  const element = h.button
    .attrs({ type: 'button' })
    .class(
      stylex.props(button.base, button.regular, variant, own, disabled && button.disabled)
        .className,
    );
  return disabled ? element.attrs({ disabled: '' }) : element;
}
