import {
  color,
  radius,
  shadow,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const diffTable = stylex.create({
  root: { width: '100%' },
  card: {
    overflow: 'hidden',
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    boxShadow: shadow.card,
  },
  heading: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    paddingInline: space[3],
    paddingBlock: space[2],
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
  },
  title: { flexShrink: 1, color: color.fg, fontSize: text.caption, fontWeight: weight.medium },
  headCell: {
    paddingInline: space[3],
    paddingBlock: space[2],
    color: color.fgMuted,
    fontSize: text.caption,
    fontWeight: weight.medium,
    textAlign: 'left',
  },
  row: { flexDirection: 'row', borderBottomWidth: size.hairline, borderBottomColor: color.line },
  cell: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingInline: space[3],
    paddingBlock: space[2],
    color: color.fg,
    fontSize: text.caption,
  },
  sign: {
    width: space[4],
    color: color.fgMuted,
    fontSize: text.caption,
    fontWeight: weight.medium,
  },
  removed: { color: color.errorFg },
  removedRow: { backgroundColor: color.errorTint },
  addedRow: { backgroundColor: color.successTint },
  added: { color: color.successFg },
  selectedRow: { backgroundColor: color.press },
  empty: {
    paddingInline: space[3],
    paddingBlock: space[4],
    color: color.fgMuted,
    fontSize: text.caption,
  },
  filter: {
    minHeight: space[8],
    paddingInline: space[2],
    borderRadius: radius.pill,
    backgroundColor: color.transparent,
    color: color.fgMuted,
    fontSize: text.caption,
  },
  active: { color: color.fg, backgroundColor: color.press },
});

/** Native overrides read by the style generator: a row is a 44pt target. @public */
export const diffTableNative = {
  row: { minHeight: space[11], alignItems: 'center' },
  /** The sign column keeps one fixed width in the header and every row, so the columns line up. */
  sign: { width: space[10], flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
} as const;
