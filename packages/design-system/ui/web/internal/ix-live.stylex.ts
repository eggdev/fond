import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const spinKeyframes = stylex.keyframes({
  '0%': { transform: 'rotate(0deg)' },
  '100%': { transform: 'rotate(360deg)' },
});

export const ixLiveWeb = stylex.create({
  cardShadow: {
    boxShadow: shadow.card,
  },
  interactive: {
    cursor: 'pointer',
    userSelect: 'none',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, color, border-color, box-shadow, opacity, transform',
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
  hoverSurface: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
  },
  actionHover: {
    backgroundColor: {
      default: color.press,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    boxShadow: {
      default: shadow.buttonSecondary,
      ':focus-visible': shadow.ring,
    },
  },
  dismissHover: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  pillRoot: {
    pointerEvents: 'none',
  },
  pillButton: {
    pointerEvents: 'auto',
    boxShadow: {
      default: shadow.card,
      ':focus-visible': shadow.ring,
    },
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
  },
  pillArrowBottom: {
    transform: 'rotate(180deg)',
  },
  spinner: {
    animationName: {
      default: spinKeyframes,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '850ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  caretExpanded: {
    transform: 'rotate(180deg)',
  },
  progressFillMotion: {
    transitionProperty: {
      default: 'width',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  avatarImage: {
    objectFit: 'cover',
    transitionProperty: {
      default: 'opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  avatarChipInteractive: {
    cursor: 'pointer',
    outlineStyle: 'none',
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': color.lineStrong },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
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
