import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const hover = { default: null, '@media (hover: hover)': 'var(--item-hover)' } as const;

/** What only the web draws for the agent run block: hover, the focus ring, text wrapping, motion. */
export const blockAgentRunWeb = stylex.create({
  title: { letterSpacing: '-0.01em' },
  stepButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: 'transparent', ':hover': hover },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  stepOpen: { backgroundColor: 'var(--item-hover)' },
  stepLocked: { cursor: 'default', pointerEvents: 'none' },
  /** The wash of a panel is the page color at 40%, which native cannot hold. */
  panel: { backgroundColor: 'color-mix(in oklab, var(--bg) 40%, transparent)' },
  file: {
    cursor: 'pointer',
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    boxShadow: { default: null, ':has(:focus-visible)': 'var(--shadow-ring)' },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  fileOn: { color: color.fg },
  wrap: { whiteSpace: 'pre-wrap' },
  noWrap: { whiteSpace: 'pre' },
  unselectable: { userSelect: 'none' },
});
