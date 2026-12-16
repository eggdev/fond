import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixOverlaysWeb = stylex.create({
  fixedViewport: {
    position: 'fixed',
    inset: 0,
    zIndex: 50,
  },
  parentViewport: {
    position: 'absolute',
    inset: 0,
    zIndex: 50,
  },
  backdropWeb: {
    position: 'fixed',
    inset: 0,
    backdropFilter: 'blur(var(--spacing))',
    transitionProperty: 'opacity',
    transitionDuration: {
      default: 'var(--speed-regular)',
      '@media (prefers-reduced-motion: reduce)': 'var(--speed-instant)',
    },
    transitionTimingFunction: 'var(--ease-out)',
  },
  panelWeb: {
    boxShadow: shadow.raised,
    outlineStyle: 'none',
    transitionProperty: 'transform, opacity',
    transitionDuration: {
      default: 'var(--speed-regular)',
      '@media (prefers-reduced-motion: reduce)': 'var(--speed-instant)',
    },
    transitionTimingFunction: 'var(--ease-out)',
  },
  drawerHeaderWeb: {
    userSelect: 'none',
    cursor: 'grab',
  },
  drawerHeaderDragging: {
    userSelect: 'none',
    cursor: 'grabbing',
  },
  scrollBody: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  iconButtonWeb: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
      ':focus-visible': color.fg,
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: {
      default: 'var(--speed-quick)',
      '@media (prefers-reduced-motion: reduce)': 'var(--speed-instant)',
    },
  },
  chromeButtonWeb: {
    cursor: 'pointer',
    outlineStyle: 'none',
    borderColor: {
      default: color.line,
      ':hover': { default: null, '@media (hover: hover)': color.lineStrong },
    },
    backgroundColor: {
      default: color.surface,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
      ':focus-visible': color.fg,
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: 'border-color, background-color, color, box-shadow',
    transitionDuration: {
      default: 'var(--speed-quick)',
      '@media (prefers-reduced-motion: reduce)': 'var(--speed-instant)',
    },
  },
  lightboxImage: {
    maxWidth: '100%',
    maxHeight: '100%',
    objectFit: 'contain',
    userSelect: 'none',
    transitionProperty: 'transform',
    transitionDuration: {
      default: 'var(--speed-regular)',
      '@media (prefers-reduced-motion: reduce)': 'var(--speed-instant)',
    },
    transitionTimingFunction: 'var(--ease-out)',
  },
  lightboxStageWeb: {
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  pointerAuto: {
    pointerEvents: 'auto',
  },
  pointerNone: {
    pointerEvents: 'none',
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
