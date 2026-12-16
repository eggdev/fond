import { advancedPieCenter } from '@repo/design-system/ui/native/advanced-pie-center';
import { button } from '@repo/design-system/ui/native/button';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as SpecialtyTip from '@repo/design-system/ui/native/internal/specialty-tip';
import { chartsSpecialty } from '@repo/design-system/ui/native/styles/charts-specialty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import type { SunburstChartOptions } from '@repo/design-system/ui/sunburst-chart-options';
import { sunburstScene } from '@repo/design-system/ui/sunburst-chart-scene';

/**
 * Public native adapter for the shared sunburst geometry. A first touch inspects an arc, a second
 * touch on the same arc zooms into it, and a touch on the center zooms out.
 */
export function sunburstChart<M>(h: ThemedH<M>, props: SunburstChartOptions<M>) {
  const t = h.reads.theme;
  const s = chartsSpecialty(t);
  const scene = sunburstScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const tip = scene.tooltip(hovered);
  const center = scene.center(hovered);
  const open = (index: number) => {
    const arc = scene.arcs[index];
    return arc?.hasChildren ? props.onFocusChange?.(arc.id) : props.onHoverChange?.(index);
  };
  const shapes = scene.arcs.flatMap((arc) => {
    const active = hovered === arc.index;
    return [
      ChartSvg.chartPath
        .key(`arc-${arc.id}`)
        .prop('d', active ? arc.grownPath : arc.path)
        .prop('fill', arc.color)
        .prop('opacity', hovered === null || active ? 1 : 0.55),
      ...(scene.showLabels && arc.label.show
        ? [
            ChartSvg.chartText(
              arc.label.x,
              arc.label.y,
              arc.name,
              arc.textColor,
              'middle',
              12,
              'normal',
              'central',
            ).key(`label-${arc.id}`),
          ]
        : []),
    ];
  });
  const plot = h.view.style({ ...s.root.view, width: scene.width, height: scene.height }).children(
    ChartSvg.chartSurface
      .style(s.fill.view)
      .prop('vbWidth', scene.width)
      .prop('vbHeight', scene.height)
      .prop('bbWidth', '100%')
      .prop('bbHeight', '100%')
      .children(shapes),
    h.view
      .style(s.center.view)
      .prop('pointerEvents', 'none')
      .children(
        advancedPieCenter(h, {
          innerRadius: scene.holeRadius,
          label: center.label,
          value: center.value,
          variant: 'stacked',
          strong: center.strong,
        }),
      ),
    SpecialtyTip.specialtyTouch(h, {
      label: scene.ariaLabel,
      value: hovered === null ? scene.hint(null) : (scene.arcs[hovered]?.summary ?? ''),
      onPoint: (x, y) => {
        const found = scene.hit(x, y);
        return found?.kind === 'arc' ? props.onHoverChange?.(found.index) : undefined;
      },
      onPress: (x, y) => {
        const found = scene.hit(x, y);
        if (found?.kind === 'center') {
          return scene.parentId === null ? undefined : props.onFocusChange?.(scene.parentId);
        }
        if (found?.kind !== 'arc') {
          return props.onHoverChange?.(null);
        }
        return found.index === hovered ? open(found.index) : props.onHoverChange?.(found.index);
      },
      onLeave: () => props.onHoverChange?.(null),
      onStep: (step) => {
        const next = SpecialtyChartShared.stepIndex(
          hovered,
          step === 'decrement' ? 'ArrowLeft' : 'ArrowRight',
          scene.arcs.length,
        );
        return next === false ? undefined : props.onHoverChange?.(next);
      },
      onActivate: () => (hovered === null ? undefined : open(hovered)),
    }),
    tip && SpecialtyTip.specialtyTipView(h, tip, scene),
  );
  return h.view.style({ alignSelf: 'flex-start' }).children(
    scene.showBreadcrumb &&
      h.view
        .style({ ...s.crumbs.view, marginBottom: 8 })
        .prop('accessibilityRole', 'header')
        .children(
          scene.trail.flatMap((item, index) => [
            ...(index > 0
              ? [h.text.key(`sep-${item.id}`).style(s.crumbSep.text).children('/')]
              : []),
            button(h, {
              label: item.label,
              variant: item.current ? 'secondary' : 'ghost',
              size: 'sm',
              disabled: item.current,
              onPress: props.onFocusChange?.(item.id),
            }).key(`crumb-${item.id}`),
          ]),
        ),
    plot,
    scene.showHint && SpecialtyTip.specialtyHintView(h, scene.hint(hovered)),
  );
}
