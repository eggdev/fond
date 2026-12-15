import { color, font, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const tooltip = stylex.create({
  popup: {
    overflow: 'hidden',
    paddingInline: space[3],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.surfaceRaised,
    color: color.fg,
    boxShadow: shadow.raised,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  /** Native draws the tooltip in a modal that a tap outside dismisses. */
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
export const tooltipNative = {
  popup: { maxWidth: '100%' },
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
