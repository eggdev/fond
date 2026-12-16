import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

// The pulse of a loader's pixels and the shimmer of its label, from Beautiful UI. Web only:
// native animates each pixel from its own frames. A reduced-motion reader gets a still grid
// at its resting opacity and a label that holds its gradient.

const pixelOn = stylex.keyframes({
  '0%': { opacity: 0.15 },
  '40%': { opacity: 1 },
  '100%': { opacity: 0.15 },
});
const shimmer = stylex.keyframes({ to: { backgroundPosition: '-200% 0' } });
const reduced = '@media (prefers-reduced-motion: reduce)';

const pulse = {
  animationName: { default: pixelOn, [reduced]: 'none' },
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
} as const;

export const loadingMotion = stylex.create({
  drive: { ...pulse, animationDuration: '650ms' },
  orbit: { ...pulse, animationDuration: '950ms' },
  d0: { animationDelay: '0ms' },
  d90: { animationDelay: '90ms' },
  d110: { animationDelay: '110ms' },
  d180: { animationDelay: '180ms' },
  d220: { animationDelay: '220ms' },
  d270: { animationDelay: '270ms' },
  d330: { animationDelay: '330ms' },
  d440: { animationDelay: '440ms' },
  d550: { animationDelay: '550ms' },
  d660: { animationDelay: '660ms' },
  d770: { animationDelay: '770ms' },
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
});
const delays = new Map<number, stylex.StaticStyles>([
  [0, loadingMotion.d0],
  [90, loadingMotion.d90],
  [110, loadingMotion.d110],
  [180, loadingMotion.d180],
  [220, loadingMotion.d220],
  [270, loadingMotion.d270],
  [330, loadingMotion.d330],
  [440, loadingMotion.d440],
  [550, loadingMotion.d550],
  [660, loadingMotion.d660],
  [770, loadingMotion.d770],
]);
/** The style that holds a pixel back for `ms`, one of the delays the patterns use. */
export const pixelDelay = (ms: number) => delays.get(ms);
