import { color, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The web-only parts of the board: the grid, the pointer, focus and motion. */
export const kanbanWeb = stylex.create({
  boardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(calc(var(--spacing) * 56), 1fr))',
    alignItems: 'start',
  },
  column: {
    minWidth: 0,
    transitionProperty: {
      default: 'border-color, background-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  card: {
    cursor: 'grab',
    outlineStyle: 'none',
    userSelect: 'none',
    overflowWrap: 'anywhere',
    touchAction: 'manipulation',
    boxShadow: {
      default: shadow.card,
      ':focus-visible': 'var(--shadow-ring-offset)',
    },
    transitionProperty: {
      default: 'border-color, background-color, box-shadow, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  cardGrabbing: { cursor: 'grabbing', boxShadow: shadow.raised },
  cardLocked: { cursor: 'default' },
  cardStatic: { cursor: 'auto', userSelect: 'text' },
  moveButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    minWidth: { default: space[7], '@media (pointer: coarse)': space[11] },
    minHeight: { default: space[7], '@media (pointer: coarse)': space[11] },
    backgroundColor: { default: color.surface, ':hover': color.hover, ':active': color.press },
    color: { default: color.fgMuted, ':hover': color.fg },
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring-offset)' },
    transitionProperty: {
      default: 'background-color, color, box-shadow',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  moveButtonDisabled: { cursor: 'not-allowed', pointerEvents: 'none' },
  wrap: { overflowWrap: 'anywhere' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
});
