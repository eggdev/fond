import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text24 = 'calc(var(--spacing) * 6)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const pad3p5 = 'calc(var(--spacing) * 3.5)';
const pad2p5 = 'calc(var(--spacing) * 2.5)';
const radiusXl = 'calc(var(--spacing) * 2.8)';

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

const cell = {
  display: 'flex',
  flexDirection: 'column',
  gap: space[4],
  padding: space[5],
  minWidth: 0,
  borderWidth: 0,
  borderStyle: 'solid',
  borderColor: color.line,
} as const;

/** Billing overview: the plan, the card, the usage meters and the invoices of one account. */
export const blockBillingOverview = stylex.create({
  card: { borderRadius: radiusXl },
  head: {
    display: 'flex',
    flexDirection: 'column',
    paddingInline: space[6],
    paddingBlock: space[4],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  title: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: space[6],
    fontWeight: weight.medium,
    color: color.fg,
  },
  subtitle: { ...body, color: color.fgMuted },
  planCell: { ...cell, borderBottomWidth: 1 },
  cardCell: { ...cell, borderBottomWidth: 1 },
  planTop: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  kicker: { ...body, color: color.fgMuted },
  planName: {
    margin: 0,
    marginTop: space[2],
    fontFamily: font.sans,
    fontSize: text24,
    lineHeight: space[8],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  price: { ...body, color: color.fgMuted },
  priceFigure: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 5)',
    lineHeight: space[7],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  renews: { ...body, color: color.fgMuted },
  chips: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: {
    ...small,
    paddingInline: space[3],
    paddingBlock: gap1p5,
    borderRadius: radius.pill,
    backgroundColor: color.press,
    color: color.secondaryFg,
  },
  actions: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[4] },
  buttonRow: { display: 'flex', flexDirection: 'row', gap: space[2] },
  h9: { height: space[9], paddingInline: space[4] },
  h8: { height: space[8], paddingInline: space[3], fontSize: text12, lineHeight: space[4] },
  notice: { ...small, color: color.successFg },
  errorText: { ...small, color: color.errorFg },
  switchTitle: { ...body, fontWeight: weight.medium, color: color.fg },
  plans: { display: 'flex', flexDirection: 'column', gap: space[3] },
  planOption: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingInline: pad3p5,
    paddingBlock: pad2p5,
    borderRadius: space[2],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  planOptionOn: { borderColor: color.accent },
  planCopy: { display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, minWidth: 0 },
  planOptionName: { ...body, fontWeight: weight.medium, color: color.fg },
  planOptionDetail: { ...small, color: color.fgMuted },
  planOptionPrice: { ...body, fontWeight: weight.medium, color: color.fg },
  cardTitle: { ...body, fontWeight: weight.medium, color: color.fg },
  cardRow: { display: 'flex', flexDirection: 'row', alignItems: 'flex-end', gap: space[4] },
  updateCard: { marginBottom: 'calc(var(--spacing) * 0.5)' },
  cardArt: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    flexShrink: 0,
    width: 'calc(var(--spacing) * 56)',
    height: 'calc(var(--spacing) * 36)',
    padding: space[4],
    borderRadius: radiusXl,
    overflow: 'hidden',
  },
  artTop: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...body,
    fontWeight: weight.medium,
  },
  artBrand: { ...body, fontWeight: weight.medium },
  artNetwork: { ...small },
  artNumber: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: space[6],
  },
  artBottom: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...small,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    gap: space[3],
    minWidth: 0,
  },
  formPair: { display: 'flex', flexDirection: 'column', gap: space[3] },
  field: { display: 'flex', flexDirection: 'column', gap: gap1p5 },
  fieldLabel: { ...small, fontWeight: weight.medium, color: color.fgMuted },
  fieldInput: { fontSize: text14, lineHeight: space[5] },
});

/** What native does differently: one column, a full-width card and a row of figures that wraps. */
export const blockBillingOverviewNative = stylex.create({
  planTop: { flexDirection: 'column', gap: space[3] },
  cardRow: { flexDirection: 'column', alignItems: 'flex-start' },
});
