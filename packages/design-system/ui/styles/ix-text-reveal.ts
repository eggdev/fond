import { color, font, leading, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixTextReveal = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.title,
    fontWeight: weight.medium,
    lineHeight: leading.title,
  },
  visual: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[1],
  },
  group: {
    display: 'flex',
    flexDirection: 'row',
  },
  unit: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.title,
    fontWeight: weight.medium,
    lineHeight: leading.title,
  },
  unitHidden: {
    opacity: 0,
  },
  unitVisible: {
    opacity: 1,
  },
  footer: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
});
