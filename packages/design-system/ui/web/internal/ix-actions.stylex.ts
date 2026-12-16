import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const spinKeyframes = stylex.keyframes({
  '0%': { transform: 'rotate(0deg)' },
  '100%': { transform: 'rotate(360deg)' },
});

const sparkBurstKeyframes = stylex.keyframes({
  '0%': {
    opacity: 0.9,
    transform: 'translate(0px, 0px) scale(0.6)',
  },
  '100%': {
    opacity: 0,
    transform: 'translate(var(--spark-x, 0px), var(--spark-y, 0px)) scale(1)',
  },
});

const heartPopKeyframes = stylex.keyframes({
  '0%': { transform: 'scale(0.65)' },
  '60%': { transform: 'scale(1.15)' },
  '100%': { transform: 'scale(1)' },
});

export const ixActionsWeb = stylex.create({
  interactive: {
    cursor: 'pointer',
    userSelect: 'none',
    touchAction: 'manipulation',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, border-color, color, box-shadow, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  disabled: {
    cursor: 'not-allowed',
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
  signatureArea: {
    cursor: 'crosshair',
    touchAction: 'none',
    userSelect: 'none',
    outlineStyle: 'none',
    boxShadow: {
      default: shadow.field,
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  signatureAreaReadOnly: {
    cursor: 'default',
  },
  signatureCanvas: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    overflow: 'visible',
  },
  signatureOverlay: {
    pointerEvents: 'none',
  },
  faceGrid: {
    display: 'grid',
    placeItems: 'center',
  },
  faceSlot: {
    gridColumnStart: 1,
    gridRowStart: 1,
    whiteSpace: 'nowrap',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  faceVisible: {
    opacity: 1,
    transform: 'translateY(0)',
  },
  faceHidden: {
    opacity: 0,
    transform: 'translateY(3px)',
    pointerEvents: 'none',
  },
  spinnerIcon: {
    flexShrink: 0,
    animationName: {
      default: spinKeyframes,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '0.85s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  heartLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  heartOutline: {
    color: color.fgMuted,
  },
  heartFill: {
    color: color.accentText,
  },
  heartPop: {
    animationName: {
      default: heartPopKeyframes,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '280ms',
    animationTimingFunction: 'var(--ease-out)',
  },
  sparkOrigin: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 0,
    height: 0,
    pointerEvents: 'none',
  },
  sparkParticle: {
    animationName: {
      default: sparkBurstKeyframes,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '280ms',
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'forwards',
    opacity: {
      default: 0.9,
      '@media (prefers-reduced-motion: reduce)': 0,
    },
  },
});
