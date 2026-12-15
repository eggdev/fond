import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The range picker's web-only parts: the presets wrap in a row above the calendar at every width. */
export const dateRangePickerWeb = stylex.create({
  body: {
    /** On a phone the popup never passes the screen's edges, so its months wrap. */
    maxWidth: 'calc(100dvw - var(--spacing) * 8)',
  },
  presets: { borderBottomStyle: 'solid' },
  footer: { borderTopStyle: 'solid' },
  preset: {
    cursor: 'pointer',
    textAlign: 'start',
    outlineStyle: 'none',
    minHeight: { default: space[8], '@media (pointer: coarse)': space[11] },
    backgroundColor: { default: null, ':hover': color.hover },
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring-offset)' },
    transitionProperty: {
      default: 'background-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
  },
});
