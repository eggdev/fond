import * as RadarChart from '@repo/design-system/ui/radar-chart';
import type { RadarChartGeometry } from '@repo/design-system/ui/radar-chart';
import { icon } from '@repo/design-system/ui/web/icon';
import * as RadarPointer from '@repo/design-system/ui/web/internal/radar-pointer';
import { radar } from '@repo/design-system/ui/web/internal/radar-styles';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowDownFromLine, ArrowUpFromLine } from 'lucide';

type H = Html.H<typeof RadarChart.RadarMessage.Type>;
type Tip = ReturnType<typeof RadarChart.radarTooltip>;
type Inspect = { readonly index: number; readonly x: number; readonly y: number };

function grid(h: H, scene: RadarChartGeometry) {
  const { variant } = scene;
  const opacity = variant.gridFill ? '0.2' : undefined;
  const paint = {
    fill: variant.gridFill ? (scene.series[0]?.color ?? 'none') : 'none',
    opacity,
  };
  return h.g.children(
    scene.radialLines.map((edge, i) =>
      h.line.key(`spoke-${i}`).attrs({
        x1: String(scene.cx),
        y1: String(scene.cy),
        x2: String(edge.x),
        y2: String(edge.y),
        stroke: 'var(--line)',
        opacity,
      }),
    ),
    scene.grids
      .filter((ring) => ring.radius > 0)
      .map((ring, i) => {
        const shape = ring.circle
          ? h.circle.attrs({
              cx: String(scene.cx),
              cy: String(scene.cy),
              r: String(ring.radius),
            })
          : h.path.attrs({ d: ring.path });
        return shape.key(`ring-${i}`).attrs({ stroke: 'var(--line)', ...paint });
      }),
  );
}

function axisLabels(h: H, scene: RadarChartGeometry) {
  const custom = scene.variant.axis === 'values';
  return scene.axes.map((axis) => {
    const base = h.svgText.key(`axis-${axis.index}`);
    if (!custom) {
      return base
        .class(stylex.props(radar.tick).className)
        .attrs({ x: String(axis.x), y: String(axis.y), 'text-anchor': axis.anchor })
        .children(axis.label);
    }
    const [desktop = '', mobile = ''] = axis.valueText.split('/');
    return base
      .attrs({
        x: String(axis.x),
        y: String(axis.y + (axis.index === 0 ? -10 : 0)),
        'text-anchor': axis.anchor,
        'font-size': '13',
        'font-weight': '500',
      })
      .children(
        h.tspan.class(stylex.props(radar.strong).className).children(desktop),
        h.tspan.class(stylex.props(radar.muted).className).children('/'),
        h.tspan.class(stylex.props(radar.strong).className).children(mobile),
        h.tspan
          .class(stylex.props(radar.muted).className)
          .attrs({ x: String(axis.x), dy: '1rem', 'font-size': '12' })
          .children(axis.label),
      );
  });
}

function series(h: H, scene: RadarChartGeometry, tip: Tip) {
  return scene.polygons.map((polygon) =>
    h.g.key(polygon.key).children(
      h.path.attrs({
        d: polygon.path,
        fill: polygon.color,
        'fill-opacity': String(polygon.fillOpacity),
        stroke: polygon.stroke,
        'stroke-width': polygon.strokeWidth === undefined ? undefined : String(polygon.strokeWidth),
      }),
      polygon.dots &&
        polygon.points.map((spot, i) =>
          h.circle
            .key(`dot-${i}`)
            .attrs({ cx: String(spot.x), cy: String(spot.y), r: '4', fill: polygon.color }),
        ),
      tip?.dots
        .filter((dot) => dot.key === polygon.key)
        .map((dot) =>
          h.circle
            .key('active')
            .attrs({ cx: String(dot.x), cy: String(dot.y), r: '4', fill: dot.color }),
        ),
    ),
  );
}

function radiusAxis(h: H, scene: RadarChartGeometry) {
  return scene.radiusAxis.map((tick) =>
    h.svgText
      .key(`radius-${tick.value}`)
      .class(stylex.props(radar.strong).className)
      .attrs({
        x: String(tick.x),
        y: String(tick.y),
        transform: `rotate(${tick.rotate}, ${tick.x}, ${tick.y})`,
        'text-anchor': 'middle',
      })
      .children(String(tick.value)),
  );
}

/** The plot: grid, axis labels, one polygon per series, and the inspected points. */
export function radarSvg(h: H, scene: RadarChartGeometry, model: Inspect) {
  const tip = RadarChart.radarTooltip(scene, model.index);
  return h.svg
    .class(stylex.props(radar.svg).className)
    .attrs({
      viewBox: `0 0 ${scene.width} ${scene.height}`,
      role: 'application',
      tabindex: '0',
      'aria-label': `${scene.title}, use arrow keys to inspect the axes`,
    })
    .on('keydown', (event) => {
      const step = RadarChart.radarKeyStep(scene, model.index, event.key);
      return step ? RadarChart.RadarMessage.Hover(step) : undefined;
    })
    .on('blur', RadarChart.RadarMessage.Hover({ index: -1, x: 0, y: 0 }))
    .children(grid(h, scene), axisLabels(h, scene), series(h, scene, tip), radiusAxis(h, scene));
}

/** The legend under the plot: the series icons, or a color square per series. */
export function radarLegend(h: H, scene: RadarChartGeometry) {
  return (
    scene.legend.length > 0 &&
    h.div.class(stylex.props(radar.legend).className).children(
      scene.legend.map((item) =>
        h.div
          .key(item.key)
          .class(stylex.props(radar.legendItem).className)
          .children(
            scene.variant.legend === 'icons'
              ? icon(h, {
                  icon: item.icon === 'ArrowDownFromLine' ? ArrowDownFromLine : ArrowUpFromLine,
                })
              : h.span
                  .class(stylex.props(radar.swatch).className)
                  .style({ backgroundColor: item.color }),
            item.label,
          ),
      ),
    )
  );
}

/** The tooltip, which stays mounted so it measures once and glides between axes. */
export function radarTooltipCard(
  h: H,
  scene: RadarChartGeometry,
  model: Inspect & {
    readonly width: number;
    readonly height: number;
  },
) {
  const tip = RadarChart.radarTooltip(scene, model.index);
  const sized = model.width > 0 && model.height > 0;
  const spot = RadarChart.radarTooltipSpot(scene, model, model);
  return h.div
    .class(stylex.props(radar.tooltip).className)
    .onMount(RadarPointer.measureRadarTooltip({ name: scene.name }))
    .style({
      visibility: tip && sized ? 'visible' : 'hidden',
      transform: sized ? `translate(${spot.x}px, ${spot.y}px)` : 'none',
    })
    .children(
      tip &&
        h.div
          .attr('role', 'tooltip')
          .class(stylex.props(radar.card).className)
          .children(
            tip.heading !== undefined &&
              h.div.class(stylex.props(radar.heading).className).children(tip.heading),
            h.div.class(stylex.props(radar.rows).className).children(
              tip.rows.map((row) =>
                h.div
                  .key(row.key)
                  .class(stylex.props(radar.row).className)
                  .children(
                    h.span
                      .class(stylex.props(radar.indicator).className)
                      .children(
                        h.span
                          .class(stylex.props(tip.line ? radar.line : radar.swatch).className)
                          .style({ backgroundColor: row.color }),
                        row.label,
                      ),
                    h.span.class(stylex.props(radar.value).className).children(row.value),
                  ),
              ),
            ),
          ),
    );
}
