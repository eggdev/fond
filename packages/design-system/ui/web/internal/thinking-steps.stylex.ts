import * as stylex from '@stylexjs/stylex';

// A step fades in 4px from below, an active step's halo breathes and a source chip pops in.
// A reduced-motion reader gets every one of them at rest.
const reduced = '@media (prefers-reduced-motion: reduce)';
const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.25rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const breathe = stylex.keyframes({
  '0%': { transform: 'scale(1)', opacity: 0.6 },
  '50%': { transform: 'scale(1.6)', opacity: 0 },
  '100%': { transform: 'scale(1)', opacity: 0.6 },
});
const pop = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.9)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

export const thinkingStepsMotion = stylex.create({
  step: {
    animationName: { default: enter, [reduced]: 'none' },
    animationDuration: '240ms',
    animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    animationFillMode: 'both',
  },
  halo: {
    animationName: { default: breathe, [reduced]: 'none' },
    animationDuration: '1.6s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  chip: {
    animationName: { default: pop, [reduced]: 'none' },
    animationDuration: '160ms',
    animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    animationFillMode: 'both',
  },
  c0: { animationDelay: '0ms' },
  c1: { animationDelay: '40ms' },
  c2: { animationDelay: '80ms' },
  c3: { animationDelay: '120ms' },
  c4: { animationDelay: '160ms' },
});

export const chipDelays = [
  thinkingStepsMotion.c0,
  thinkingStepsMotion.c1,
  thinkingStepsMotion.c2,
  thinkingStepsMotion.c3,
  thinkingStepsMotion.c4,
] as const;
