import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const fadeUp = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.375rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const spin = stylex.keyframes({ to: { transform: 'rotate(360deg)' } });

const press = {
  cursor: 'pointer',
  outlineStyle: 'none',
  textAlign: 'start',
  backgroundColor: {
    default: color.transparent,
    ':hover': { default: null, '@media (hover: hover)': color.hover },
    ':active': color.press,
  },
  boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  transitionProperty: 'background-color, box-shadow',
  transitionDuration: 'var(--speed-quick)',
} as const;

export const toolChipsWeb = stylex.create({
  detail: { borderLeftStyle: 'solid' },
  diffs: { borderTopStyle: 'solid' },
  trigger: press,
  rowHead: press,
  enter: {
    animationName: { default: fadeUp, [reduced]: 'none' },
    animationDuration: '300ms',
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  chevronClosed: { transform: 'rotate(-90deg)' },
  chevron: { transitionProperty: 'transform', transitionDuration: 'var(--speed-quick)' },
  spinning: {
    animationName: { default: spin, [reduced]: 'none' },
    animationDuration: '1s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
});
