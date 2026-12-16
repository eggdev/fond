import * as stylex from '@stylexjs/stylex';

/** Web only: each digit is a 0-9 column that slides when the digit changes. */
export const rollingNumberWeb = stylex.create({
  root: { display: 'inline-flex', fontVariantNumeric: 'tabular-nums' },
  visual: { display: 'inline-flex' },
  char: { whiteSpace: 'pre' },
  digit: { position: 'relative', display: 'inline-block', overflow: 'hidden' },
  sizer: { visibility: 'hidden' },
  column: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-drawer)',
    transitionTimingFunction: 'var(--ease-out)',
  },
});
