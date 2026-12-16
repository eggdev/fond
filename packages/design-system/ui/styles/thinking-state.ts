import { color, font, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const thinkingState = stylex.create({
  label: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: 'var(--text-caption--line-height)',
    fontWeight: weight.medium,
  },
});
