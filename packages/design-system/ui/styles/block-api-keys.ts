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

const text12 = 'calc(var(--spacing) * 3)';
const text13 = 'calc(var(--spacing) * 3.25)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text15 = 'calc(var(--spacing) * 3.75)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const gap2p5 = 'calc(var(--spacing) * 2.5)';
const pad3p5 = 'calc(var(--spacing) * 3.5)';
const radiusMd = 'calc(var(--spacing) * 1.6)';

const body = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text14,
  lineHeight: space[5],
} as const;

const small = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

const ruleAbove = {
  borderWidth: 0,
  borderTopWidth: 1,
  borderStyle: 'solid',
  borderColor: color.line,
} as const;

/** API keys: a key list with a create form, a one-time secret and a revoke step. */
export const blockApiKeys = stylex.create({
  card: { boxShadow: shadow.card },
  head: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[6],
    paddingInline: space[5],
    paddingTop: space[5],
    paddingBottom: space[6],
  },
  headLead: { minWidth: 0, flexShrink: 1 },
  titleRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap2p5,
    margin: 0,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: space[6],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  lede: {
    ...body,
    marginTop: space[1],
    maxWidth: 'calc(var(--spacing) * 114)',
    color: color.fgMuted,
  },
  headRight: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    flexShrink: 0,
  },
  count: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space[1],
    ...body,
    color: color.fgMuted,
  },
  countNumber: { fontWeight: weight.semibold, color: color.fg },
  h9: { height: space[9], paddingInline: space[4] },
  h10: { height: space[10], paddingInline: space[4] },
  px5: { paddingInline: space[5] },
  gap2: { gap: space[2] },
  list: { ...ruleAbove, paddingBlock: space[2] },
  empty: {
    ...body,
    ...ruleAbove,
    paddingInline: space[5],
    paddingBlock: space[10],
    textAlign: 'center',
    color: color.fgMuted,
  },
  row: { paddingInline: space[5], paddingBlock: pad3p5 },
  rowTop: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[4],
  },
  rowLead: { display: 'flex', flexDirection: 'column', minWidth: 0, flexShrink: 1 },
  nameLine: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[2],
  },
  keyName: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text15,
    lineHeight: space[6],
    fontWeight: weight.medium,
    color: color.fg,
  },
  pill: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: gap1p5,
    height: 'calc(var(--spacing) * 5.5)',
    paddingInline: gap2p5,
    borderRadius: radius.pill,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
  },
  masked: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  scopes: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
    marginTop: space[1],
  },
  tag: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    paddingInline: gap1p5,
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    borderRadius: radiusMd,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fg,
  },
  rowRight: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[5],
    flexShrink: 0,
  },
  dates: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  date: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text13,
    lineHeight: space[4],
    color: color.fgMuted,
    textAlign: 'right',
  },
  toggle: {
    width: space[8],
    height: space[8],
    marginBlock: 'calc(var(--spacing) * -1)',
    paddingInline: 0,
  },
  details: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space[4],
    marginTop: space[4],
  },
  facts: { display: 'flex', flexDirection: 'row', gap: space[6], margin: 0 },
  fact: { margin: 0 },
  factTerm: { ...small, color: color.fgMuted },
  factValue: {
    margin: 0,
    marginTop: 'calc(var(--spacing) * 0.5)',
    fontFamily: font.sans,
    fontSize: text13,
    lineHeight: space[4],
    color: color.fg,
  },
});

/** Native is a narrow column: the header, each key and the form stack. */
export const blockApiKeysNative = stylex.create({
  head: { flexDirection: 'column', gap: space[4] },
  headRight: { justifyContent: 'space-between' },
  rowTop: { flexDirection: 'column', gap: space[3] },
  rowRight: { justifyContent: 'space-between', alignItems: 'center' },
  dates: { alignItems: 'flex-start' },
  details: { flexDirection: 'column', alignItems: 'stretch' },
  facts: { flexWrap: 'wrap' },
});
