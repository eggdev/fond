import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/** Web-only motion, inline entity layout, cursor, and tabular numerals for InsightCards. */
export const insightCardsWeb = stylex.create({
  pageEnter: {
    animationName: { default: fadeIn, [reduced]: 'none' },
    animationDuration: '250ms',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  interactive: { cursor: 'pointer', textAlign: 'start' },
  entityInline: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    verticalAlign: 'baseline',
  },
  dotInline: { display: 'inline-block' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  proseReset: { marginBottom: 0 },
});
