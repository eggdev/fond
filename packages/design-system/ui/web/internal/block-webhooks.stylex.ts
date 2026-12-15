import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: list resets, split grid, scrolling code boxes and spin animation. */
export const blockWebhooksWeb = stylex.create({
  listReset: { listStyleType: 'none', margin: 0, padding: 0 },
  rowButton: { textAlign: 'left' },
  splitGrid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 7fr)',
    gap: '2rem',
  },
  scrollBox: {
    overflow: 'auto',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  breakAll: { wordBreak: 'break-all' },
  preText: { whiteSpace: 'pre' },
  spin: { animation: { default: 'var(--animate-spin)', [motion]: 'none' } },
  tabsAuto: { width: 'auto' },
});
