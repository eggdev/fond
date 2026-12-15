import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const small = { fontSize: 'calc(var(--spacing) * 3.5)', lineHeight: space[5] } as const;
const tiny = { fontSize: 'calc(var(--spacing) * 3)', lineHeight: space[4] } as const;

/** Shared layout, axis, tooltip, badge and legend styles for advanced bar charts. */
export const advancedBarChart = stylex.create({
  plot: { position: 'relative', width: '100%' },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' },
  xTick: {
    position: 'absolute',
    bottom: space[2],
    width: 0,
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  yTick: {
    position: 'absolute',
    left: 0,
    height: 0,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingRight: space[2],
  },
  tickText: {
    whiteSpace: 'nowrap',
    color: color.fgMuted,
    fontFamily: font.sans,
    ...tiny,
  },
  badge: {
    position: 'absolute',
    borderRadius: radius.control,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    paddingInline: space[2],
    paddingBlock: 'calc(var(--spacing) * 0.5)',
  },
  badgeText: {
    whiteSpace: 'nowrap',
    color: color.fg,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    ...tiny,
  },
  box: { position: 'absolute', zIndex: 50, pointerEvents: 'none' },
  panel: {
    position: 'relative',
    minWidth: 'calc(var(--spacing) * 40)',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.surface,
    boxShadow: 'var(--elevation-raised)',
    color: color.fg,
    fontFamily: font.sans,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderColor: color.line,
    paddingInline: 'calc(var(--spacing) * 3.5)',
    paddingBlock: 'calc(var(--spacing) * 2.5)',
    textAlign: 'left',
    color: color.fg,
    fontWeight: weight.medium,
    ...small,
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    paddingInline: 'calc(var(--spacing) * 3.5)',
    paddingBlock: space[3],
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[6],
  },
  rowName: {
    display: 'flex',
    flexDirection: 'row',
    minWidth: 0,
    alignItems: 'center',
    gap: space[2],
  },
  rowDot: { width: space[2], height: space[2], flexShrink: 0, borderRadius: radius.pill },
  rowLabel: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fgMuted,
    ...small,
  },
  rowValue: {
    textAlign: 'right',
    color: color.fg,
    fontWeight: weight.medium,
    fontVariantNumeric: 'tabular-nums',
    ...small,
  },
  legend: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    width: 'calc(var(--spacing) * 64)',
    fontFamily: font.sans,
  },
  legendItem: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderRadius: radius.control,
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    paddingInline: space[2],
    cursor: 'pointer',
    transitionProperty: 'background-color, opacity',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
  },
  legendHovered: { backgroundColor: color.surface },
  legendFaded: { opacity: 0.4 },
  legendMarker: {
    width: 'calc(var(--spacing) * 2.5)',
    height: 'calc(var(--spacing) * 2.5)',
    flexShrink: 0,
    borderRadius: radius.pill,
  },
  legendLabel: { flex: 1, color: color.fg, fontWeight: weight.medium, ...small },
  legendValue: { color: color.fgMuted, fontVariantNumeric: 'tabular-nums', ...small },
});

/**
 * Web-only text and pointer behavior that native views do without.
 * @public
 */
export const advancedBarChartNative = {
  layer: { pointerEvents: null },
  header: { borderBottomStyle: null },
  tickText: { whiteSpace: null },
  badgeText: { whiteSpace: null },
  box: { pointerEvents: null },
  rowLabel: { textOverflow: null, whiteSpace: null },
  rowValue: { fontVariantNumeric: null },
  legendValue: { fontVariantNumeric: null },
} as const;
