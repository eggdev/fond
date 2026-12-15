import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text13 = 'calc(var(--spacing) * 3.25)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text15 = 'calc(var(--spacing) * 3.75)';
const gap0p5 = 'calc(var(--spacing) * 0.5)';
const radiusXl = 'calc(var(--spacing) * 2.8)';

const smallText = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

const mono13 = {
  margin: 0,
  fontFamily: font.mono,
  fontSize: text13,
  lineHeight: space[5],
} as const;

/** Webhooks monitor detail section: 24-hour delivery bar chart, history list and payload/headers inspector. */
export const blockWebhooksDetail = stylex.create({
  detailSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[5],
    padding: space[5],
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  detailHead: { display: 'flex', flexDirection: 'column', gap: space[2] },
  sectionHeading: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text15,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  metaRow: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[4],
  },
  metaText: { ...smallText, color: color.fgMuted },
  secretGroup: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[1] },
  secretValue: { ...mono13, fontWeight: weight.medium, color: color.fg },
  chartBlock: { display: 'flex', flexDirection: 'column', gap: space[3] },
  legend: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[4] },
  legendItem: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill },
  barsWrap: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: gap0p5,
    height: 'calc(var(--spacing) * 35)',
    paddingTop: space[3],
  },
  barCol: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
    height: '100%',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  barDot: {
    width: 'calc(var(--spacing) * 1.25)',
    height: 'calc(var(--spacing) * 1.25)',
    borderRadius: radius.pill,
    marginBottom: space[1],
  },
  barSegment: { width: '100%' },
  axisRow: { display: 'flex', flexDirection: 'row', justifyContent: 'space-between' },
  split: { display: 'flex', flexDirection: 'row', gap: space[8] },
  historyCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    minWidth: 0,
    flexGrow: 5,
    flexShrink: 1,
    flexBasis: 0,
  },
  inspectorCol: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    flexGrow: 7,
    flexShrink: 1,
    flexBasis: 0,
  },
  historyList: { display: 'flex', flexDirection: 'column', gap: gap0p5 },
  historyRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    width: '100%',
    paddingInline: space[2],
    paddingBlock: space[2],
    borderRadius: space[2],
    borderWidth: 0,
    backgroundColor: color.transparent,
  },
  historyRowOn: { backgroundColor: color.press },
  eventName: {
    ...mono13,
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    color: color.fg,
  },
  clockText: { ...mono13, color: color.fgMuted },
  latencyText: { ...mono13, width: space[14], textAlign: 'right', color: color.fgMuted },
  emptyBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: space[4],
    paddingBlock: space[8],
    borderRadius: radiusXl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.line,
  },
  emptyText: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    color: color.fgMuted,
    textAlign: 'center',
  },
  tabsBarRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  tabActions: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  attemptNote: { ...smallText, marginTop: space[3], marginBottom: space[2], color: color.fgMuted },
  codeBox: {
    height: 'calc(var(--spacing) * 60)',
    padding: space[4],
    borderRadius: radiusXl,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
  codeText: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[5],
    color: color.fg,
  },
  headerPair: { display: 'flex', flexDirection: 'row', gap: space[3], paddingBlock: space[1] },
  headerKey: {
    margin: 0,
    width: 'calc(var(--spacing) * 40)',
    flexShrink: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  headerVal: {
    margin: 0,
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[5],
    color: color.fg,
  },
});

export const blockWebhooksDetailNative = stylex.create({
  split: { flexDirection: 'column', gap: space[6] },
  headerPair: { flexDirection: 'column', gap: gap0p5 },
  headerKey: { width: '100%' },
});
