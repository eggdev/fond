import type { ChoroplethChartOptions } from '@repo/design-system/ui/choropleth-chart-options';
import { choroplethScene } from '@repo/design-system/ui/choropleth-chart-scene';
import { chartsSpecialty as s } from '@repo/design-system/ui/styles/charts-specialty';
import { specialtyWeb as web } from '@repo/design-system/ui/web/internal/charts-specialty.stylex';
import * as SpecialtyTip from '@repo/design-system/ui/web/internal/specialty-tip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Public web adapter for the shared choropleth geometry: regions colored by value that inspect on hover and zoom on press. */
export function choroplethChart<M>(h: Html.H<M>, props: ChoroplethChartOptions<M>) {
  const scene = choroplethScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const hover = (index: number | null) => () => props.onHoverChange?.(index);
  const select = (id: string) => () => props.onSelectChange?.(scene.selectedId === id ? null : id);
  const tip = scene.tooltip(hovered);
  const { view } = scene;
  return h.div.children(
    h.div
      .class(stylex.props(s.root, web.root).className)
      .style({ width: `${scene.width}px`, aspectRatio: `${scene.width} / ${scene.height}` })
      .children(
        h.svg
          .class(stylex.props(web.svg).className)
          .attrs({
            viewBox: `${view.x} ${view.y} ${view.width} ${view.height}`,
            role: 'group',
            'aria-label': scene.ariaLabel,
          })
          .on('keydown', (event) => {
            if (event.key === 'Escape' && scene.selectedId !== null) {
              return props.onSelectChange?.(null);
            }
            const next = scene.step(hovered, event.key);
            return next === false ? undefined : props.onHoverChange?.(next);
          })
          .on('pointerleave', hover(null))
          .children(
            scene.showGraticule &&
              scene.graticule.map((line) =>
                h.path.key(line.key).class(stylex.props(web.inert).className).attrs({
                  d: line.path,
                  fill: 'none',
                  stroke: 'var(--line)',
                  'stroke-opacity': '0.6',
                  'vector-effect': 'non-scaling-stroke',
                }),
              ),
            scene.regions.map((region) => {
              const active = hovered === region.index;
              const chosen = scene.selectedId === region.id;
              return h.path
                .key(region.id)
                .class(stylex.props(web.hit, web.fade).className)
                .attrs({
                  d: region.path,
                  fill: region.color,
                  stroke: active || chosen ? 'var(--fg)' : 'var(--bg)',
                  'stroke-width': active || chosen ? '2' : '1',
                  'stroke-linejoin': 'round',
                  'vector-effect': 'non-scaling-stroke',
                  role: 'button',
                  tabindex: '0',
                  'aria-label': region.summary,
                  'aria-pressed': chosen ? 'true' : 'false',
                })
                .style({ opacity: hovered === null || active || chosen ? '1' : '0.6' })
                .on('pointerenter', hover(region.index))
                .on('focus', hover(region.index))
                .on('blur', hover(null))
                .on('click', select(region.id))
                .on('keydown', (event) =>
                  event.key === 'Enter' || event.key === ' ' ? select(region.id)() : undefined,
                );
            }),
          ),
        tip && SpecialtyTip.specialtyTip(h, tip, scene),
      ),
    SpecialtyTip.specialtyLegend(h, scene.legend),
  );
}
