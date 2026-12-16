import { color, font, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const inputOtp = stylex.create({
  /** The label, the slots and the note, stacked. */
  root: { display: 'flex', flexDirection: 'column', gap: 'calc(var(--spacing) * 1.5)' },
  container: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  // Disabled: the disabled fill and digits, never opacity.
  disabled: { backgroundColor: color.disabled, color: color.disabledFg },
  /** The container, groups and slots of a `fill` field share the width. */
  fill: { alignSelf: 'stretch' },
  fillGroup: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  fillSlot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  group: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  slot: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[10],
    height: space[12],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 2.5)',
    backgroundColor: color.bg,
    boxShadow: 'var(--shadow-specimen)',
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    transitionProperty: 'border-color,box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  active: { zIndex: 10, borderColor: color.fg, boxShadow: 'var(--shadow-input-group-focus)' },
  /** Native draws no focus shadow, so its active slot's thicker border marks focus as well as its color. */
  activeNative: { borderWidth: 2 },
  error: { borderColor: color.danger },
  success: { borderColor: color.successFg },
  successNote: { color: color.successFg },
  caretBox: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caret: { width: size.hairline, height: space[4], backgroundColor: color.fg },
  separator: { width: space[4], height: space[4], color: color.fgMuted },
  /** Native: the hidden text input fills the container, draws nothing and takes the touch. */
  field: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    color: color.transparent,
    backgroundColor: color.transparent,
    fontSize: 'calc(var(--spacing) * 3.5)',
    padding: 0,
  },
});
