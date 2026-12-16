import { color, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

// shadcn's calendar class map over react-day-picker, one namespace per part.
// A web-only state (the focus ring, hover) stays here; native drops it.

const fontSm = 'calc(var(--spacing) * 3.5)';
const radiusMd = 'calc(var(--spacing) * 1.6)';
const ring = '0 0 0 calc(var(--spacing) * 0.5) var(--focus)';

export const calendar = stylex.create({
  root: { padding: space[3] },
  /** Months sit side by side and wrap to a column where the screen is too narrow. */
  months: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space[4],
  },
  /** `space-x-4` on each child of the months but the last. */
  monthsGap: { marginInlineEnd: space[4] },
  /** `space-y-4` on each child of a month but the last. */
  monthGap: { marginBottom: space[4] },
  monthCaption: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: space[1],
  },
  captionLabel: { fontSize: fontSm, lineHeight: space[5], fontWeight: weight.medium },
  nav: {
    position: 'absolute',
    left: 0,
    top: fontSm,
    width: '100%',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  /** `space-x-1` on the first nav button. */
  navGap: { marginInlineEnd: space[1] },
  navButton: {
    display: 'inline-flex',
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[7],
    height: space[7],
    padding: 0,
    borderRadius: radiusMd,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': 'var(--field-border-hover)' },
    },
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.press },
    },
    color: color.fg,
    opacity: { default: 0.5, ':hover': { '@media (hover: hover)': 1 } },
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': ring },
    transitionProperty: 'background-color, border-color, opacity, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  previous: { left: space[1] },
  next: { right: space[1] },
  /** shadcn's `Chevron`: a 16px lucide chevron. */
  chevron: { display: 'flex', width: space[4], height: space[4] },
  monthGrid: { width: '100%' },
  weekdays: { display: 'flex', flexDirection: 'row' },
  weekday: {
    width: space[9],
    color: color.fgMuted,
    borderRadius: radiusMd,
    fontSize: 'calc(var(--spacing) * 3.2)',
    fontWeight: weight.normal,
  },
  week: { display: 'flex', flexDirection: 'row', width: '100%', marginTop: space[2] },
  day: {
    position: 'relative',
    width: space[9],
    height: space[9],
    padding: 0,
    textAlign: 'center',
    fontSize: fontSm,
    lineHeight: space[5],
    zIndex: { default: null, ':focus-within': 20 },
  },
  /** `[&:has([data-selected=true])]:bg-accent`, with the rounded ends of a week. */
  cellSelected: { backgroundColor: color.hover },
  cellFirst: { borderTopLeftRadius: radiusMd, borderBottomLeftRadius: radiusMd },
  cellLast: { borderTopRightRadius: radiusMd, borderBottomRightRadius: radiusMd },
  hidden: { opacity: 0 },
  dayButton: {
    display: 'inline-flex',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[9],
    height: space[9],
    padding: 0,
    borderRadius: radiusMd,
    borderWidth: 0,
    fontSize: fontSm,
    lineHeight: space[5],
    fontWeight: weight.normal,
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.press },
    },
    color: { default: color.fgMuted, ':hover': { '@media (hover: hover)': color.fg } },
    opacity: { default: null, ':disabled': 0.4 },
    pointerEvents: { default: null, ':disabled': 'none' },
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': ring },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  today: {
    backgroundColor: { default: color.hover, ':hover': { '@media (hover: hover)': color.press } },
    color: { default: color.cardFg, ':hover': { '@media (hover: hover)': color.fg } },
  },
  muted: { color: { default: color.fgMuted, ':hover': { '@media (hover: hover)': color.fg } } },
  /**
   * shadcn's `opacity-50` on an outside day reads at 2.6:1, under WCAG AA, so an
   * enabled outside day keeps 0.8 (5:1). A disabled one keeps `disabled:opacity-40`.
   */
  dim: { opacity: { default: 0.8, ':disabled': 0.4 } },
  selected: { backgroundColor: color.accent, color: color.onAccent },
  opaque: { opacity: 1 },
  rangeMiddle: { backgroundColor: color.hover, color: color.cardFg },
  dropdownCaption: { fontSize: fontSm, lineHeight: space[5], fontWeight: weight.medium },
});

/** Native lays the calendar out with flex rows and draws no ring, hover or transition. */
export const calendarNative = {
  months: { position: null },
  monthsGap: { marginInlineEnd: null, marginRight: space[4] },
  nav: { position: null, top: null, left: null, width: null, justifyContent: 'space-between' },
  navGap: { marginInlineEnd: null },
  navButton: { position: null },
  previous: { left: null },
  next: { right: null },
  dayButton: { pointerEvents: null },
} as const;
