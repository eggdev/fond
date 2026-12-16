import * as BlockMetricExplorerData from '@repo/design-system/ui/block-metric-explorer-data';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

export const METRIC_CHART_HEIGHT = 180;

export function metricExplorerChartSvg(args: {
  readonly values: ReadonlyArray<number>;
  readonly domainMin: number;
  readonly domainMax: number;
  readonly ticks: ReadonlyArray<number>;
  readonly width: number;
  readonly pin: number | null;
  readonly hover: number | null;
  readonly last: number;
  readonly lineColor: string;
  readonly fgColor: string;
  readonly surfaceColor: string;
  /** The metric's line: the `data-1` fill. */
  readonly seriesColor: string;
}) {
  const safeW = Math.max(120, args.width);
  const safeH = METRIC_CHART_HEIGHT;
  const { stroke, xOf, yOf } = BlockMetricExplorerData.metricChartPaths(
    args.values,
    args.domainMin,
    args.domainMax,
    safeW,
    safeH,
  );
  const blueHex = args.seriesColor;
  const gridD = args.ticks.map((t) => `M0,${yOf(t).toFixed(1)} H${safeW}`).join(' ');

  const pinX = args.pin === null ? 0 : xOf(args.pin);
  const pinY = args.pin === null ? 0 : yOf(args.values[args.pin] ?? 0);
  const hoverX = args.hover === null ? 0 : xOf(args.hover);
  const hoverY = args.hover === null ? 0 : yOf(args.values[args.hover] ?? 0);
  const endX = xOf(args.last);
  const endY = yOf(args.values[args.last] ?? 0);

  return ChartSvg.chartSurface
    .style({ width: safeW, height: safeH })
    .prop('vbWidth', safeW)
    .prop('vbHeight', safeH)
    .prop('bbWidth', safeW)
    .prop('bbHeight', safeH)
    .children(
      gridD.length > 0 &&
        ChartSvg.chartPath
          .key('grid')
          .prop('d', gridD)
          .prop('fill', 'none')
          .prop('stroke', args.lineColor)
          .prop('strokeWidth', 1)
          .prop('strokeOpacity', 0.7),
      ChartSvg.chartPath
        .key('line')
        .prop('d', stroke)
        .prop('fill', 'none')
        .prop('stroke', blueHex)
        .prop('strokeWidth', 1.75),
      args.pin !== null &&
        ChartSvg.chartPath
          .key('pin-level')
          .prop('d', `M0,${pinY.toFixed(1)} H${safeW}`)
          .prop('fill', 'none')
          .prop('stroke', args.fgColor)
          .prop('strokeWidth', 1)
          .prop('strokeOpacity', 0.55)
          .prop('strokeDasharray', [4, 4]),
      args.pin !== null &&
        args.hover !== null &&
        args.hover !== args.pin &&
        ChartSvg.chartPath
          .key('pin-gap')
          .prop('d', `M${hoverX.toFixed(1)},${hoverY.toFixed(1)} V${pinY.toFixed(1)}`)
          .prop('fill', 'none')
          .prop('stroke', args.fgColor)
          .prop('strokeWidth', 2)
          .prop('strokeOpacity', 0.6),
      args.pin !== null &&
        ChartSvg.chartPath
          .key('pin-mark')
          .prop(
            'd',
            dotPath({
              x: pinX,
              y: pinY,
              r: 4.5,
              fill: args.fgColor,
              stroke: args.surfaceColor,
              kind: 'circle',
              active: true,
            }),
          )
          .prop('fill', args.fgColor)
          .prop('stroke', args.surfaceColor)
          .prop('strokeWidth', 1.5),
      args.hover === null
        ? ChartSvg.chartPath
            .key('end-dot')
            .prop(
              'd',
              dotPath({
                x: endX,
                y: endY,
                r: 3.5,
                fill: blueHex,
                stroke: blueHex,
                kind: 'circle',
                active: true,
              }),
            )
            .prop('fill', blueHex)
        : ChartSvg.chartPath
            .key('hover-dot')
            .prop(
              'd',
              dotPath({
                x: hoverX,
                y: hoverY,
                r: 4,
                fill: blueHex,
                stroke: args.surfaceColor,
                kind: 'circle',
                active: true,
              }),
            )
            .prop('fill', blueHex)
            .prop('stroke', args.surfaceColor)
            .prop('strokeWidth', 1.5),
    );
}
