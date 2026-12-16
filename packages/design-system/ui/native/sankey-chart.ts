import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as SpecialtyTip from '@repo/design-system/ui/native/internal/specialty-tip';
import { chartsSpecialty } from '@repo/design-system/ui/native/styles/charts-specialty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SankeyChartOptions } from '@repo/design-system/ui/sankey-chart-options';
import { sankeyChartScene } from '@repo/design-system/ui/sankey-chart-scene';

/** Public native adapter for the shared Sankey geometry: ribbons and nodes that light the flows they touch. */
export function sankeyChart<M>(h: ThemedH<M>, props: SankeyChartOptions<M>) {
  const t = h.reads.theme;
  const s = chartsSpecialty(t);
  const scene = sankeyChartScene(props);
  const tip = scene.tooltip(scene.highlight);
  const shapes = [
    ...scene.ribbons.map((ribbon) => {
      const value = { kind: 'link', index: ribbon.index } as const;
      return ChartSvg.chartPath
        .key(`link-${ribbon.index}`)
        .prop('d', ribbon.path)
        .prop('fill', ribbon.color)
        .prop('fillOpacity', scene.ribbonOpacity(value));
    }),
    ...scene.nodes.map((node) =>
      ChartSvg.chartPath
        .key(`node-${node.index}`)
        .prop('d', node.path)
        .prop('fill', node.color)
        .prop('opacity', scene.lit({ kind: 'node', index: node.index }) ? 1 : 0.3),
    ),
    ...scene.nodes.map((node) =>
      ChartSvg.chartText(
        node.labelX,
        node.labelY,
        node.name,
        t.fg,
        node.anchor,
        12,
        'normal',
        'central',
      )
        .key(`label-${node.index}`)
        .prop('opacity', scene.lit({ kind: 'node', index: node.index }) ? 1 : 0.4),
    ),
  ];
  return h.view.style({ ...s.root.view, width: scene.width, height: scene.height }).children(
    ChartSvg.chartSurface
      .style(s.fill.view)
      .prop('vbWidth', scene.width)
      .prop('vbHeight', scene.height)
      .prop('bbWidth', '100%')
      .prop('bbHeight', '100%')
      .children(shapes),
    SpecialtyTip.specialtyTouch(h, {
      label: scene.ariaLabel,
      value: scene.highlight === null ? 'No flow selected' : scene.summary(scene.highlight),
      onPoint: (x, y) => props.onHighlightChange?.(scene.hit(x, y)),
      onLeave: () => props.onHighlightChange?.(null),
      onStep: (step) => {
        const next = scene.step(step === 'decrement' ? 'ArrowLeft' : 'ArrowRight');
        return next === false ? undefined : props.onHighlightChange?.(next);
      },
    }),
    tip && SpecialtyTip.specialtyTipView(h, tip, scene),
  );
}
