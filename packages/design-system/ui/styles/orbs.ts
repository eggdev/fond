import {
  color,
  font,
  leading,
  radius,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const orbs = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    color: color.fg,
  },
  pill: {
    gap: space[2],
    paddingBlock: space[1],
    paddingLeft: space[2],
    paddingRight: space[3],
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  glyph: {
    position: 'relative',
    flexShrink: 0,
    overflow: 'hidden',
  },
  pillLabel: {
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
});
