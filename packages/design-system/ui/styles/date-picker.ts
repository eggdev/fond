import {
  color,
  font,
  radius,
  shadow,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

// The date picker's trigger and popup: shadcn's `w-full justify-start
// text-left font-normal` button and its `w-auto p-0` popover content.

export const datePicker = stylex.create({
  trigger: {
    width: '100%',
    justifyContent: 'flex-start',
    textAlign: 'left',
    fontWeight: weight.normal,
  },
  /** The range picker's trigger: wide enough for two dates. */
  rangeTrigger: { width: 'calc(var(--spacing) * 70)', maxWidth: '100%' },
  /** The range picker's popup: presets beside the calendar, stacked when narrow. */
  rangeBody: { display: 'flex', flexDirection: 'column' },
  presets: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[1],
    padding: space[2],
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  preset: {
    minHeight: space[8],
    paddingInline: space[3],
    borderRadius: radius.control,
    backgroundColor: color.transparent,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.normal,
  },
  presetOn: { backgroundColor: color.hover, fontWeight: weight.medium },
  rangeFooter: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: space[2],
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  placeholder: { color: color.fgMuted },
  icon: { display: 'flex', marginRight: space[2] },
  popup: { width: 'auto', padding: 0 },
  /** Native draws the calendar in a modal: a scrim a tap dismisses, and the calendar on a surface. */
  backdrop: { position: 'fixed', inset: 0, backgroundColor: color.scrim },
  modal: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[4],
  },
  sheet: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    backgroundColor: color.surface,
    boxShadow: shadow.raised,
  },
});

/** Native lays the modal over the screen with absolute insets. */
export const datePickerNative = {
  backdrop: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
  modal: { position: 'absolute', inset: null, left: 0, right: 0, top: 0, bottom: 0 },
} as const;
