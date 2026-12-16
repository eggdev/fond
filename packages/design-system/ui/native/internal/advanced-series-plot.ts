import type {
  AdvancedSeriesHover,
  AdvancedSeriesScene,
} from '@repo/design-system/ui/advanced-cartesian/scene';
import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Theme = ThemedH<never>['reads']['theme'];
type Series = AdvancedSeriesScene['series'][number];

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
/** Fabric's round line cap. */
const roundCap = 1;

function circle(cx: number, cy: number, r: number) {
  return `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

/** An SVG over the whole plot whose view box starts at the margin, so shapes use plot coordinates. */
export function seriesSurface(scene: AdvancedSeriesScene, key: string) {
  return ChartSvg.chartSurface
    .key(key)
    .style(fill)
    .prop('minX', -Scene.advancedSeriesMargin)
    .prop('minY', -Scene.advancedSeriesMargin)
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%');
}

/** Dashed rows at each y tick; a horizontal gradient stands in for the web's fading mask. */
export function gridShapes(scene: AdvancedSeriesScene, t: Theme) {
  return [
    ChartSvg.chartDefs.children(
      ChartSvg.chartGradient('advanced-grid', true, [
        [0, t.line, 0],
        [0.1, t.line, 1],
        [0.9, t.line, 1],
        [1, t.line, 0],
      ]),
    ),
    ChartSvg.chartPath
      .key('grid')
      .prop('d', scene.yTicks.map((tick) => `M0,${tick.y} H${scene.innerWidth}`).join(' '))
      .prop('fill', 'none')
      .prop('stroke', 'url(#advanced-grid)')
      .prop('strokeWidth', 1)
      .prop('strokeDasharray', [4, 4]),
  ];
}

/** One series: a line fading at both ends, or an area over a fill fading downward. */
export function seriesShapes(scene: AdvancedSeriesScene, series: Series) {
  const gradient = `advanced-${series.key}`;
  if (scene.kind === 'line') {
    return [
      ChartSvg.chartDefs.children(
        ChartSvg.chartGradient(gradient, true, [
          [0, series.color, 0],
          [0.15, series.color, 1],
          [0.85, series.color, 1],
          [1, series.color, 0],
        ]),
      ),
      ChartSvg.chartPath
        .key('line')
        .prop('d', series.line)
        .prop('fill', 'none')
        .prop('stroke', `url(#${gradient})`)
        .prop('strokeWidth', 2.5)
        .prop('strokeLinecap', roundCap),
    ];
  }
  return [
    ChartSvg.chartDefs.children(
      ChartSvg.chartGradient(gradient, false, [
        [0, series.color, 0.4],
        [1, series.color, 0],
      ]),
    ),
    ChartSvg.chartPath.key('area').prop('d', series.area).prop('fill', `url(#${gradient})`),
    ChartSvg.chartPath
      .key('line')
      .prop('d', series.line)
      .prop('fill', 'none')
      .prop('stroke', series.color)
      .prop('strokeWidth', 2)
      .prop('strokeLinecap', roundCap),
  ];
}

/** The inspected row: the solid span of each series, the fading crosshair and a haloed dot per series. */
export function hoverShapes(scene: AdvancedSeriesScene, hover: AdvancedSeriesHover, t: Theme) {
  const width = scene.kind === 'line' ? 2.5 : 2;
  return [
    ChartSvg.chartDefs.children(
      ChartSvg.chartGradient('advanced-crosshair', false, [
        [0, t.fg, 0],
        [0.1, t.fg, 0.4],
        [0.5, t.fg, 0.4],
        [0.9, t.fg, 0.4],
        [1, t.fg, 0],
      ]),
    ),
    ...scene.series.map((series, i) =>
      ChartSvg.chartPath
        .key(`span-${series.key}`)
        .prop('d', hover.spans[i] ?? '')
        .prop('fill', 'none')
        .prop('stroke', series.color)
        .prop('strokeWidth', width),
    ),
    ChartSvg.chartPath
      .key('crosshair')
      .prop('d', `M${hover.x - 0.5},0 h1 v${scene.innerHeight} h-1 Z`)
      .prop('fill', 'url(#advanced-crosshair)'),
    ...hover.dots.flatMap((dot) => [
      ChartSvg.chartPath
        .key(`halo-${dot.key}`)
        .prop('d', circle(hover.x, dot.y, 13))
        .prop('fill', dot.color)
        .prop('fillOpacity', 0.3),
      ChartSvg.chartPath
        .key(`dot-${dot.key}`)
        .prop('d', circle(hover.x, dot.y, 5))
        .prop('fill', dot.color),
    ]),
  ];
}
