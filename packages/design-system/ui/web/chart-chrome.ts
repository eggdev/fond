import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import type {
  ChartChromeCardOptions,
  ChartLegendItem,
} from '@repo/design-system/ui/chart-chrome-options';
import * as ChartChromeOptions from '@repo/design-system/ui/chart-chrome-options';
import * as ChartChromeScene from '@repo/design-system/ui/chart-chrome-scene';
import { chartsChrome as styles } from '@repo/design-system/ui/styles/charts-chrome';
import { chromeMotion as motion } from '@repo/design-system/ui/web/internal/charts-chrome.stylex';
import * as MiniChart from '@repo/design-system/ui/web/internal/mini-chart';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

type Msg = typeof ChartChromeOptions.ChartChromeMessage.Type;

type Style = false | null | undefined | stylex.StyleXStyles;
const cx = (...styleList: ReadonlyArray<Style>) => stylex.props(...styleList).className;

type ChromeLegendOptions = {
  readonly items: ReadonlyArray<ChartLegendItem>;
  readonly label: string;
  readonly title?: string;
  readonly hovered: number;
  readonly onHover: (index: number) => Msg;
  readonly showProgress?: boolean;
  readonly showPercentage?: boolean;
};

function progress(h: Html.H<Msg>, item: ChartLegendItem) {
  const share = ChartChromeScene.legendShare(item);
  return h.div
    .key('progress')
    .class(cx(styles.progressTrack))
    .attrs({
      role: 'progressbar',
      'aria-label': `${item.label} progress`,
      'aria-valuemin': '0',
      'aria-valuemax': String(item.maxValue ?? 0),
      'aria-valuenow': String(item.value),
      'aria-valuetext': `${Math.round(share)}%`,
    })
    .children(
      h.div
        .class(cx(styles.progressFill))
        .style({ width: `${share}%`, backgroundColor: item.color }),
    );
}

/** The rows of a legend: hovering or focusing one dims the others, and a bar can show how far each figure reaches. */
function chromeLegend(h: Html.H<Msg>, options: ChromeLegendOptions) {
  const { hovered, onHover } = options;
  return h.div
    .key(options.label)
    .class(cx(styles.chromeLegend))
    .children(
      options.title !== undefined &&
        h.div.key('title').class(cx(styles.chromeTitle)).children(options.title),
      h.div
        .key('rows')
        .class(cx(styles.chromeLegend))
        .attrs({ role: 'list', 'aria-label': options.label })
        .children(
          options.items.map((item, index) => {
            const share = Math.round(ChartChromeScene.legendShare(item));
            const figure = options.showPercentage && item.maxValue ? `, ${share}%` : '';
            return h.div
              .key(item.label)
              .class(
                cx(
                  styles.chromeItem,
                  motion.row,
                  hovered === index && styles.legendHovered,
                  hovered >= 0 && hovered !== index && styles.legendFaded,
                ),
              )
              .attrs({
                role: 'listitem',
                tabindex: '0',
                'aria-label': `${item.label}: ${Format.groupedInteger(item.value)}${figure}`,
              })
              .on('pointerenter', onHover(index))
              .on('pointerleave', onHover(-1))
              .on('focus', onHover(index))
              .on('blur', onHover(-1))
              .children(
                h.div
                  .key('row')
                  .class(cx(styles.chromeRow))
                  .children(
                    h.div
                      .class(cx(styles.chromeMarker))
                      .attrs({ 'aria-hidden': 'true' })
                      .style({ backgroundColor: item.color }),
                    h.span.class(cx(styles.chromeLabel)).children(item.label),
                    h.span
                      .class(cx(styles.chromeValue))
                      .children(Format.groupedInteger(item.value)),
                    Boolean(options.showPercentage && item.maxValue) &&
                      h.span.class(cx(styles.chromePercent)).children(`${share}%`),
                  ),
                Boolean(options.showProgress && item.maxValue) && progress(h, item),
              );
          }),
        ),
    );
}

/** A box that reports where it is on the screen and how big it is, so a pointer reads as a point in it. */
const trackBox = Mount.makeStream(
  'DesignSystemChartChromeBox',
  { args: { name: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<Msg>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () => {
          const box = node.getBoundingClientRect();
          Queue.offerUnsafe(
            queue,
            ChartChromeOptions.ChartChromeMessage.Boxed({
              left: box.left,
              top: box.top,
              width: box.width,
              height: box.height,
            }),
          );
        };
        const observer = new ResizeObserver(report);
        observer.observe(node);
        node.addEventListener('pointerenter', report);
        report();
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            observer.disconnect();
            node.removeEventListener('pointerenter', report);
          }),
        );
        yield* Stream.runDrain(changes);
      }),
    ),
);

type Model = ReturnType<typeof ChartChromeOptions.chartChromeBehavior.init>;

