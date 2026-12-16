import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import { chartsSpecialty as s } from '@repo/design-system/ui/styles/charts-specialty';
import type { SunburstChartOptions } from '@repo/design-system/ui/sunburst-chart-options';
import { sunburstScene } from '@repo/design-system/ui/sunburst-chart-scene';
import { advancedPieCenter } from '@repo/design-system/ui/web/advanced-pie-center';
import { button } from '@repo/design-system/ui/web/button';
import { specialtyWeb as web } from '@repo/design-system/ui/web/internal/charts-specialty.stylex';
import * as SpecialtyTip from '@repo/design-system/ui/web/internal/specialty-tip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Public web adapter for the shared sunburst geometry: arcs that inspect on hover and focus and zoom on press. */
export function sunburstChart<M>(h: Html.H<M>, props: SunburstChartOptions<M>) {
  const scene = sunburstScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const hover = (index: number | null) => () => props.onHoverChange?.(index);
  const tip = scene.tooltip(hovered);
  const parent = scene.trail.at(-2);
  const open = (index: number) => {
    const arc = scene.arcs[index];
    return arc?.hasChildren ? props.onFocusChange?.(arc.id) : props.onHoverChange?.(index);
  };
  const center = scene.center(hovered);
  const plot = h.div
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
          const next = SpecialtyChartShared.stepIndex(hovered, event.key, scene.arcs.length);
          return next === false ? undefined : props.onHoverChange?.(next);
        })
        .on('pointerleave', hover(null))
        .children(
          scene.arcs.map((arc) => {
            const active = hovered === arc.index;
            return h.g.key(arc.id).children(
              h.path
                .key('arc')
                .class(stylex.props(web.hit, web.fade).className)
                .attrs({
                  d: active ? arc.grownPath : arc.path,
                  fill: arc.color,
                  role: 'img',
                  tabindex: '0',
                  'aria-label': arc.summary,
                })
                .style({ opacity: hovered === null || active ? '1' : '0.55' })
                .on('pointerenter', hover(arc.index))
                .on('focus', hover(arc.index))
                .on('blur', hover(null))
                .on('click', () => open(arc.index))
                .on('keydown', (event) =>
                  event.key === 'Enter' || event.key === ' ' ? open(arc.index) : undefined,
                ),
              scene.showLabels &&
                arc.label.show &&
                h.svgText
                  .key('label')
                  .class(stylex.props(web.text, web.inert).className)
                  .attrs({
                    x: String(arc.label.x),
                    y: String(arc.label.y),
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    fill: arc.textColor,
                  })
                  .children(arc.name),
            );
          }),
          scene.parentId !== null &&
            h.circle
              .key('zoom-out')
              .class(stylex.props(web.hit).className)
              .attrs({
                cx: String(scene.cx),
                cy: String(scene.cy),
                r: String(scene.holeRadius),
                fill: 'transparent',
                role: 'button',
                tabindex: '0',
                'aria-label': `Zoom out to ${parent?.label ?? 'the root'}`,
              })
              .on('click', () => props.onFocusChange?.(scene.parentId ?? ''))
              .on('keydown', (event) =>
                event.key === 'Enter' || event.key === ' '
                  ? props.onFocusChange?.(scene.parentId ?? '')
                  : undefined,
              ),
        ),
      h.div.class(stylex.props(s.center, web.center).className).children(
        advancedPieCenter(h, {
          innerRadius: scene.holeRadius,
          label: center.label,
          value: center.value,
          variant: 'stacked',
          strong: center.strong,
        }),
      ),
      tip && SpecialtyTip.specialtyTip(h, tip, scene),
    );
  return h.div.children(
    scene.showBreadcrumb &&
      h.div
        .class(stylex.props(s.crumbs).className)
        .attrs({ role: 'navigation', 'aria-label': `${scene.ariaLabel} path` })
        .children(
          scene.trail.flatMap((item, index) => [
            ...(index > 0
              ? [
                  h.span
                    .key(`sep-${item.id}`)
                    .class(stylex.props(s.crumbSep).className)
                    .children('/'),
                ]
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
    scene.showHint && SpecialtyTip.specialtyHint(h, scene.hint(hovered)),
  );
}
