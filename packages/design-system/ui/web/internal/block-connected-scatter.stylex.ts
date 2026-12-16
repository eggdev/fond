import { color, font, radius, space, tracking, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text24 = 'calc(var(--spacing) * 6)';

/**
 * The scatter's drawing, not spacing: the plot is as tall as the SVG's
 * viewBox, so its axis labels sit on the gridlines; the side column holds the
 * readout at one width. A role would not fit; they change only with the drawing.
 */
const geometry = {
  side: 'calc(var(--spacing) * 72)',
  plot: 'calc(var(--spacing) * 95.5)',
  playButton: 'calc(var(--spacing) * 24)',
} as const;

export const blockConnectedScatterWeb = stylex.create({
  body: {
    display: 'grid',
    gridTemplateColumns: `1fr ${geometry.side}`,
  },
  chartCol: {
    minWidth: 0,
    padding: space[5],
  },
  axisLabel: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  plotRow: {
    marginTop: space[2],
    display: 'flex',
  },
  yAxis: {
    position: 'relative',
    width: space[8],
    height: geometry.plot,
    flexShrink: 0,
    fontFamily: font.sans,
    fontSize: text12,
    fontVariantNumeric: 'tabular-nums',
    color: color.fgMuted,
  },
  yTick: {
    position: 'absolute',
    right: space[3],
    transform: 'translateY(-50%)',
    lineHeight: space[4],
  },
  plot: {
    position: 'relative',
    minWidth: 0,
    flex: '1 1 0%',
    height: geometry.plot,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    opacity: 0.7,
  },
  zone: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    borderWidth: 0,
    borderRightWidth: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.fgMuted,
  },
  zoneLabel: {
    position: 'absolute',
    bottom: space[2],
    left: space[2],
    fontFamily: font.sans,
    fontSize: text12,
  },
  svgLines: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    overflow: 'visible',
  },
  dot: {
    position: 'absolute',
    width: space[2],
    height: space[2],
    transform: 'translate(-50%, -50%)',
    borderRadius: radius.pill,
  },
  dotFuture: {
    width: 'calc(var(--spacing) * 1.5)',
    height: 'calc(var(--spacing) * 1.5)',
  },
  dotCurrent: {
    position: 'absolute',
    width: 'calc(var(--spacing) * 3.5)',
    height: 'calc(var(--spacing) * 3.5)',
    transform: 'translate(-50%, -50%)',
    borderRadius: radius.pill,
  },
  labelPill: {
    position: 'absolute',
    transform: 'translateX(-50%)',
    whiteSpace: 'nowrap',
    borderRadius: radius.control,
    paddingInline: space[1],
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
    backgroundColor: color.bg,
  },
  xAxis: {
    position: 'relative',
    marginLeft: space[8],
    marginTop: space[3],
    height: space[4],
    fontFamily: font.sans,
    fontSize: text12,
    fontVariantNumeric: 'tabular-nums',
    color: color.fgMuted,
  },
  xTick: {
    position: 'absolute',
    top: 0,
    whiteSpace: 'nowrap',
  },
  xTickCenter: {
    transform: 'translateX(-50%)',
  },
  xTickEnd: {
    transform: 'translateX(-100%)',
  },
  xCaption: {
    margin: 0,
    marginLeft: space[8],
    marginTop: space[2],
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  scrubRow: {
    marginTop: space[6],
    display: 'flex',
    alignItems: 'flex-end',
    gap: space[4],
  },
  playBtn: {
    width: geometry.playButton,
    flexShrink: 0,
  },
  scrubber: {
    minWidth: 0,
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
  },
  scrubHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    fontFamily: font.sans,
    fontSize: text14,
  },
  scrubLabel: {
    fontWeight: weight.medium,
    color: color.fg,
  },
  scrubMonth: {
    fontVariantNumeric: 'tabular-nums',
    color: color.fgMuted,
  },
  figuresCol: {
    borderWidth: 0,
    borderLeftWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    padding: space[5],
  },
  monthHeading: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    color: color.fg,
  },
  statusRow: {
    margin: 0,
    marginTop: space[2],
    display: 'flex',
    alignItems: 'center',
    gap: space[2],
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
  },
  statusDot: {
    width: space[2],
    height: space[2],
    borderRadius: radius.pill,
  },
  statList: {
    margin: 0,
    marginTop: space[6],
    display: 'flex',
    flexDirection: 'column',
    gap: space[5],
  },
  statTerm: {
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  statValue: {
    margin: 0,
    marginTop: space[1],
    fontFamily: font.sans,
    fontSize: text24,
    lineHeight: space[8],
    fontWeight: weight.semibold,
    letterSpacing: tracking.tight,
    color: color.fg,
  },
  /** The target zone's fill and label, and the in-target and out-of-target status. */
  zoneFill: { backgroundColor: color.successTint },
  good: { color: color.successFg },
  bad: { color: color.warningFg },
  goodDot: { backgroundColor: color.successFg },
  badDot: { backgroundColor: color.warningFg },
});
