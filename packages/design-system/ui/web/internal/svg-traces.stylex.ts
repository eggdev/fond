import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const draw = stylex.keyframes({
  to: { strokeDashoffset: '0' },
});

const lap = stylex.keyframes({
  to: { strokeDashoffset: '-1' },
});

/**
 * The web motion of the stroke-trace marks. Every path has `pathLength="1"`, so a
 * dash of 1 and an offset that runs from 1 to 0 draw the whole stroke, whatever its
 * real length. Delay, duration and easing differ per stroke, so the adapters set
 * them inline. Under `prefers-reduced-motion: reduce` the full mark shows at once.
 */
export const svgTracesWeb = stylex.create({
  signature: {
    display: 'block',
    height: 'auto',
    overflow: 'visible',
  },
  hello: {
    display: 'block',
  },
  stroke: {
    strokeDasharray: '1',
    strokeDashoffset: { default: '1', [reduced]: '0' },
    animationName: { default: draw, [reduced]: 'none' },
    animationFillMode: 'forwards',
  },
  loader: {
    display: 'inline-flex',
    flexShrink: 0,
  },
  loaderSvg: {
    display: 'block',
  },
  loop: {
    strokeDasharray: { default: '0.18 0.82', [reduced]: '1 0' },
    animationName: { default: lap, [reduced]: 'none' },
    animationDuration: '1.2s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    opacity: { default: 1, [reduced]: 0.35 },
  },
  closing: {
    strokeDasharray: '1 0',
    strokeDashoffset: '0',
    animationName: 'none',
    opacity: 1,
    transitionProperty: { default: 'stroke-dasharray', [reduced]: 'none' },
    transitionDuration: '440ms',
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  fill: {
    opacity: 0,
    transitionProperty: { default: 'opacity', [reduced]: 'none' },
    transitionDuration: 'var(--speed-fade-out)',
    transitionTimingFunction: 'ease-out',
  },
  fillLit: {
    opacity: 1,
    transitionDuration: { default: '360ms', [reduced]: '0ms' },
    transitionDelay: { default: '440ms', [reduced]: '0ms' },
  },
});
