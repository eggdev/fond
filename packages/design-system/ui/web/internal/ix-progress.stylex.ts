import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const sweepKeyframes = stylex.keyframes({
  '0%': { transform: 'translateX(-100%)' },
  '100%': { transform: 'translateX(250%)' },
});

const spinKeyframes = stylex.keyframes({
  '0%': { transform: 'rotate(0deg)' },
  '100%': { transform: 'rotate(360deg)' },
});

const shimmerKeyframes = stylex.keyframes({
  '0%': { backgroundPosition: '120% 0' },
  '100%': { backgroundPosition: '-120% 0' },
});

const rollUpKeyframes = stylex.keyframes({
  '0%': { opacity: 0, transform: 'translateY(0.55em)' },
  '100%': { opacity: 1, transform: 'translateY(0)' },
});

const rollDownKeyframes = stylex.keyframes({
  '0%': { opacity: 0, transform: 'translateY(-0.55em)' },
  '100%': { opacity: 1, transform: 'translateY(0)' },
});

const popKeyframes = stylex.keyframes({
  '0%': { opacity: 0, transform: 'scale(0.6)' },
  '100%': { opacity: 1, transform: 'scale(1)' },
});

export const ixProgressWeb = stylex.create({
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  tabular: {
    fontVariantNumeric: 'tabular-nums',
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
  stack: {
    display: 'grid',
    justifyItems: 'end',
    flexShrink: 0,
  },
  stackSlot: {
    gridColumnStart: 1,
    gridRowStart: 1,
    whiteSpace: 'nowrap',
    transitionProperty: { default: 'opacity', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stackSlotHidden: {
    opacity: 0,
    pointerEvents: 'none',
  },
  stackSlotVisible: {
    opacity: 1,
  },
  stackSizer: {
    gridColumnStart: 1,
    gridRowStart: 1,
    visibility: 'hidden',
    whiteSpace: 'nowrap',
  },
  fillScale: {
    transformOrigin: 'left center',
    transitionProperty: { default: 'transform', [reduced]: 'none' },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  sweepMotion: {
    animationName: { default: sweepKeyframes, [reduced]: 'none' },
    animationDuration: '1.25s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    transform: { default: null, [reduced]: 'translateX(75%)' },
  },
  listReset: {
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  stepButton: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 2.5)',
    width: '100%',
    minHeight: 'calc(var(--spacing) * 7)',
    paddingBlock: 0,
    paddingInline: 'calc(var(--spacing) * 1)',
    borderWidth: 0,
    borderRadius: 'var(--radius-control)',
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: { default: 'background-color, box-shadow', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  spinner: {
    animationName: { default: spinKeyframes, [reduced]: 'none' },
    animationDuration: '800ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  shimmer: {
    backgroundImage: `linear-gradient(90deg, ${color.fgMuted} 38%, ${color.fg} 50%, ${color.fgMuted} 62%)`,
    backgroundSize: '220% 100%',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: { default: color.transparent, [reduced]: color.fg },
    animationName: { default: shimmerKeyframes, [reduced]: 'none' },
    animationDuration: '1.6s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  metaTransition: {
    transitionProperty: { default: 'opacity', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  flashRoot: {
    transitionProperty: { default: 'background-color, color, transform', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  flashLift: {
    transform: { default: 'scale(1.04)', [reduced]: 'none' },
  },
  flashRollClip: {
    display: 'inline-flex',
    overflow: 'hidden',
  },
  flashRollUp: {
    animationName: { default: rollUpKeyframes, [reduced]: 'none' },
    animationDuration: '240ms',
    animationTimingFunction: 'var(--ease-out)',
  },
  flashRollDown: {
    animationName: { default: rollDownKeyframes, [reduced]: 'none' },
    animationDuration: '240ms',
    animationTimingFunction: 'var(--ease-out)',
  },
  flashGlyphPop: {
    animationName: { default: popKeyframes, [reduced]: 'none' },
    animationDuration: '200ms',
    animationTimingFunction: 'var(--ease-out)',
  },
});
