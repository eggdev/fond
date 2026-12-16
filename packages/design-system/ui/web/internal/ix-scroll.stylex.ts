import { color, shadow, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixScrollWeb = stylex.create({
  cardShadow: {
    boxShadow: shadow.card,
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
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  spyList: {
    listStyleType: 'none',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  spyLink: {
    width: '100%',
    textDecoration: 'none',
    cursor: 'pointer',
    outlineStyle: 'none',
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  spyLinkActive: {
    color: {
      default: color.onAccent,
      ':hover': { '@media (hover: hover)': color.onAccent },
    },
  },
  spyThumb: {
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  spyLabelStack: {
    position: 'relative',
    display: 'grid',
  },
  spyLabelWidest: {
    visibility: 'hidden',
    gridColumnStart: 1,
    gridRowStart: 1,
    whiteSpace: 'nowrap',
    fontWeight: weight.medium,
  },
  spyLabelText: {
    gridColumnStart: 1,
    gridRowStart: 1,
    whiteSpace: 'nowrap',
    color: 'inherit',
  },
  scrollRegion: {
    overflowY: 'auto',
    overscrollBehaviorY: 'contain',
    scrollbarGutter: 'stable',
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  pointerNone: {
    pointerEvents: 'none',
  },
  pointerAuto: {
    pointerEvents: 'auto',
  },
  stickyPlate: {
    transformOrigin: 'top center',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stickyEdgeShadow: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: size.hairline,
    boxShadow: shadow.raised,
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stickyEdgeFade: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: space[5],
    backgroundImage: 'linear-gradient(to bottom, var(--surface), transparent)',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stickyEdgeLineMotion: {
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stickyBigMotion: {
    transformOrigin: 'left top',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stickySmallMotion: {
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stickyBottomFade: {
    position: 'sticky',
    bottom: 0,
    marginTop: 'calc(var(--spacing) * -6)',
    height: space[6],
    backgroundImage: 'linear-gradient(to top, var(--surface), transparent)',
  },
  hideBarMotion: {
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  hideLineMotion: {
    transitionProperty: {
      default: 'opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  hideTopFade: {
    position: 'sticky',
    top: 0,
    marginBottom: 'calc(var(--spacing) * -5)',
    height: space[5],
    backgroundImage: 'linear-gradient(to bottom, var(--surface), transparent)',
  },
  hideBottomFade: {
    position: 'sticky',
    bottom: 0,
    marginTop: 'calc(var(--spacing) * -5)',
    height: space[5],
    backgroundImage: 'linear-gradient(to top, var(--surface), transparent)',
  },
});
