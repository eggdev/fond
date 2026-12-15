import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const pulseKeyframes = stylex.keyframes({
  '0%': { transform: 'scale(1)', opacity: 0.7 },
  '70%': { transform: 'scale(2.4)', opacity: 0 },
  '100%': { transform: 'scale(2.4)', opacity: 0 },
});

const revealKeyframes = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/** Web-only SVG layout, focus outline, and reduced-motion-safe animations for financial charts. */
export const chartsFinanceWeb = stylex.create({
  plotFrame: {
    aspectRatio: '2 / 1',
    touchAction: 'pan-y',
    outlineStyle: 'none',
    ':focus-visible': {
      boxShadow: 'var(--elevation-focus)',
    },
  },
  svg: {
    display: 'block',
    width: '100%',
    height: '100%',
    overflow: 'visible',
  },
  hit: { cursor: 'crosshair' },
  seriesDim: {
    transitionProperty: 'opacity',
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'ease-out',
  },
  reveal: {
    animationName: { default: revealKeyframes, [reduced]: 'none' },
    animationDuration: { default: 'var(--speed-slow)', [reduced]: '0s' },
    animationTimingFunction: 'ease-out',
  },
  livePulse: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: { default: pulseKeyframes, [reduced]: 'none' },
    animationDuration: { default: 'calc(var(--speed-slow) * 5)', [reduced]: '0s' },
    animationTimingFunction: 'ease-out',
    animationIterationCount: 'infinite',
  },
  sparkFocus: {
    outlineStyle: 'none',
    borderRadius: 'var(--radius-control)',
    ':focus-visible': {
      boxShadow: 'var(--elevation-focus)',
    },
  },
});
