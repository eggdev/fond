import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const fadeUp = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.375rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

/** Web-only motion, ellipsis, and tabular numerals for ContextCards. */
export const contextCardsWeb = stylex.create({
  headerEnter: {
    animationName: { default: fadeIn, [reduced]: 'none' },
    animationDuration: '400ms',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  cardEnter: {
    animationName: { default: fadeUp, [reduced]: 'none' },
    animationDuration: '400ms',
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  chipMotion: {
    transitionProperty: 'opacity, transform, background-color',
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    backgroundColor: {
      default: color.panelTint,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
  },
  chipHiddenScale: { transform: 'scale(0.95)' },
  chipVisibleScale: { transform: 'scale(1)' },
  ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  bodyReset: { margin: 0 },
});
