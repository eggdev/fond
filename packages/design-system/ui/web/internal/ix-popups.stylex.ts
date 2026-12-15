import { color, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const popIn = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.95)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

const tipRise = stylex.keyframes({
  from: { opacity: 0, transform: 'translate3d(0, 6px, 0) scale(0.94)' },
  to: { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
});

const tipDrop = stylex.keyframes({
  from: { opacity: 0, transform: 'translate3d(0, -6px, 0) scale(0.94)' },
  to: { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
});

const menuIn = stylex.keyframes({
  from: { opacity: 0, transform: 'translate3d(0, -6px, 0) scale(0.96)' },
  to: { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
});

const REDUCED = '@media (prefers-reduced-motion: reduce)';

export const ixPopupsWeb = stylex.create({
  contents: { display: 'contents' },
  inlineRoot: { display: 'inline-flex', position: 'relative' },
  triggerInteractive: {
    display: 'inline-flex',
    cursor: 'pointer',
    userSelect: 'none',
    outlineStyle: 'none',
    whiteSpace: 'nowrap',
    transitionProperty: 'border-color, background-color, box-shadow',
    transitionDuration: { default: 'var(--speed-quick)', [REDUCED]: '0s' },
    transitionTimingFunction: 'var(--ease-out)',
    borderColor: {
      default: color.line,
      ':hover': { default: null, '@media (hover: hover)': 'var(--select-hover-border)' },
    },
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  popoverFloating: {
    position: 'fixed',
    left: 0,
    top: 0,
    zIndex: 50,
  },
  popoverPanel: {
    outlineStyle: 'none',
    animationName: { default: popIn, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-fade-out)', [REDUCED]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
  },
  popoverContent: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  popoverArrow: {
    position: 'absolute',
    display: 'block',
    backgroundColor: color.surfaceRaised,
    borderColor: color.line,
    borderStyle: 'solid',
    borderWidth: 0,
    transform: 'rotate(45deg)',
  },
  arrowBottom: { borderTopWidth: 1, borderLeftWidth: 1 },
  arrowTop: { borderBottomWidth: 1, borderRightWidth: 1 },
  arrowRight: { borderBottomWidth: 1, borderLeftWidth: 1 },
  arrowLeft: { borderTopWidth: 1, borderRightWidth: 1 },
  tooltipAnchor: {
    position: 'relative',
    display: 'inline-flex',
  },
  tooltipPositioner: {
    pointerEvents: 'none',
    position: 'absolute',
    left: '50%',
    zIndex: 50,
    display: 'flex',
    width: 0,
    justifyContent: 'center',
  },
  tooltipTop: {
    bottom: 'calc(100% + var(--spacing) * 2)',
  },
  tooltipBottom: {
    top: 'calc(100% + var(--spacing) * 2)',
  },
  tooltipBubble: {
    width: 'max-content',
    maxWidth: 'calc(var(--spacing) * 56)',
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  tooltipEnterTop: {
    transformOrigin: '50% 100%',
    animationName: { default: tipRise, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-quick)', [REDUCED]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
  },
  tooltipEnterBottom: {
    transformOrigin: '50% 0%',
    animationName: { default: tipDrop, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-quick)', [REDUCED]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
  },
  dropdownMenu: {
    position: 'absolute',
    left: 0,
    top: 'calc(100% + var(--spacing) * 1.5)',
    zIndex: 50,
    whiteSpace: 'nowrap',
    transformOrigin: 'top left',
    animationName: { default: menuIn, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-quick)', [REDUCED]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
  },
  dropdownList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    maxHeight: 'calc(var(--spacing) * 54)',
    overflowY: 'auto',
    outlineStyle: 'none',
  },
  dropdownOption: {
    cursor: 'default',
    userSelect: 'none',
    transitionProperty: 'background-color, color',
    transitionDuration: { default: 'var(--speed-quick)', [REDUCED]: '0s' },
    transitionTimingFunction: 'var(--ease-out)',
  },
  dropdownChevron: {
    flexShrink: 0,
    color: color.fgMuted,
    transitionProperty: 'transform',
    transitionDuration: { default: 'var(--speed-quick)', [REDUCED]: '0s' },
    transitionTimingFunction: 'var(--ease-out)',
  },
  dropdownChevronOpen: {
    transform: 'rotate(180deg)',
  },
  dropdownCheck: {
    display: 'inline-flex',
    width: space[4],
    height: space[4],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    color: color.fg,
  },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
});
