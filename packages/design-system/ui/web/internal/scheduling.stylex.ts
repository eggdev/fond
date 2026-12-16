import { shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const calm = '@media (prefers-reduced-motion: reduce)';
const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.25rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

/** Web only: the pointer and keyboard states of each control, the horizontal scroller and the view entrance. */
export const schedulingWeb = stylex.create({
  control: {
    cursor: 'pointer',
    textAlign: 'start',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    opacity: { default: 1, ':hover': { default: null, '@media (hover: hover)': 0.8 } },
    transitionProperty: 'opacity, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  enter: {
    animationName: { default: enter, [calm]: 'none' },
    animationDuration: 'var(--speed-regular)',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  scroller: { overflowX: 'auto' },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  headCell: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  numeric: { fontVariantNumeric: 'tabular-nums' },
});
