import { color, font, leading, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Layout and tokens shared by web and native. Motion lives in each platform's own file. */
export const textEffects = stylex.create({
  scramble: {
    color: color.fg,
    fontFamily: font.mono,
    fontSize: text.label,
    lineHeight: leading.label,
  },
  shimmer: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.title,
    fontWeight: weight.medium,
    lineHeight: leading.title,
  },
  flip: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.title,
    fontWeight: weight.medium,
    lineHeight: leading.title,
  },
  flipWord: { color: color.fg, minWidth: 'calc(var(--spacing) * 24)' },
});
