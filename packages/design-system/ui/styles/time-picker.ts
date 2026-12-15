import { color, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

// The time picker: an `HH:MM` pair of number fields and an AM/PM button in
// one bordered row.

const fontSm = 'calc(var(--spacing) * 3.5)';

export const timePicker = stylex.create({
  root: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    height: space[10],
    paddingInline: space[3],
    borderRadius: 'calc(var(--spacing) * 2.5)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: { default: color.line, ':focus-within': color.fg },
    backgroundColor: color.bg,
    boxShadow: {
      default: 'var(--shadow-input-group)',
      ':focus-within': 'var(--shadow-input-group-focus)',
    },
    transitionProperty: 'box-shadow',
    transitionDuration: 'var(--speed-regular)',
  },
  disabled: { opacity: 0.6, cursor: 'not-allowed' },
  field: {
    width: space[8],
    padding: 0,
    borderWidth: 0,
    backgroundColor: color.transparent,
    textAlign: 'center',
    fontFamily: 'inherit',
    fontSize: fontSm,
    lineHeight: space[5],
    fontWeight: weight.medium,
    fontVariantNumeric: 'tabular-nums',
    color: color.fg,
    outlineStyle: 'none',
  },
  colon: {
    fontSize: fontSm,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
  period: {
    marginLeft: space[1],
    paddingInline: 'calc(var(--spacing) * 1.5)',
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    borderWidth: 0,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    fontFamily: 'inherit',
    fontSize: space[3],
    lineHeight: space[4],
    fontWeight: weight.medium,
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.press },
    },
    color: { default: color.fgMuted, ':hover': { '@media (hover: hover)': color.fg } },
    pointerEvents: { default: null, ':disabled': 'none' },
    transitionProperty: 'background-color, color',
    transitionDuration: 'var(--speed-quick)',
  },
});

/** Native text takes the app font and a disabled pressable takes no press by itself. */
export const timePickerNative = {
  field: { fontFamily: null, fontVariantNumeric: null },
  period: { fontFamily: null, pointerEvents: null },
} as const;
