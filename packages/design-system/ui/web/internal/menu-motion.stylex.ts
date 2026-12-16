import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the layer under a modal menu, and a popup that has closed while
 * its content fades out. The native host draws a modal sheet instead.
 */
export const menuWeb = stylex.create({
  /** The kit's backdrop is a manual popover; it stays clear and covers the page to catch a press. */
  backdrop: {
    position: 'fixed',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: 'auto',
    height: 'auto',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: color.transparent,
  },
  /** A popup held for its exit takes no presses. */
  held: { pointerEvents: 'none' },
});
