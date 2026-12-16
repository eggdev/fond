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

export const ixTooltipGroup = stylex.create({
  group: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  anchor: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  bubble: {
    position: 'relative',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
    paddingInline: space[2],
    paddingBlock: space[1],
    boxShadow: shadow.raised,
  },
  label: {
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.medium,
    color: color.fg,
  },
  backdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: color.transparent,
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
export const ixTooltipGroupNative = {
  bubble: { maxWidth: '100%' },
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
