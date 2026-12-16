import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as RadarChart from '@repo/design-system/ui/radar-chart';
import type { RadarChartGeometry, radarTooltip } from '@repo/design-system/ui/radar-chart';
import { ArrowDownFromLine, ArrowUpFromLine } from 'lucide';

type Theme = ThemedH<never>['reads']['theme'];
type Tip = ReturnType<typeof radarTooltip>;

function circle(cx: number, cy: number, r: number) {
  return `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

/** The SVG children: grid, axis labels, one polygon per series, and the inspected points. */
export function radarShapes(scene: RadarChartGeometry, t: Theme, tip: Tip) {
  const { variant } = scene;
  const fill = variant.gridFill ? (scene.series[0]?.color ?? 'none') : 'none';
  const opacity = variant.gridFill ? 0.2 : 1;
  return [
    ...scene.radialLines.map((edge, i) =>
      ChartSvg.chartPath
        .key(`spoke-${i}`)
        .prop('d', `M ${scene.cx},${scene.cy} L ${edge.x},${edge.y}`)
        .prop('fill', 'none')
        .prop('stroke', t.line)
        .prop('opacity', opacity),
    ),
    ...scene.grids
      .filter((ring) => ring.radius > 0)
      .map((ring, i) =>
        ChartSvg.chartPath
          .key(`ring-${i}`)
          .prop('d', ring.circle ? circle(scene.cx, scene.cy, ring.radius) : ring.path)
          .prop('fill', fill)
          .prop('fillOpacity', opacity)
          .prop('stroke', t.line)
          .prop('opacity', opacity),
      ),
    ...scene.axes.flatMap((axis) =>
      variant.axis === 'values'
        ? [
            ChartSvg.chartText(
              axis.x,
              axis.y + (axis.index === 0 ? -10 : 0),
              axis.valueText,
              t.fg,
              axis.anchor,
              13,
              '500',
            ).key(`axis-${axis.index}`),
            ChartSvg.chartText(
              axis.x,
              axis.y + (axis.index === 0 ? -10 : 0) + 16,
              axis.label,
              t.fgMuted,
              axis.anchor,
            ).key(`axis-name-${axis.index}`),
          ]
        : [
            ChartSvg.chartText(axis.x, axis.y, axis.label, t.fgMuted, axis.anchor).key(
              `axis-${axis.index}`,
            ),
          ],
    ),
    ...scene.polygons.flatMap((polygon) => [
      ChartSvg.chartPath
        .key(polygon.key)
        .prop('d', polygon.path)
        .prop('fill', polygon.color)
        .prop('fillOpacity', polygon.fillOpacity)
        .prop('stroke', polygon.stroke ?? 'none')
        .prop('strokeWidth', polygon.strokeWidth ?? 0),
      ...(polygon.dots ? polygon.points : []).map((spot, i) =>
        ChartSvg.chartPath
          .key(`dot-${polygon.key}-${i}`)
          .prop('d', circle(spot.x, spot.y, 4))
          .prop('fill', polygon.color),
      ),
      ...(tip?.dots ?? [])
        .filter((dot) => dot.key === polygon.key)
        .map((dot) =>
          ChartSvg.chartPath
            .key(`active-${polygon.key}`)
            .prop('d', circle(dot.x, dot.y, 4))
            .prop('fill', dot.color),
        ),
    ]),
    ...scene.radiusAxis.map((tick) =>
      ChartSvg.chartText(tick.x, tick.y, String(tick.value), t.fg, 'middle').key(
        `radius-${tick.value}`,
      ),
    ),
  ];
}

const label = { fontFamily: NativeTokens.nativeMetrics.fontFamily, fontSize: 12 } as const;

/** The legend under the plot: the series icons, or a color square per series. */
export function radarLegendView<M>(h: ThemedH<M>, scene: RadarChartGeometry) {
  const t = h.reads.theme;
  return (
    scene.legend.length > 0 &&
    h.view
      .style({
        position: 'absolute',
        bottom: -10,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 16,
        paddingTop: 12,
      })
      .children(
        scene.legend.map((item) =>
          h.view
            .key(item.key)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
            .children(
              scene.variant.legend === 'icons'
                ? icon(h, {
                    icon: item.icon === 'ArrowDownFromLine' ? ArrowDownFromLine : ArrowUpFromLine,
                    color: t.fgMuted,
                  })
                : h.view.style({
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    backgroundColor: item.color,
                  }),
              h.text.style({ ...label, color: t.fgMuted }).children(item.label),
            ),
        ),
      )
  );
}

/** The card for the inspected axis, beside the touch like the web tooltip. */
export function radarTooltipView<M>(
  h: ThemedH<M>,
  scene: RadarChartGeometry,
  tip: NonNullable<Tip>,
  pointer: { readonly x: number; readonly y: number },
) {
  const t = h.reads.theme;
  const spot = RadarChart.radarTooltipSpot(scene, pointer, RadarChart.radarTooltipSize(tip));
  return h.view
    .style({
      position: 'absolute',
      pointerEvents: 'none',
      left: spot.x,
      top: spot.y,
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: 10,
      backgroundColor: t.bg,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 4,
    })
    .children(
      tip.heading !== undefined &&
        h.text.style({ ...label, fontWeight: '500', color: t.fg }).children(tip.heading),
      tip.rows.map((row) =>
        h.view
          .key(row.key)
          .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
          .children(
            h.view.style({
              width: tip.line ? 2 : 8,
              height: tip.line ? 10 : 8,
              borderRadius: tip.line ? 9999 : 2,
              backgroundColor: row.color,
            }),
            h.text.style({ ...label, color: t.fgMuted }).children(row.label),
            h.text
              .style({ ...label, marginLeft: 6, fontWeight: '500', color: t.fg })
              .children(row.value),
          ),
      ),
    );
}
