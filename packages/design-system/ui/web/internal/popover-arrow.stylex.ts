import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the arrow of a popup, a square turned 45 degrees that shows half
 * of itself past the popup's edge. The kit writes its position along the
 * edge; the side it ended up on picks the edge and the two borders it draws.
 */
const half = 'calc(var(--spacing) * -1.25)';
export const popoverArrow = stylex.create({
  arrow: {
    position: 'absolute',
    width: 'calc(var(--spacing) * 2.5)',
    height: 'calc(var(--spacing) * 2.5)',
    backgroundColor: color.surfaceRaised,
    borderColor: color.line,
    borderStyle: 'solid',
    borderWidth: 0,
    transform: 'rotate(45deg)',
    pointerEvents: 'none',
  },
  bottom: { top: half, borderTopWidth: 1, borderLeftWidth: 1 },
  top: { bottom: half, borderBottomWidth: 1, borderRightWidth: 1 },
  right: { left: half, borderBottomWidth: 1, borderLeftWidth: 1 },
  left: { right: half, borderTopWidth: 1, borderRightWidth: 1 },
});
