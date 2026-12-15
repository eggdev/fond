import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import type {
  AdvancedSeriesHover,
  AdvancedSeriesScene,
} from '@repo/design-system/ui/advanced-cartesian/scene';
import type { AdvancedSeriesMessage } from '@repo/design-system/ui/advanced-series-state';
import { advancedSeries as styles } from '@repo/design-system/ui/styles/advanced-series';
import * as AdvancedSeriesMount from '@repo/design-system/ui/web/internal/advanced-series-mount';
import { seriesMotion } from '@repo/design-system/ui/web/internal/advanced-series.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof AdvancedSeriesMessage.Type>;
type Segments = AdvancedSeriesScene['months'];

const margin = Scene.advancedSeriesMargin;
/** The y labels' clip reaches 12px past the plot, so the top and bottom labels are not cut. */
const labelBleed = 12;
/** The date pill's rows are 24px tall. */
const tickerRow = 24;
const crosshairColor = 'color-mix(in oklch, var(--fg) 40%, transparent)';

/** The date labels under the plot, hidden near the date pill, and the value labels left of it. */
export function axisLayers(h: H, scene: AdvancedSeriesScene, hover: AdvancedSeriesHover | null) {
  return [
    h.div
      .key('x-axis')
      .class(stylex.props(styles.layer).className)
      .children(
        scene.xTicks.map((tick, i) =>
          h.div
            .key(tick.label)
            .class(stylex.props(styles.xTick).className)
            .style({ left: `${tick.container}px` })
            .children(
              h.span
                .class(stylex.props(styles.tickText, seriesMotion.tickText).className)
                .style({ opacity: String(hover?.tickOpacity[i] ?? 1) })
                .children(tick.label),
            ),
        ),
      ),
    h.div
      .key('y-axis')
      .class(stylex.props(styles.layer).className)
      .children(
        h.div.class(stylex.props(styles.yClip).className).children(
          scene.yTicks.map((tick) =>
            h.div
              .key(String(tick.value))
              .class(stylex.props(styles.yTick).className)
              .style({ top: `${tick.y + margin + labelBleed}px` })
              .children(h.span.class(stylex.props(styles.tickText).className).children(tick.label)),
          ),
        ),
      ),
  ];
}

/** An SVG over the whole plot, drawn inside the margin, that lets the pointer through. */
const overlaySvg = (h: H, key: string) =>
  h.svg
    .key(key)
    .class(stylex.props(seriesMotion.overlay).className)
    .attrs({ 'aria-hidden': 'true', width: '100%', height: '100%' });
const inset = (h: H) => h.g.attr('transform', `translate(${margin},${margin})`);

/** A hairline that fades out at both ends, at the inspected row. */
function crosshair(h: H, scene: AdvancedSeriesScene, hover: AdvancedSeriesHover, id: string) {
  const gradient = `${id}-crosshair`;
  return overlaySvg(h, 'crosshair').children(
    inset(h).children(
      h.defs.children(
        h.linearGradient.attrs({ id: gradient, x1: '0%', x2: '0%', y1: '0%', y2: '100%' }).children(
          (
            [
              ['0%', 0],
              ['10%', 1],
              ['50%', 1],
              ['90%', 1],
              ['100%', 0],
            ] as const
          ).map(([offset, opacity]) =>
            h.stop
              .key(offset)
              .attr('offset', offset)
              .style({ stopColor: crosshairColor, stopOpacity: String(opacity) }),
          ),
        ),
      ),
      h.rect
        .class(stylex.props(seriesMotion.follow).className)
        .attrs({
          x: '-0.5',
          y: '0',
          width: '1',
          height: String(scene.innerHeight),
          fill: `url(#${gradient})`,
        })
        .style({ transform: `translateX(${hover.x}px)` }),
    ),
  );
}

