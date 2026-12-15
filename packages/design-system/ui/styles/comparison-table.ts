import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const comparisonTable = stylex.create({
  root: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.body,
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  cell: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    padding: space[3],
    textAlign: 'left',
    fontVariantNumeric: 'tabular-nums',
  },
  mark: { textAlign: 'center' },
  head: { color: color.fgMuted, fontWeight: weight.medium, backgroundColor: color.surfaceRaised },
  label: { fontWeight: weight.normal },
  yes: { color: color.successFg, fontWeight: weight.semibold },
  no: { color: color.fgMuted },
});

/** @public */
export const comparisonTableNative = {
  cell: { fontVariantNumeric: null },
} as const;
