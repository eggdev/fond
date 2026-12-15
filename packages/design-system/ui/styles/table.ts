import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const table = stylex.create({
  wrap: { position: 'relative', width: '100%', overflow: 'auto' },
  root: {
    width: '100%',
    captionSide: 'bottom',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  header: {},
  body: {},
  footer: { backgroundColor: color.accent, color: color.onAccent, fontWeight: weight.medium },
  row: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: color.line,
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, '@media (hover: hover)': 'var(--panel-tint)' },
    },
    transitionProperty: 'background-color',
    transitionDuration: 'var(--speed-fade-out)',
  },
  selected: { backgroundColor: color.press },
  last: { borderBottomWidth: 0 },
  head: {
    height: space[12],
    paddingInline: space[4],
    textAlign: 'left',
    verticalAlign: 'middle',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
  cell: { padding: space[4], verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' },
  checkbox: { paddingRight: 0 },
  caption: {
    marginTop: space[4],
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fgMuted,
    textAlign: 'center',
  },
});
/** @public */
export const tableNative = {
  wrap: { overflow: null },
  root: { captionSide: null },
  row: { borderBottomStyle: null, transitionProperty: null, transitionDuration: null },
  cell: { verticalAlign: null, fontVariantNumeric: null },
  head: { verticalAlign: null },
} as const;
