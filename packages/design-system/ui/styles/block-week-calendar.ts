import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const gap0p5 = 'calc(var(--spacing) * 0.5)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const pad2p5 = 'calc(var(--spacing) * 2.5)';
const radiusMd = 'calc(var(--spacing) * 1.6)';

const smallText = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

const bodyText = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text14,
  lineHeight: space[5],
} as const;

/** Week calendar chrome: header, toolbar, draft form and day selector cells. */
export const blockWeekCalendar = stylex.create({
  header: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingInline: space[5],
    paddingTop: space[6],
    paddingBottom: space[2],
  },
  tz: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap1p5,
    ...smallText,
    color: color.fgMuted,
  },
  toolbar: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingInline: space[5],
    paddingBlock: space[4],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  navGroup: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[1] },
  rightGroup: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[2],
  },
  iconBtn: {
    width: space[8],
    height: space[8],
    borderRadius: radiusMd,
    backgroundColor: color.transparent,
    color: color.fg,
  },
  rangeLabel: { ...bodyText, marginLeft: space[1], fontWeight: weight.medium, color: color.fg },
  draftForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    paddingInline: space[5],
    paddingBlock: space[3],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  draftTop: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[3],
  },
  draftInput: { maxWidth: 'calc(var(--spacing) * 80)', minWidth: 'calc(var(--spacing) * 48)' },
  draftTime: { ...bodyText, color: color.fgMuted },
  draftBottom: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  calRadios: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
  calRadio: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap1p5,
    paddingInline: pad2p5,
    paddingBlock: space[1],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.transparent,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  calRadioOn: {
    borderColor: color.transparent,
    backgroundColor: color.press,
    fontWeight: weight.medium,
    color: color.fg,
  },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill, flexShrink: 0 },
  draftActions: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dayCell: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: gap0p5,
    paddingBlock: space[2],
    borderWidth: 0,
    backgroundColor: color.transparent,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  weekday: { ...smallText, color: color.fgMuted },
  weekdayToday: { color: color.fg },
  dayNumWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[7],
    height: space[7],
    borderRadius: radius.pill,
  },
  dayNumToday: { backgroundColor: color.accent },
  dayNumSelected: { borderWidth: 2, borderStyle: 'solid', borderColor: color.fg },
  dayNum: { ...bodyText, fontWeight: weight.semibold, color: color.fg },
  dayNumOnAccent: { color: color.onAccent },
});

export const blockWeekCalendarNative = stylex.create({
  header: { paddingInline: space[4], paddingTop: space[4] },
  toolbar: { flexDirection: 'column', alignItems: 'stretch', paddingInline: space[4] },
  draftForm: { paddingInline: space[4] },
  draftBottom: { flexDirection: 'column', alignItems: 'stretch' },
});
