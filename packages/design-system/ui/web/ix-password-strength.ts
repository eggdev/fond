import type {
  IxPasswordStrengthOptions,
  IxPasswordStrengthTone,
} from '@repo/design-system/ui/ix-password-strength-options';
import * as IxPasswordStrengthState from '@repo/design-system/ui/ix-password-strength-state';
import { ixPasswordStrength as ixPasswordStrengthStyles } from '@repo/design-system/ui/styles/ix-password-strength';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixInputsBWeb } from '@repo/design-system/ui/web/internal/ix-inputs-b.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const fillTone = (tone: IxPasswordStrengthTone) => {
  if (tone === 'danger') {
    return ixPasswordStrengthStyles.fillDanger;
  }
  if (tone === 'caution') {
    return ixPasswordStrengthStyles.fillCaution;
  }
  if (tone === 'safe') {
    return ixPasswordStrengthStyles.fillSafe;
  }
  return ixPasswordStrengthStyles.fillNone;
};

const textTone = (tone: IxPasswordStrengthTone) => {
  if (tone === 'danger') {
    return ixPasswordStrengthStyles.textDanger;
  }
  if (tone === 'caution') {
    return ixPasswordStrengthStyles.textCaution;
  }
  if (tone === 'safe') {
    return ixPasswordStrengthStyles.textSafe;
  }
  return ixPasswordStrengthStyles.textNone;
};

export function ixPasswordStrength<M>(h: Html.H<M>, options: IxPasswordStrengthOptions) {
  const { value, rules, labels, showRules = true, className } = options;
  const evaluated = IxPasswordStrengthState.evaluateIxPasswordStrength(value, { rules, labels });
  const barToneStyle = fillTone(evaluated.tone);
  const labelToneStyle = textTone(evaluated.tone);

  return h.div.class(stylex.props(ixPasswordStrengthStyles.root).className, className).children(
    h.div
      .attrs({
        role: 'meter',
        'aria-label': 'Password strength',
        'aria-valuemin': '0',
        'aria-valuemax': String(evaluated.max),
        'aria-valuenow': String(evaluated.score),
        'aria-valuetext': evaluated.label,
      })
      .class(stylex.props(ixPasswordStrengthStyles.meter).className)
      .children(
        globalThis.Array.from({ length: evaluated.max }, (_, index) => {
          const active = index < evaluated.score;
          return h.div
            .key(`segment-${index}`)
            .class(stylex.props(ixPasswordStrengthStyles.segment).className)
            .children(
              h.span.class(
                stylex.props(
                  ixPasswordStrengthStyles.fill,
                  barToneStyle,
                  !active && ixPasswordStrengthStyles.fillEmpty,
                  ixInputsBWeb.pwFill,
                  active && ixInputsBWeb.pwFillActive,
                ).className,
              ),
            );
        }),
      ),
    h.div
      .class(stylex.props(ixPasswordStrengthStyles.meta).className)
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixPasswordStrengthStyles.label, labelToneStyle).className)
          .children(evaluated.label),
        evaluated.guessable &&
          h.span
            .attr('aria-hidden', 'true')
            .class(stylex.props(ixPasswordStrengthStyles.guessable).className)
            .children('Commonly guessed'),
      ),
    showRules &&
      h.ul
        .class(stylex.props(ixPasswordStrengthStyles.rules, ixInputsBWeb.pwRules).className)
        .children(
          evaluated.rules.map((rule) =>
            h.li
              .key(rule.id)
              .class(stylex.props(ixPasswordStrengthStyles.ruleRow).className)
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    stylex.props(
                      ixPasswordStrengthStyles.checkBox,
                      rule.met && ixPasswordStrengthStyles.checkBoxMet,
                      ixInputsBWeb.pwCheckBox,
                    ).className,
                  )
                  .children(
                    rule.met &&
                      icon(h, {
                        icon: IxPasswordStrengthState.ixPasswordCheckIcon,
                        size: 10,
                        strokeWidth: 2.2,
                      }),
                  ),
                h.span
                  .class(
                    stylex.props(
                      ixPasswordStrengthStyles.ruleText,
                      rule.met && ixPasswordStrengthStyles.ruleTextMet,
                      ixInputsBWeb.pwRuleText,
                    ).className,
                  )
                  .children(rule.label),
                h.span
                  .class(stylex.props(ixInputsBWeb.srOnly).className)
                  .children(rule.met ? 'met' : 'not met'),
              ),
          ),
        ),
    h.p
      .attrs({ role: 'status', 'aria-live': 'polite' })
      .class(stylex.props(ixInputsBWeb.srOnly).className)
      .children(evaluated.announcement),
  );
}