function cursorCard(h: Html.H<Msg>, model: Model) {
  const cell = ChartChromeOptions.cursorCells[model.index] ?? ChartChromeOptions.cursorCells[0];
  const place = ChartChromeScene.cursorPanelAt(model, model);
  return h.div
    .class(cx(styles.cursorBox))
    .attrs({ role: 'group', 'aria-label': 'Visits by region' })
    .onMount(trackBox({ name: 'charts-cursor-tooltip' }))
    .on('pointermove', ({ x, y }) => ChartChromeOptions.ChartChromeMessage.Moved({ x, y }))
    .children(
      h.div
        .key('cells')
        .class(cx(styles.cursorRow))
        .attrs({ role: 'list', 'aria-label': 'Regions' })
        .children(
          ChartChromeOptions.cursorCells.map((item, index) =>
            h.div
              .key(item.name)
              .class(
                cx(
                  styles.cursorCell,
                  motion.cell,
                  index === ChartChromeOptions.cursorCells.length - 1 && styles.cursorCellLast,
                ),
              )
              .attrs({
                role: 'listitem',
                tabindex: '0',
                'aria-label': `${item.name}: ${Format.groupedInteger(item.visits)} visits`,
              })
              .on('pointerenter', ChartChromeOptions.ChartChromeMessage.Entered({ index }))
              .on('pointerleave', ChartChromeOptions.ChartChromeMessage.Left())
              .on('focus', ChartChromeOptions.ChartChromeMessage.Focused({ index }))
              .on('blur', ChartChromeOptions.ChartChromeMessage.Left())
              .on('keydown', (event) =>
                event.key === 'Escape' ? ChartChromeOptions.ChartChromeMessage.Left() : undefined,
              )
              .children(item.name),
          ),
        ),
      h.div
        .key('panel')
        .class(cx(styles.cursorPanel, motion.fade, model.visible ? motion.shown : motion.gone))
        .attrs({ 'aria-hidden': 'true', 'data-visible': String(model.visible) })
        .style({ left: `${place.left}px`, top: `${place.top}px` })
        .children(
          h.div
            .key('name')
            .class(cx(styles.cursorTitle))
            .children(cell?.name ?? ''),
          h.div
            .key('visits')
            .class(cx(styles.cursorText))
            .children(`${Format.groupedInteger(cell?.visits ?? 0)} visits`),
        ),
    );
}

function hoverCard(h: Html.H<Msg>, model: Model) {
  const series = ChartChromeOptions.legendHoverChart.series[model.hovered];
  const scene = ChartChromeScene.miniChartScene(ChartChromeOptions.legendHoverChart, {
    ...ChartChromeOptions.idleMiniState,
    active: series?.key ?? '',
  });
  return h.div.class(cx(styles.root)).children(
    MiniChart.miniChart(h, { scene }),
    h.div
      .key('legends')
      .class(cx(styles.chromeColumns))
      .children(
        chromeLegend(h, {
          items: ChartChromeOptions.hoverLegendItems,
          label: 'Chart legend',
          hovered: model.hovered,
          onHover: (index) => ChartChromeOptions.ChartChromeMessage.Hovered({ index }),
        }),
        chromeLegend(h, {
          items: ChartChromeOptions.hoverLegendItems,
          label: 'Uncontrolled legend',
          hovered: model.local,
          onHover: (index) => ChartChromeOptions.ChartChromeMessage.Localized({ index }),
        }),
      ),
  );
}

function progressCard(h: Html.H<Msg>, model: Model) {
  return h.div.class(cx(styles.chromeStack)).children(
    chromeLegend(h, {
      items: ChartChromeOptions.progressLegendItems,
      label: 'Uncontrolled legend',
      title: 'Uncontrolled legend',
      hovered: model.local,
      showPercentage: true,
      showProgress: true,
      onHover: (index) => ChartChromeOptions.ChartChromeMessage.Localized({ index }),
    }),
    chromeLegend(h, {
      items: ChartChromeOptions.progressLegendItems,
      label: 'Chart legend',
      title: 'Chart legend',
      hovered: model.hovered,
      showProgress: true,
      onHover: (index) => ChartChromeOptions.ChartChromeMessage.Hovered({ index }),
    }),
  );
}

const views = {
  'charts-cursor-tooltip': cursorCard,
  'charts-legend-hover': hoverCard,
  'charts-legend-progress': progressCard,
};

const Card = Html.component(ChartChromeOptions.chartChromeSpec).make({
  ...ChartChromeOptions.chartChromeBehavior,
  view: (h, model) => views[h.props.name](h, model),
});

/**
 * The chart chrome demos: a tooltip that follows the cursor over a grid, and the hover and progress
 * legends, whose rows dim the others.
 */
export function chartChromeCard<M>(h: Html.H<M>, options: ChartChromeCardOptions) {
  return Card(h, { key: options.name, props: { name: options.name } });
}
