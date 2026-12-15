import type { ChoroplethChartOptions } from '@repo/design-system/ui/choropleth-chart-options';
import { choroplethScene } from '@repo/design-system/ui/choropleth-chart-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as SpecialtyTip from '@repo/design-system/ui/native/internal/specialty-tip';
import { chartsSpecialty } from '@repo/design-system/ui/native/styles/charts-specialty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * Public native adapter for the shared choropleth geometry. A first touch inspects a region, a
 * second touch on it zooms to it, and a touch off the land zooms back out.
 */
export function choroplethChart<M>(h: ThemedH<M>, props: ChoroplethChartOptions<M>) {
  const t = h.reads.theme;
  const s = chartsSpecialty(t);
  const scene = choroplethScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const tip = scene.tooltip(hovered);
  const { view } = scene;
  const toggle = (index: number) => {
    const region = scene.regions[index];
    return region
      ? props.onSelectChange?.(scene.selectedId === region.id ? null : region.id)
      : undefined;
  };
  const shapes = [
    ...(scene.showGraticule
      ? scene.graticule.map((line) =>
          ChartSvg.chartPath
            .key(line.key)
            .prop('d', line.path)
            .prop('fill', 'none')
            .prop('stroke', t.line)
            .prop('strokeWidth', (1 * view.width) / scene.width)
            .prop('opacity', 0.6),
        )
      : []),
    ...scene.regions.map((region) => {
      const active = hovered === region.index || scene.selectedId === region.id;
      return ChartSvg.chartPath
        .key(region.id)
        .prop('d', region.path)
        .prop('fill', ChartSvg.themePaint(t, region.color))
        .prop('stroke', active ? t.fg : t.bg)
        .prop('strokeWidth', ((active ? 2 : 1) * view.width) / scene.width)
        .prop('opacity', hovered === null || active ? 1 : 0.6);
    }),
  ];
  return h.view.children(
    h.view.style({ ...s.root.view, width: scene.width, height: scene.height }).children(
      ChartSvg.chartSurface
        .style(s.fill.view)
        .prop('minX', view.x)
        .prop('minY', view.y)
        .prop('vbWidth', view.width)
        .prop('vbHeight', view.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(shapes),
      SpecialtyTip.specialtyTouch(h, {
        label: scene.ariaLabel,
        value: hovered === null ? 'No region selected' : (scene.regions[hovered]?.summary ?? ''),
        onPoint: (x, y) => {
          const index = scene.hit(x, y);
          return index < 0 ? undefined : props.onHoverChange?.(index);
        },
        onPress: (x, y) => {
          const index = scene.hit(x, y);
          if (index < 0) {
            return scene.selectedId === null
              ? props.onHoverChange?.(null)
              : props.onSelectChange?.(null);
          }
          return index === hovered ? toggle(index) : props.onHoverChange?.(index);
        },
        onLeave: () => props.onHoverChange?.(null),
        onStep: (step) => {
          const next = scene.step(hovered, step === 'decrement' ? 'ArrowLeft' : 'ArrowRight');
          return next === false ? undefined : props.onHoverChange?.(next);
        },
        onActivate: () => (hovered === null ? undefined : toggle(hovered)),
      }),
      tip && SpecialtyTip.specialtyTipView(h, tip, scene),
    ),
    SpecialtyTip.specialtyLegendView(h, scene.legend),
  );
}
