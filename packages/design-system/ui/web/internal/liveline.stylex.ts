import * as stylex from '@stylexjs/stylex';

const reduce = '@media (prefers-reduced-motion: reduce)';

const pulseRing = stylex.keyframes({
  '0%': { opacity: 0.5, transform: 'scale(1)' },
  '100%': { opacity: 0, transform: 'scale(2.4)' },
});

const loadingPulse = stylex.keyframes({
  '0%, 100%': { opacity: 0.25 },
  '50%': { opacity: 0.65 },
});

export const livelineWeb = stylex.create({
  svg: {
    display: 'block',
    width: '100%',
    height: '100%',
    outline: 'none',
    ':focus-visible': {
      boxShadow: 'var(--elevation-focus)',
      borderRadius: 'var(--radius-control)',
    },
  },
  pulseDot: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: { default: pulseRing, [reduce]: 'none' },
    animationDuration: '1.8s',
    animationTimingFunction: 'ease-out',
    animationIterationCount: 'infinite',
  },
  loadingWave: {
    animationName: { default: loadingPulse, [reduce]: 'none' },
    animationDuration: '1.6s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  statusOverlay: {
    pointerEvents: 'none',
  },
});
