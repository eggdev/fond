import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const caption = { fontSize: text.caption, lineHeight: space[4] } as const;

/** Shared layout and surface styles for advanced line/area overlay charts, loading skeletons, and brush controls. */
export const advancedLineOverlay = stylex.create({
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    width: '100%',
  },
  plot: {
    position: 'relative',
    width: '100%',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    pointerEvents: 'none',
  },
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
    width: space[10],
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
    ...caption,
  },
  valueLabel: {
    position: 'absolute',
    pointerEvents: 'none',
    color: color.fg,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    ...caption,
  },
  tooltipBox: {
    position: 'absolute',
    top: space[3],
    zIndex: 40,
    pointerEvents: 'none',
    minWidth: 'calc(var(--spacing) * 38)',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
    paddingInline: space[3],
    paddingBlock: space[2],
    fontFamily: font.sans,
  },
  tooltipHeader: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderColor: color.line,
    paddingBottom: space[1],
    marginBottom: space[1],
    color: color.fg,
    fontWeight: weight.medium,
    ...caption,
  },
  tooltipRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
    paddingBlock: 'calc(var(--spacing) * 0.5)',
  },
  tooltipName: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  tooltipDot: {
    width: space[2],
    height: space[2],
    borderRadius: radius.pill,
  },
  tooltipLabel: {
    color: color.fgMuted,
    ...caption,
  },
  tooltipValue: {
    color: color.fg,
    fontWeight: weight.medium,
    fontVariantNumeric: 'tabular-nums',
    ...caption,
  },
  loadingBadge: {
    position: 'absolute',
    top: space[3],
    right: space[3],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    paddingInline: space[3],
    paddingBlock: space[1],
  },
  loadingText: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    ...caption,
  },
  brushBar: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space[2],
  },
  brushRangeLabel: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    fontVariantNumeric: 'tabular-nums',
    ...caption,
  },
  brushActions: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  toolbar: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[2],
  },
});

/**
 * Web-only text and pointer properties omitted from generated native styles.
 * @public
 */
export const advancedLineOverlayNative = {
  layer: { pointerEvents: null },
  tickText: { whiteSpace: null },
  valueLabel: { pointerEvents: null },
  tooltipBox: { pointerEvents: null },
  tooltipHeader: { borderBottomStyle: null },
  tooltipValue: { fontVariantNumeric: null },
  brushRangeLabel: { fontVariantNumeric: null },
} as const;
