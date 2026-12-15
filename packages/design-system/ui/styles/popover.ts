import { color, font, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const popover = stylex.create({
  popup: {
    width: 'calc(var(--spacing) * 72)',
    padding: space[4],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.surfaceRaised,
    color: color.fg,
    boxShadow: shadow.raised,
    outlineStyle: 'none',
    fontFamily: font.sans,
  },
  /** Native draws the popover in a modal that a tap outside dismisses. */
  backdrop: { position: 'fixed', inset: 0, backgroundColor: color.scrim },
  modal: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[4],
  },
});
/** @public */
export const popoverNative = {
  popup: { width: '100%', maxWidth: 'calc(var(--spacing) * 72)' },
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
