import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import type {
  AdvancedSeriesHover,
  AdvancedSeriesScene,
} from '@repo/design-system/ui/advanced-cartesian/scene';
import * as AdvancedSeriesState from '@repo/design-system/ui/advanced-series-state';
import { seriesMotion } from '@repo/design-system/ui/web/internal/advanced-series.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof AdvancedSeriesState.AdvancedSeriesMessage.Type>;
type Series = AdvancedSeriesScene['series'][number];

/** The reveal clip reaches 24px past the plot, so round line caps at the edges stay whole. */
const clipBleed = 24;

function fadeStops(h: H, stops: ReadonlyArray<readonly [string, string, number]>) {
  return stops.map(([offset, color, opacity]) =>
    h.stop
      .key(offset)
      .attr('offset', offset)
      .style({ stopColor: color, stopOpacity: String(opacity) }),
  );
}

/** Dashed rows at each y tick, faded at both ends by a mask, as the source `Grid`. */
function grid(h: H, scene: AdvancedSeriesScene, id: string) {
  const width = String(scene.innerWidth);
  return h.g.class('chart-grid').children(
    h.defs.children(
      h.linearGradient
        .attrs({ id: `${id}-grid-fade`, x1: '0%', x2: '100%', y1: '0%', y2: '0%' })
        .children(
          fadeStops(h, [
            ['0%', 'white', 0],
            ['10%', 'white', 1],
            ['90%', 'white', 1],
            ['100%', 'white', 0],
          ]),
        ),
      h.mask.attr('id', `${id}-grid`).children(
        h.rect.attrs({
          x: '0',
          y: '0',
          width,
          height: String(scene.innerHeight),
          fill: `url(#${id}-grid-fade)`,
        }),
      ),
    ),
    h.g.attr('mask', `url(#${id}-grid)`).children(
      scene.yTicks.map((tick) =>
        h.line.key(String(tick.value)).attrs({
          x1: '0',
          y1: String(tick.y),
          x2: width,
          y2: String(tick.y),
          fill: 'transparent',
          'shape-rendering': 'crispEdges',
          stroke: 'var(--line)',
          'stroke-width': '1',
          'stroke-dasharray': '4,4',
        }),
      ),
    ),
  );
}

/** A line fades in and out over its first and last 15%; an area fill fades from 40% to nothing downward. */
function paint(h: H, scene: AdvancedSeriesScene, series: Series, id: string) {
  return scene.kind === 'line'
    ? h.linearGradient
        .attrs({
          id,
          x1: '0',
          x2: String(scene.innerWidth),
          y1: '0',
          y2: '0',
          gradientUnits: 'userSpaceOnUse',
        })
        .children(
          fadeStops(h, [
            ['0%', series.color, 0],
            ['15%', series.color, 1],
            ['85%', series.color, 1],
            ['100%', series.color, 0],
          ]),
        )
    : h.linearGradient.attrs({ id, x1: '0%', x2: '0%', y1: '0%', y2: '100%' }).children(
        fadeStops(h, [
          ['0%', series.color, 0.4],
          ['100%', series.color, 0],
        ]),
      );
}

/** The span around the inspected row, drawn solid over the dimmed series inside a clip. */
function highlight(
  h: H,
  scene: AdvancedSeriesScene,
  series: Series,
  hover: AdvancedSeriesHover,
  id: string,
) {
  const stroke = scene.kind === 'line' ? 2.5 : 2;
  const clip = `${id}-${series.key}-highlight`;
  return [
    h.defs.key(`${clip}-defs`).children(
      h.clipPath.attr('id', clip).children(
        h.rect
          .class(stylex.props(seriesMotion.band, seriesMotion.follow).className)
          .attrs({
            x: '0',
            y: String(-stroke),
            width: '1',
            height: String(scene.innerHeight + stroke * 2),
          })
          .style({ transform: `translateX(${hover.band.x}px) scaleX(${hover.band.width})` }),
      ),
    ),
    h.g
      .key(clip)
      .class(stylex.props(seriesMotion.appear).className)
      .attr('clip-path', `url(#${clip})`)
      .children(
        h.path.attrs({
          d: series.line,
          fill: 'none',
          stroke: series.color,
          'stroke-linecap': 'round',
          'stroke-width': String(stroke),
        }),
      ),
  ];
}

function seriesLayer(
  h: H,
  scene: AdvancedSeriesScene,
  series: Series,
  opacity: number,
  hover: AdvancedSeriesHover | null,
  id: string,
) {
  const gradient = `${id}-${series.key}`;
  const stroke = scene.kind === 'line' ? `url(#${gradient})` : series.color;
  return [
    h.defs.key(`${series.key}-defs`).children(paint(h, scene, series, gradient)),
    h.g
      .key(`${series.key}-dim`)
      .class(stylex.props(seriesMotion.dim).className)
      .attr('opacity', String(opacity))
      .children(
        scene.kind === 'area' &&
          h.path.attrs({ d: series.area, fill: `url(#${gradient})` }).class('visx-area-closed'),
        h.path.attrs({
          d: series.line,
          fill: scene.kind === 'area' ? 'transparent' : 'none',
          'stroke-linecap': 'round',
          stroke,
          'stroke-width': scene.kind === 'line' ? '2.5' : '2',
        }),
      ),
    ...(hover ? highlight(h, scene, series, hover, id) : []),
  ];
}

/** The chart's SVG: the grid, the series inside their reveal clip, and a hit column per row on top. */
export function seriesPlot(
  h: H,
  scene: AdvancedSeriesScene,
  opacities: ReadonlyArray<number>,
  hover: AdvancedSeriesHover | null,
  id: string,
) {
  const clip = `${id}-reveal`;
  return h.svg
    .class(stylex.props(seriesMotion.svg).className)
    .attrs({ 'aria-hidden': 'true', width: String(scene.width), height: String(scene.height) })
    .children(
      h.defs.children(
        h.clipPath.attr('id', clip).children(
          h.rect.class(stylex.props(seriesMotion.reveal).className).attrs({
            x: String(-clipBleed),
            y: String(-clipBleed),
            width: String(scene.innerWidth + clipBleed * 2),
            height: String(scene.innerHeight + clipBleed * 2),
          }),
        ),
      ),
      h.g
        .class(stylex.props(seriesMotion.hit).className)
        .attr('transform', `translate(${Scene.advancedSeriesMargin},${Scene.advancedSeriesMargin})`)
        .on('pointerleave', AdvancedSeriesState.AdvancedSeriesMessage.Hovered({ index: -1 }))
        .children(
          grid(h, scene, id),
          h.g
            .attr('clip-path', `url(#${clip})`)
            .children(
              scene.series.flatMap((series) =>
                seriesLayer(h, scene, series, opacities[series.index] ?? 1, hover, id),
              ),
            ),
          scene.columns.map((column) =>
            h.rect
              .key(`column-${column.index}`)
              .attrs({
                x: String(column.x),
                y: '0',
                width: String(column.width),
                height: String(scene.innerHeight),
                fill: 'transparent',
                'data-row': String(column.index),
              })
              .on(
                'pointerenter',
                AdvancedSeriesState.AdvancedSeriesMessage.Hovered({ index: column.index }),
              )
              .on(
                'pointerdown',
                AdvancedSeriesState.AdvancedSeriesMessage.Hovered({ index: column.index }),
              ),
          ),
        ),
    );
}
