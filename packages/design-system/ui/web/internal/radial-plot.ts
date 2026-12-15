import * as RadialChart from '@repo/design-system/ui/radial-chart';
import * as UiRadialChartGeometry from '@repo/design-system/ui/radial-chart-geometry';
import type { RadialChartGeometry } from '@repo/design-system/ui/radial-chart-geometry';
import { radar } from '@repo/design-system/ui/web/internal/radar-styles';
import * as RadialPointer from '@repo/design-system/ui/web/internal/radial-pointer';
import { radial } from '@repo/design-system/ui/web/internal/radial-styles';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof RadialChart.RadialMessage.Type>;
type Inspect = { readonly index: number; readonly x: number; readonly y: number };

function grid(h: H, scene: RadialChartGeometry) {
  const line = stylex.props(radial.grid).className;
  return h.g.children(
    scene.discs.map((radius, i) =>
      h.circle
        .key(`disc-${radius}`)
        .class(stylex.props(i === 0 ? radial.track : radial.page).className)
        .attrs({ cx: String(scene.cx), cy: String(scene.cy), r: String(radius) }),
    ),
    scene.spokes.map((spoke, i) =>
      h.line
        .key(`spoke-${i}`)
        .class(line)
        .attrs({
          x1: String(spoke.from.x),
          y1: String(spoke.from.y),
          x2: String(spoke.to.x),
          y2: String(spoke.to.y),
        }),
    ),
    scene.rings.map((radius) =>
      h.circle
        .key(`ring-${radius}`)
        .class(line)
        .attrs({ cx: String(scene.cx), cy: String(scene.cy), r: String(radius), fill: 'none' }),
    ),
  );
}

function bars(h: H, scene: RadialChartGeometry) {
  return scene.items.map((item) =>
    h.g.key(item.key).children(
      scene.variant.background &&
        h.g.children(
          item.bars.map((bar) =>
            h.path.key(`track-${bar.key}`).class(stylex.props(radial.track).className).attrs({
              d: bar.track,
            }),
          ),
        ),
      h.g.children(
        item.bars.map((bar) => h.path.key(bar.key).attrs({ d: bar.path, fill: bar.color })),
      ),
    ),
  );
}

function labels(h: H, scene: RadialChartGeometry) {
  return scene.labels.map((label) => {
    const id = h.id('radial-label', label.id);
    return h.svgText
      .key(label.id)
      .class(stylex.props(radial.label).className)
      .attrs({ 'dominant-baseline': 'central' })
      .children(
        h.defs.children(h.path.attrs({ id, d: label.path })),
        h.textPath.attrs({ href: `#${id}` }).children(label.text),
      );
  });
}

function center(h: H, scene: RadialChartGeometry) {
  const { center: total } = scene;
  if (!total) {
    return;
  }
  const large = total.size === 'large';
  const x = String(scene.cx);
  return h.svgText
    .attrs({
      x,
      y: String(scene.cy),
      'text-anchor': 'middle',
      'dominant-baseline': large ? 'middle' : undefined,
    })
    .children(
      h.tspan
        .class(stylex.props(large ? radial.large : radial.medium).className)
        .attrs({ x, y: String(scene.cy - (large ? 0 : 16)) })
        .children(total.value),
      h.tspan
        .class(stylex.props(radial.caption).className)
        .attrs({ x, y: String(scene.cy + (large ? 24 : 4)) })
        .children(total.text),
    );
}

/** The plot: grid, tracks and bars, the row names along the bars, and the total in the middle. */
export function radialSvg(h: H, scene: RadialChartGeometry, model: Inspect) {
  const interactive = scene.variant.tooltip !== undefined;
  const svg = h.svg.class(stylex.props(radial.svg).className).attrs({
    viewBox: `0 0 ${scene.width} ${scene.height}`,
    role: interactive ? 'application' : 'img',
    tabindex: interactive ? '0' : undefined,
    'aria-label': interactive
      ? `${scene.title}, use arrow keys to inspect the bars`
      : `${scene.title}. ${UiRadialChartGeometry.radialSummary(scene)}`,
  });
  const body = [grid(h, scene), bars(h, scene), labels(h, scene), center(h, scene)] as const;
  if (!interactive) {
    return svg.children(...body);
  }
  return svg
    .on('keydown', (event) => {
      const step = UiRadialChartGeometry.radialKeyStep(scene, model.index, event.key);
      return step ? RadialChart.RadialMessage.Hover(step) : undefined;
    })
    .on('blur', RadialChart.RadialMessage.Hover({ index: -1, x: 0, y: 0 }))
    .children(...body);
}

/** The tooltip, which stays mounted so it measures once and glides between rows. */
export function radialTooltipCard(
  h: H,
  scene: RadialChartGeometry,
  model: Inspect & { readonly width: number; readonly height: number },
) {
  if (!scene.variant.tooltip) {
    return;
  }
  const tip = UiRadialChartGeometry.radialTooltip(scene, model.index);
  const sized = model.width > 0 && model.height > 0;
  const spot = UiRadialChartGeometry.radialTooltipSpot(scene, model, model);
  return h.div
    .class(stylex.props(radar.tooltip).className)
    .onMount(RadialPointer.measureRadialTooltip({ name: scene.name }))
    .style({
      visibility: tip && sized ? 'visible' : 'hidden',
      transform: sized ? `translate(${spot.x}px, ${spot.y}px)` : 'none',
    })
    .children(
      tip &&
        h.div
          .attr('role', 'tooltip')
          .class(stylex.props(radial.card).className)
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
                          .class(stylex.props(radar.swatch).className)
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
