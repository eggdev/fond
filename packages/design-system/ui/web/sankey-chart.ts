import type {
  SankeyChartOptions,
  SankeyHighlight,
} from '@repo/design-system/ui/sankey-chart-options';
import { sankeyChartScene } from '@repo/design-system/ui/sankey-chart-scene';
import { chartsSpecialty as s } from '@repo/design-system/ui/styles/charts-specialty';
import { specialtyWeb as web } from '@repo/design-system/ui/web/internal/charts-specialty.stylex';
import * as SpecialtyTip from '@repo/design-system/ui/web/internal/specialty-tip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Public web adapter for the shared Sankey geometry: ribbons and nodes that light the flows they touch. */
export function sankeyChart<M>(h: Html.H<M>, props: SankeyChartOptions<M>) {
  const scene = sankeyChartScene(props);
  const tip = scene.tooltip(scene.highlight);
  const mark = (value: SankeyHighlight | null) => () => props.onHighlightChange?.(value);
  return h.div
    .class(stylex.props(s.root, web.root).className)
    .style({ width: `${scene.width}px`, aspectRatio: `${scene.width} / ${scene.height}` })
    .children(
      h.svg
        .class(stylex.props(web.svg).className)
        .attrs({
          viewBox: `0 0 ${scene.width} ${scene.height}`,
          role: 'group',
          'aria-label': scene.ariaLabel,
        })
        .on('keydown', (event) => {
          const next = scene.step(event.key);
          return next === false ? undefined : props.onHighlightChange?.(next);
        })
        .on('pointerleave', mark(null))
        .children(
          scene.ribbons.map((ribbon) => {
            const value = { kind: 'link', index: ribbon.index } as const;
            return h.path
              .key(`link-${ribbon.index}`)
              .class(stylex.props(web.hit, web.fade).className)
              .attrs({
                d: ribbon.path,
                fill: ribbon.color,
                'fill-opacity': String(scene.ribbonOpacity(value)),
                role: 'img',
                tabindex: '0',
                'aria-label': ribbon.summary,
              })
              .on('pointerenter', mark(value))
              .on('focus', mark(value))
              .on('blur', mark(null))
              .on('click', mark(value));
          }),
          scene.nodes.map((node) => {
            const value = { kind: 'node', index: node.index } as const;
            return h.path
              .key(`node-${node.index}`)
              .class(stylex.props(web.hit, web.fade).className)
              .attrs({
                d: node.path,
                fill: node.color,
                role: 'img',
                tabindex: '0',
                'aria-label': scene.summary(value),
              })
              .style({ opacity: scene.lit(value) ? '1' : '0.3' })
              .on('pointerenter', mark(value))
              .on('focus', mark(value))
              .on('blur', mark(null))
              .on('click', mark(value));
          }),
          scene.nodes.map((node) =>
            h.svgText
              .key(`label-${node.index}`)
              .class(stylex.props(web.text, web.strong, web.inert, web.fade).className)
              .attrs({
                x: String(node.labelX),
                y: String(node.labelY),
                'text-anchor': node.anchor,
                'dominant-baseline': 'central',
              })
              .style({ opacity: scene.lit({ kind: 'node', index: node.index }) ? '1' : '0.4' })
              .children(node.name),
          ),
        ),
      tip && SpecialtyTip.specialtyTip(h, tip, scene),
    );
}
