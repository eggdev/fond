import { advancedPieCenter } from '@repo/design-system/ui/native/advanced-pie-center';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as SpecialtyTip from '@repo/design-system/ui/native/internal/specialty-tip';
import { chartsSpecialty } from '@repo/design-system/ui/native/styles/charts-specialty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { RingChartOptions } from '@repo/design-system/ui/ring-chart-options';
import { ringChartScene } from '@repo/design-system/ui/ring-chart-scene';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';

/** Public native adapter for the shared ring geometry: concentric progress rings that react to touch and screen-reader steps. */
export function ringChart<M>(h: ThemedH<M>, props: RingChartOptions<M>) {
  const s = chartsSpecialty(h.reads.theme);
  const scene = ringChartScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const tip = scene.tooltip(hovered);
  const shapes = scene.rings.flatMap((ring) => {
    const active = hovered === ring.index;
    return [
      ChartSvg.chartPath
        .key(`track-${ring.label}`)
        .prop('d', ring.track)
        .prop('fill', ring.color)
        .prop('fillOpacity', 0.16),
      ...(ring.path === ''
        ? []
        : [
            ChartSvg.chartPath
              .key(`arc-${ring.label}`)
              .prop('d', active ? ring.grownPath : ring.path)
              .prop('fill', ring.color)
              .prop('opacity', hovered === null || active ? 1 : 0.4),
          ]),
    ];
  });
  return h.view.style({ ...s.root.view, width: scene.width, height: scene.height }).children(
    ChartSvg.chartSurface
      .style(s.fill.view)
      .prop('vbWidth', scene.width)
      .prop('vbHeight', scene.height)
      .prop('bbWidth', '100%')
      .prop('bbHeight', '100%')
      .children(shapes),
    props.center &&
      scene.baseInnerRadius > 0 &&
      h.view
        .style(s.center.view)
        .prop('pointerEvents', 'none')
        .children(advancedPieCenter(h, { ...props.center, innerRadius: scene.baseInnerRadius })),
    SpecialtyTip.specialtyTouch(h, {
      label: scene.ariaLabel,
      value:
        hovered === null
          ? scene.rings.map((ring) => ring.summary).join('; ')
          : (scene.rings[hovered]?.summary ?? ''),
      onPoint: (x, y) => {
        const index = scene.hit(x, y);
        return props.onHoverChange?.(index < 0 ? null : index);
      },
      onLeave: () => props.onHoverChange?.(null),
      onStep: (step) => {
        const next = SpecialtyChartShared.stepIndex(
          hovered,
          step === 'decrement' ? 'ArrowLeft' : 'ArrowRight',
          scene.rings.length,
        );
        return next === false ? undefined : props.onHoverChange?.(next);
      },
    }),
    tip && SpecialtyTip.specialtyTipView(h, tip, scene),
  );
}
