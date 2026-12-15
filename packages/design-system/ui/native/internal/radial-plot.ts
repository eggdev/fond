import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiRadialChartGeometry from '@repo/design-system/ui/radial-chart-geometry';
import type {
  RadialChartGeometry,
  radialTooltip,
} from '@repo/design-system/ui/radial-chart-geometry';

type Theme = ThemedH<never>['reads']['theme'];
type Tip = NonNullable<ReturnType<typeof radialTooltip>>;

function circle(cx: number, cy: number, r: number) {
  return `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

/** The SVG children: grid, tracks and bars, the row names along the bars, and the total. */
export function radialShapes(scene: RadialChartGeometry, t: Theme) {
  const { cx, cy, center } = scene;
  return [
    scene.labels.length > 0 &&
      ChartSvg.chartDefs.children(
        scene.labels.map((label) =>
          ChartSvg.chartPath.key(`def-${label.id}`).prop('name', label.id).prop('d', label.path),
        ),
      ),
    ...scene.discs.map((radius, i) =>
      ChartSvg.chartPath
        .key(`disc-${radius}`)
        .prop('d', circle(cx, cy, radius))
        .prop('fill', i === 0 ? t.surface : t.bg),
    ),
    ...scene.spokes.map((spoke, i) =>
      ChartSvg.chartPath
        .key(`spoke-${i}`)
        .prop('d', `M ${spoke.from.x},${spoke.from.y} L ${spoke.to.x},${spoke.to.y}`)
        .prop('fill', 'none')
        .prop('stroke', t.line),
    ),
    ...scene.rings.map((radius) =>
      ChartSvg.chartPath
        .key(`ring-${radius}`)
        .prop('d', circle(cx, cy, radius))
        .prop('fill', 'none')
        .prop('stroke', t.line),
    ),
    ...scene.items.flatMap((item) => [
      ...item.bars.flatMap((bar) =>
        bar.track
          ? [
              ChartSvg.chartPath
                .key(`track-${bar.key}`)
                .prop('d', bar.track)
                .prop('fill', t.surface),
            ]
          : [],
      ),
      ...item.bars.flatMap((bar) =>
        bar.path
          ? [ChartSvg.chartPath.key(bar.key).prop('d', bar.path).prop('fill', bar.color)]
          : [],
      ),
    ]),
    ...scene.labels.map((label) =>
      ChartSvg.chartArcText(label.id, label.text, t.onAccent, 11).key(label.id),
    ),
    ...(center
      ? [
          ChartSvg.chartText(
            cx,
            cy - (center.size === 'large' ? 0 : 16),
            center.value,
            t.fg,
            'middle',
            center.size === 'large' ? 36 : 24,
            'bold',
            center.size === 'large' ? 'middle' : 'baseline',
          ).key('center-value'),
          ChartSvg.chartText(
            cx,
            cy + (center.size === 'large' ? 24 : 4),
            center.text,
            t.fgMuted,
            'middle',
            12,
            'normal',
            center.size === 'large' ? 'middle' : 'baseline',
          ).key('center-text'),
        ]
      : []),
  ];
}

const label = { fontFamily: NativeTokens.nativeMetrics.fontFamily, fontSize: 12 } as const;

/** The card for the inspected row, beside the touch like the web tooltip. */
export function radialTooltipView<M>(
  h: ThemedH<M>,
  scene: RadialChartGeometry,
  tip: Tip,
  anchor: { readonly x: number; readonly y: number },
) {
  const t = h.reads.theme;
  const spot = UiRadialChartGeometry.radialTooltipSpot(
    scene,
    anchor,
    UiRadialChartGeometry.radialTooltipSize(tip),
  );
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
            h.view.style({ width: 8, height: 8, borderRadius: 2, backgroundColor: row.color }),
            h.text.style({ ...label, color: t.fgMuted }).children(row.label),
            h.text
              .style({ ...label, marginLeft: 6, fontWeight: '500', color: t.fg })
              .children(row.value),
          ),
      ),
    );
}
