import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const sweep = stylex.keyframes({
  from: { backgroundPosition: '100% 0' },
  to: { backgroundPosition: '0 0' },
});

/** Web only: inline boxes, the visually hidden text, the shimmer sweep and the flip transitions. */
export const textEffectsWeb = stylex.create({
  scramble: { display: 'inline-block', position: 'relative', whiteSpace: 'pre' },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    margin: '-1px',
    padding: 0,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  shimmer: { display: 'inline-block', position: 'relative', userSelect: 'none' },
  /*
   * A band of light travels across a text-clipped gradient: the gradient is three
   * times as wide as the text, so the band is off the text for part of each cycle,
   * which is the rest between two sweeps. The cycle length is set per instance.
   */
  shimmerLetters: {
    display: 'inline-block',
    whiteSpace: 'pre',
    color: {
      default: color.fgMuted,
      '@supports (background-clip: text)': {
        default: 'transparent',
        '@media (prefers-reduced-motion: reduce)': color.fgMuted,
      },
    },
    backgroundImage: {
      default: 'none',
      '@media (prefers-reduced-motion: no-preference)': `linear-gradient(90deg, ${color.fgMuted} 0%, ${color.fgMuted} 42%, ${color.fg} 50%, ${color.fgMuted} 58%, ${color.fgMuted} 100%)`,
    },
    backgroundSize: '300% 100%',
    backgroundRepeat: 'no-repeat',
    backgroundClip: 'text',
    animationName: { default: 'none', '@media (prefers-reduced-motion: no-preference)': sweep },
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  flipWord: {
    display: 'inline-block',
    transitionProperty: 'opacity, transform',
    transitionDuration: { default: '300ms', '@media (prefers-reduced-motion: reduce)': '0s' },
  },
  /** Resting and entering: the word reaches its slot, easing out. */
  flipResting: {
    opacity: 1,
    transform: 'translateY(0)',
    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
  },
  /** Leaving: the word slides down 8 px and fades, easing in. */
  flipLeaving: {
    opacity: 0,
    transform: 'translateY(0.5rem)',
    transitionTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)',
  },
  /** Staged: the next word waits 8 px above its slot, jumping there without a transition. */
  flipStaged: { opacity: 0, transform: 'translateY(-0.5rem)', transitionDuration: '0s' },
});
