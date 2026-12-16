import type { AdvancedRadarChartOptions } from '@repo/design-system/ui/advanced-radar-chart-options';
import { advancedRadarScene } from '@repo/design-system/ui/advanced-radar-chart-scene';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import { chartsSpecialty as s } from '@repo/design-system/ui/styles/charts-specialty';
import { specialtyWeb as web } from '@repo/design-system/ui/web/internal/charts-specialty.stylex';
import * as SpecialtyTip from '@repo/design-system/ui/web/internal/specialty-tip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Public web adapter for the shared radar geometry: grid, labeled axes and one inspectable polygon per series. */
export function advancedRadarChart<M>(h: Html.H<M>, props: AdvancedRadarChartOptions<M>) {
  const scene = advancedRadarScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const hover = (index: number | null) => () => props.onHoverChange?.(index);
  const tip = scene.tooltip(hovered);
  return h.div
    .class(stylex.props(s.root, web.root).className)
    .style({ width: `${scene.width}px`, aspectRatio: '1' })
    .children(
      h.svg
        .class(stylex.props(web.svg).className)
        .attrs({
          viewBox: `0 0 ${scene.width} ${scene.height}`,
          role: 'group',
          'aria-label': scene.ariaLabel,
        })
        .on('keydown', (event) => {
          const next = SpecialtyChartShared.stepIndex(hovered, event.key, scene.series.length);
          return next === false ? undefined : props.onHoverChange?.(next);
        })
        .on('pointerleave', hover(null))
        .children(
          scene.showGrid &&
            h.g.children(
              scene.rings.map((ring) =>
                h.path
                  .key(`ring-${ring.level}`)
                  .attrs({ d: ring.path, fill: 'none', stroke: 'var(--line)' }),
              ),
              scene.axes.map((axis) =>
                h.line.key(`spoke-${axis.index}`).attrs({
                  x1: String(scene.cx),
                  y1: String(scene.cy),
                  x2: String(axis.edge.x),
                  y2: String(axis.edge.y),
                  stroke: 'var(--line)',
                }),
              ),
            ),
          scene.showLabels &&
            scene.axes.map((axis) =>
              h.svgText
                .key(`label-${axis.key}`)
                .class(stylex.props(web.text, web.inert).className)
                .attrs({
                  x: String(axis.x),
                  y: String(axis.y),
                  'text-anchor': axis.anchor,
                  'dominant-baseline': 'central',
                })
                .children(axis.text),
            ),
          scene.series.map((item) => {
            const active = hovered === item.index;
            const faded = hovered !== null && !active;
            return h.g.key(item.label).children(
              h.path
                .key('area')
                .class(stylex.props(web.fade, web.inert, active && web.glow).className)
                .attrs({
                  d: item.path,
                  fill: item.color,
                  'fill-opacity': active ? '0.4' : '0.18',
                  stroke: item.color,
                  'stroke-width': active ? '3' : '2',
                  'stroke-linejoin': 'round',
                })
                .style({ opacity: faded ? '0.3' : '1' }),
              scene.showPoints &&
                item.points.map((point, index) =>
                  h.circle
                    .key(`point-${index}`)
                    .class(stylex.props(web.inert).className)
                    .attrs({
                      cx: String(point.x),
                      cy: String(point.y),
                      r: active ? '4' : '3',
                      fill: item.color,
                    })
                    .style({ opacity: faded ? '0.3' : '1' }),
                ),
              h.path
                .key('hit')
                .class(stylex.props(web.hit).className)
                .attrs({
                  d: item.path,
                  fill: 'transparent',
                  stroke: 'transparent',
                  'stroke-width': '16',
                  role: 'img',
                  tabindex: '0',
                  'aria-label': item.summary,
                })
                .on('pointerenter', hover(item.index))
                .on('focus', hover(item.index))
                .on('blur', hover(null))
                .on('click', hover(item.index)),
            );
          }),
        ),
      tip && SpecialtyTip.specialtyTip(h, tip, scene),
    );
}
