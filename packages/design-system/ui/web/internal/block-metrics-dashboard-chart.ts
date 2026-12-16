import * as BlockMetricsDashboardData from '@repo/design-system/ui/block-metrics-dashboard-data';
import * as BlockMetricsDashboardState from '@repo/design-system/ui/block-metrics-dashboard-state';
import type { DashboardView } from '@repo/design-system/ui/block-metrics-dashboard-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMetricsDashboardWeb as web } from '@repo/design-system/ui/web/internal/block-metrics-dashboard.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Stream } from 'effect';
import type { Cause } from 'effect';
import { Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const CHART_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

type H = Html.H<typeof BlockMetricsDashboardState.BlockMetricsDashboardMessage.Type>;

const chartPointerTrack = Mount.makeStream('MetricsDashboardChartTrack', {}, (node: unknown) =>
  Stream.callback<typeof BlockMetricsDashboardState.BlockMetricsDashboardMessage.Type>(
    (
      queue: Queue.Queue<
        typeof BlockMetricsDashboardState.BlockMetricsDashboardMessage.Type,
        Cause.Done
      >,
    ) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const onMove = (e: PointerEvent) => {
          const rect = node.getBoundingClientRect();
          const count = Number(node.dataset['count'] ?? '30');
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
          Queue.offerUnsafe(
            queue,
            BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartHovered({
              index: Math.round(ratio * Math.max(1, count - 1)),
            }),
          );
        };
        node.addEventListener('pointermove', onMove);
        node.addEventListener('pointerleave', () => {
          Queue.offerUnsafe(
            queue,
            BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartHovered({ index: -1 }),
          );
        });
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener('pointermove', onMove);
          }),
        );
      }),
  ),
);

export function renderDashboardSparkline<M>(
  h: Html.H<M>,
  series: ReadonlyArray<number>,
  active: boolean,
) {
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const { stroke } = BlockMetricsDashboardData.linePath(series, lo, hi, 80, 32);
  return h.svg
    .attrs({ viewBox: '0 0 80 32', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
    .style({ width: '80px', height: '32px', display: 'block', overflow: 'visible' })
    .children(
      h.path.attrs({
        d: stroke,
        fill: 'none',
        stroke: active ? 'var(--data-1-ink)' : 'var(--fg-muted)',
        'stroke-width': '1.5',
      }),
    );
}

export function renderDashboardTrendChart(h: H, v: DashboardView, compare: boolean) {
  const { w, domainLow, domainHigh, ticks, money, chartAt, activeCurrent, activeText } = v;
  const cur = BlockMetricsDashboardData.linePath(w.current, domainLow, domainHigh, 100, 100);
  const bef = compare
    ? BlockMetricsDashboardData.linePath(w.before, domainLow, domainHigh, 100, 100)
    : undefined;
  const firstDate = w.dates[0];
  const midDate = w.dates[Math.floor((w.dates.length - 1) / 2)];
  const lastDate = w.dates.at(-1);

  return h.div.children(
    h.div.class(css(web.chartRow)).children(
      h.div
        .attr('aria-hidden', 'true')
        .class(css(web.yAxis, blockChromeWeb.tabular))
        .children(ticks.map((t, i) => h.span.key(`tick-${i}`).children(money(t)))),
      h.div.class(css(web.plotWrap)).children(
        h.div
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label': v.chartLabel,
            'data-count': String(w.current.length),
          })
          .class(css(web.plotBox))
          .onMount(chartPointerTrack({}))
          .on('focus', BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartFocused())
          .on('blur', BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartBlurred())
          .on(
            'keydown',
            ({ key }) => {
              let msg:
                | typeof BlockMetricsDashboardState.BlockMetricsDashboardMessage.Type
                | undefined;
              if (CHART_KEYS.has(key)) {
                msg = BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartKey({ key });
              }
              return msg;
            },
            { preventDefault: true },
          )
          .children(
            h.svg
              .attrs({ viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
              .class(css(web.plotSvg))
              .children(
                ...[0, 33.33, 66.67, 100].map((y, i) =>
                  h.line.key(`grid-${i}`).attrs({
                    x1: '0',
                    y1: String(y),
                    x2: '100',
                    y2: String(y),
                    stroke: 'var(--line)',
                    'stroke-width': '1',
                    'vector-effect': 'non-scaling-stroke',
                  }),
                ),
                bef !== undefined &&
                  h.path.attrs({
                    d: bef.stroke,
                    fill: 'none',
                    stroke: 'var(--fg-muted)',
                    'stroke-width': '1.5',
                    'stroke-dasharray': '4 4',
                    'vector-effect': 'non-scaling-stroke',
                  }),
                h.path.attrs({
                  d: cur.fill,
                  fill: 'var(--data-1-fill)',
                  'fill-opacity': '0.16',
                  stroke: 'none',
                }),
                h.path.attrs({
                  d: cur.stroke,
                  fill: 'none',
                  stroke: 'var(--data-1-ink)',
                  'stroke-width': '2',
                  'vector-effect': 'non-scaling-stroke',
                }),
                chartAt >= 0 &&
                  activeCurrent !== undefined &&
                  h.line.attrs({
                    x1: cur.xOf(chartAt).toFixed(2),
                    y1: '0',
                    x2: cur.xOf(chartAt).toFixed(2),
                    y2: '100',
                    stroke: 'var(--line)',
                    'stroke-width': '1',
                    'vector-effect': 'non-scaling-stroke',
                  }),
              ),
          ),
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.xAxis))
          .children(
            h.span.children(firstDate ? v.monthDay(firstDate) : ''),
            h.span.children(midDate ? v.monthDay(midDate) : ''),
            h.span.children(lastDate ? v.monthDay(lastDate) : ''),
          ),
      ),
    ),
    h.p.attr('role', 'status').class(css(web.hoverNote)).children(activeText),
  );
}
