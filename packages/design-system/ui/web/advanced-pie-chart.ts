import type { AdvancedPieChartOptions } from '@repo/design-system/ui/chart-options';
import * as PieGeometry from '@repo/design-system/ui/pie-geometry';
import { advancedPieCenter } from '@repo/design-system/ui/web/advanced-pie-center';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { position: 'relative', display: 'grid', flexShrink: 0 },
  svg: { gridArea: '1 / 1', overflow: 'visible', contain: 'layout style' },
  slice: { cursor: 'pointer' },
  visible: {
    pointerEvents: 'none',
    transitionProperty: 'opacity, transform',
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'ease-out',
  },
  center: {
    gridArea: '1 / 1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
});

/** Public renderer adapter for the shared pie and donut geometry: slices that react to hover, and a centered label. */
export function advancedPieChart<M>(h: Html.H<M>, props: AdvancedPieChartOptions<M>) {
  const scene = PieGeometry.advancedPieScene(props);
  const hovered = props.hoveredIndex ?? null;
  const grow = props.hoverEffect === 'grow';
  const hover = (index: number | null) => () => props.onHoverChange?.(index);
  return h.div
    .class(stylex.props(styles.root).className)
    .style({ width: `${scene.width}px`, height: `${scene.height}px` })
    .children(
      h.svg
        .class(stylex.props(styles.svg).className)
        .attrs({
          width: String(scene.width),
          height: String(scene.height),
          role: 'group',
          'aria-label': props.ariaLabel ?? 'Pie chart',
        })
        .on('pointerleave', hover(null))
        .children(
          h.g.attrs({ transform: `translate(${scene.cx} ${scene.cy})` }).children(
            scene.arcs.map((arc) => {
              const active = hovered === arc.index;
              const lift = active && !grow ? scene.hoverOffset : 0;
              return h.g
                .key(arc.label)
                .class(stylex.props(styles.slice).className)
                .children(
                  h.path
                    .key('hit')
                    .attrs({
                      d: arc.path,
                      fill: 'transparent',
                      role: 'img',
                      tabindex: '0',
                      'aria-label': `${arc.label}: ${arc.value}`,
                    })
                    .on('pointerenter', hover(arc.index))
                    .on('focus', hover(arc.index))
                    .on('blur', hover(null))
                    .on('click', hover(arc.index)),
                  h.path
                    .key('visible')
                    .class(stylex.props(styles.visible).className)
                    .attrs({ d: active && grow ? arc.grownPath : arc.path, fill: arc.color })
                    .style({
                      opacity: hovered === null || active ? '1' : '0.4',
                      transform: `translate(${arc.direction.x * lift}px, ${arc.direction.y * lift}px)`,
                    }),
                );
            }),
          ),
        ),
      props.center &&
        scene.innerRadius > 0 &&
        h.div
          .class(stylex.props(styles.center).className)
          .children(advancedPieCenter(h, { ...props.center, innerRadius: scene.innerRadius })),
    );
}
