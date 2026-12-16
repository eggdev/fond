import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduce = '@media (prefers-reduced-motion: reduce)';

const caretBlink = stylex.keyframes({
  '0%, 45%': { opacity: 1 },
  '50%, 95%': { opacity: 0 },
  '100%': { opacity: 1 },
});

const revealUp = stylex.keyframes({
  '0%': {
    visibility: 'hidden',
    clipPath: 'inset(100% 0 0 0)',
    transform: 'translateY(10px)',
    filter: 'blur(8px)',
  },
  '1%': { visibility: 'visible' },
  '100%': {
    visibility: 'visible',
    clipPath: 'inset(0 0 0 0)',
    transform: 'translateY(0)',
    filter: 'blur(0px)',
  },
});

const dotWave = stylex.keyframes({
  '0%, 100%': { opacity: 0.32, transform: 'scale(0.74)' },
  '35%': { opacity: 1, transform: 'scale(1)' },
  '70%': { opacity: 0.32, transform: 'scale(0.74)' },
});

export const ixTextWeb = stylex.create({
  interactive: {
    cursor: 'pointer',
    userSelect: 'none',
    touchAction: 'manipulation',
    outlineStyle: 'none',
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': 'var(--select-hover-border)' },
    },
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
      ':active': color.press,
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'background-color, border-color, color, box-shadow, transform',
      [reduce]: 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  disabled: {
    cursor: 'not-allowed',
    pointerEvents: 'none',
  },
  iconSpin: {
    transitionProperty: {
      default: 'transform',
      [reduce]: 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  iconSvg: {
    display: 'block',
  },
  iconPath: {
    transitionProperty: {
      default: 'd, opacity',
      [reduce]: 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  labelStack: {
    display: 'grid',
    placeItems: 'center',
  },
  labelSlot: {
    gridColumnStart: 1,
    gridRowStart: 1,
    whiteSpace: 'nowrap',
    transitionProperty: {
      default: 'opacity, transform',
      [reduce]: 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  labelShown: {
    opacity: 1,
    transform: 'translateY(0)',
  },
  labelAbove: {
    opacity: 0,
    transform: 'translateY(-3px)',
  },
  labelBelow: {
    opacity: 0,
    transform: 'translateY(3px)',
  },
  streamBody: {
    display: 'block',
    margin: 0,
    whiteSpace: 'pre-line',
  },
  streamGhost: {
    visibility: 'hidden',
  },
  streamLive: {
    position: 'absolute',
    inset: 0,
    whiteSpace: 'pre-line',
  },
  caretSlot: {
    position: 'relative',
    display: 'inline-block',
    width: 0,
    height: '1.1em',
    verticalAlign: '-0.22em',
  },
  caretBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 1,
    display: 'block',
    transitionProperty: {
      default: 'opacity',
      [reduce]: 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  caretBlink: {
    animationName: { default: caretBlink, [reduce]: 'none' },
    animationDuration: '1.06s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  caretHidden: {
    opacity: 0,
  },
  streamAction: {
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
  },
  revealInline: {
    display: 'inline',
  },
  revealGroup: {
    display: 'inline-block',
    whiteSpace: 'nowrap',
    verticalAlign: 'baseline',
  },
  revealUnit: {
    display: 'inline-block',
    verticalAlign: 'baseline',
  },
  revealAnimate: {
    animationName: { default: revealUp, [reduce]: 'none' },
    animationDuration: '0.6s',
    animationTimingFunction: 'var(--ease-out)',
    animationFillMode: 'both',
  },
  revealWaiting: {
    visibility: { default: 'hidden', [reduce]: 'visible' },
    opacity: { default: 0, [reduce]: 1 },
  },
  typingBubbleMotion: {
    transformOrigin: '0% 100%',
    transitionProperty: {
      default: 'opacity, transform',
      [reduce]: 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  typingBubbleHidden: {
    opacity: 0,
    transform: 'scale(0.74)',
  },
  typingBubbleSending: {
    opacity: 0,
    transform: 'scale(0.45)',
  },
  typingDotWave: {
    animationName: { default: dotWave, [reduce]: 'none' },
    animationDuration: '1.25s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  typingDotReduced: {
    opacity: 0.8,
  },
  typingLabel: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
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
