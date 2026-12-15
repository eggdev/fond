import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMetricsDashboardData from '@repo/design-system/ui/block-metrics-dashboard-data';
import type { MetricWindow } from '@repo/design-system/ui/block-metrics-dashboard-data';
import { metricsDashboardLabels } from '@repo/design-system/ui/block-metrics-dashboard-options';
import type { BlockMetricsDashboardOptions } from '@repo/design-system/ui/block-metrics-dashboard-options';
import type { DashboardView } from '@repo/design-system/ui/block-metrics-dashboard-state';
import * as BlockMetricsDashboardState from '@repo/design-system/ui/block-metrics-dashboard-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockMetricsDashboardChart from '@repo/design-system/ui/web/internal/block-metrics-dashboard-chart';
import { blockMetricsDashboardWeb as web } from '@repo/design-system/ui/web/internal/block-metrics-dashboard.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Download } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockMetricsDashboardState.blockMetricsDashboardSpec).make({
  ...BlockMetricsDashboardState.blockMetricsDashboardState,
  view: (h, model) => {
    const p = h.props;
    const view = BlockMetricsDashboardState.blockMetricsDashboardView(p, model);
    const labels = view?.labels ?? BlockAnalytics.withLabels(metricsDashboardLabels, p.labels);
    const titleId = h.id('metrics-dashboard-title');
    const deltaBadge = (v: DashboardView, win: MetricWindow, goodDir: 'up' | 'down') => {
      const { neutral, up, text } = BlockMetricsDashboardState.deltaOf(win, labels, v.pct);
      if (neutral) {
        return h.span.class(css(web.deltaRow, web.deltaNeutral)).children(text);
      }
      const isGood = goodDir === (up ? 'up' : 'down');
      return h.span
        .class(css(web.deltaRow, blockChromeWeb.tabular, isGood ? web.deltaGood : web.deltaBad))
        .children(
          icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
          h.span.class(css(blockChromeWeb.srOnly)).children(up ? labels.up : labels.down),
          text,
        );
    };

    const splitList = (v: DashboardView, split: (typeof p.splits)[number]) =>
      h.section
        .key(split.id)
        .attr('aria-label', split.title)
        .children(
          h.h3.class(css(web.splitTitle)).children(split.title),
          h.ul.class(css(web.splitList)).children(
            split.items.map((item) =>
              h.li
                .key(item.name)
                .class(css(web.splitRow))
                .children(
                  h.span.class(css(web.splitName)).children(item.name),
                  h.span
                    .class(css(web.splitCount, blockChromeWeb.tabular))
                    .children(
                      h.span.class(css(blockChromeWeb.srOnly)).children(`${split.countLabel}: `),
                      v.int(item.value),
                    ),
                ),
            ),
          ),
        );

    const ready = (v: DashboardView) =>
      h.div.key('ready').children(
        h.div.class(css(web.midGrid)).children(
          h.div
            .attrs({ role: 'group', 'aria-label': labels.figure })
            .class(css(web.tilesCol))
            .children(
              v.tiles.map(({ m, win }, i) => {
                const on = m.id === v.metric.id;
                return h.button
                  .key(m.id)
                  .attrs({ type: 'button', 'aria-pressed': on ? 'true' : 'false' })
                  .class(
                    css(
                      web.tileBtn,
                      i === v.tiles.length - 1 && web.tileBtnLast,
                      on && web.tileBtnOn,
                      blockChromeWeb.interactive,
                      blockChromeWeb.buttonReset,
                    ),
                  )
                  .on(
                    'click',
                    BlockMetricsDashboardState.BlockMetricsDashboardMessage.PickedMetric({
                      id: m.id,
                    }),
                  )
                  .children(
                    on && h.span.key('mark').attr('aria-hidden', 'true').class(css(web.tileMark)),
                    h.span
                      .key('text')
                      .class(css(web.tileText))
                      .children(
                        h.span.class(css(web.tileLabel)).children(m.label),
                        h.span.class(css(web.tileValueRow)).children(
                          rollingNumber(h, {
                            key: `${m.id}-value`,
                            text: v.totalOf(m, win.total),
                          }),
                          m.unit !== '' && h.span.children(m.unit),
                        ),
                        deltaBadge(v, win, m.good),
                      ),
                    h.span
                      .key('spark')
                      .attr('aria-hidden', 'true')
                      .class(css(web.sparkWrap))
                      .children(
                        BlockMetricsDashboardChart.renderDashboardSparkline(h, win.current, on),
                      ),
                  );
              }),
            ),
          h.div.class(css(web.chartPane)).children(
            h.div.class(css(web.chartTop)).children(
              h.h3.class(css(web.chartTitle)).children(v.byDay),
              h.label.class(css(web.compareLabel)).children(
                v.compareText,
                switchControl(h, {
                  key: 'metrics-dashboard-compare',
                  checked: model.compare,
                  onCheckedChange: (on) =>
                    BlockMetricsDashboardState.BlockMetricsDashboardMessage.ToggledCompare({ on }),
                }),
              ),
            ),
            h.p.attr('aria-live', 'polite').class(css(web.peakLine)).children(v.peakText),
            BlockMetricsDashboardChart.renderDashboardTrendChart(h, v, model.compare),
          ),
        ),
        p.splits.length > 0 &&
          h.div.class(css(web.splitsGrid)).children(p.splits.map((split) => splitList(v, split))),
      );

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header.class(css(web.header, analytics.header)).children(
          h.div
            .class(css(blockChrome.headerLead, analytics.headerLead))
            .children(
              h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
              p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
            ),
          h.div.class(css(web.headerActions)).children(
            p.ranges.length > 1 &&
              blockRangePicker(h, {
                key: 'metrics-dashboard-range',
                label: labels.range,
                options: p.ranges,
                value: p.range ?? model.range,
                onChange: (r) =>
                  BlockMetricsDashboardState.BlockMetricsDashboardMessage.PickedRange({ range: r }),
              }),
            view !== null &&
              p.downloadName !== '' &&
              p.status === 'ready' &&
              h.a
                .attrs({
                  href: BlockMetricsDashboardData.csvHref(view.w),
                  download: `${p.downloadName}.csv`,
                })
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.h9,
                    blockChrome.outline,
                    blockChromeWeb.interactive,
                    blockChromeWeb.hoverFill,
                    web.downloadLink,
                  ),
                )
                .children(icon(h, { icon: Download, size: 14 }), labels.download),
          ),
        ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockMetricsDashboardState.BlockMetricsDashboardMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: view === null,
          labels,
          rows: 4,
          ready: () => (view === null ? h.div.key('none') : ready(view)),
        }),
      );
  },
});

/**
 * Metrics dashboard: pick a range and a figure, read its trend against the
 * period before, and see where it came from.
 */
export function blockMetricsDashboard<M>(h: Html.H<M>, options: BlockMetricsDashboardOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMetricsDashboardState.blockMetricsDashboardProps(options),
    onEmit: BlockMetricsDashboardState.blockMetricsDashboardEmit(options),
  });
}
