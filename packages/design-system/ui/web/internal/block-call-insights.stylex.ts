import * as stylex from '@stylexjs/stylex';

const glide = (property: string, duration: string) =>
  ({
    transitionProperty: { default: property, '@media (prefers-reduced-motion: reduce)': 'none' },
    transitionDuration: duration,
    transitionTimingFunction: 'var(--ease-out)',
  }) as const;

/** Web only: transitions, the focus ring of a moment, list resets and the labels that toggle a step. */
export const blockCallInsightsWeb = stylex.create({
  list: { listStyleType: 'none' },
  status: glide('color, background-color', 'var(--speed-slow)'),
  hit: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  mark: glide('width, height', 'var(--speed-regular)'),
  progress: glide('width', 'var(--speed-regular)'),
  bar: glide('background-color', 'var(--speed-quick)'),
  stepLabel: { cursor: 'pointer' },
  stepName: glide('color', 'var(--speed-regular)'),
  block: { display: 'block' },
  column: { flex: 1 },
  clock: { width: 'calc(var(--spacing) * 24)' },
});
