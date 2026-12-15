import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixDataWeb = stylex.create({
  cardShadow: {
    boxShadow: shadow.card,
  },
  interactive: {
    cursor: 'pointer',
    outlineStyle: 'none',
    userSelect: 'none',
    transitionProperty: {
      default: 'background-color, color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  focusRing: {
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  chipIdle: {
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
  },
  gridList: {
    display: 'grid',
    listStyleType: 'none',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    outlineStyle: 'none',
  },
  cappedScroll: {
    scrollbarGutter: 'stable',
  },
  tableGridRow: {
    display: 'grid',
    alignItems: 'center',
  },
  tableBodyScroll: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  headerButtonHover: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
  },
  headerUppercase: {
    textTransform: 'uppercase',
  },
  headerAlignEnd: {
    textAlign: 'right',
  },
  sortArrow: {
    transitionProperty: {
      default: 'transform, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  sortArrowHidden: {
    opacity: 0,
    transform: 'scale(0.75)',
  },
  sortArrowAsc: {
    opacity: 1,
    transform: 'rotate(0deg)',
  },
  sortArrowDesc: {
    opacity: 1,
    transform: 'rotate(180deg)',
  },
  treeList: {
    listStyleType: 'none',
  },
  treeItem: {
    cursor: 'default',
    outlineStyle: 'none',
    userSelect: 'none',
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'background-color, color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  treeItemSelected: {
    backgroundColor: {
      default: color.press,
      ':hover': { '@media (hover: hover)': color.press },
    },
  },
  caretMotion: {
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  caretOpen: {
    transform: 'rotate(90deg)',
  },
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
});
