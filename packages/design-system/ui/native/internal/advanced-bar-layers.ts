import * as UiAdvancedBarScene from '@repo/design-system/ui/advanced-bar-scene';
import type { AdvancedBarScene } from '@repo/design-system/ui/advanced-bar-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Theme = ThemedH<never>['reads']['theme'];

function rectPath(x: number, y: number, w: number, h: number) {
  if (w <= 0 || h <= 0) {
    return '';
  }
  return `M${x},${y} h${w} v${h} h${-w} Z`;
}

export function gridAndAnnotations(scene: AdvancedBarScene, t: Theme) {
  const defs = scene.trendLines
    .filter((tl) => tl.gradientEnd !== null)
    .map((tl) =>
      ChartSvg.chartGradient(`bar-${tl.key}`, true, [
        [0, tl.color, 1],
        [1, tl.gradientEnd ?? tl.color, 1],
      ]),
    );
  const hLines = scene.showGridHorizontal
    ? (scene.isVertical ? scene.valueTicks : scene.categoryTicks)
        .map((tick) => `M0,${tick.pos} H${scene.innerWidth}`)
        .join(' ')
    : '';
  const vLines = scene.showGridVertical
    ? (scene.isVertical ? scene.categoryTicks : scene.valueTicks)
        .map((tick) => `M${tick.pos},0 V${scene.innerHeight}`)
        .join(' ')
    : '';
  const gridD = [hLines, vLines].filter(Boolean).join(' ');
  return [
    ...(defs.length > 0 ? [ChartSvg.chartDefs.children(...defs)] : []),
    ...(gridD
      ? [
          ChartSvg.chartPath
            .key('grid')
            .prop('d', gridD)
            .prop('fill', 'none')
            .prop('stroke', t.line)
            .prop('strokeWidth', 1)
            .prop('strokeDasharray', [4, 4]),
        ]
      : []),
    ...scene.weekends.map((wk) =>
      ChartSvg.chartPath
        .key(wk.key)
        .prop('d', rectPath(wk.x, wk.y, wk.width, wk.height))
        .prop('fill', t.line)
        .prop('fillOpacity', scene.weekendStyle === 'stripes' ? 0.28 : 0.35),
    ),
    ...scene.referenceAreas.map((area) =>
      ChartSvg.chartPath
        .key(area.key)
        .prop('d', rectPath(area.x, area.y, area.width, area.height))
        .prop('fill', area.color)
        .prop('fillOpacity', 0.14)
        .prop('stroke', area.color)
        .prop('strokeWidth', 1)
        .prop('strokeDasharray', [3, 3]),
    ),
    ...scene.trendLines.map((tl) =>
      ChartSvg.chartPath
        .key(tl.key)
        .prop('d', `M${tl.x1},${tl.y1} L${tl.x2},${tl.y2}`)
        .prop('fill', 'none')
        .prop('stroke', tl.gradientEnd ? `url(#bar-${tl.key})` : tl.color)
        .prop('strokeWidth', 2)
        .prop('strokeDasharray', [5, 4]),
    ),
    ...scene.deadlines.map((dl) =>
      ChartSvg.chartPath
        .key(dl.key)
        .prop('d', `M${dl.x1},${dl.y1} L${dl.x2},${dl.y2}`)
        .prop('fill', 'none')
        .prop('stroke', dl.color)
        .prop('strokeWidth', 1.5)
        .prop('strokeDasharray', [4, 3]),
    ),
  ];
}

export function barsShapes(
  scene: AdvancedBarScene,
  hovered: number,
  legendHovered: number | null,
  t: Theme,
) {
  if (scene.status === 'loading') {
    return scene.skeletonBars.map((sk) =>
      ChartSvg.chartPath
        .key(sk.key)
        .prop('d', rectPath(sk.x, sk.y, sk.width, sk.height))
        .prop('fill', scene.loadingFill)
        .prop('fillOpacity', 0.45),
    );
  }
  const grads = scene.series
    .filter((s) => s.gradientStops.length > 0)
    .map((s) =>
      ChartSvg.chartGradient(
        `bar-series-${s.key}`,
        false,
        s.gradientStops.map((stop) => [1 - stop.offset, stop.color, 1] as const),
      ),
    );
  const pulseGrad = scene.pulseBar
    ? [
        ChartSvg.chartGradient('bar-pulse', false, [
          [0, '#ffffff', 0],
          [0.5, '#ffffff', scene.pulsePaused ? 0.25 : 0.7],
          [1, '#ffffff', 0],
        ]),
      ]
    : [];
  const allDefs = [...grads, ...pulseGrad];
  const tracksD = scene.squareTracks.map((sq) => rectPath(sq.x, sq.y, sq.size, sq.size)).join(' ');
  return [
    ...(allDefs.length > 0 ? [ChartSvg.chartDefs.children(...allDefs)] : []),
    ...(tracksD
      ? [
          ChartSvg.chartPath
            .key('sq-tracks')
            .prop('d', tracksD)
            .prop('fill', t.line)
            .prop('fillOpacity', 0.35),
        ]
      : []),
    ...scene.bars.flatMap((bar) => {
      const opacity = UiAdvancedBarScene.advancedBarOpacity(
        bar.seriesIndex,
        bar.categoryIndex,
        hovered,
        legendHovered,
      );
      const barFill =
        bar.gradientStops.length > 0
          ? `url(#bar-series-${scene.series[bar.seriesIndex]?.key})`
          : bar.color;
      if (bar.squareCells) {
        const d = bar.squareCells.map((c) => rectPath(c.x, c.y, c.size, c.size)).join(' ');
        return d
          ? [
              ChartSvg.chartPath
                .key(bar.key)
                .prop('d', d)
                .prop('fill', barFill)
                .prop('fillOpacity', opacity),
            ]
          : [];
      }
      return [
        ...(bar.depth && scene.depthShadow > 0
          ? [
              ChartSvg.chartPath
                .key(`${bar.key}-sh`)
                .prop('d', bar.depth.shadowPath)
                .prop('fill', '#000000')
                .prop('fillOpacity', scene.depthShadow * opacity),
            ]
          : []),
        ...(bar.depth
          ? [
              ChartSvg.chartPath
                .key(`${bar.key}-side`)
                .prop('d', bar.depth.sidePath)
                .prop('fill', bar.color)
                .prop('fillOpacity', 0.62 * opacity),
              ChartSvg.chartPath
                .key(`${bar.key}-lid`)
                .prop('d', bar.depth.lidPath)
                .prop('fill', bar.color)
                .prop('fillOpacity', 0.82 * opacity),
            ]
          : []),
        ChartSvg.chartPath
          .key(bar.key)
          .prop('d', rectPath(bar.x, bar.y, bar.width, bar.height))
          .prop('fill', barFill)
          .prop('fillOpacity', opacity),
        ...(bar.depth
          ? [
              ChartSvg.chartPath
                .key(`${bar.key}-glass`)
                .prop(
                  'd',
                  rectPath(bar.x, bar.depth.topGlassY, bar.width, bar.depth.topGlassHeight),
                )
                .prop('fill', '#ffffff')
                .prop('fillOpacity', 0.2 * opacity),
            ]
          : []),
      ];
    }),
    ...(scene.pulseBar
      ? [
          ChartSvg.chartPath
            .key('pulse')
            .prop(
              'd',
              rectPath(
                scene.pulseBar.x,
                scene.pulseBar.y,
                scene.pulseBar.width,
                scene.pulseBar.height,
              ),
            )
            .prop('fill', 'url(#bar-pulse)'),
        ]
      : []),
  ];
}
