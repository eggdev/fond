import * as stylex from '@stylexjs/stylex';

/** Web only: resets, the plan option's hover and checked wash, the meter fill's slide and the download link's hover. */
export const blockBillingOverviewWeb = stylex.create({
  listReset: { listStyleType: 'none' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  cursor: { cursor: 'pointer' },
  tight: { letterSpacing: 'var(--tracking-tight)' },
  planOptionHover: {
    backgroundColor: {
      default: null,
      ':hover': {
        default: null,
        '@media (hover: hover)': 'color-mix(in oklab, var(--press) 50%, transparent)',
      },
    },
  },
  planOptionOn: { backgroundColor: 'color-mix(in oklab, var(--accent) 10%, transparent)' },
  fill: {
    transitionProperty: { default: 'width', '@media (prefers-reduced-motion: reduce)': 'none' },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  link: {
    textDecoration: 'none',
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--press)' },
    },
  },
  linkHover: {
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': 'var(--fg)' } },
  },
  widest: { letterSpacing: '0.1em' },
  grid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      '@media (min-width: 768px)': 'minmax(0, 1.15fr) minmax(0, 1fr)',
    },
  },
  ruleBeside: { borderRightWidth: { default: 0, '@media (min-width: 768px)': 1 } },
  formPair: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
});
