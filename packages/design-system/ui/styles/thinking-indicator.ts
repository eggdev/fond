import { color, font, size, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const thinkingIndicator = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingBlock: space[2],
    paddingInline: space[3],
    color: color.fgMuted,
    fontFamily: font.sans,
  },
  icon: { flexShrink: 0, width: size.row, height: size.row, overflow: 'visible' },
  label: {
    color: color.fg,
    fontSize: text.caption,
    lineHeight: 'var(--text-caption--line-height)',
    fontWeight: weight.medium,
  },
});
