import * as BlockMetricsDashboardData from '@repo/design-system/ui/block-metrics-dashboard-data';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

/** `color` is the theme color of the line: the series ink when picked, muted otherwise. */
export function dashboardSparklineSvg(series: ReadonlyArray<number>, color: string) {
  const w = 72;
  const h = 28;
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const { stroke } = BlockMetricsDashboardData.linePath(series, lo, hi, w, h);

  return ChartSvg.chartSurface
    .style({ width: w, height: h })
    .prop('vbWidth', w)
    .prop('vbHeight', h)
    .prop('bbWidth', w)
    .prop('bbHeight', h)
    .children(
      ChartSvg.chartPath
        .key('spark')
        .prop('d', stroke)
        .prop('fill', 'none')
        .prop('stroke', color)
        .prop('strokeWidth', 1.5),
    );
}

export function dashboardTrendSvg(args: {
  readonly current: ReadonlyArray<number>;
  readonly before: ReadonlyArray<number>;
  readonly compare: boolean;
  readonly domainLow: number;
  readonly domainHigh: number;
  readonly width: number;
  readonly height: number;
  readonly chartAt: number;
  readonly lineColor: string;
  readonly fgColor: string;
  readonly surfaceColor: string;
  /** The series' fill and line, and the period before's line: theme roles. */
  readonly fill: string;
  readonly ink: string;
  readonly muted: string;
}) {
  const w = Math.max(120, args.width);
  const h = Math.max(120, args.height);
  const cur = BlockMetricsDashboardData.linePath(
    args.current,
    args.domainLow,
    args.domainHigh,
    w,
    h,
  );
  const bef = args.compare
    ? BlockMetricsDashboardData.linePath(args.before, args.domainLow, args.domainHigh, w, h)
    : undefined;
  const gridPath = [0, 0.333, 0.667, 1]
    .map((f) => `M0,${(f * h).toFixed(1)} H${w.toFixed(1)}`)
    .join(' ');
  const activeVal = args.chartAt >= 0 ? args.current[args.chartAt] : undefined;
  const activeX = args.chartAt >= 0 ? cur.xOf(args.chartAt) : 0;
  const activeY = activeVal === undefined ? 0 : cur.yOf(activeVal);

  return ChartSvg.chartSurface
    .style({ width: w, height: h })
    .prop('vbWidth', w)
    .prop('vbHeight', h)
    .prop('bbWidth', w)
    .prop('bbHeight', h)
    .children(
      ChartSvg.chartPath
        .key('grid')
        .prop('d', gridPath)
        .prop('fill', 'none')
        .prop('stroke', args.lineColor)
        .prop('strokeWidth', 1),
      bef !== undefined &&
        ChartSvg.chartPath
          .key('before')
          .prop('d', bef.stroke)
          .prop('fill', 'none')
          .prop('stroke', args.muted)
          .prop('strokeWidth', 1.5)
          .prop('strokeDasharray', [4, 4]),
      ChartSvg.chartPath
        .key('fill')
        .prop('d', cur.fill)
        .prop('fill', args.fill)
        .prop('fillOpacity', 0.16),
      ChartSvg.chartPath
        .key('stroke')
        .prop('d', cur.stroke)
        .prop('fill', 'none')
        .prop('stroke', args.ink)
        .prop('strokeWidth', 2),
      args.chartAt >= 0 &&
        activeVal !== undefined &&
        ChartSvg.chartPath
          .key('cursor')
          .prop('d', `M${activeX.toFixed(1)},0 V${h.toFixed(1)}`)
          .prop('fill', 'none')
          .prop('stroke', args.lineColor)
          .prop('strokeWidth', 1),
      args.chartAt >= 0 &&
        activeVal !== undefined &&
        ChartSvg.chartPath
          .key('dot')
          .prop(
            'd',
            dotPath({
              x: activeX,
              y: activeY,
              r: 4,
              fill: args.surfaceColor,
              stroke: args.fgColor,
              kind: 'circle',
              active: true,
            }),
          )
          .prop('fill', args.ink)
          .prop('stroke', args.surfaceColor)
          .prop('strokeWidth', 2),
    );
}
