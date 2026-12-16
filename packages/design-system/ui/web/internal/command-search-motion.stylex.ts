import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the search's pieces fade in as they appear. The native host draws
 * them without it, so none of this reaches `styles/`, whose generator runs
 * every file there for native.
 */
const reduced = '@media (prefers-reduced-motion: reduce)';
const fade = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

export const fadeIn = stylex.create({
  clear: {
    animationName: { default: fade, [reduced]: 'none' },
    animationDuration: { default: 'var(--speed-quick)', [reduced]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
    animationFillMode: 'both',
  },
  result: {
    animationName: { default: fade, [reduced]: 'none' },
    animationDuration: { default: 'var(--speed-regular)', [reduced]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
    animationFillMode: 'both',
  },
  empty: {
    animationName: { default: fade, [reduced]: 'none' },
    animationDuration: { default: 'var(--speed-slow)', [reduced]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
    animationFillMode: 'both',
  },
});
