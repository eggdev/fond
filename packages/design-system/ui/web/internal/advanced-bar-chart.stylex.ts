import * as stylex from '@stylexjs/stylex';

const slow = 'var(--speed-slow)';
const quick = 'var(--speed-quick)';
const settle = 'cubic-bezier(0.22, 1, 0.36, 1)';
const reduced = '@media (prefers-reduced-motion: reduce)';

const shimmerSweep = stylex.keyframes({
  '0%': { opacity: 0.35 },
  '50%': { opacity: 0.85 },
  '100%': { opacity: 0.35 },
});

const pulseWave = stylex.keyframes({
  '0%': { opacity: 0.15, transform: 'translateY(100%)' },
  '50%': { opacity: 0.85 },
  '100%': { opacity: 0.15, transform: 'translateY(-100%)' },
});

const barGrow = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

export const barMotion = stylex.create({
  plot: {
    touchAction: 'pan-y',
    outline: 'none',
    ':focus-visible': {
      boxShadow: 'var(--elevation-focus)',
      borderRadius: 'var(--radius-control)',
    },
  },
  ratio2: { aspectRatio: '2 / 1' },
  ratio3: { aspectRatio: '3 / 1' },
  svg: { position: 'absolute', top: 0, left: 0, display: 'block', overflow: 'visible' },
  hit: { cursor: 'crosshair' },
  bar: {
    transitionProperty: 'opacity',
    transitionDuration: quick,
    transitionTimingFunction: 'ease-out',
    animationName: { default: barGrow, [reduced]: 'none' },
    animationDuration: { default: slow, [reduced]: '0s' },
    animationTimingFunction: settle,
    animationFillMode: 'backwards',
  },
  skeletonBar: {
    animationName: { default: shimmerSweep, [reduced]: 'none' },
    animationDuration: { default: `calc(${slow} * 6)`, [reduced]: '0s' },
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  pulseRunning: {
    animationName: { default: pulseWave, [reduced]: 'none' },
    animationDuration: { default: `calc(${slow} * 8)`, [reduced]: '0s' },
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  pulsePaused: {
    opacity: 0.3,
  },
  boxFollow: {
    transitionProperty: 'left, right, top',
    transitionDuration: slow,
    transitionTimingFunction: settle,
  },
  blur: { backdropFilter: 'blur(calc(var(--spacing) * 3))' },
});
