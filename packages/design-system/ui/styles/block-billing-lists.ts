import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';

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

/** The rest of the styles of the block: the form, the secret and the copy button. */
export const blockBillingLists = stylex.create({
  usageCell: { ...cell, gap: space[5] },
  invoiceCell: { ...cell },
  usageHead: { display: 'flex', flexDirection: 'column' },
  usageTitle: { ...body, fontWeight: weight.medium, color: color.fg },
  usageRange: { ...body, color: color.fgMuted },
  meter: { display: 'flex', flexDirection: 'column', gap: gap1p5 },
  meterTop: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  meterLabel: { ...body, fontWeight: weight.medium, color: color.fg },
  meterFigures: { ...body, color: color.fgMuted },
  meterUsed: { color: color.fg },
  track: {
    width: '100%',
    height: space[2],
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: color.press,
  },
  fill: { height: '100%', borderRadius: radius.pill },
  limit: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    height: space[5],
    paddingInline: space[2],
    borderRadius: radius.pill,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
  },
  invoiceTitle: { ...body, fontWeight: weight.medium, color: color.fg },
  invoices: { display: 'flex', flexDirection: 'column', margin: 0, padding: 0 },
  invoice: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    paddingInline: space[2],
    paddingBlock: space[3],
  },
  invoiceDate: { ...body, fontWeight: weight.medium, color: color.fg },
  invoiceCopy: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  invoiceAmount: { ...body, fontWeight: weight.medium, color: color.fg },
  paid: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap1p5,
    width: space[16],
    ...small,
    color: color.successFg,
  },
  download: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[8],
    height: space[8],
    borderRadius: 'calc(var(--spacing) * 1.6)',
    color: color.fgMuted,
  },
});

/** What native does differently in these. */
export const blockBillingListsNative = stylex.create({
  usageCell: { borderBottomWidth: 1 },
});
