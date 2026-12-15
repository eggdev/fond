import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text15 = 'calc(var(--spacing) * 3.75)';
const gap0p5 = 'calc(var(--spacing) * 0.5)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const pad2p5 = 'calc(var(--spacing) * 2.5)';
const pad3p5 = 'calc(var(--spacing) * 3.5)';

const smallText = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

/** Webhooks monitor header, add-endpoint form, endpoint rows and status pills. */
export const blockWebhooks = stylex.create({
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[6],
    padding: space[5],
  },
  headerText: { minWidth: 0, flexShrink: 1 },
  desc: {
    margin: 0,
    marginTop: space[1],
    maxWidth: 'calc(var(--spacing) * 140)',
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  summary: { ...smallText, marginTop: space[3], color: color.fgMuted },
  addForm: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[4],
    padding: space[5],
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  nameCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    width: 'calc(var(--spacing) * 52)',
  },
  urlCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  fieldLabel: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  addActions: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginTop: 'calc(var(--spacing) * 6.5)',
  },
  errorText: { ...smallText, color: color.errorFg },
  endpointList: {
    display: 'flex',
    flexDirection: 'column',
    paddingInline: space[4],
    paddingBlock: space[2],
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  endpointRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
    width: '100%',
    paddingInline: space[3],
    paddingBlock: pad3p5,
    borderRadius: space[2],
    borderWidth: 0,
    backgroundColor: color.transparent,
  },
  endpointRowOn: { backgroundColor: color.press },
  endpointInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  endpointName: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text15,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  endpointUrl: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  endpointRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: gap1p5,
    flexShrink: 0,
  },
  rateText: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text15,
    lineHeight: space[5],
    color: color.fg,
  },
  rateMuted: { color: color.fgMuted },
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
  pillWarning: { backgroundColor: color.warningTint, color: color.warningFg },
  pillDanger: { backgroundColor: color.errorTint, color: color.errorFg },
  pillNeutral: { backgroundColor: color.press, color: color.fgMuted },
  pillStatus: {
    justifyContent: 'center',
    width: 'calc(var(--spacing) * 19)',
    height: 'calc(var(--spacing) * 5.5)',
    flexShrink: 0,
  },
});

export const blockWebhooksNative = stylex.create({
  header: { flexDirection: 'column', gap: space[3] },
  addForm: { flexDirection: 'column', alignItems: 'stretch' },
  nameCol: { width: '100%' },
  addActions: { marginTop: space[2] },
});
