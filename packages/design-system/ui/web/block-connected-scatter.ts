import * as BlockConnectedScatterData from '@repo/design-system/ui/block-connected-scatter-data';
import type { BlockConnectedScatterOptions } from '@repo/design-system/ui/block-connected-scatter-options';
import * as BlockConnectedScatterState from '@repo/design-system/ui/block-connected-scatter-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockConnectedScatterWeb as web } from '@repo/design-system/ui/web/internal/block-connected-scatter.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Pause, Play } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockConnectedScatterState.blockConnectedScatterSpec).make({
  ...BlockConnectedScatterState.blockConnectedScatterState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockConnectedScatterState.blockConnectedScatterView(p, model);
    const { labels: words, id, rows, index, row, ok, points, monthLabel, description } = v;
    const { px, py, fmtMoney, fmtInt, fmtDec } = v;
    const titleId = h.id('connected-scatter-title');

    const pathD = (n: number) =>
      points
        .slice(0, n + 1)
        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(3)} ${pt.y.toFixed(3)}`)
        .join(' ');

    const labelPill = (text: string, at: { readonly x: number; readonly y: number }, key: string) =>
      h.span
        .key(key)
        .attr('aria-hidden', 'true')
        .class(css(web.labelPill))
        .style({ left: `${at.x}%`, top: `calc(${at.y}% + 10px)` })
        .children(text);

    const stat = (label: string, value: string, key: string) =>
      h.div
        .key(key)
        .children(
          h.dt.class(css(web.statTerm)).children(label),
          h.dd
            .class(css(web.statValue))
            .children(rollingNumber(h, { key: `${key}-value`, text: value })),
        );

    const startPoint = points[0] ?? { x: 0, y: 0 };
    const lastPoint = points[v.last] ?? startPoint;
    const currentPoint = points[index] ?? startPoint;

    const header = h.div.class(css(blockChrome.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      p.channels.length > 1 &&
        blockRangePicker(h, {
          key: 'connected-scatter-channel',
          label: words.channel,
          options: v.channelOptions,
          value: id,
          onChange: (value) =>
            BlockConnectedScatterState.BlockConnectedScatterMessage.PickedChannel({ value }),
        }),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockConnectedScatterState.BlockConnectedScatterMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        header,
        h.div
          .key('body')
          .class(css(web.body))
          .children(
            h.div
              .key('chart')
              .class(css(web.chartCol))
              .children(
                h.p.class(css(web.axisLabel)).children(words.months),
                h.div
                  .class(css(web.plotRow))
                  .attrs({
                    role: 'img',
                    'aria-label': v.chartLabel,
                  })
                  .children(
                    h.div
                      .key('y')
                      .attr('aria-hidden', 'true')
                      .class(css(web.yAxis))
                      .children(
                        ...v.yTicks.map((t) =>
                          h.span
                            .key(`y-${t}`)
                            .class(css(web.yTick))
                            .style({ top: `${py(t)}%` })
                            .children(fmtDec(t)),
                        ),
                      ),
                    h.div
                      .key('plot')
                      .class(css(web.plot))
                      .children(
                        ...v.yTicks.slice(0, -1).map((t) =>
                          h.div
                            .key(`grid-${t}`)
                            .attr('aria-hidden', 'true')
                            .class(css(web.gridLine))
                            .style({ top: `${py(t)}%` }),
                        ),
                        h.div
                          .key('zone')
                          .attr('aria-hidden', 'true')
                          .class(css(web.zone, web.zoneFill))
                          .style({ width: `${v.zone.width}%`, height: `${v.zone.height}%` })
                          .children(
                            h.span.class(css(web.zoneLabel, web.good)).children(words.targetZone),
                          ),
                        h.svg
                          .key('lines')
                          .attrs({
                            viewBox: '0 0 100 100',
                            preserveAspectRatio: 'none',
                            'aria-hidden': 'true',
                            class: css(web.svgLines),
                          })
                          .children(
                            h.path.key('ghost').attrs({
                              d: pathD(v.last),
                              fill: 'none',
                              stroke: 'var(--fg-muted)',
                              'stroke-opacity': '0.45',
                              'stroke-width': '1',
                              'stroke-dasharray': '4 4',
                              'vector-effect': 'non-scaling-stroke',
                            }),
                            h.path.key('trail').attrs({
                              d: pathD(index),
                              fill: 'none',
                              stroke: 'var(--data-1-fill)',
                              'stroke-width': '1.5',
                              'stroke-linejoin': 'round',
                              'vector-effect': 'non-scaling-stroke',
                            }),
                          ),
                        ...points.map((pt, i) =>
                          h.span
                            .key(`dot-${i}`)
                            .attr('aria-hidden', 'true')
                            .class(css(web.dot, i > index && web.dotFuture))
                            .style({
                              left: `${pt.x}%`,
                              top: `${pt.y}%`,
                              backgroundColor: i > index ? 'var(--fg-muted)' : 'var(--data-1-fill)',
                              opacity: i > index ? '0.65' : '1',
                              display: i === index ? 'none' : 'block',
                            }),
                        ),
                        h.span
                          .key('current')
                          .attr('aria-hidden', 'true')
                          .class(css(web.dotCurrent))
                          .style({
                            left: `${currentPoint.x}%`,
                            top: `${currentPoint.y}%`,
                            backgroundColor: 'var(--data-1-fill)',
                          }),
                        labelPill(words.start, startPoint, 'start'),
                        labelPill(words.latest, lastPoint, 'latest'),
                      ),
                  ),
                h.div
                  .key('x')
                  .attr('aria-hidden', 'true')
                  .class(css(web.xAxis))
                  .children(
                    ...v.xAxis.ticks.map((t, i) =>
                      h.span
                        .key(`x-${t}`)
                        .class(
                          css(
                            web.xTick,
                            i === v.xAxis.ticks.length - 1
                              ? web.xTickEnd
                              : i > 0 && web.xTickCenter,
                          ),
                        )
                        .style({ left: `${px(t)}%` })
                        .children(fmtMoney(t)),
                    ),
                  ),
                h.p.class(css(web.xCaption)).children(words.cost),
                h.div
                  .key('scrub')
                  .class(css(web.scrubRow))
                  .children(
                    button(h, {
                      variant: 'outline',
                      size: 'sm',
                      className: css(web.playBtn),
                      onPress: BlockConnectedScatterState.BlockConnectedScatterMessage.TogglePlay(),
                    })
                      .attr('aria-pressed', model.playing ? 'true' : 'false')
                      .children(
                        icon(h, { icon: model.playing ? Pause : Play, size: 16 }),
                        model.playing ? words.pause : words.play,
                      ),
                    h.div
                      .key('scrubber')
                      .class(css(web.scrubber))
                      .children(
                        h.div
                          .class(css(web.scrubHead))
                          .children(
                            h.span.class(css(web.scrubLabel)).children(words.period),
                            h.span
                              .class(css(web.scrubMonth))
                              .attr('aria-hidden', 'true')
                              .children(monthLabel),
                          ),
                        slider(h, {
                          key: 'connected-scatter-month',
                          value: [index],
                          min: 0,
                          max: v.last,
                          step: 1,
                          onValueChange: ([next]) =>
                            next === undefined
                              ? undefined
                              : BlockConnectedScatterState.BlockConnectedScatterMessage.Scrubbed({
                                  index: next,
                                }),
                          attrs: { 'aria-label': words.period, 'aria-valuetext': monthLabel },
                        }),
                      ),
                  ),
              ),
            h.div
              .key('figures')
              .class(css(web.figuresCol))
              .children(
                h.p.class(css(web.monthHeading)).children(monthLabel),
                h.p
                  .key('status')
                  .class(css(web.statusRow, ok ? web.good : web.bad))
                  .attr('aria-live', 'polite')
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(css(web.statusDot, ok ? web.goodDot : web.badDot)),
                    ok ? words.inTarget : words.outOfTarget,
                  ),
                h.dl
                  .class(css(web.statList))
                  .children(
                    stat(words.spend, fmtMoney(row.spend), 'spend'),
                    stat(words.won, fmtInt(row.won), 'won'),
                    stat(words.cost, fmtMoney(BlockConnectedScatterData.scatterCost(row)), 'cost'),
                    stat(words.months, fmtDec(row.months), 'months'),
                  ),
              ),
          ),
        h.p.class(css(blockChromeWeb.srOnly)).children(description),
        h.table
          .key('table')
          .class(css(blockChromeWeb.srOnly))
          .children(
            h.caption.children(v.caption),
            h.thead.children(
              h.tr.children(
                ...[
                  words.period,
                  words.spend,
                  words.won,
                  words.cost,
                  words.months,
                  words.target,
                ].map((col) => h.th.key(col).attr('scope', 'col').children(col)),
              ),
            ),
            h.tbody.children(
              ...rows.map((r, i) =>
                h.tr
                  .key(`row-${i}`)
                  .children(
                    h.th.attr('scope', 'row').children(v.periodLabel(r.period)),
                    h.td.children(fmtMoney(r.spend)),
                    h.td.children(fmtInt(r.won)),
                    h.td.children(fmtMoney(BlockConnectedScatterData.scatterCost(r))),
                    h.td.children(fmtDec(r.months)),
                    h.td.children(v.inTarget(r) ? words.inTarget : words.outOfTarget),
                  ),
              ),
            ),
          ),
      );
  },
});

/**
 * Each channel's cost to win a customer against the months to earn it back,
 * period by period, as a connected scatter with a target zone. Play steps
 * through the periods; the scrubber picks one.
 */
export function blockConnectedScatter<M>(h: Html.H<M>, options: BlockConnectedScatterOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockConnectedScatterState.blockConnectedScatterProps(options),
    onEmit: BlockConnectedScatterState.blockConnectedScatterEmit(options),
  });
}
