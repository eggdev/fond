import type {
  IxPasswordStrengthOptions,
  IxPasswordStrengthTone,
} from '@repo/design-system/ui/ix-password-strength-options';
import * as IxPasswordStrengthState from '@repo/design-system/ui/ix-password-strength-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixPasswordStrength as ixPasswordStrengthStyles } from '@repo/design-system/ui/native/styles/ix-password-strength';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Styles = ReturnType<typeof ixPasswordStrengthStyles>;

const fillTone = (styles: Styles, tone: IxPasswordStrengthTone) => {
  if (tone === 'danger') {
    return styles.fillDanger.view;
  }
  if (tone === 'caution') {
    return styles.fillCaution.view;
  }
  if (tone === 'safe') {
    return styles.fillSafe.view;
  }
  return styles.fillNone.view;
};

const textTone = (styles: Styles, tone: IxPasswordStrengthTone) => {
  if (tone === 'danger') {
    return styles.textDanger.text;
  }
  if (tone === 'caution') {
    return styles.textCaution.text;
  }
  if (tone === 'safe') {
    return styles.textSafe.text;
  }
  return styles.textNone.text;
};

export function ixPasswordStrength<M>(h: ThemedH<M>, options: IxPasswordStrengthOptions) {
  const { value, rules, labels, showRules = true } = options;
  const styles = ixPasswordStrengthStyles(h.reads.theme);
  const evaluated = IxPasswordStrengthState.evaluateIxPasswordStrength(value, { rules, labels });
  const barTone = fillTone(styles, evaluated.tone);
  const labelTone = textTone(styles, evaluated.tone);

  return h.view.style(styles.root.view).children(
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', 'Password strength')
      .prop('accessibilityValue', {
        min: 0,
        max: evaluated.max,
        now: evaluated.score,
        text: evaluated.label,
      })
      .style(styles.meter.view)
      .children(
        globalThis.Array.from({ length: evaluated.max }, (_, index) => {
          const active = index < evaluated.score;
          return h.view
            .key(`segment-${index}`)
            .style(styles.segment.view)
            .children(
              h.view.style({
                ...styles.fill.view,
                ...barTone,
                ...(active ? undefined : styles.fillEmpty.view),
              }),
            );
        }),
      ),
    h.view
      .style(styles.meta.view)
      .children(
        h.text.style({ ...styles.label.text, ...labelTone }).children(evaluated.label),
        evaluated.guessable && h.text.style(styles.guessable.text).children('Commonly guessed'),
      ),
    showRules &&
      h.view.style(styles.rules.view).children(
        evaluated.rules.map((rule) =>
          h.view
            .key(rule.id)
            .prop('accessible', true)
            .prop('accessibilityLabel', `${rule.label}, ${rule.met ? 'met' : 'not met'}`)
            .style(styles.ruleRow.view)
            .children(
              h.view
                .style({
                  ...styles.checkBox.view,
                  ...(rule.met ? styles.checkBoxMet.view : undefined),
                })
                .children(
                  rule.met &&
                    icon(h, {
                      icon: IxPasswordStrengthState.ixPasswordCheckIcon,
                      size: 10,
                      strokeWidth: 2.2,
                      color: h.reads.theme.onAccent,
                    }),
                ),
              h.text
                .style({
                  ...styles.ruleText.text,
                  ...(rule.met ? styles.ruleTextMet.text : undefined),
                })
                .children(rule.label),
            ),
        ),
      ),
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style({ opacity: 0, height: 0 })
      .children(evaluated.announcement),
  );
}
