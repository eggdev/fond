import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = { default: null, '@media (hover: hover)': color.hover } as const;
const focusRing = { default: null, ':focus-visible': 'var(--shadow-ring)' } as const;

const morph = stylex.keyframes({
  '0%': { maskSize: '52% 46%, 40% 40%', maskPosition: '16% 20%, 30% 32%' },
  '25%': { maskSize: '46% 58%, 44% 38%', maskPosition: '84% 16%, 66% 30%' },
  '50%': { maskSize: '60% 44%, 38% 46%', maskPosition: '82% 84%, 62% 68%' },
  '75%': { maskSize: '48% 54%, 46% 40%', maskPosition: '14% 82%, 34% 66%' },
  '100%': { maskSize: '52% 46%, 40% 40%', maskPosition: '16% 20%, 30% 32%' },
});

const breathe = stylex.keyframes({
  '0%': { opacity: 0.45 },
  '50%': { opacity: 0.95 },
  '100%': { opacity: 0.45 },
});

const shine = stylex.keyframes({
  '0%': { backgroundPosition: '100% 0' },
  '18%': { backgroundPosition: '100% 0' },
  '82%': { backgroundPosition: '0% 0' },
  '100%': { backgroundPosition: '0% 0' },
});

const reveal = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(1.03)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

export const imageGenerationWeb = stylex.create({
  dots: {
    backgroundImage: `radial-gradient(circle, ${color.fgMuted} 0.0625rem, transparent 0.09375rem)`,
    backgroundSize: '0.6875rem 0.6875rem',
    backgroundRepeat: 'space',
    opacity: 0.28,
  },
  glow: {
    backgroundColor: color.transparent,
    backgroundImage: `radial-gradient(circle, ${color.accent} 0.075rem, transparent 0.1125rem)`,
    backgroundSize: '0.6875rem 0.6875rem',
    backgroundRepeat: 'space',
    maskImage:
      'radial-gradient(ellipse at center, #000 0%, transparent 60%), radial-gradient(ellipse at center, #000 0%, transparent 62%)',
    maskRepeat: 'no-repeat, no-repeat',
    maskSize: '72% 62%, 52% 52%',
    maskPosition: '16% 20%, 30% 32%',
    animationName: { default: `${morph}, ${breathe}`, [reduced]: 'none' },
    animationDuration: '4.2s, 1.9s',
    animationTimingFunction: 'cubic-bezier(0.35, 1.55, 0.65, 1), cubic-bezier(0.66, 0, 0.34, 1)',
    animationIterationCount: 'infinite',
    opacity: { default: null, [reduced]: 0.7 },
  },
  revealScene: {
    animationName: { default: reveal, [reduced]: 'none' },
    animationDuration: { default: '280ms', [reduced]: '0s' },
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  resolution: {
    backdropFilter: 'blur(0.25rem)',
  },
  progressFill: {
    transitionProperty: 'width',
    transitionDuration: 'var(--speed-quick)',
  },
  shimmerLabel: {
    color: { default: color.transparent, [reduced]: color.fg },
    backgroundImage: {
      default: `linear-gradient(90deg, ${color.fg} 0%, ${color.fg} 30%, ${color.fgMuted} 50%, ${color.fg} 70%, ${color.fg} 100%)`,
      [reduced]: 'none',
    },
    backgroundSize: '300% 100%',
    backgroundClip: { default: 'text', [reduced]: 'border-box' },
    WebkitBackgroundClip: { default: 'text', [reduced]: 'border-box' },
    animationName: { default: shine, [reduced]: 'none' },
    animationDuration: '2.25s',
    animationTimingFunction: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    animationIterationCount: 'infinite',
  },
  action: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hover },
    boxShadow: focusRing,
    transitionProperty: 'background-color, border-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
});
