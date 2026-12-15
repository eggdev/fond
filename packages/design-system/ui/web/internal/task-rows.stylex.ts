import { color, radius, shadow, size } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const spin = stylex.keyframes({ to: { transform: 'rotate(360deg)' } });
const fadeUp = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.5rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const pop = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.6)' },
  to: { opacity: 1, transform: 'scale(1)' },
});
const calm = '@media (prefers-reduced-motion: reduce)';

/** Web only: the header button reset, hover and focus, the spinner, entrances and the open chevron. */
export const taskRowsWeb = stylex.create({
  header: {
    cursor: 'pointer',
    borderWidth: 0,
    textAlign: 'start',
    outlineStyle: 'none',
    backgroundColor: {
      default: 'transparent',
      ':focus-visible': color.hover,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    transitionProperty: 'background-color',
    transitionDuration: 'var(--speed-quick)',
  },
  row: {
    animationName: { default: fadeUp, [calm]: 'none' },
    animationDuration: { default: '280ms', [calm]: '0s' },
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  ringWrap: {
    position: 'relative',
    borderColor: 'transparent',
  },
  ringSpinner: {
    position: 'absolute',
    inset: 0,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    borderTopColor: color.accent,
    animationName: { default: spin, [calm]: 'none' },
    animationDuration: '1s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  spinIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    animationName: { default: spin, [calm]: 'none' },
    animationDuration: '1s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  detailItem: {
    animationName: { default: fadeUp, [calm]: 'none' },
    animationDuration: { default: '300ms', [calm]: '0s' },
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  index: { position: 'relative', fontVariantNumeric: 'tabular-nums' },
  pop: {
    animationName: { default: pop, [calm]: 'none' },
    animationDuration: { default: '300ms', [calm]: '0s' },
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  chevronOpen: { transform: 'rotate(180deg)' },
  chevron: {
    transitionProperty: 'transform',
    transitionDuration: { default: '300ms', [calm]: '0s' },
  },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  mono: { fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' },
});
