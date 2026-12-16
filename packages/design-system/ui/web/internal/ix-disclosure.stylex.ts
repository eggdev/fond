import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixDisclosureWeb = stylex.create({
  cardShadow: {
    boxShadow: shadow.card,
  },
  interactive: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, color, border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  accordionHeader: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  chevron: {
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  chevronOpen: {
    transform: 'rotate(180deg)',
  },
  collapseGrid: {
    display: 'grid',
    gridTemplateRows: '0fr',
    opacity: 0,
    transitionProperty: {
      default: 'grid-template-rows, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  collapseGridOpen: {
    gridTemplateRows: '1fr',
    opacity: 1,
  },
  collapseClip: {
    overflow: 'hidden',
    minHeight: 0,
  },
  accordionPanelScroll: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    scrollbarGutter: 'stable',
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  panelFade: {
    opacity: 0,
    transitionProperty: {
      default: 'opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-fade-out)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  panelFadeOpen: {
    opacity: 1,
  },
  bannerShell: {
    display: 'grid',
    gridTemplateRows: '1fr',
    opacity: 1,
    transitionProperty: {
      default: 'grid-template-rows, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  bannerShellDismissed: {
    gridTemplateRows: '0fr',
    opacity: 0,
  },
  bannerToggle: {
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  bannerDismiss: {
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
  bannerNudge: {
    transform: 'translateY(calc(var(--spacing) * -1.5))',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  bannerNudgeOpen: {
    transform: 'translateY(0)',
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
  showMoreRegion: {
    overscrollBehavior: 'contain',
    outlineStyle: 'none',
    overflowX: 'hidden',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
    transitionProperty: {
      default: 'height, max-height',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  showMoreScrollable: {
    overflowY: 'auto',
  },
  showMoreCapped: {
    scrollbarGutter: 'stable',
  },
  showMoreVeiled: {
    maskImage: 'linear-gradient(to top, transparent, var(--fg) calc(var(--spacing) * 9))',
  },
  showMoreToggle: {
    userSelect: 'none',
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': 'var(--select-hover-border)' },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  showMoreToggleHidden: {
    pointerEvents: 'none',
    visibility: 'hidden',
  },
  labelStack: {
    display: 'grid',
    textAlign: 'left',
  },
  labelSlot: {
    gridColumnStart: 1,
    gridRowStart: 1,
    transitionProperty: {
      default: 'opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  labelVisible: {
    opacity: 1,
  },
  labelHidden: {
    opacity: 0,
  },
});
