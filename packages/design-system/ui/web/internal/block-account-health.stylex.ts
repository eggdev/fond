import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: the spinning arrow, the fading summary, the trend line and the score's tight tracking. */
export const blockAccountHealthWeb = stylex.create({
  scoreTracking: { letterSpacing: 'var(--tracking-tight)', fontVariantNumeric: 'tabular-nums' },
  sparkSvg: { display: 'block', overflow: 'visible' },
  sparkLine: { stroke: 'var(--fg-muted)' },
  fade: {
    transitionProperty: { default: 'opacity', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  spin: { animation: { default: 'var(--animate-spin)', [motion]: 'none' } },
});
