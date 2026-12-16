import type { AdvancedPieChartOptions } from '@repo/design-system/ui/chart-options';
import { advancedPieCenter } from '@repo/design-system/ui/native/advanced-pie-center';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as PieGeometry from '@repo/design-system/ui/pie-geometry';

/** Public native renderer adapter for the shared pie and donut geometry. */
export function advancedPieChart<M>(h: ThemedH<M>, props: AdvancedPieChartOptions<M>) {
  const scene = PieGeometry.advancedPieScene(props);
  const focused =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const grow = props.hoverEffect === 'grow';
  const overlay = h.view
    .ref(ChartTouch.chartTouchSurface)
    .style({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 })
    .prop('accessible', true)
    .prop('accessibilityRole', 'adjustable')
    .prop('accessibilityLabel', props.ariaLabel ?? 'Pie chart')
    .prop('accessibilityValue', {
      text:
        focused === null
          ? scene.arcs.map((a) => `${a.label}: ${a.value}`).join(', ')
          : `${scene.arcs[focused]?.label}: ${scene.arcs[focused]?.value}`,
    })
    .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
    .on('press', ({ x, y }) => props.onHoverChange?.(PieGeometry.pieHit(scene, x, y)))
    .on('pointerMove', ({ offsetX, offsetY }) =>
      props.onHoverChange?.(PieGeometry.pieHit(scene, offsetX, offsetY)),
    )
    .on('pointerLeave', () => props.onHoverChange?.(null))
    .on('accessibilityAction', ({ actionName }) =>
      props.onHoverChange?.(
        ((focused ?? -1) + (actionName === 'decrement' ? -1 : 1) + scene.arcs.length) %
          scene.arcs.length,
      ),
    );
  return h.view.style({ position: 'relative', width: scene.width, height: scene.height }).children(
    ChartSvg.chartSurface
      .style({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 })
      .prop('vbWidth', scene.width)
      .prop('vbHeight', scene.height)
      .prop('bbWidth', '100%')
      .prop('bbHeight', '100%')
      .children(
        scene.arcs.map((arc) => {
          const active = focused === arc.index;
          const lift = active && !grow ? scene.hoverOffset : 0;
          return ChartSvg.chartPath
            .key(arc.label)
            .prop(
              'd',
              PieGeometry.translatePath(
                active && grow ? arc.grownPath : arc.path,
                scene.cx + arc.direction.x * lift,
                scene.cy + arc.direction.y * lift,
              ),
            )
            .prop('fill', arc.color)
            .prop('opacity', focused === null || active ? 1 : 0.4);
        }),
      ),
    overlay,
    props.center &&
      scene.innerRadius > 0 &&
      h.view
        .style({
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
        })
        .prop('pointerEvents', 'none')
        .children(advancedPieCenter(h, { ...props.center, innerRadius: scene.innerRadius })),
  );
}
