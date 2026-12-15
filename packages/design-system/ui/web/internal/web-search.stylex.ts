import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const shimmer = stylex.keyframes({ to: { backgroundPosition: '-200% 0' } });
const spin = stylex.keyframes({ to: { transform: 'rotate(360deg)' } });
const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.25rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

export const webSearchWeb = stylex.create({
  rail: { borderLeftStyle: 'solid' },
  root: { minWidth: 0, overflow: 'hidden' },
  shimmer: {
    color: color.transparent,
    backgroundImage: `linear-gradient(90deg, ${color.fgMuted} 35%, ${color.fg} 50%, ${color.fgMuted} 65%)`,
    backgroundSize: '200% 100%',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    animationName: { default: shimmer, [reduced]: 'none' },
    animationDuration: '2.7s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  toggle: {
    cursor: 'pointer',
    outlineStyle: 'none',
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
      ':active': color.press,
    },
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  chevron: { transitionProperty: 'transform', transitionDuration: 'var(--speed-quick)' },
  chevronClosed: { transform: 'rotate(180deg)' },
  site: {
    textDecoration: 'none',
    borderRadius: 'var(--radius-control)',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
    animationName: { default: enter, [reduced]: 'none' },
    animationDuration: '280ms',
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  spinning: {
    animationName: { default: spin, [reduced]: 'none' },
    animationDuration: '1.2s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
