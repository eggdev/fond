import * as BlockHorizonChartData from '@repo/design-system/ui/block-horizon-chart-data';
import type { HorizonSeries } from '@repo/design-system/ui/block-horizon-chart-data';
import type { BlockHorizonChartOptions } from '@repo/design-system/ui/block-horizon-chart-options';
import * as BlockHorizonChartState from '@repo/design-system/ui/block-horizon-chart-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { horizonPlotTrack } from '@repo/design-system/ui/web/internal/block-horizon-chart-mount';
import { blockHorizonChartWeb as web } from '@repo/design-system/ui/web/internal/block-horizon-chart.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockHorizonChartState.blockHorizonChartSpec).make({
  ...BlockHorizonChartState.blockHorizonChartState,
  view: (h, model) => {
    const { props } = h;
    const v = BlockHorizonChartState.blockHorizonChartView(props, model);
    const { labels, rows, count, cursor, day, date, summary, cursorSeries, crosshairX } = v;
    const titleId = h.id('horizon-chart-title');
    const summaryId = h.id('horizon-chart-summary');
    const SIDE = { above: web.swatchAbove, below: web.swatchBelow } as const;

    const legend = (label: string, up: boolean, side: 'above' | 'below') =>
      h.div
        .key(`legend-${label}`)
        .class(css(web.legendSide))
        .children(
          h.span
            .class(css(web.legendSideLabel))
            .children(icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }), label),
          ...globalThis.Array.from({ length: count }, (_, i) =>
            h.span
              .key(`swatch-${label}-${i}`)
              .class(css(web.swatchItem))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.swatch, SIDE[side]))
                  .style({ opacity: String(BlockHorizonChartData.bandOpacity(i, count)) }),
                BlockHorizonChartData.bandLabel(i, count, v.pct),
              ),
          ),
        );

    const strip = (s: HorizonSeries) =>
      h.svg
        .key(`strip-${s.id}`)
        .attrs({
          viewBox: `0 0 ${v.days - 1} ${BlockHorizonChartData.ROW_H}`,
          preserveAspectRatio: 'none',
          'aria-hidden': 'true',
          height: String(BlockHorizonChartData.ROW_H),
        })
        .class(css(web.stripSvg))
        .children(
          ...globalThis.Array.from({ length: count }, (_, i) =>
            h.path.key(`up-${i}`).attrs({
              d: BlockHorizonChartData.bandPath(s.gap, 1, i, count),
              fill: 'var(--data-1-fill)',
              'fill-opacity': String(BlockHorizonChartData.bandOpacity(i, count)),
            }),
          ),
          ...globalThis.Array.from({ length: count }, (_, i) =>
            h.path.key(`down-${i}`).attrs({
              d: BlockHorizonChartData.bandPath(s.gap, -1, i, count),
              fill: 'var(--data-6-fill)',
              'fill-opacity': String(BlockHorizonChartData.bandOpacity(i, count)),
            }),
          ),
        );

    const header = h.header.class(css(blockChrome.header, analytics.header)).children(
      h.div
        .class(css(blockChrome.headerLead, analytics.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(props.title),
          props.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(props.subtitle),
        ),
      props.status === 'ready' &&
        rows.length > 0 &&
        h.div.class(css(web.headerControls)).children(
          h.div
            .key('sort')
            .class(css(web.controlGroup))
            .children(
              h.span.class(css(web.controlLabel)).attr('aria-hidden', 'true').children(labels.sort),
              blockRangePicker(h, {
                key: 'horizon-sort',
                label: labels.sortBy,
                options: v.sorts,
                value: model.sort,
                onChange: (value) =>
                  BlockHorizonChartState.BlockHorizonChartMessage.PickedSort({ value }),
              }),
            ),
          h.div
            .key('bands')
            .class(css(web.controlGroup))
            .children(
              h.span
                .class(css(web.controlLabel))
                .attr('aria-hidden', 'true')
                .children(labels.bands),
              blockRangePicker(h, {
                key: 'horizon-bands',
                label: labels.bandsLabel,
                options: v.bandOptions,
                value: String(count),
                onChange: (value) =>
                  BlockHorizonChartState.BlockHorizonChartMessage.PickedBands({ value }),
              }),
            ),
        ),
    );
    if (props.status !== 'ready' || rows.length === 0) {
      return h.section
        .class(css(blockChrome.card), props.className)
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', props.status === 'loading' ? 'true' : undefined)
        .children(
          header,
          statusBody(h, {
            status: props.status,
            errorMessage: props.errorMessage,
            retry: props.canRetry
              ? BlockHorizonChartState.BlockHorizonChartMessage.Retried()
              : undefined,
            empty: props.empty,
            isEmpty: rows.length === 0,
            labels,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .class(css(blockChrome.card), props.className)
      .attr('aria-labelledby', titleId)
      .children(
        header,
        h.div.class(css(web.body)).children(
          h.div
            .key('legend')
            .attr('aria-hidden', 'true')
            .class(css(web.legend))
            .children(legend(labels.above, true, 'above'), legend(labels.below, false, 'below')),
          h.div
            .key('axis')
            .class(css(web.axisRow))
            .children(
              h.span.key('type').children(props.seriesLabel),
              h.div
                .key('dates')
                .attr('aria-hidden', 'true')
                .class(css(web.dateTrack))
                .children(
                  h.span
                    .key('d0')
                    .class(css(web.dateLeft))
                    .children(v.monthDay(v.dateAt(0))),
                  h.span
                    .key('d1')
                    .class(css(web.dateMid))
                    .style({ left: `${(Math.floor(v.days / 2) / Math.max(1, v.days - 1)) * 100}%` })
                    .children(v.monthDay(v.dateAt(Math.floor(v.days / 2)))),
                  h.span
                    .key('d2')
                    .class(css(web.dateRight))
                    .children(v.monthDay(v.dateAt(v.days - 1))),
                ),
              h.span
                .key('latest')
                .class(css(web.latestHead, blockChromeWeb.tabular))
                .children(cursor === null ? labels.latest : v.monthDay(date)),
            ),
          h.div
            .key('rows')
            .class(css(web.rowsGrid))
            .children(
              h.div
                .key('names')
                .class(css(web.namesCol))
                .children(
                  ...rows.map((s) =>
                    h.span
                      .key(`name-${s.id}`)
                      .attr('title', s.name)
                      .class(css(web.nameCell))
                      .children(s.name),
                  ),
                ),
              h.div
                .key('plot')
                .class(css(web.plot))
                .attr('role', 'application')
                .attr('tabindex', '0')
                .attr('aria-label', `${props.gridLabel}. ${labels.keysHelp}`)
                .attr('aria-describedby', summaryId)
                .on('focus', BlockHorizonChartState.BlockHorizonChartMessage.Focused())
                .on('blur', BlockHorizonChartState.BlockHorizonChartMessage.Blurred())
                .on(
                  'keydown',
                  ({ key, shift }) => {
                    const at = cursor ?? { day: v.days - 1, row: 0 };
                    const step = shift ? 7 : 1;
                    let msg:
                      | typeof BlockHorizonChartState.BlockHorizonChartMessage.Type
                      | undefined;
                    if (key === 'ArrowLeft') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Moved({
                        day: at.day - step,
                        row: at.row,
                      });
                    } else if (key === 'ArrowRight') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Moved({
                        day: at.day + step,
                        row: at.row,
                      });
                    } else if (key === 'ArrowUp') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Moved({
                        day: at.day,
                        row: at.row - 1,
                      });
                    } else if (key === 'ArrowDown') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Moved({
                        day: at.day,
                        row: at.row + 1,
                      });
                    } else if (key === 'Home') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Moved({
                        day: 0,
                        row: at.row,
                      });
                    } else if (key === 'End') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Moved({
                        day: v.days - 1,
                        row: at.row,
                      });
                    } else if (key === 'Escape') {
                      msg = BlockHorizonChartState.BlockHorizonChartMessage.Left();
                    }
                    return msg;
                  },
                  { preventDefault: true },
                )
                .onMount(horizonPlotTrack({ days: v.days, rows: rows.length }))
                .children(
                  h.div
                    .key('strips')
                    .class(css(web.stripsCol))
                    .children(...rows.map(strip)),
                  cursor === null
                    ? ''
                    : h.div
                        .key('crosshair')
                        .attr('aria-hidden', 'true')
                        .class(css(web.crosshair))
                        .style({ left: `${crosshairX}%` })
                        .children(
                          h.span.key('line').class(css(web.crosshairLine)),
                          h.span
                            .key('dot')
                            .class(css(web.crosshairDot))
                            .style({
                              top: `${cursor.row * BlockHorizonChartData.ROW_PITCH + BlockHorizonChartData.ROW_H / 2}px`,
                            }),
                        ),
                  cursor === null || cursorSeries === null
                    ? ''
                    : h.div
                        .key('tip')
                        .class(css(web.tip))
                        .style({
                          top: `${cursor.row * BlockHorizonChartData.ROW_PITCH + BlockHorizonChartData.ROW_H / 2}px`,
                          ...(crosshairX > 55
                            ? { right: `${100 - crosshairX}%`, marginRight: '14px' }
                            : { left: `${crosshairX}%`, marginLeft: '14px' }),
                        })
                        .children(
                          h.p.class(css(web.tipDate)).children(v.longDay(date)),
                          h.div
                            .class(css(web.tipRow))
                            .children(
                              h.span
                                .class(css(web.tipLabel))
                                .children(`${cursorSeries.name} ${props.unit}`),
                              h.span
                                .class(css(web.tipValue, blockChromeWeb.tabular))
                                .children(v.int(cursorSeries.values[day] ?? 0)),
                            ),
                          h.div
                            .class(css(web.tipRow))
                            .children(
                              h.span.class(css(web.tipLabel)).children(labels.againstAverage),
                              h.span
                                .class(css(web.tipValue, blockChromeWeb.tabular))
                                .children(v.gapWord(cursorSeries.gap[day] ?? 0)),
                            ),
                          h.p.class(css(web.tipFoot)).children(v.aboveText),
                        ),
                ),
              h.div
                .key('latest-col')
                .class(css(web.latestCol, blockChromeWeb.tabular))
                .children(
                  ...rows.map((s) => {
                    const g = s.gap[day] ?? 0;
                    return h.span
                      .key(`latest-${s.id}`)
                      .class(css(web.latestCell))
                      .children(
                        icon(h, { icon: g >= 0 ? ArrowUp : ArrowDown, size: 12 }),
                        v.signed(g),
                        h.span.class(css(blockChromeWeb.srOnly)).children(v.gapWord(g)),
                      );
                  }),
                ),
            ),
          h.p
            .key('summary')
            .attr('id', summaryId)
            .attr('role', 'status')
            .class(css(blockChromeWeb.srOnly))
            .children(summary),
        ),
      );
  },
});

/**
 * Horizon chart: daily series folded into bands above and below each one's
 * average, with sorting, band count, crosshair and keyboard scrub.
 */
export function blockHorizonChart<M>(h: Html.H<M>, options: BlockHorizonChartOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockHorizonChartState.blockHorizonChartProps(options),
    onEmit: BlockHorizonChartState.blockHorizonChartEmit(options),
  });
}
