import { color, shadow, space, tracking } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

export const ixMediaWeb = stylex.create({
  cover: {
    objectFit: 'cover',
    display: 'block',
  },
  blurUpImage: {
    transitionProperty: {
      default: 'opacity, filter, transform',
      [reduced]: 'none',
    },
    transitionDuration: '650ms',
    transitionTimingFunction: 'var(--ease-out)',
  },
  blurUpLoading: {
    opacity: 0,
    filter: {
      default: 'blur(18px) saturate(0.6)',
      [reduced]: 'none',
    },
    transform: {
      default: 'scale(1.06)',
      [reduced]: 'none',
    },
  },
  blurUpReady: {
    opacity: 1,
    filter: 'blur(0px) saturate(1)',
    transform: 'scale(1)',
  },
  instant: {
    transitionProperty: 'none',
    transitionDuration: 'var(--speed-instant)',
  },
  errorFade: {
    transitionProperty: {
      default: 'opacity',
      [reduced]: 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  skeletonRoot: {
    display: 'grid',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  skeletonBody: {
    gridColumnStart: 1,
    gridRowStart: 1,
    transformOrigin: 'top left',
    transitionProperty: {
      default: 'opacity, transform, filter',
      [reduced]: 'none',
    },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  skeletonBodyHidden: {
    opacity: 0,
    pointerEvents: 'none',
    transform: {
      default: 'scale(0.99)',
      [reduced]: 'none',
    },
    filter: {
      default: 'blur(4px)',
      [reduced]: 'none',
    },
  },
  skeletonBodyVisible: {
    opacity: 1,
    pointerEvents: 'auto',
    transform: 'scale(1)',
    filter: 'blur(0px)',
  },
  skeletonLayer: {
    gridColumnStart: 1,
    gridRowStart: 1,
    alignSelf: 'start',
    pointerEvents: 'none',
    transitionProperty: {
      default: 'opacity, filter',
      [reduced]: 'none',
    },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  skeletonVisible: {
    opacity: 1,
    filter: 'blur(0px)',
  },
  skeletonHidden: {
    opacity: 0,
    filter: {
      default: 'blur(3px)',
      [reduced]: 'none',
    },
  },
  marqueeSection: {
    isolation: 'isolate',
    minWidth: 0,
    maxWidth: '100%',
    color: color.cardFg,
    boxShadow: shadow.card,
  },
  marqueeViewport: {
    overflowY: 'hidden',
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  marqueeTrack: {
    width: 'max-content',
    willChange: 'transform',
  },
  marqueeList: {
    width: 'max-content',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  marqueeFaceWeb: {
    display: 'inline-flex',
    flexShrink: 0,
    whiteSpace: 'nowrap',
    letterSpacing: tracking.tight,
    textDecorationLine: 'none',
    backgroundColor: color.transparent,
    borderWidth: 0,
  },
  marqueeHit: {
    cursor: 'pointer',
    outlineStyle: 'none',
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
      ':focus-visible': color.fg,
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'color, box-shadow',
      [reduced]: 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  marqueeFadeLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: space[10],
    pointerEvents: 'none',
    backgroundImage: `linear-gradient(to right, ${color.surface}, ${color.transparent})`,
  },
  marqueeFadeRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: space[10],
    pointerEvents: 'none',
    backgroundImage: `linear-gradient(to left, ${color.surface}, ${color.transparent})`,
  },
});
