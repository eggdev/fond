import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

// The shimmer of the working label, a row fading up and the label fading in on settle.
// A reduced-motion reader gets the label as a still gradient and every row at rest.
const reduced = '@media (prefers-reduced-motion: reduce)';
const shimmer = stylex.keyframes({ to: { backgroundPosition: '-200% 0' } });
const fadeUp = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.375rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const fadeIn = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

export const thinkingTraceMotion = stylex.create({
  shimmer: {
    color: color.transparent,
    backgroundImage: `linear-gradient(90deg, ${color.fgMuted} 35%, ${color.fg} 50%, ${color.fgMuted} 65%)`,
    backgroundSize: '200% 100%',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    animationName: { default: shimmer, [reduced]: 'none' },
    animationDuration: '1.4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  settle: {
    animationName: { default: fadeIn, [reduced]: 'none' },
    animationDuration: '350ms',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  row: {
    animationName: { default: fadeUp, [reduced]: 'none' },
    animationDuration: '320ms',
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  r0: { animationDelay: '0ms' },
  r1: { animationDelay: '120ms' },
  r2: { animationDelay: '240ms' },
  r3: { animationDelay: '360ms' },
  r4: { animationDelay: '480ms' },
});

export const rowDelays = [
  thinkingTraceMotion.r0,
  thinkingTraceMotion.r1,
  thinkingTraceMotion.r2,
  thinkingTraceMotion.r3,
  thinkingTraceMotion.r4,
] as const;
