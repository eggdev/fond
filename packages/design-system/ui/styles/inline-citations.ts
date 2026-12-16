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

export const inlineCitations = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: space[3] },
  prose: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: leading.body,
  },
  /** A native paragraph is a row that wraps, since a pressable badge cannot sit inside a text run. */
  line: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  badge: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[5],
    height: space[5],
    marginInline: space[1],
    borderRadius: radius.control,
    backgroundColor: color.press,
  },
  badgeText: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.semibold,
    lineHeight: leading.caption,
  },
  missing: { backgroundColor: color.surface },
  card: { display: 'flex', flexDirection: 'column', gap: space[1] },
  cardTitle: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: leading.label,
  },
  cardHost: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  cardExcerpt: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
  },
  cardAction: { display: 'flex', flexDirection: 'row', marginTop: space[2] },
  footer: {
    display: 'flex',
    flexDirection: 'column',
    paddingTop: space[2],
    borderTopWidth: size.hairline,
    borderTopColor: color.line,
  },
});
