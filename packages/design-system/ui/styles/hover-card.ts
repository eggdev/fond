import { color, font, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const hoverCard = stylex.create({
  popup: {
    width: 'calc(var(--spacing) * 64)',
    padding: space[4],
    borderRadius: radius.surface,
    backgroundColor: color.surfaceRaised,
    color: color.fg,
    outlineStyle: 'none',
    fontFamily: font.sans,
  },
  /** Native draws the card in a modal that a tap outside dismisses. */
  backdrop: { position: 'fixed', inset: 0, backgroundColor: color.transparent },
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
export const hoverCardNative = {
  popup: {
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 64)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
