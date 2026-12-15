import * as stylex from '@stylexjs/stylex';

/** Web only: the reason cards' hover and focus ring, list markers, the hold button's clip and its fill's transition. */
export const blockCancelFlowWeb = stylex.create({
  steps: { listStyleType: 'none' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  reason: {
    cursor: 'pointer',
    textAlign: 'left',
    outlineStyle: 'none',
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--hover)' },
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: {
      default: 'background-color, border-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  reasonOn: { boxShadow: '0 0 0 1px var(--focus)' },
  list: { listStyleType: 'disc' },
  hold: { overflow: 'hidden', userSelect: 'none', touchAction: 'none' },
  fill: { pointerEvents: 'none' },
});
