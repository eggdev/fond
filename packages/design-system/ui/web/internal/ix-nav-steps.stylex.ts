import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const springCurve =
  'linear(0, 0.053, 0.174, 0.319, 0.463, 0.593, 0.703, 0.791, 0.859, 0.909, 0.945, 0.97, 0.986, 0.996, 1.002, 1.005, 1.006, 1.006, 1.006, 1.005, 1.004, 1.003, 1.002, 1.002, 1)';

export const ixNavStepsWeb = stylex.create({
  segmentedRoot: {
    display: 'inline-flex',
    userSelect: 'none',
  },
  segmentedTrack: {
    display: 'grid',
    touchAction: 'manipulation',
  },
  segmentedThumb: {
    pointerEvents: 'none',
    boxShadow: shadow.card,
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: springCurve,
  },
  segmentedButton: {
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  segmentedButtonActive: {
    color: {
      default: color.onAccent,
      ':hover': { '@media (hover: hover)': color.onAccent },
    },
  },
  segmentedButtonDisabled: {
    cursor: 'not-allowed',
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fgMuted },
    },
  },
  paginationNav: {
    display: 'inline-block',
    userSelect: 'none',
  },
  paginationList: {
    listStyleType: 'none',
  },
  paginationThumb: {
    pointerEvents: 'none',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: springCurve,
  },
  paginationButton: {
    cursor: 'pointer',
    fontVariantNumeric: 'tabular-nums',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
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
  paginationButtonActive: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.transparent },
    },
    color: {
      default: color.onAccent,
      ':hover': { '@media (hover: hover)': color.onAccent },
    },
  },
  paginationButtonDisabled: {
    cursor: 'default',
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.transparent },
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fgMuted },
    },
  },
  wizardRail: {
    listStyleType: 'none',
  },
  wizardTileButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  wizardTile: {
    fontVariantNumeric: 'tabular-nums',
    boxShadow: shadow.card,
    transitionProperty: {
      default: 'background-color, border-color, color, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  wizardTileScaled: {
    transform: 'scale(0.92)',
  },
  wizardConnectorFill: {
    transformOrigin: 'left center',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: springCurve,
  },
  wizardPanel: {
    outlineStyle: 'none',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    scrollbarGutter: 'stable',
    transitionProperty: {
      default: 'border-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    boxShadow: {
      default: shadow.card,
      ':focus-visible': shadow.ring,
    },
  },
  wizardBackButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'border-color, background-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': color.lineStrong },
    },
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  wizardAdvanceButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    backgroundColor: {
      default: color.accent,
      ':hover': { '@media (hover: hover)': color.accentHover },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
});
