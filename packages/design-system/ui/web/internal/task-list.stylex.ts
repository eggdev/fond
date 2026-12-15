import { color, radius, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const shine = stylex.keyframes({
  '0%, 18%': { backgroundPosition: '100% 0' },
  '82%, 100%': { backgroundPosition: '0% 0' },
});
const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(-0.4375rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

/** Web only: the header button reset, focus ring, list reset, shimmer and entrance. */
export const taskListWeb = stylex.create({
  head: {
    cursor: 'pointer',
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: 'transparent',
    textAlign: 'start',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  pie: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1rem',
    height: '1rem',
    color: color.fg,
  },
  pieFill: {
    position: 'absolute',
    inset: '0.2188rem',
    borderRadius: radius.pill,
  },
  count: { fontVariantNumeric: 'tabular-nums' },
  list: { listStyleType: 'none', margin: 0 },
  item: {
    animationName: { default: enter, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: '280ms',
    animationTimingFunction: 'ease',
    animationFillMode: 'backwards',
  },
  shimmer: {
    backgroundImage: `linear-gradient(90deg, ${color.fg} 0%, ${color.fg} 30%, ${color.fgMuted} 45%, ${color.fgMuted} 55%, ${color.fg} 70%, ${color.fg} 100%)`,
    backgroundSize: '300% 100%',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: { default: 'transparent', '@media (prefers-reduced-motion: reduce)': color.fg },
    animationName: { default: shine, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: '2.25s',
    animationTimingFunction: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    animationIterationCount: 'infinite',
  },
});
