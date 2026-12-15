import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';

export const blockCycleProgressWeb = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    fontFamily: font.sans,
  },
  header: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[2],
  },
  name: {
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
    color: color.fg,
  },
  percent: {
    fontSize: text12,
    lineHeight: space[4],
    fontVariantNumeric: 'tabular-nums',
    color: color.fgMuted,
  },
  summary: {
    margin: 0,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
});
