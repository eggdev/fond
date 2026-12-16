import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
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

/** Week calendar body: all-day band, visit cards, now indicator, agenda and native schedule strip. */
export const blockWeekCalendarBody = stylex.create({
  allDayRow: {
    display: 'flex',
    flexDirection: 'row',
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  gutterCol: { width: space[14], flexShrink: 0 },
  allDayLabel: {
    ...smallText,
    width: space[14],
    flexShrink: 0,
    paddingBlock: gap1p5,
    paddingRight: space[2],
    textAlign: 'right',
    color: color.fgMuted,
  },
  allDayPill: {
    position: 'relative',
    marginInline: gap0p5,
    paddingInline: gap1p5,
    paddingBlock: gap0p5,
    borderRadius: radiusMd,
    borderWidth: 0,
    borderLeftWidth: 2,
    borderStyle: 'solid',
    ...smallText,
    fontWeight: weight.medium,
    color: color.fg,
  },
  visitCard: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
    paddingInline: gap1p5,
    paddingBlock: gap0p5,
    borderRadius: radiusMd,
    borderWidth: 0,
    borderLeftWidth: 2,
    borderStyle: 'solid',
  },
  visitTitle: { ...smallText, fontWeight: weight.medium, color: color.fg },
  visitTime: { ...smallText, color: color.fgMuted },
  nowLine: { position: 'absolute', left: 0, right: 0, height: size.hairline, zIndex: 10 },
  nowDot: {
    position: 'absolute',
    left: 'calc(var(--spacing) * -1)',
    top: 'calc(var(--spacing) * -1.25)',
    width: pad2p5,
    height: pad2p5,
    borderRadius: radius.pill,
  },
  agendaWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    paddingInline: space[5],
    paddingBlock: space[4],
  },
  agendaDay: { display: 'flex', flexDirection: 'row', gap: space[3] },
  agendaHeading: {
    ...bodyText,
    width: 'calc(var(--spacing) * 42)',
    flexShrink: 0,
    fontWeight: weight.medium,
    color: color.fg,
  },
  agendaEmpty: { ...bodyText, color: color.fgMuted },
  agendaList: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  agendaItem: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  agendaTime: {
    ...bodyText,
    width: 'calc(var(--spacing) * 44)',
    flexShrink: 0,
    color: color.fgMuted,
  },
  agendaTitle: { ...bodyText, color: color.fg, flexShrink: 1 },
  nativeDayStrip: {
    display: 'flex',
    flexDirection: 'row',
    paddingInline: space[2],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  nativeAllDayList: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    paddingInline: space[4],
    paddingBlock: space[2],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  nativeVisits: { display: 'flex', flexDirection: 'column', gap: space[2], padding: space[4] },
  nativeVisitCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: gap0p5,
    paddingInline: space[3],
    paddingBlock: space[2],
    borderRadius: radiusMd,
    borderWidth: 0,
    borderLeftWidth: 3,
    borderStyle: 'solid',
  },
});

export const blockWeekCalendarBodyNative = stylex.create({
  agendaWrap: { paddingInline: space[4] },
  agendaDay: { flexDirection: 'column', gap: space[2] },
  agendaHeading: { width: '100%' },
  agendaTime: { width: 'auto' },
});
