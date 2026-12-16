import { color, font, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const blockProjectOverviewWeb = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    margin: 0,
    fontFamily: font.sans,
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: '5px',
  },
  term: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    fontSize: text.caption,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  dot: {
    width: space[2],
    height: space[2],
    borderRadius: '2px',
    flexShrink: 0,
  },
  value: {
    margin: 0,
    fontSize: text.caption,
    lineHeight: space[4],
    fontWeight: weight.semibold,
    color: color.fg,
  },
});
