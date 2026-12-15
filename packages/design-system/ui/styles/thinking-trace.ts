import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const label = {
  fontFamily: font.sans,
  fontSize: 'calc(var(--spacing) * 3.25)',
  fontWeight: weight.medium,
  lineHeight: space[5],
} as const;

export const thinkingTrace = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 95)',
    minHeight: 'calc(var(--spacing) * 30)',
  },
  trigger: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[2],
    paddingInline: 'calc(var(--spacing) * 1.5)',
    paddingBlock: space[1],
    borderRadius: radius.control,
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
    cursor: 'pointer',
  },
  sparkle: { color: color.fgMuted },
  sparkleWorking: { color: color.fg },
  labelWorking: { ...label, color: color.fgMuted },
  labelDone: { ...label, color: color.fgMuted },
  panel: {
    marginTop: space[1],
    marginLeft: 'calc(var(--spacing) * 1.25)',
    paddingLeft: space[4],
    borderWidth: 0,
    borderStyle: 'solid',
    borderLeftWidth: size.hairline,
    borderLeftColor: color.line,
  },
  list: { display: 'flex', flexDirection: 'column', gap: space[1], paddingBlock: space[1] },
  line: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: space[6],
    paddingInline: 'calc(var(--spacing) * 1.5)',
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    width: '100%',
    minHeight: space[7],
    paddingInline: 'calc(var(--spacing) * 1.5)',
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    borderRadius: radius.control,
    textAlign: 'start',
  },
  rowPress: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
  rowSelected: { backgroundColor: color.press },
  primary: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  prose: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    lineHeight: space[5],
  },
  secondary: {
    flexShrink: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: space[4],
  },
  mono: { fontFamily: font.mono },
  diff: { display: 'flex', flexDirection: 'row', flexShrink: 0, gap: space[1] },
  added: { color: color.trendUp, fontFamily: font.mono, fontSize: 'calc(var(--spacing) * 2.75)' },
  removed: { color: color.danger, fontFamily: font.mono, fontSize: 'calc(var(--spacing) * 2.75)' },
  more: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: space[3],
    lineHeight: space[5],
    paddingInline: 'calc(var(--spacing) * 1.5)',
  },
  itemRoot: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  itemTitle: {
    flexShrink: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
});

/**
 * Hover tints, focus rings, the pointer and the text ellipsis are web only. A native row
 * presses to the `press` color through its Pressable.
 * @public
 */
export const thinkingTraceNative = {
  trigger: { backgroundColor: null, boxShadow: null, cursor: null, outlineStyle: null },
  rowPress: { backgroundColor: null, boxShadow: null, cursor: null, outlineStyle: null },
  itemTitle: { overflow: null, textOverflow: null, whiteSpace: null },
} as const;
