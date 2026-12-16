import * as BlockUsageForecastData from '@repo/design-system/ui/block-usage-forecast-data';
import type {
  Crossing,
  ForecastRow,
  UsageDef,
} from '@repo/design-system/ui/block-usage-forecast-data';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

export type ForecastSvgOptions = {
  readonly usage: UsageDef;
  readonly rows: ReadonlyArray<ForecastRow>;
  readonly budget: number;
  readonly crossing: Crossing | null;
  readonly today: number;
  readonly ticks: ReadonlyArray<number>;
  readonly activeIndex: number;
  readonly activeRow: ForecastRow | undefined;
  readonly width: number;
  readonly height: number;
  readonly lineColor: string;
  readonly fgColor: string;
  readonly surfaceColor: string;
  /** The series' fill and line: `data1Fill` and `data1Ink` of the theme. */
  readonly fill: string;
  readonly ink: string;
};

/** Fabric SVG surface for the usage forecast plot, with explicit `vb*` and `bb*` props. */
export function forecastSurfaceSvg(options: ForecastSvgOptions) {
  const {
    usage,
    rows,
    budget,
    crossing,
    today,
    ticks,
    activeIndex,
    activeRow,
    width,
    height,
    lineColor,
    fgColor,
    surfaceColor,
    fill,
    ink,
  } = options;
  const geom = BlockUsageForecastData.buildForecastGeometry(
    rows,
    usage.top,
    budget,
    crossing,
    today,
    width,
    height,
  );
  const gradientName = `forecastFill_${usage.id}`;

  return ChartSvg.chartSurface
    .style({ position: 'absolute', left: 0, top: 0, width, height })
    .prop('vbWidth', width)
    .prop('vbHeight', height)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .children(
      ChartSvg.chartDefs.children(
        ChartSvg.chartGradient(gradientName, false, [
          [0, fill, 0.22],
          [1, fill, 0.08],
        ]),
      ),
      ticks.map((tick) => {
        const y = geom.yAtValue(tick);
        return ChartSvg.chartPath
          .key(`grid-${tick}`)
          .prop('d', `M 0,${y} L ${width},${y}`)
          .prop('stroke', lineColor)
          .prop('strokeOpacity', 0.7)
          .prop('strokeWidth', 1);
      }),
      ChartSvg.chartPath
        .key('fill')
        .prop('d', geom.pastFill)
        .prop('fill', `url(#${gradientName})`)
        .prop('stroke', 'none'),
      ChartSvg.chartPath
        .key('band')
        .prop('d', geom.bandPath)
        .prop('fill', fill)
        .prop('fillOpacity', 0.2)
        .prop('stroke', 'none'),
      ChartSvg.chartPath
        .key('past')
        .prop('d', geom.pastLine)
        .prop('fill', 'none')
        .prop('stroke', ink)
        .prop('strokeWidth', 1.75),
      ChartSvg.chartPath
        .key('future')
        .prop('d', geom.futureLine)
        .prop('fill', 'none')
        .prop('stroke', ink)
        .prop('strokeWidth', 1.75)
        .prop('strokeDasharray', [5, 3]),
      ChartSvg.chartPath
        .key('today')
        .prop('d', `M ${geom.xToday},0 L ${geom.xToday},${geom.base}`)
        .prop('stroke', fgColor)
        .prop('strokeOpacity', 0.7)
        .prop('strokeWidth', 1),
      ChartSvg.chartPath
        .key('budget')
        .prop('d', `M 0,${geom.yBudget} L ${width},${geom.yBudget}`)
        .prop('stroke', fgColor)
        .prop('strokeOpacity', 0.85)
        .prop('strokeWidth', 1)
        .prop('strokeDasharray', [2, 3]),
      geom.mark !== null &&
        ChartSvg.chartPath
          .key('drop')
          .prop('d', `M ${geom.mark.x},${geom.mark.y} L ${geom.mark.x},${geom.base}`)
          .prop('stroke', fgColor)
          .prop('strokeOpacity', 0.7)
          .prop('strokeWidth', 1)
          .prop('strokeDasharray', [2, 3]),
      geom.mark !== null &&
        ChartSvg.chartPath
          .key('cross')
          .prop(
            'd',
            dotPath({
              x: geom.mark.x,
              y: geom.mark.y,
              r: 4.5,
              fill: fgColor,
              stroke: surfaceColor,
              kind: 'circle',
              active: true,
            }),
          )
          .prop('fill', fgColor)
          .prop('stroke', surfaceColor)
          .prop('strokeWidth', 1.5),
      activeRow !== undefined &&
        ChartSvg.chartPath
          .key('hover-dot')
          .prop(
            'd',
            dotPath({
              x: geom.xAtIndex(activeIndex),
              y: geom.yAtValue(activeRow.y),
              r: 4.5,
              fill: ink,
              stroke: surfaceColor,
              kind: 'circle',
              active: true,
            }),
          )
          .prop('fill', ink)
          .prop('stroke', surfaceColor)
          .prop('strokeWidth', 1.5),
    );
}
