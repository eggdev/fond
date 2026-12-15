import {
  color,
  font,
  leading,
  radius,
  shadow,
  size,
  space,
  text,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const list = stylex.create({
  list: {
    overflow: 'hidden',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
    boxShadow: shadow.card,
  },
  item: {
    display: 'flex',
    minHeight: size.row,
    alignItems: 'center',
    gap: space[3],
    borderTopWidth: { default: 1, ':first-child': 0 },
    borderColor: color.line,
    paddingInline: space[4],
  },
  header: {
    display: 'flex',
    minHeight: size.control,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    paddingInline: space[4],
  },
  note: {
    paddingInline: space[4],
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
    // Important, as a caller's color class such as `text-danger` never won
    // over the note's color under Tailwind's class order.
    color: `${color.fgMuted} !important`,
  },
});

/**
 * A native row draws the line under itself, where a web row draws it over
 * each row but the first. A native note uses body text in the foreground color.
 *
 * tools/design-tokens.ts reads this override by name to generate the native style.
 * @public
 */
export const listNative = {
  item: {
    borderTopWidth: null,
    borderColor: null,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  note: { color: color.fg, fontSize: text.body, lineHeight: leading.body },
};
