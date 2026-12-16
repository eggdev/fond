import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixCardsWeb = stylex.create({
  focusRing: {
    outlineStyle: 'none',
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
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  carouselViewport: {
    touchAction: 'pan-y',
    userSelect: 'none',
    scrollSnapType: 'x mandatory',
  },
  carouselTrack: {
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
    cursor: 'grab',
  },
  carouselTrackDragging: {
    transitionProperty: 'none',
    cursor: 'grabbing',
  },
  carouselSlide: {
    scrollSnapAlign: 'start',
    transitionProperty: {
      default: 'transform, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  carouselSlideInactive: {
    transform: 'scale(0.96)',
    opacity: 0.55,
  },
  carouselDotButton: {
    cursor: 'pointer',
  },
  carouselDotBar: {
    transform: 'scaleX(0.45)',
    opacity: 0.45,
    transitionProperty: {
      default: 'transform, opacity, background-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  carouselDotBarActive: {
    transform: 'scaleX(1)',
    opacity: 1,
  },
  surfaceButton: {
    cursor: 'pointer',
    boxShadow: {
      default: shadow.card,
      ':focus-visible': shadow.ring,
    },
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    transitionProperty: {
      default: 'background-color, border-color, color, opacity, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  surfaceButtonDisabled: {
    cursor: 'default',
    pointerEvents: 'none',
  },
  subtleButtonWeb: {
    cursor: 'pointer',
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    transitionProperty: {
      default: 'background-color, color, opacity, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  deckStage: {
    touchAction: 'pan-y',
    userSelect: 'none',
  },
  deckCard: {
    boxShadow: shadow.card,
    transformOrigin: '50% 100%',
    transitionProperty: {
      default: 'transform, opacity, border-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  deckCardActive: {
    cursor: 'grab',
  },
  deckCardDragging: {
    transitionProperty: 'none',
    cursor: 'grabbing',
  },
  deckBadge: {
    pointerEvents: 'none',
    transitionProperty: {
      default: 'opacity, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  pollOptionInteractive: {
    cursor: 'pointer',
    boxShadow: {
      default: shadow.card,
      ':focus-visible': shadow.ring,
    },
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    transitionProperty: {
      default: 'background-color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  pollOptionRevealed: {
    cursor: 'default',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  pollBarFill: {
    transformOrigin: '0% 50%',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  pollReadout: {
    transitionProperty: {
      default: 'opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
});
