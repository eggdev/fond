import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const loadingState = stylex.create({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 2.5)',
    width: 'fit-content',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, calc(var(--spacing) * 1))',
    gap: 'calc(var(--spacing) * 0.375)',
  },
  pixel: {
    width: space[1],
    height: space[1],
    borderRadius: 'var(--spacing-hairline)',
    backgroundColor: color.fg,
  },
  rest: { opacity: 0.15 },
  round: { borderRadius: radius.pill },
  off: { opacity: 0.07 },
  label: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    fontWeight: weight.medium,
    lineHeight: 'calc(var(--spacing) * 4.875)',
  },
  elapsed: {
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: space[3],
    lineHeight: 'calc(var(--spacing) * 4.5)',
    fontVariantNumeric: 'tabular-nums',
  },
});

/**
 * Native has no grid, so the nine pixels wrap in a row 15 points wide. Its pixels and label
 * are animated by the host, not by CSS.
 * @public
 */
export const loadingStateNative = {
  root: { width: null },
  grid: {
    display: null,
    gridTemplateColumns: null,
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 'calc(var(--spacing) * 3.75)',
  },
  elapsed: { fontVariantNumeric: null },
} as const;
