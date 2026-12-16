import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixListsWeb = stylex.create({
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
  actionButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
      ':active': color.press,
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'background-color, color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  actionButtonDisabled: {
    cursor: 'not-allowed',
    pointerEvents: 'none',
  },
  reorderList: {
    listStyleType: 'none',
    overflowAnchor: 'none',
  },
  reorderRow: {
    position: 'relative',
    cursor: 'grab',
    outlineStyle: 'none',
    userSelect: 'none',
    touchAction: 'pan-x',
    boxShadow: {
      default: shadow.card,
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'border-color, background-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  reorderRowLifted: {
    cursor: 'grabbing',
    boxShadow: shadow.raised,
  },
  reorderRowDisabled: {
    cursor: 'default',
  },
  loadMoreButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    userSelect: 'none',
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
      ':active': color.press,
    },
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': color.lineStrong },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'background-color, color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  spinner: {
    animation: {
      default: 'var(--animate-spin)',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
  },
});
