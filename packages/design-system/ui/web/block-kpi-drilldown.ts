import type { BlockKpiDrilldownOptions } from '@repo/design-system/ui/block-kpi-drilldown-options';
import * as BlockKpiDrilldownState from '@repo/design-system/ui/block-kpi-drilldown-state';
import type { Delta } from '@repo/design-system/ui/block-kpi-drilldown-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockKpiDrilldownWeb as web } from '@repo/design-system/ui/web/internal/block-kpi-drilldown.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Maximize2, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

/** A delta as a screen reader hears it: signed, or the no-before word. */
const signed = (d: Delta) => (d.comparable ? `${d.up ? '+' : '−'}${d.text}` : d.text);

/** The badge's tone: neutral with nothing before, else good or bad by the metric's way. */
function toneOf(d: Delta) {
  if (d.comparable) {
    return d.favorable ? web.deltaGood : web.deltaBad;
  }
  return web.deltaNeutral;
}

function deltaBadge(
  h: Html.H<typeof BlockKpiDrilldownState.BlockKpiDrilldownMessage.Type>,
  d: Delta,
) {
  return h.span
    .class(css(web.deltaBadge, blockChromeWeb.tabular, toneOf(d)))
    .children(d.comparable && icon(h, { icon: d.up ? ArrowUp : ArrowDown, size: 12 }), d.text);
}

type Row = {
  readonly id: string;
  readonly name: string;
  readonly now: string;
  readonly was: string;
  readonly delta: Delta;
  readonly share: string;
  readonly width: number | null;
  readonly total: boolean;
};

function tableRow(h: Html.H<typeof BlockKpiDrilldownState.BlockKpiDrilldownMessage.Type>, r: Row) {
  return h.tr
    .key(r.id)
    .class(css(web.trRow, r.total && web.trTotal))
    .children(
      h.th
        .attr('scope', 'row')
        .class(css(web.tdName, r.total && web.tdNameTotal))
        .children(r.name),
      h.td.class(css(web.tdNum, blockChromeWeb.tabular)).children(r.now),
      h.td.class(css(web.tdNumMuted, blockChromeWeb.tabular)).children(r.was),
      h.td.class(css(web.tdChange)).children(deltaBadge(h, r.delta)),
      h.td
        .class(css(web.tdShare))
        .children(
          h.div
            .class(css(web.shareFlex))
            .children(
              h.div
                .class(css(web.shareTrack))
                .children(
                  r.width !== null &&
                    h.div.class(css(web.shareBar)).style({ width: `${r.width}%` }),
                ),
              h.span.class(css(web.sharePct, blockChromeWeb.tabular)).children(r.share),
            ),
        ),
    );
}

