import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** What only the web draws for the routines block: hover, the focus ring, motion. */
export const blockAgentRoutinesWeb = stylex.create({
  nameButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    color: {
      default: color.fg,
      ':hover': {
        default: null,
        '@media (hover: hover)': 'color-mix(in oklab, var(--fg) 80%, transparent)',
      },
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  inline: { display: 'inline' },
  noShrink: { flexShrink: 0 },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  square: { display: 'block' },
});
