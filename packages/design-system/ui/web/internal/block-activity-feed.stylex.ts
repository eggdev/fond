import * as stylex from '@stylexjs/stylex';

/** Web only: the scrolling list, the ring around a badge, and the states of a row. */
export const blockActivityFeedWeb = stylex.create({
  list: { overflowY: 'auto', scrollbarWidth: 'none' },
  row: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  badgeRing: { boxShadow: '0 0 0 0.125rem var(--surface)' },
  pillRing: { boxShadow: '0 0 0 0.125rem var(--surface)' },
  quoteSpace: { display: 'block' },
  dot: {
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  dotShown: { transform: 'scale(1)' },
  dotHidden: { transform: 'scale(0)' },
  chevron: {
    flexShrink: 0,
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  chevronOpen: { transform: 'rotate(180deg)' },
  noShrink: { flexShrink: 0 },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  tab: {
    cursor: 'pointer',
    outlineStyle: 'none',
    whiteSpace: 'nowrap',
    transitionProperty: {
      default: 'background-color, color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': 'var(--fg)' } },
  },
});
