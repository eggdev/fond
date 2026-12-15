import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const gap0p5 = 'calc(var(--spacing) * 0.5)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const pad2p5 = 'calc(var(--spacing) * 2.5)';
const radiusXl = 'calc(var(--spacing) * 2.8)';

const smallText = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

/** Webhook tester bottom half: response tabs/panels and recent deliveries list. */
export const blockWebhookTesterPanels = stylex.create({
  resultSection: {
    paddingInline: space[5],
    paddingTop: space[4],
    paddingBottom: space[5],
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  resultBar: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  resultMeta: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  pill: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap1p5,
    paddingInline: pad2p5,
    paddingBlock: gap0p5,
    borderRadius: radius.pill,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
  },
  pillSuccess: { backgroundColor: color.successTint, color: color.successFg },
  pillDanger: { backgroundColor: color.errorTint, color: color.errorFg },
  verifiedOk: { ...smallText, color: color.successFg },
  verifiedErr: { ...smallText, color: color.errorFg },
  emptyBox: {
    marginTop: space[4],
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 'calc(var(--spacing) * 28)',
    paddingInline: space[4],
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
  panelWrap: { marginTop: space[3] },
  panel: {
    minHeight: 'calc(var(--spacing) * 28)',
    maxHeight: 'calc(var(--spacing) * 56)',
    padding: space[4],
    borderRadius: radiusXl,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
  panelCode: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[5],
    color: color.fg,
  },
  headerPair: { display: 'flex', flexDirection: 'row', gap: space[3], paddingBlock: gap0p5 },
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
  deliveries: {
    display: 'flex',
    flexDirection: 'column',
    paddingInline: space[5],
    paddingTop: space[3],
    paddingBottom: space[4],
  },
  deliveriesHead: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  deliveriesTitle: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  deliveriesList: { marginTop: space[2], display: 'flex', flexDirection: 'column' },
  deliveryRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: space[11],
    paddingInline: space[2],
  },
  deliveryEvent: {
    margin: 0,
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fg,
  },
  deliveryMeta: { ...smallText, color: color.fgMuted },
});

export const blockWebhookTesterPanelsNative = stylex.create({
  resultBar: { flexDirection: 'column', alignItems: 'stretch' },
  headerPair: { flexDirection: 'column', gap: gap0p5 },
  headerKey: { width: '100%' },
  deliveryRow: { flexWrap: 'wrap', paddingBlock: space[2] },
});
