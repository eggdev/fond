import type {
  AdvancedBarChartOptions,
  AdvancedBarLegendOptions,
} from '@repo/design-system/ui/advanced-bar-options';
import * as AdvancedBarOptions from '@repo/design-system/ui/advanced-bar-options';
import * as AdvancedBarScene from '@repo/design-system/ui/advanced-bar-scene';
import type { AdvancedBarHover } from '@repo/design-system/ui/advanced-bar-scene';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import { advancedBarChart as styles } from '@repo/design-system/ui/styles/advanced-bar-chart';
import { barMotion } from '@repo/design-system/ui/web/internal/advanced-bar-chart.stylex';
import * as AdvancedBarLayers from '@repo/design-system/ui/web/internal/advanced-bar-layers';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

type Msg = typeof AdvancedBarOptions.AdvancedBarMessage.Type;
type H = Html.H<Msg>;

const trackBarPlot = Mount.makeStream(
  'DesignSystemAdvancedBarPlot',
  { args: { ratio: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<Msg>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () =>
          Queue.offerUnsafe(
            queue,
            AdvancedBarOptions.AdvancedBarMessage.Resized({
              width: node.clientWidth,
              height: node.clientHeight,
            }),
          );
        const observer = new ResizeObserver(report);
        observer.observe(node);
        report();
        yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
        yield* Stream.runDrain(changes);
      }),
    ),
);

const measureBarBox = Mount.makeStream(
  'DesignSystemAdvancedBarBox',
  { args: { flipped: Schema.Boolean } },
  (node: unknown, _first, changes) =>
    Stream.callback<Msg>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () =>
          Queue.offerUnsafe(
            queue,
            AdvancedBarOptions.AdvancedBarMessage.BoxSized({ width: node.offsetWidth }),
          );
        const observer = new ResizeObserver(report);
        observer.observe(node);
        report();
        yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
        yield* Stream.runDrain(changes);
      }),
    ),
);

function nextIndex(current: number, key: string, count: number, isVertical: boolean) {
  if (count <= 0) {
    return -1;
  }
  const prevKey = isVertical ? 'ArrowLeft' : 'ArrowUp';
  const nextKey = isVertical ? 'ArrowRight' : 'ArrowDown';
  if (key === 'Escape') {
    return -1;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return count - 1;
  }
  if (key === nextKey) {
    return current < 0 ? 0 : Math.min(count - 1, current + 1);
  }
  if (key === prevKey) {
    return current < 0 ? count - 1 : Math.max(0, current - 1);
  }
  return current;
}

function tooltipLayer(h: H, hover: AdvancedBarHover) {
  const { left, right, top, flipped } = hover.box;
  const side = left === undefined ? { right: `${right}px` } : { left: `${left}px` };
  return h.div
    .key(flipped ? 'box-left' : 'box-right')
    .class(stylex.props(styles.box, barMotion.boxFollow).className)
    .style({ top: `${top}px`, ...side })
    .onMount(measureBarBox({ flipped }))
    .children(
      h.div.class(stylex.props(styles.panel, barMotion.blur).className).children(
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
                    h.span.class(stylex.props(styles.rowLabel).className).children(row.label),
                  ),
                h.span.class(stylex.props(styles.rowValue).className).children(row.value),
              ),
          ),
        ),
      ),
    );
}

