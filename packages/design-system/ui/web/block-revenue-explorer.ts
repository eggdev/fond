import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockRevenueExplorerData from '@repo/design-system/ui/block-revenue-explorer-data';
import type { BlockRevenueExplorerOptions } from '@repo/design-system/ui/block-revenue-explorer-options';
import * as BlockRevenueExplorerState from '@repo/design-system/ui/block-revenue-explorer-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockRevenueExplorerParts from '@repo/design-system/ui/web/internal/block-revenue-explorer-parts';
import { blockRevenueExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-revenue-explorer.stylex';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const PLOT_W = 640;
const PLOT_H = 240;

/** The data role of each flow: new accounts, upgrades and lost revenue. */
const SERIES_FILL = {
  new: 'var(--data-1-fill)',
  upgrades: 'var(--data-2-fill)',
  lost: 'var(--data-6-fill)',
} as const;
const BLUE = SERIES_FILL.new;
const GREEN = SERIES_FILL.upgrades;
const CORAL = SERIES_FILL.lost;

const subtitleOf = (
  h: Html.H<typeof BlockRevenueExplorerState.BlockRevenueExplorerMessage.Type>,
  text: string,
) => (text === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(text));

const Control = Html.component(BlockRevenueExplorerState.blockRevenueExplorerSpec).make({
  ...BlockRevenueExplorerState.blockRevenueExplorerState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockRevenueExplorerState.blockRevenueExplorerView(p, model);
    const { labels: words, start, end, count, stats, shown, activeRange, top, bottom, rows } = v;
    const { ticks, fmtMoney, fmtSignedMoney, fmtPct, tickLabel } = v;
    const titleId = h.id('revenue-explorer-title');
    const pct = (i: number) => `${(i / Math.max(1, count - 1)) * 100}%`;
    const geom = BlockRevenueExplorerData.buildExplorerGeometry(
      rows,
      shown('new'),
      shown('upgrades'),
      bottom,
      top,
      PLOT_W,
      PLOT_H,
    );
    const { stripLine, stripFill } = v.strip;
    const lastIdx = rows.length - 1;
    const midIdx = Math.floor(lastIdx / 2);
    const activeRow = model.hoverIndex >= 0 ? rows[model.hoverIndex] : undefined;
    const badge = (value: number, good: 'up' | 'down') =>
      BlockRevenueExplorerParts.deltaBadge(h, value, good, fmtPct(value));

    const { ready } = v;
    const header = h.div
      .class(css(blockChrome.header))
      .children(
        h.div
          .class(css(blockChrome.headerLead))
          .children(
            h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
            subtitleOf(h, v.windowText),
          ),
        ready && BlockRevenueExplorerParts.rangePicker(h, words.range, v.rangeOptions, activeRange),
      );
    if (!ready) {
      return h.section
        .class(css(blockChrome.card), p.className)
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockRevenueExplorerState.BlockRevenueExplorerMessage.Retried()
              : undefined,
            empty: v.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .class(css(blockChrome.card), p.className)
      .attr('aria-labelledby', titleId)
      .children(
        header,
        h.div
          .class(css(web.statsGrid))
          .children(
            BlockRevenueExplorerParts.statCell(
              h,
              'latest',
              words.latest,
              fmtMoney(stats.end),
              badge(BlockRevenueExplorerData.pctChange(stats.end, stats.start), 'up'),
              v.since,
            ),
            BlockRevenueExplorerParts.statCell(
              h,
              'added',
              words.addedPerMonth,
              fmtSignedMoney(stats.perMonth),
              stats.prior === null
                ? h.span.key('none').children(words.noEarlier)
                : badge(
                    BlockRevenueExplorerData.pctChange(stats.perMonth, stats.prior.perMonth),
                    'up',
                  ),
              stats.prior === null ? '' : words.periodBefore,
            ),
            BlockRevenueExplorerParts.statCell(
              h,
              'lost',
              words.lostPerMonth,
              fmtPct(stats.churn),
              stats.prior === null
                ? h.span.key('none').children(words.noEarlier)
                : badge(BlockRevenueExplorerData.pctChange(stats.churn, stats.prior.churn), 'down'),
              stats.prior === null ? '' : words.periodBefore,
              true,
            ),
          ),
        h.div.class(css(web.body)).children(
          h.div.class(css(web.controlsRow)).children(
            h.div
              .attr('role', 'group')
              .attr('aria-label', words.series)
              .class(css(web.seriesGroup))
              .children(
                BlockRevenueExplorerData.SERIES_IDS.map((id) =>
                  h.button
                    .key(id)
                    .attr('type', 'button')
                    .attr('aria-pressed', shown(id) ? 'true' : 'false')
                    .class(css(web.seriesPill, !shown(id) && web.seriesPillHidden))
                    .on(
                      'click',
                      BlockRevenueExplorerState.BlockRevenueExplorerMessage.ToggledSeries({ id }),
                    )
                    .children(
                      h.span
                        .key('dot')
                        .attr('aria-hidden', 'true')
                        .class(css(web.seriesDot))
                        .style({
                          backgroundColor: shown(id) ? SERIES_FILL[id] : 'transparent',
                          borderColor: SERIES_FILL[id],
                        }),
                      v.seriesLabel[id],
                    ),
                ),
              ),
            h.label.class(css(web.earlierLabel)).children(
              words.earlier,
              switchControl(h, {
                key: 'revenue-explorer-earlier',
                checked: model.earlier,
                onCheckedChange: (on) =>
                  BlockRevenueExplorerState.BlockRevenueExplorerMessage.ToggledEarlier({ on }),
                attrs: { 'aria-label': words.earlier },
              }),
            ),
          ),
          h.p.class(css(web.summaryLine)).attr('aria-live', 'polite').children(v.trend),
          h.p.class(css(blockChromeWeb.srOnly)).children(v.summary),
          h.div.class(css(web.chartArea)).children(
            h.div
              .class(css(web.plotWrap))
              .on(
                'pointerleave',
                BlockRevenueExplorerState.BlockRevenueExplorerMessage.Hovered({ index: -1 }),
              )
              .children(
                ticks.map((t) =>
                  h.span
                    .key(`yl-${t}`)
                    .class(css(web.yLabel, blockChromeWeb.tabular))
                    .style({ top: `${(geom.yAt(t) / PLOT_H) * 100}%` })
                    .children(tickLabel(t)),
                ),
                h.svg
                  .attrs({
                    viewBox: `0 0 ${PLOT_W} ${PLOT_H}`,
                    preserveAspectRatio: 'none',
                    'aria-label': v.chartLabel,
                    class: css(web.plotSvg),
                  })
                  .children(
                    ticks.map((t) =>
                      h.line.key(`g-${t}`).attrs({
                        x1: '0',
                        x2: String(PLOT_W),
                        y1: String(geom.yAt(t)),
                        y2: String(geom.yAt(t)),
                        stroke: 'var(--line)',
                        'stroke-opacity': '0.7',
                        'stroke-width': '1',
                      }),
                    ),
                    shown('new') &&
                      h.path
                        .key('new-fill')
                        .attrs({ d: geom.newFill, fill: BLUE, 'fill-opacity': '0.58' }),
                    shown('new') &&
                      h.path.key('new-edge').attrs({
                        d: geom.newEdge,
                        fill: 'none',
                        stroke: BLUE,
                        'stroke-width': '1',
                      }),
                    shown('upgrades') &&
                      h.path
                        .key('up-fill')
                        .attrs({ d: geom.upgradesFill, fill: GREEN, 'fill-opacity': '0.5' }),
                    shown('upgrades') &&
                      h.path.key('up-edge').attrs({
                        d: geom.upgradesEdge,
                        fill: 'none',
                        stroke: GREEN,
                        'stroke-width': '1',
                      }),
                    shown('lost') &&
                      h.path
                        .key('lost-fill')
                        .attrs({ d: geom.lostFill, fill: CORAL, 'fill-opacity': '0.55' }),
                    shown('lost') &&
                      h.path.key('lost-edge').attrs({
                        d: geom.lostEdge,
                        fill: 'none',
                        stroke: CORAL,
                        'stroke-width': '1',
                      }),
                    model.earlier &&
                      geom.prevLine !== null &&
                      h.path.key('prev-net').attrs({
                        d: geom.prevLine,
                        fill: 'none',
                        stroke: 'var(--fg-muted)',
                        'stroke-width': '1.25',
                        'stroke-dasharray': '3 3',
                      }),
                    model.earlier &&
                      h.path.key('now-net').attrs({
                        d: geom.netLine,
                        fill: 'none',
                        stroke: 'var(--fg)',
                        'stroke-width': '1.75',
                      }),
                    rows.map((_, i) =>
                      h.rect
                        .key(`hit-${i}`)
                        .attrs({
                          x: String((i / rows.length) * PLOT_W),
                          y: '0',
                          width: String(PLOT_W / rows.length),
                          height: String(PLOT_H),
                          fill: 'transparent',
                        })
                        .on(
                          'pointerenter',
                          BlockRevenueExplorerState.BlockRevenueExplorerMessage.Hovered({
                            index: i,
                          }),
                        ),
                    ),
                  ),
                activeRow !== undefined &&
                  h.div
                    .class(css(web.tooltipBox))
                    .children(
                      h.div.children(v.monthOfDate(activeRow.date)),
                      h.div.children(
                        BlockAnalytics.fill(words.net, { amount: fmtSignedMoney(activeRow.net) }),
                      ),
                    ),
              ),
            h.div
              .class(css(web.xLabels))
              .children(
                [rows[0], rows[midIdx], rows[lastIdx]].map((row, idx) =>
                  row === undefined
                    ? null
                    : h.span.key(`xl-${idx}`).children(v.monthOfDate(row.date)),
                ),
              ),
          ),
          h.div
            .key('strip')
            .class(css(web.stripWrap))
            .children(
              h.div
                .class(css(web.stripTrack))
                .onMount(BlockRevenueExplorerParts.BrushDrag({ start, end, count }))
                .children(
                  h.svg
                    .attrs({
                      viewBox: '0 0 100 100',
                      preserveAspectRatio: 'none',
                      'aria-hidden': 'true',
                      class: css(web.stripSvg),
                    })
                    .children(
                      h.path
                        .key('fill')
                        .attrs({ d: stripFill, fill: BLUE, 'fill-opacity': '0.14' }),
                      h.path.key('line').attrs({
                        d: stripLine,
                        fill: 'none',
                        stroke: BLUE,
                        'stroke-width': '1.25',
                        'vector-effect': 'non-scaling-stroke',
                      }),
                    ),
                  h.div
                    .key('window')
                    .attrs({
                      'data-part': 'body',
                      role: 'slider',
                      tabindex: '0',
                      'aria-label': words.monthsShown,
                      'aria-valuemin': '0',
                      'aria-valuemax': String(count - 1),
                      'aria-valuenow': String(start),
                      'aria-valuetext': `${v.monthLabel(start)} – ${v.monthLabel(end)}`,
                    })
                    .class(css(web.stripWindow))
                    .style({ left: pct(start), width: pct(end - start) })
                    .on(
                      'keydown',
                      ({ key, shift }: { readonly key: string; readonly shift: boolean }) =>
                        BlockRevenueExplorerParts.brushKeydown('body', key, shift),
                      { preventDefault: true },
                    ),
                  BlockRevenueExplorerParts.brushHandle(
                    h,
                    'start',
                    start,
                    { count, name: words.startOfRange, month: v.monthLabel(start) },
                    (k, s) => BlockRevenueExplorerParts.brushKeydown('start', k, s),
                  ),
                  BlockRevenueExplorerParts.brushHandle(
                    h,
                    'end',
                    end,
                    { count, name: words.endOfRange, month: v.monthLabel(end) },
                    (k, s) => BlockRevenueExplorerParts.brushKeydown('end', k, s),
                  ),
                ),
              h.div
                .class(css(web.stripLabels))
                .attr('aria-hidden', 'true')
                .children(
                  h.span.key('a').children(v.monthLabel(0)),
                  h.span.key('b').children(v.monthLabel(count - 1)),
                ),
            ),
        ),
      );
  },
});

/**
 * Recurring revenue month by month as new, upgrade and lost flows, with
 * figures for the months picked and a brush over the whole history.
 */
export function blockRevenueExplorer<M>(h: Html.H<M>, options: BlockRevenueExplorerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockRevenueExplorerState.blockRevenueExplorerProps(options),
    onEmit: BlockRevenueExplorerState.blockRevenueExplorerEmit(options),
  });
}
