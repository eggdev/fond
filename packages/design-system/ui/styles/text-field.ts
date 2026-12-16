import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const textField = stylex.create({
  field: {
    minWidth: 0,
    width: '100%',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    paddingInline: space[3],
    paddingBlock: space[2],
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: {
      default: color.fg,
      '::placeholder': { default: color.fgMuted, ':disabled': color.disabledFg },
      ':disabled': color.disabledFg,
    },
    borderStyle: 'solid',
    borderWidth: 1,
    // A control the form or field marks `aria-invalid="true"` shows it on the
    // border, over hover and focus, as the source does.
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': 'var(--field-border-hover)' },
      ':focus-visible': 'var(--field-border-focus)',
      ':is([aria-invalid="true"])': color.danger,
      ':is([aria-invalid="true"]):hover': color.danger,
      ':is([aria-invalid="true"]):focus-visible': color.danger,
    },
    // Disabled: the quiet disabled fill and label, never opacity, which drops the text under AA.
    backgroundColor: { default: color.press, ':disabled': color.disabled },
    cursor: { default: null, ':disabled': 'not-allowed' },
    outlineStyle: 'none',
    // A control in a `Field` that shows an error keeps its red border on focus and draws no ring, as the source does.
    boxShadow: {
      default: 'var(--shadow-field)',
      ':focus-visible': 'var(--shadow-field-focus)',
      ':is([data-field-error]):focus-visible': 'none',
    },
    transitionProperty: 'border-color,box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  regular: { height: space[9] },
  sm: { height: space[8] },
  multiline: { minHeight: 'calc(var(--spacing) * 20)' },
  /** Code, such as an .env file or a JSON payload: the mono face, so columns line up. */
  mono: { fontFamily: font.mono },
  // StyleX merges styles by property, so a key that `field` also sets must repeat
  // the field's value. A `default: null` here would unset the field's border, fill and size.
  file: {
    borderWidth: { default: 1, '::file-selector-button': 0 },
    backgroundColor: {
      default: color.press,
      ':disabled': color.disabled,
      '::file-selector-button': 'transparent',
    },
    fontSize: {
      default: 'calc(var(--spacing) * 3.5)',
      '::file-selector-button': 'calc(var(--spacing) * 3.5)',
    },
    fontWeight: { default: null, '::file-selector-button': weight.medium },
  },
});

/** @public */
export const textFieldNative = {
  // Native has no hover, focus-visible or attribute selectors; its fields draw the resting border.
  // Native sets a disabled field's text color itself, since its styles cannot change text by state.
  field: {
    borderColor: color.line,
    boxShadow: null,
    color: { default: color.fg, '::placeholder': color.fgMuted },
  },
  // Yoga defaults to no shrink. Reserve room for adjacent actions without shortening a field in a column.
  regular: { flexShrink: 1, minHeight: space[9] },
  sm: { flexShrink: 1, minHeight: space[8] },
  file: { borderWidth: null, backgroundColor: null, fontSize: null, fontWeight: null },
} as const;