const Chart = Html.component(AdvancedBarOptions.advancedBarSpec).make({
  ...AdvancedBarOptions.advancedBarBehavior,
  view: (h, model) => {
    const scene = AdvancedBarScene.advancedBarScene(h.props, model.width, model.height);
    const hover =
      model.hovered >= 0
        ? AdvancedBarScene.advancedBarHover(scene, model.hovered, model.box)
        : null;
    const id = h.id('advanced-bar');
    const ratioStyle = h.props.aspectRatio === '3 / 1' ? barMotion.ratio3 : barMotion.ratio2;
    const summary = hover ? AdvancedBarScene.advancedBarSummary(hover) : h.props.title;
    return h.div
      .class(stylex.props(styles.plot, barMotion.plot, ratioStyle).className)
      .attrs({
        role: 'region',
        tabindex: '0',
        'aria-label': h.props.title,
        'aria-roledescription': 'bar chart',
        'aria-description': summary,
      })
      .onMount(trackBarPlot({ ratio: h.props.aspectRatio }))
      .on('keydown', (event) => {
        const next = nextIndex(model.hovered, event.key, scene.rows.length, scene.isVertical);
        return next === model.hovered
          ? undefined
          : AdvancedBarOptions.AdvancedBarMessage.Hovered({ index: next });
      })
      .on('blur', AdvancedBarOptions.AdvancedBarMessage.Hovered({ index: -1 }))
      .children(
        h.svg
          .class(stylex.props(barMotion.svg).className)
          .attrs({
            'aria-hidden': 'true',
            width: String(scene.width),
            height: String(scene.height),
          })
          .children(
            AdvancedBarLayers.defsLayer(h, scene, id),
            h.g
              .class(stylex.props(barMotion.hit).className)
              .attr('transform', `translate(${scene.margin.left},${scene.margin.top})`)
              .on('pointerleave', AdvancedBarOptions.AdvancedBarMessage.Hovered({ index: -1 }))
              .children(
                ...(scene.showGridHorizontal
                  ? (scene.isVertical ? scene.valueTicks : scene.categoryTicks).map((t) =>
                      h.line.key(`gh-${t.label}-${t.pos}`).attrs({
                        x1: '0',
                        y1: String(t.pos),
                        x2: String(scene.innerWidth),
                        y2: String(t.pos),
                        stroke: 'var(--line)',
                        'stroke-width': '1',
                        'stroke-dasharray': '4,4',
                      }),
                    )
                  : []),
                ...(scene.showGridVertical
                  ? (scene.isVertical ? scene.categoryTicks : scene.valueTicks).map((t) =>
                      h.line.key(`gv-${t.label}-${t.pos}`).attrs({
                        x1: String(t.pos),
                        y1: '0',
                        x2: String(t.pos),
                        y2: String(scene.innerHeight),
                        stroke: 'var(--line)',
                        'stroke-width': '1',
                        'stroke-dasharray': '4,4',
                      }),
                    )
                  : []),
                ...AdvancedBarLayers.annotationsLayer(h, scene, id),
                ...AdvancedBarLayers.barsLayer(
                  h,
                  scene,
                  model.hovered,
                  h.props.legendHoveredIndex,
                  id,
                  h.props.revealSignature,
                ),
                ...scene.hitBands.map((band) =>
                  h.rect
                    .key(`hit-${band.index}`)
                    .attrs({
                      x: String(band.x),
                      y: String(band.y),
                      width: String(band.width),
                      height: String(band.height),
                      fill: 'transparent',
                      'data-row': String(band.index),
                    })
                    .on(
                      'pointerenter',
                      AdvancedBarOptions.AdvancedBarMessage.Hovered({ index: band.index }),
                    )
                    .on(
                      'pointerdown',
                      AdvancedBarOptions.AdvancedBarMessage.Hovered({ index: band.index }),
                    ),
                ),
              ),
          ),
        h.div
          .key('axes')
          .class(stylex.props(styles.layer).className)
          .children(
            ...(scene.isVertical ? scene.categoryTicks : scene.valueTicks).map((t) =>
              h.div
                .key(`x-${t.label}-${t.pos}`)
                .class(stylex.props(styles.xTick).className)
                .style({ left: `${scene.margin.left + t.pos}px` })
                .children(h.span.class(stylex.props(styles.tickText).className).children(t.label)),
            ),
            ...(scene.isVertical ? scene.valueTicks : scene.categoryTicks).map((t) =>
              h.div
                .key(`y-${t.label}-${t.pos}`)
                .class(stylex.props(styles.yTick).className)
                .style({
                  top: `${scene.margin.top + t.pos}px`,
                  width: `${scene.margin.left - 4}px`,
                })
                .children(h.span.class(stylex.props(styles.tickText).className).children(t.label)),
            ),
            ...scene.deadlines.flatMap((dl) =>
              dl.label
                ? [
                    h.div
                      .key(`dl-label-${dl.key}`)
                      .class(stylex.props(styles.badge).className)
                      .style({
                        left: `${scene.margin.left + dl.x1 + 4}px`,
                        top: `${scene.margin.top + 2}px`,
                      })
                      .children(
                        h.span.class(stylex.props(styles.badgeText).className).children(dl.label),
                      ),
                  ]
                : [],
            ),
          ),
        hover && tooltipLayer(h, hover),
      );
  },
});

export function advancedBarChart<M>(h: Html.H<M>, options: AdvancedBarChartOptions) {
  return Chart(h, {
    key: options.key ?? options.title,
    props: AdvancedBarOptions.advancedBarProps(options),
  });
}

export function advancedBarLegend<M>(h: Html.H<M>, options: AdvancedBarLegendOptions<M>) {
  const hovered = options.hoveredIndex ?? null;
  const hover = (index: number | null) => () => options.onHoverChange?.(index);
  return h.div
    .class(stylex.props(styles.legend).className)
    .attrs({ role: 'list' })
    .children(
      options.items.map((item, index) =>
        h.div
          .key(item.label)
          .class(
            stylex.props(
              styles.legendItem,
              hovered === index && styles.legendHovered,
              hovered !== null && hovered !== index && styles.legendFaded,
            ).className,
          )
          .attrs({
            role: 'listitem',
            tabindex: '0',
            'aria-label': `${item.label}: ${Format.groupedInteger(item.value)}`,
          })
          .on('pointerenter', hover(index))
          .on('pointerleave', hover(null))
          .on('focus', hover(index))
          .on('blur', hover(null))
          .children(
            h.div
              .class(stylex.props(styles.legendMarker).className)
              .style({ backgroundColor: item.color }),
            h.span.class(stylex.props(styles.legendLabel).className).children(item.label),
            h.span
              .class(stylex.props(styles.legendValue).className)
              .children(Format.groupedInteger(item.value)),
          ),
      ),
    );
}