/** A dot with a soft halo on each series at the inspected row. */
function dots(h: H, hover: AdvancedSeriesHover) {
  return overlaySvg(h, 'dots').children(
    inset(h).children(
      hover.dots.map((dot) =>
        h.g
          .key(dot.key)
          .class(stylex.props(seriesMotion.follow).className)
          .style({ transform: `translate(${hover.x}px, ${dot.y}px)` })
          .children(
            h.circle.class(stylex.props(seriesMotion.growHalo).className).attrs({
              cx: '0',
              cy: '0',
              r: '13',
              fill: dot.color,
              'fill-opacity': '0.3',
            }),
            h.circle
              .class(stylex.props(seriesMotion.growCore).className)
              .attrs({ cx: '0', cy: '0', r: '5', fill: dot.color }),
          ),
      ),
    ),
  );
}

/** The tooltip beside the crosshair: the weekday date, then each series' key and value. */
function box(h: H, hover: AdvancedSeriesHover) {
  const { flipped } = hover.box;
  const { left, right } = hover.box;
  const side = left === undefined ? { right: `${right}px` } : { left: `${left}px` };
  return h.div
    .key(flipped ? 'box-left' : 'box-right')
    .class(stylex.props(styles.box, seriesMotion.boxFollow).className)
    .style({ top: `${hover.box.top}px`, ...side })
    .onMount(AdvancedSeriesMount.measureSeriesBox({ flipped }))
    .children(
      h.div
        .class(
          stylex.props(
            styles.panel,
            seriesMotion.blur,
            flipped ? seriesMotion.enterLeft : seriesMotion.enterRight,
          ).className,
        )
        .children(
          h.div.class(stylex.props(styles.header).className).children(hover.title),
          h.div.class(stylex.props(styles.body).className).children(
            hover.rows.map((row) =>
              h.div
                .key(row.key)
                .class(stylex.props(styles.row).className)
                .children(
                  h.div
                    .class(stylex.props(styles.rowName).className)
                    .children(
                      h.span
                        .class(stylex.props(styles.rowDot).className)
                        .style({ backgroundColor: row.color }),
                      h.span.class(stylex.props(styles.rowLabel).className).children(row.key),
                    ),
                  h.span.class(stylex.props(styles.rowValue).className).children(row.value),
                ),
            ),
          ),
        ),
    );
}

/** One rolling lane of the date pill: an invisible copy of the shown value sizes it. */
function lane(h: H, key: string, segments: Segments, index: number) {
  return h.div
    .key(key)
    .class(stylex.props(styles.pillLane).className)
    .children(
      h.span
        .class(stylex.props(styles.pillText, seriesMotion.pillSizer).className)
        .children(segments[index]?.value ?? ''),
      h.div
        .class(stylex.props(seriesMotion.pillStack, seriesMotion.follow).className)
        .style({ transform: `translateX(-50%) translateY(${-index * tickerRow}px)` })
        .children(
          segments.map((segment) =>
            h.div
              .key(`${segment.value}-${segment.start}`)
              .class(stylex.props(styles.pillItem).className)
              .children(
                h.span.class(stylex.props(styles.pillText).className).children(segment.value),
              ),
          ),
        ),
    );
}

/** The date pill under the crosshair, whose month and day roll to the inspected row. */
function pill(h: H, scene: AdvancedSeriesScene, hover: AdvancedSeriesHover) {
  return h.div
    .key('pill')
    .class(stylex.props(styles.pillAnchor, seriesMotion.pill).className)
    .style({ left: `${hover.container}px` })
    .children(
      h.div
        .class(stylex.props(styles.pill).className)
        .children(
          h.div
            .class(stylex.props(styles.pillLanes).className)
            .children(
              lane(h, 'month', scene.months, hover.month),
              lane(h, 'day', scene.days, hover.day),
            ),
        ),
    );
}

/** What shows while a row is inspected, in the source's order. */
export function hoverLayers(
  h: H,
  scene: AdvancedSeriesScene,
  hover: AdvancedSeriesHover | null,
  id: string,
) {
  return hover
    ? [crosshair(h, scene, hover, id), dots(h, hover), box(h, hover), pill(h, scene, hover)]
    : [];
}
