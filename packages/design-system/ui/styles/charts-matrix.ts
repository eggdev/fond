import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const captionText = {
  fontSize: 'calc(var(--spacing) * 3)',
  lineHeight: space[4],
} as const;

const smallText = {
  fontSize: 'calc(var(--spacing) * 3.5)',
  lineHeight: space[5],
} as const;

/**
 * Shared styles for heatmap, scatter, and funnel charts across web and native.
 * @public
 */
export const chartsMatrix = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    width: '100%',
    fontFamily: font.sans,
  },
  plot: {
    position: 'relative',
    width: '100%',
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  tickText: {
    color: color.fgMuted,
    fontFamily: font.sans,
    ...captionText,
  },
  quarterText: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    ...captionText,
  },
  loadingBadge: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    paddingInline: space[3],
    paddingBlock: space[1],
  },
  loadingDot: {
    width: space[2],
    height: space[2],
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  loadingText: {
    color: color.fgMuted,
    fontWeight: weight.medium,
    ...captionText,
  },
  tooltipBox: {
    position: 'absolute',
    zIndex: 50,
  },
  tooltipPanel: {
    minWidth: 'calc(var(--spacing) * 36)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.surface,
    paddingInline: space[3],
    paddingBlock: space[2],
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
  },
  tooltipTitle: {
    color: color.fg,
    fontWeight: weight.medium,
    ...captionText,
  },
  tooltipRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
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
    ...captionText,
  },
  tooltipValue: {
    color: color.fg,
    fontWeight: weight.medium,
    ...captionText,
  },
  heatmapLegend: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  heatmapLegendSwatch: {
    width: space[3],
    height: space[3],
    borderRadius: 'calc(var(--spacing) * 0.75)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  heatmapLegendActive: {
    borderColor: color.fg,
  },
  legendList: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    width: 'calc(var(--spacing) * 64)',
  },
  legendRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderRadius: radius.control,
    paddingInline: space[2],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
  },
  legendRowHovered: {
    backgroundColor: color.surface,
  },
  legendRowFaded: {
    opacity: 0.4,
  },
  legendDot: {
    width: 'calc(var(--spacing) * 2.5)',
    height: 'calc(var(--spacing) * 2.5)',
    borderRadius: radius.pill,
  },
  legendLabel: {
    flex: 1,
    color: color.fg,
    fontWeight: weight.medium,
    ...smallText,
  },
  legendValue: {
    color: color.fgMuted,
    ...smallText,
  },
  funnelSummaryRow: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  funnelStageCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(var(--spacing) * 0.5)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.surface,
    paddingInline: space[3],
    paddingBlock: space[2],
    minWidth: 'calc(var(--spacing) * 24)',
  },
  funnelStageCardActive: {
    borderColor: color.accent,
    backgroundColor: color.hover,
  },
  funnelStageLabel: {
    color: color.fgMuted,
    ...captionText,
  },
  funnelStageValue: {
    color: color.fg,
    fontWeight: weight.semibold,
    ...smallText,
  },
  funnelStageMeta: {
    color: color.fgMuted,
    ...captionText,
  },
  funnelDropOff: {
    color: color.warningFg,
    ...captionText,
  },
});

/**
 * Web-only properties stripped when generating native styles.
 * @public
 */
export const chartsMatrixNative = {} as const;
