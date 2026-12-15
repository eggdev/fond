import * as stylex from '@stylexjs/stylex';

const slow = 'var(--speed-slow)';
const settle = 'cubic-bezier(0.22, 1, 0.36, 1)';
const reduced = '@media (prefers-reduced-motion: reduce)';

const pulse = stylex.keyframes({
  '0%': { opacity: 0.35 },
  '50%': { opacity: 0.85 },
  '100%': { opacity: 0.35 },
});

const sweep = stylex.keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(100%)' },
});

const tooltipEnter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(-4px) scale(0.96)' },
  to: { opacity: 1, transform: 'translateY(0) scale(1)' },
});

export const annotationMotion = stylex.create({
  aspect2: { aspectRatio: '2 / 1', touchAction: 'pan-y' },
  aspect3: { aspectRatio: '3 / 1', touchAction: 'pan-y' },
  aspect4: { aspectRatio: '4 / 1', touchAction: 'pan-y' },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    display: 'block',
    overflow: 'visible',
  },
  interactive: {
    cursor: 'crosshair',
    outline: 'none',
    ':focus-visible': {
      boxShadow: '0 0 0 2px var(--focus)',
    },
  },
  tooltipAnimated: {
    animationName: { default: tooltipEnter, [reduced]: 'none' },
    animationDuration: { default: slow, [reduced]: '0s' },
    animationTimingFunction: settle,
    transitionProperty: 'left',
    transitionDuration: slow,
    transitionTimingFunction: settle,
  },
  pulseWave: {
    animationName: { default: pulse, [reduced]: 'none' },
    animationDuration: { default: `calc(${slow} * 5)`, [reduced]: '0s' },
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  sweepBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '45%',
    backgroundImage:
      'linear-gradient(90deg, transparent, color-mix(in srgb, var(--accent) 18%, transparent), transparent)',
    animationName: { default: sweep, [reduced]: 'none' },
    animationDuration: { default: `calc(${slow} * 5)`, [reduced]: '0s' },
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
});
