import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const otpBlink = stylex.keyframes({
  '0%': { opacity: 1 },
  '50%': { opacity: 1 },
  '50.1%': { opacity: 0 },
  '100%': { opacity: 0 },
});

const otpShake = stylex.keyframes({
  '0%': { transform: 'translateX(0)' },
  '25%': { transform: 'translateX(-5px)' },
  '50%': { transform: 'translateX(4px)' },
  '75%': { transform: 'translateX(-3px)' },
  '100%': { transform: 'translateX(0)' },
});

export const ixInputsBWeb = stylex.create({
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
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  tagList: {
    listStyleType: 'none',
    margin: 0,
    maxHeight: 'calc(var(--spacing) * 29)',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    cursor: 'text',
    boxShadow: {
      default: shadow.field,
      ':focus-within': shadow.fieldFocus,
    },
    borderColor: {
      default: color.line,
      ':focus-within': color.focus,
    },
    backgroundColor: {
      default: color.surface,
      ':focus-within': color.surfaceRaised,
    },
    transitionProperty: {
      default: 'background-color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  tagChip: {
    userSelect: 'none',
    boxShadow: shadow.specimen,
    transitionProperty: {
      default: 'background-color, border-color, color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  tagRemove: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: {
      default: null,
      ':focus-visible': shadow.ring,
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
    transitionProperty: {
      default: 'color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  tagRemoveLit: {
    color: {
      default: color.onAccent,
      ':hover': { '@media (hover: hover)': color.onAccent },
    },
  },
  tagInput: {
    outlineStyle: 'none',
    color: {
      default: color.fg,
      '::placeholder': color.fgMuted,
    },
  },
  otpGroupShake: {
    animationName: {
      default: otpShake,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '320ms',
    animationTimingFunction: 'var(--ease-out)',
  },
  otpCell: {
    boxShadow: shadow.specimen,
    transitionProperty: {
      default: 'background-color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  otpCellInput: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: color.transparent,
    color: {
      default: color.transparent,
      '::selection': color.transparent,
    },
    caretColor: color.transparent,
    textAlign: 'center',
    outlineStyle: 'none',
    cursor: {
      default: 'text',
      ':disabled': 'not-allowed',
    },
  },
  otpOverlay: {
    pointerEvents: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    inset: 0,
  },
  otpCaret: {
    animationName: {
      default: otpBlink,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '1.06s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  pwFill: {
    transformOrigin: 'left',
    transform: 'scaleX(0)',
    transitionProperty: {
      default: 'transform, background-color, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  pwFillActive: {
    transform: 'scaleX(1)',
    opacity: 1,
  },
  pwRules: {
    listStyleType: 'none',
  },
  pwCheckBox: {
    transitionProperty: {
      default: 'background-color, border-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  pwRuleText: {
    transitionProperty: {
      default: 'color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
});
