import {
  color,
  font,
  leading,
  radius,
  shadow,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixContextMenu = stylex.create({
  trigger: {
    display: 'flex',
    flexDirection: 'column',
    borderRadius: radius.surface,
  },
  triggerDisabled: {
    opacity: 0.6,
  },
  menu: {
    minWidth: 'calc(var(--spacing) * 56)',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
    padding: space[1],
    color: color.fg,
    boxShadow: shadow.raised,
  },
  separatorWrap: {
    paddingInline: space[1],
    paddingBlock: space[1],
  },
  separator: {
    height: size.hairline,
    width: '100%',
    backgroundColor: color.line,
  },
  item: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: space[8],
    width: '100%',
    gap: space[2],
    borderRadius: radius.control,
    borderWidth: 0,
    backgroundColor: color.transparent,
    paddingInline: space[2],
    paddingBlock: space[1],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.normal,
  },
  itemActive: {
    backgroundColor: color.hover,
  },
  itemDisabled: {
    opacity: 0.5,
  },
  itemLabel: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fg,
  },
  itemLabelDisabled: {
    color: color.fgMuted,
  },
  shortcut: {
    flexShrink: 0,
    fontFamily: font.mono,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fgMuted,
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
export const ixContextMenuNative = {
  menu: { width: '100%', maxWidth: 'calc(var(--spacing) * 72)' },
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
