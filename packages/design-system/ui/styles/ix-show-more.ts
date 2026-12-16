import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixShowMore = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[5],
  },
  region: {
    overflow: 'hidden',
    borderRadius: radius.control,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
  },
  footer: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    height: space[8],
    marginTop: space[2],
  },
  toggle: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: space[8],
    paddingInline: 'calc(var(--spacing) * 2.5)',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  toggleLabel: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  chevron: {
    flexShrink: 0,
    color: color.fgMuted,
  },
});