const Control = Html.component(BlockKpiDrilldownState.blockKpiDrilldownSpec).make({
  ...BlockKpiDrilldownState.blockKpiDrilldownState,
  view: (h, model) => {
    const p = h.props;
    const { range, labels, tiles, detail, beforeText } =
      BlockKpiDrilldownState.blockKpiDrilldownView(p, model);
    const titleId = h.id('kpi-drilldown-title');

    const detailView = (d: NonNullable<typeof detail>) =>
      h.div
        .key('detail')
        .class(css(web.detailWrap))
        .on('keydown', ({ key }) =>
          key === 'Escape' ? BlockKpiDrilldownState.BlockKpiDrilldownMessage.Closed() : undefined,
        )
        .children(
          h.div.class(css(web.detailHead)).children(
            h.div.children(
              h.p.class(css(web.detailLabel)).children(d.metric.label),
              h.p
                .class(css(web.detailVal, blockChromeWeb.tabular))
                .children(rollingNumber(h, { key: 'kpi-detail-value', text: d.totalText })),
              h.p
                .class(css(web.detailDelta))
                .children(
                  deltaBadge(h, d.delta),
                  `${labels.vs} ${beforeText(d.totalBefore)} ${labels.before}`,
                ),
            ),
            button(h, {
              variant: 'outline',
              onPress: BlockKpiDrilldownState.BlockKpiDrilldownMessage.Closed(),
              className: css(web.closeBtn),
            })
              .attr('autofocus', '')
              .children(icon(h, { icon: X, size: 14 }), labels.close),
          ),
          h.p.class(css(web.peakText)).attr('aria-live', 'polite').children(d.peakText),
          h.div.class(css(web.chartBox)).children(
            ...[0, 1, 2, 3].map((idx) =>
              h.div
                .key(`grid-${idx}`)
                .class(css(web.gridLine))
                .style({ top: `${(idx / 3) * 100}%` }),
            ),
            h.svg
              .attrs({
                viewBox: '0 0 100 100',
                preserveAspectRatio: 'none',
                role: 'img',
                'aria-label': `${d.metric.label}${p.subtitle === '' ? '' : `, ${p.subtitle}`}: ${d.totalText}, ${signed(d.delta)}`,
                class: css(web.chartSvg),
              })
              .children(
                d.beforePath !== '' &&
                  h.path.key('before').attrs({
                    d: d.beforePath,
                    class: css(web.mutedLine),
                    'stroke-width': '1.25',
                    'stroke-dasharray': '3 3',
                    'vector-effect': 'non-scaling-stroke',
                  }),
                h.path
                  .key('area')
                  .attrs({ d: d.areaPath, class: css(web.area), 'fill-opacity': '0.12' }),
                h.path.key('current').attrs({
                  d: d.currentPath,
                  class: css(web.currentLine),
                  'stroke-width': '2',
                  'stroke-linejoin': 'round',
                  'vector-effect': 'non-scaling-stroke',
                }),
              ),
          ),
          h.div
            .class(css(web.tableSection))
            .children(
              h.h3.class(css(web.tableTitle)).children(p.breakdownTitle),
              h.table
                .class(css(web.table))
                .children(
                  h.thead.children(
                    h.tr.children(
                      h.th.class(css(web.thHead)).attr('scope', 'col').children(p.breakdownLabel),
                      h.th
                        .class(css(web.thHead, web.thHeadRight))
                        .attr('scope', 'col')
                        .children(labels.thisPeriod),
                      h.th
                        .class(css(web.thHead, web.thHeadRight))
                        .attr('scope', 'col')
                        .children(labels.periodBefore),
                      h.th
                        .class(css(web.thHead, web.thHeadChange))
                        .attr('scope', 'col')
                        .children(labels.change),
                      h.th
                        .class(css(web.thHead, web.thHeadShare))
                        .attr('scope', 'col')
                        .children(labels.share),
                    ),
                  ),
                  h.tbody.children(d.rows.map((r) => tableRow(h, r))),
                ),
            ),
        );

    const tilesView = () =>
      h.div
        .key('tiles')
        .class(css(web.tilesGrid))
        .children(
          tiles.map((t, i) =>
            h.button
              .key(t.metric.id)
              .attr('type', 'button')
              .class(
                css(
                  web.tileBtn,
                  blockChromeWeb.buttonReset,
                  blockChromeWeb.interactive,
                  blockChromeWeb.hoverFill,
                  i % 2 === 0 && i + 1 < tiles.length && web.tileBorderR,
                  Math.floor(i / 2) < Math.floor((tiles.length - 1) / 2) && web.tileBorderB,
                  i === tiles.length - 1 && i % 2 === 0 && web.tileWide,
                ),
              )
              .on(
                'click',
                BlockKpiDrilldownState.BlockKpiDrilldownMessage.Opened({ id: t.metric.id }),
              )
              .children(
                h.span
                  .key('top')
                  .class(css(web.tileTop))
                  .children(t.metric.label, icon(h, { icon: Maximize2, size: 14 })),
                h.span
                  .key('value')
                  .class(css(web.tileVal, blockChromeWeb.tabular))
                  .children(rollingNumber(h, { key: `${t.metric.id}-value`, text: t.totalText })),
                h.span
                  .key('delta')
                  .class(css(web.tileDelta))
                  .children(deltaBadge(h, t.delta), labels.vsBefore),
                h.span
                  .key('spark')
                  .class(css(web.sparkWrap))
                  .attr('aria-hidden', 'true')
                  .children(
                    h.svg
                      .attrs({
                        viewBox: '0 0 100 100',
                        preserveAspectRatio: 'none',
                        class: css(web.sparkSvg),
                      })
                      .children(
                        h.path.attrs({
                          d: t.sparkPath,
                          class: css(web.mutedLine),
                          'stroke-width': '1.25',
                          'vector-effect': 'non-scaling-stroke',
                        }),
                      ),
                  ),
                h.span.key('hint').class(css(blockChromeWeb.srOnly)).children(labels.openDetail),
              ),
          ),
        );

    return h.section
      .class(css(blockChrome.card), p.className)
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .children(
        h.header.class(css(blockChrome.header, analytics.header)).children(
          h.div
            .class(css(blockChrome.headerLead, analytics.headerLead))
            .children(
              h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
              p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
            ),
          h.div.class(css(web.headerControls)).children(
            h.label.class(css(web.switchLabel)).children(
              labels.showBefore,
              switchControl(h, {
                key: 'kpi-drilldown-before',
                checked: model.before,
                onCheckedChange: (on) =>
                  BlockKpiDrilldownState.BlockKpiDrilldownMessage.ToggledBefore({ on }),
              }),
            ),
            p.ranges.length > 1 &&
              blockRangePicker(h, {
                key: 'kpi-drilldown-range',
                label: labels.range,
                options: p.ranges,
                value: range,
                onChange: (value) =>
                  BlockKpiDrilldownState.BlockKpiDrilldownMessage.PickedRange({ range: value }),
              }),
          ),
        ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry ? BlockKpiDrilldownState.BlockKpiDrilldownMessage.Retried() : undefined,
          empty: p.empty,
          isEmpty: tiles.length === 0,
          labels,
          rows: 4,
          ready: () => (detail === null ? tilesView() : detailView(detail)),
        }),
      );
  },
});

/**
 * Clinic activity at a glance: a tile per metric with its total, its change
 * against the period before and a sparkline. A tile opens its chart against
 * the period before and a table of its parts; Escape or Close goes back.
 */
export function blockKpiDrilldown<M>(h: Html.H<M>, options: BlockKpiDrilldownOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockKpiDrilldownState.blockKpiDrilldownProps(options),
    onEmit: BlockKpiDrilldownState.blockKpiDrilldownEmit(options),
  });
}
