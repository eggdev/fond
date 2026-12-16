import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const ring = 'var(--shadow-ring)';

/** Web only: hover and focus states, the focus ring of a request, the spinner, the tight tracking of titles and truncation. */
export const blockAgentApprovalsWeb = stylex.create({
  tight: { letterSpacing: '-0.01em' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  spin: { animation: { default: 'var(--animate-spin)', [motion]: 'none' } },
  detail: {
    outlineStyle: 'none',
    boxShadow: {
      default: null,
      ':focus-visible': 'inset 0 0 0 1px color-mix(in oklch, var(--accent) 70%, transparent)',
    },
  },
  press: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: { default: 'background-color, color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    boxShadow: { default: null, ':focus-visible': ring },
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'var(--hover)' },
    },
    color: {
      default: null,
      ':hover': { default: null, [hover]: 'var(--fg)' },
    },
  },
  row: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: { default: 'background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    boxShadow: { default: null, ':focus-visible': 'inset 0 0 0 2px var(--focus)' },
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'color-mix(in oklch, var(--hover) 50%, transparent)' },
      ':focus-visible': 'color-mix(in oklch, var(--hover) 50%, transparent)',
    },
  },
  empty: { outlineStyle: 'none' },
});
