import type { RingChartOptions } from '@repo/design-system/ui/ring-chart-options';
import { ringChartScene } from '@repo/design-system/ui/ring-chart-scene';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import { chartsSpecialty as s } from '@repo/design-system/ui/styles/charts-specialty';
import { advancedPieCenter } from '@repo/design-system/ui/web/advanced-pie-center';
import { specialtyWeb as web } from '@repo/design-system/ui/web/internal/charts-specialty.stylex';
import * as SpecialtyTip from '@repo/design-system/ui/web/internal/specialty-tip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Public web adapter for the shared ring geometry: concentric progress rings that react to hover, focus and press. */
export function ringChart<M>(h: Html.H<M>, props: RingChartOptions<M>) {
  const scene = ringChartScene(props);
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
          const next = SpecialtyChartShared.stepIndex(hovered, event.key, scene.rings.length);
          return next === false ? undefined : props.onHoverChange?.(next);
        })
        .on('pointerleave', hover(null))
        .children(
          scene.rings.map((ring) => {
            const active = hovered === ring.index;
            return h.g.key(ring.label).children(
              h.path
                .key('track')
                .class(stylex.props(web.inert).className)
                .attrs({ d: ring.track, fill: ring.color, 'fill-opacity': '0.16' }),
              ring.path !== '' &&
                h.path
                  .key('arc')
                  .class(
                    stylex.props(web.fade, web.inert, active && scene.glow && web.glow).className,
                  )
                  .attrs({ d: active ? ring.grownPath : ring.path, fill: ring.color })
                  .style({ opacity: hovered === null || active ? '1' : '0.4' }),
              h.path
                .key('hit')
                .class(stylex.props(web.hit).className)
                .attrs({
                  d: ring.track,
                  fill: 'transparent',
                  role: 'img',
                  tabindex: '0',
                  'aria-label': ring.summary,
                })
                .on('pointerenter', hover(ring.index))
                .on('focus', hover(ring.index))
                .on('blur', hover(null))
                .on('click', hover(ring.index)),
            );
          }),
        ),
      props.center &&
        scene.baseInnerRadius > 0 &&
        h.div
          .class(stylex.props(s.center, web.center).className)
          .children(advancedPieCenter(h, { ...props.center, innerRadius: scene.baseInnerRadius })),
      tip && SpecialtyTip.specialtyTip(h, tip, scene),
    );
}
