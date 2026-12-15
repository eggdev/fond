import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixInputsAWeb = stylex.create({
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
  fieldTransition: {
    transitionProperty: {
      default: 'background-color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  inputBase: {
    outlineStyle: 'none',
    boxShadow: {
      default: null,
      ':focus-visible': shadow.ring,
    },
    cursor: {
      default: 'text',
      ':disabled': 'not-allowed',
    },
    color: {
      default: color.fg,
      '::placeholder': color.fgMuted,
    },
  },
  floatingLabel: {
    cursor: 'text',
    userSelect: 'none',
    transformOrigin: '0 0',
    transform: 'translateX(0px) translateY(0px) scale(1)',
    transitionProperty: {
      default: 'transform, color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  floatingLabelRaised: {
    transform: 'translateX(-12px) translateY(-32px) scale(0.92)',
  },
  iconStack: {
    display: 'grid',
    placeItems: 'center',
    pointerEvents: 'none',
    top: '50%',
    transform: 'translateY(-50%)',
  },
  iconCell: {
    gridColumnStart: 1,
    gridRowStart: 1,
    opacity: 0,
    transform: 'scale(0.7)',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  iconCellVisible: {
    opacity: 1,
    transform: 'scale(1)',
  },
  messageGrid: {
    display: 'grid',
  },
  messageLayer: {
    gridColumnStart: 1,
    gridRowStart: 1,
    overflow: 'hidden',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  hintVisible: {
    opacity: 1,
    transform: 'translateY(0px)',
  },
  hintHidden: {
    opacity: 0,
    transform: 'translateY(3px)',
  },
  errorVisible: {
    opacity: 1,
    transform: 'translateY(0px)',
  },
  errorHidden: {
    opacity: 0,
    transform: 'translateY(-3px)',
  },
  searchShell: {
    transitionProperty: {
      default: 'width, background-color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  searchButton: {
    cursor: {
      default: 'pointer',
      ':disabled': 'not-allowed',
    },
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
    transitionProperty: {
      default: 'background-color, color, opacity, transform, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  searchInput: {
    outlineStyle: 'none',
    boxShadow: {
      default: null,
      ':focus-visible': shadow.ring,
    },
    color: {
      default: color.fg,
      '::placeholder': color.fgMuted,
    },
    transitionProperty: {
      default: 'opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  searchInputHidden: {
    opacity: 0,
    pointerEvents: 'none',
  },
  searchInputVisible: {
    opacity: 1,
  },
  searchTriggerInactive: {
    pointerEvents: 'none',
  },
  clearVisible: {
    opacity: 1,
    transform: 'scale(1)',
    pointerEvents: 'auto',
  },
  clearHidden: {
    opacity: 0,
    transform: 'scale(0.86)',
    pointerEvents: 'none',
  },
});
