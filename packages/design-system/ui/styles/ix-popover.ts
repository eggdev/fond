import {
  color,
  font,
  leading,
  radius,
  shadow,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixPopover = stylex.create({
  trigger: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: space[9],
    gap: space[2],
    paddingInline: space[3],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.medium,
  },
  panel: {
    position: 'relative',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
    padding: space[3],
    color: color.fg,
    boxShadow: shadow.raised,
    fontFamily: font.sans,
  },
  content: {
    position: 'relative',
  },
  backdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: color.scrim,
  },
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
export const ixPopoverNative = {
  panel: { width: '100%', maxWidth: 'calc(var(--spacing) * 72)' },
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
