import type { Status } from '@repo/design-system/ui/block-colors';
import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

const STRIP_HEIGHT = 28;

/** Draws a 90-day daily uptime strip as one Fabric SVG with explicit `vb*` and `bb*` props. */
export function uptimeStripSvg(
  statusOn: (day: number) => Status,
  days: number,
  activeDay: number,
  width: number,
  ink: Readonly<globalThis.Record<Status, string>>,
) {
  const safeW = Math.max(90, width);
  const gap = 1;
  const barW = Math.max(1, (safeW - gap * (days - 1)) / days);
  const goodHex = ink.good;
  const watchHex = ink.watch;
  const riskHex = ink.risk;
  const buckets = { good: '', watch: '', risk: '' };
  let activeBar: { readonly d: string; readonly color: string } | undefined;

  const barHeights = { good: STRIP_HEIGHT, watch: 16, risk: 8 } as const;
  const barHex = { good: goodHex, watch: watchHex, risk: riskHex } as const;

  for (let day = 0; day < days; day++) {
    const status = statusOn(day);
    const barH = barHeights[status];
    const x = day * (barW + gap);
    const y = STRIP_HEIGHT - barH;
    const rect = `M${x.toFixed(2)},${y} h${barW.toFixed(2)} v${barH} h${(-barW).toFixed(2)} Z `;
    if (activeDay >= 0 && day === activeDay) {
      activeBar = { d: rect, color: barHex[status] };
    } else {
      buckets[status] += rect;
    }
  }

  const baseOpacity = activeDay >= 0 ? 0.28 : 1;

  return ChartSvg.chartSurface
    .style({ width: safeW, height: STRIP_HEIGHT })
    .prop('vbWidth', safeW)
    .prop('vbHeight', STRIP_HEIGHT)
    .prop('bbWidth', safeW)
    .prop('bbHeight', STRIP_HEIGHT)
    .children(
      buckets.good.length > 0 &&
        ChartSvg.chartPath
          .key('good')
          .prop('d', buckets.good)
          .prop('fill', goodHex)
          .prop('fillOpacity', baseOpacity)
          .prop('stroke', 'none'),
      buckets.watch.length > 0 &&
        ChartSvg.chartPath
          .key('watch')
          .prop('d', buckets.watch)
          .prop('fill', watchHex)
          .prop('fillOpacity', baseOpacity)
          .prop('stroke', 'none'),
      buckets.risk.length > 0 &&
        ChartSvg.chartPath
          .key('risk')
          .prop('d', buckets.risk)
          .prop('fill', riskHex)
          .prop('fillOpacity', baseOpacity)
          .prop('stroke', 'none'),
      activeBar !== undefined &&
        ChartSvg.chartPath
          .key('active')
          .prop('d', activeBar.d)
          .prop('fill', activeBar.color)
          .prop('stroke', 'none'),
    );
}

/** Draws the 24-hour response time area + line chart on Fabric. */
export function uptimeResponseSvg(options: {
  readonly series: ReadonlyArray<number>;
  readonly domainLow: number;
  readonly domainHigh: number;
  readonly width: number;
  readonly height: number;
  readonly chartAt: number;
  readonly lineColor: string;
  readonly fgColor: string;
  readonly surfaceColor: string;
  /** The series' fill and line: theme roles. */
  readonly fill: string;
  readonly ink: string;
}) {
  const {
    series,
    domainLow,
    domainHigh,
    width,
    height,
    chartAt,
    lineColor,
    fgColor,
    surfaceColor,
  } = options;
  const blue = options.ink;
  const { stroke, fill, xOf, yOf } = BlockUptimeStatusFormat.responsePaths(
    series,
    domainLow,
    domainHigh,
    width,
    height,
  );
  const activeVal = chartAt >= 0 ? series[chartAt] : undefined;

  return ChartSvg.chartSurface
    .style({ position: 'absolute', left: 0, top: 0, width, height })
    .prop('vbWidth', width)
    .prop('vbHeight', height)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .children(
      [0, 1, 2, 3].map((k) => {
        const y = (k / 3) * height;
        return ChartSvg.chartPath
          .key(`grid-${k}`)
          .prop('d', `M 0,${y} L ${width},${y}`)
          .prop('stroke', lineColor)
          .prop('strokeOpacity', 0.7)
          .prop('strokeWidth', 1);
      }),
      ChartSvg.chartPath
        .key('fill')
        .prop('d', fill)
        .prop('fill', options.fill)
        .prop('fillOpacity', 0.14)
        .prop('stroke', 'none'),
      ChartSvg.chartPath
        .key('line')
        .prop('d', stroke)
        .prop('fill', 'none')
        .prop('stroke', blue)
        .prop('strokeWidth', 1.5),
      activeVal !== undefined &&
        ChartSvg.chartPath
          .key('cursor')
          .prop('d', `M ${xOf(chartAt)},0 L ${xOf(chartAt)},${height}`)
          .prop('stroke', fgColor)
          .prop('strokeOpacity', 0.3)
          .prop('strokeWidth', 1),
      activeVal !== undefined &&
        ChartSvg.chartPath
          .key('dot')
          .prop(
            'd',
            dotPath({
              x: xOf(chartAt),
              y: yOf(activeVal),
              r: 4.5,
              fill: blue,
              stroke: surfaceColor,
              kind: 'circle',
              active: true,
            }),
          )
          .prop('fill', blue)
          .prop('stroke', surfaceColor)
          .prop('strokeWidth', 1.5),
    );
}
