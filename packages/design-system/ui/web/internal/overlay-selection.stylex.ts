import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Selected text in a dialog reads in the accent, as the source gallery's global selection does. */
export const overlaySelection = stylex.create({
  panel: {
    backgroundColor: { default: color.bg, '::selection': 'var(--accent)' },
    color: { default: color.fg, '::selection': 'var(--on-accent)' },
  },
});
