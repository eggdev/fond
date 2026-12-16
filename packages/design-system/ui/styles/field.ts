import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const field = stylex.create({
  item: { display: 'flex', flexDirection: 'column', gap: 'calc(var(--spacing) * 1.5)' },
  caption: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
  },
  label: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 3.5)',
    fontWeight: weight.medium,
    color: color.fg,
  },
  // The label of a disabled control: the disabled label color, never opacity.
  disabledLabel: { color: color.disabledFg, cursor: 'not-allowed' },
  optional: {
    color: color.fgMuted,
    fontSize: space[3],
    lineHeight: space[4],
    fontFamily: font.sans,
  },
  note: {
    color: color.fgMuted,
    fontSize: space[3],
    lineHeight: 'calc(var(--spacing) * 4.875)',
    fontFamily: font.sans,
  },
  error: { color: color.errorFg },
  /** The note and a count share one row: the note starts it, the count ends it. */
  noteRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[3],
  },
  count: { flexShrink: 0 },
  // Native draws this; the web text field reads `aria-invalid` itself (styles/text-field.ts).
  invalid: {
    borderColor: {
      default: color.danger,
      ':focus-visible': color.danger,
      ':hover': { default: null, '@media (hover: hover)': color.danger },
    },
  },
  errorRow: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[1] },
  message: {
    color: color.errorFg,
    fontSize: space[3],
    lineHeight: space[4],
    fontWeight: weight.medium,
    fontFamily: font.sans,
  },
});
