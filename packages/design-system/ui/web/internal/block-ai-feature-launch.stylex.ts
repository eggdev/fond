import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: the fades of the tour, list resets and the focus ring of a step dot. */
export const blockAiFeatureLaunchWeb = stylex.create({
  fade: {
    transitionProperty: { default: 'background-color, color, opacity', [motion]: 'none' },
    transitionDuration: 'var(--speed-slow)',
  },
  grow: {
    transitionProperty: { default: 'width, opacity', [motion]: 'none' },
    transitionDuration: 'var(--speed-fade-out)',
  },
  plain: { listStyleType: 'none' },
  dotButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  pulse: { animation: { default: 'var(--animate-skeleton)', [motion]: 'none' } },
});
