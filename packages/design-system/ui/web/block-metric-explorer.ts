import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMetricExplorerData from '@repo/design-system/ui/block-metric-explorer-data';
import type { BlockMetricExplorerOptions } from '@repo/design-system/ui/block-metric-explorer-options';
import * as BlockMetricExplorerState from '@repo/design-system/ui/block-metric-explorer-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { metricExplorerTrack } from '@repo/design-system/ui/web/internal/block-metric-explorer-mount';
import { renderMetricExplorerAside } from '@repo/design-system/ui/web/internal/block-metric-explorer-parts';
import { blockMetricExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-metric-explorer.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function pillPicker(
  h: Html.H<typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type>,
  label: string,
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  current: string,
  onSelect: (value: string) => typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type,
) {
  return h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', label)
    .class(css(blockChrome.picker))
    .children(
      options.map((opt) => {
        const active = opt.value === current;
        return h.button
          .key(opt.value)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', active ? 'true' : 'false')
          .class(
            css(
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChrome.pickerItem,
              active && blockChrome.pickerItemOn,
            ),
          )
          .on('click', onSelect(opt.value))
          .children(
            active
              ? h.span
                  .key('ind')
                  .attr('aria-hidden', 'true')
                  .class(css(blockChrome.pickerIndicator))
              : '',
            h.span.class(css(blockChromeWeb.relative)).children(opt.label),
          );
      }),
    );
}

type H = Html.H<typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type>;

const subtitleOf = (h: H, subtitle: string) =>
  subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(subtitle);

/** The card while the weeks load, fail or have none. */
function statusCard(
  h: H,
  p: typeof BlockMetricExplorerState.blockMetricExplorerSpec.props.Type,
  v: ReturnType<typeof BlockMetricExplorerState.blockMetricExplorerView>,
  header: View.Content<typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type, never>,
  titleId: string,
) {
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
          ? BlockMetricExplorerState.BlockMetricExplorerMessage.Retried()
          : undefined,
        empty: p.empty,
        isEmpty: v.isEmpty,
        labels: v.labels,
        rows: 6,
        ready: () => h.div.key('none'),
      }),
    );
}

const Control = Html.component(BlockMetricExplorerState.blockMetricExplorerSpec).make({
  ...BlockMetricExplorerState.blockMetricExplorerState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockMetricExplorerState.blockMetricExplorerView(p, model);
    const titleId = h.id('metric-explorer-title');
    const {
      labels: words,
      count,
      metric,
      window,
      dates,
      fit,
      ticks,
      last,
      mid,
      pin,
      pinValue,
      shown,
      shownValue,
      pct,
      hasHover,
    } = v;

    const { stroke, xOf, yOf } = BlockMetricExplorerData.metricChartPaths(
      window,
      fit.min,
      fit.max,
      100,
      100,
    );
    const shownDate = dates[shown];
    const hoverIdx = hasHover ? shown : null;
    const hoverX = hoverIdx === null ? 0 : xOf(hoverIdx);
    const hoverY = hoverIdx === null ? 0 : yOf(shownValue);
    const pinX = pin === null ? 0 : xOf(pin);
    const pinY = pin === null || pinValue === null ? 0 : yOf(pinValue);
    const endX = xOf(last);
    const endY = yOf(window[last] ?? 0);

    const describeDiff = (value: number, base: number) =>
      metric.kind === 'count'
        ? `${v.diffText(value - base)} (${v.signedPct(pct)})`
        : v.diffText(value - base);

    const onChartKey = (key: string) => {
      let msg: typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type | undefined;
      if (key === 'ArrowRight') {
        msg = BlockMetricExplorerState.BlockMetricExplorerMessage.Hovered({
          index: BlockMetricExplorerData.clamp(shown + 1, 0, last),
        });
      } else if (key === 'ArrowLeft') {
        msg = BlockMetricExplorerState.BlockMetricExplorerMessage.Hovered({
          index: BlockMetricExplorerData.clamp(shown - 1, 0, last),
        });
      } else if (key === 'Home') {
        msg = BlockMetricExplorerState.BlockMetricExplorerMessage.Hovered({ index: 0 });
      } else if (key === 'End') {
        msg = BlockMetricExplorerState.BlockMetricExplorerMessage.Hovered({ index: last });
      } else if (key === 'Enter' || key === ' ') {
        msg = BlockMetricExplorerState.BlockMetricExplorerMessage.Activated({ index: shown });
      } else if (key === 'Escape') {
        msg = BlockMetricExplorerState.BlockMetricExplorerMessage.Unpinned();
      }
      return msg;
    };

    const header = h.div.class(css(blockChrome.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          subtitleOf(h, p.subtitle),
        ),
      pillPicker(h, words.range, v.rangeOptions, model.range, (range) =>
        BlockMetricExplorerState.BlockMetricExplorerMessage.PickedRange({ range }),
      ),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return statusCard(h, p, v, header, titleId);
    }

    return h.section
      .class(css(blockChrome.card), p.className)
      .attr('aria-labelledby', titleId)
      .children(
        header,
        h.div
          .class(css(web.pickerRow))
          .children(
            pillPicker(h, words.metric, v.metricOptions, metric.id, (id) =>
              BlockMetricExplorerState.BlockMetricExplorerMessage.PickedMetric({ metric: id }),
            ),
          ),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.chartPane)).children(
            h.h3.class(css(web.chartTitle)).children(metric.title),
            h.div.class(css(web.chartWrap)).children(
              h.div
                .class(css(web.yAxis))
                .attr('aria-hidden', 'true')
                .children(
                  ticks.map((t, i) => {
                    const pctTop = yOf(t);
                    return h.span
                      .key(`y${i}`)
                      .class(css(web.yLabel))
                      .style({ top: `${pctTop}%` })
                      .children(v.format(t));
                  }),
                ),
              h.div
                .class(css(web.plotArea))
                .attr('tabindex', '0')
                .attr('role', 'application')
                .attr('aria-label', BlockAnalytics.fill(words.chartHelp, { title: metric.title }))
                .on('keydown', ({ key }) => onChartKey(key))
                .onMount(metricExplorerTrack({ count }))
                .children(
                  h.svg
                    .attrs({
                      viewBox: '0 0 100 100',
                      preserveAspectRatio: 'none',
                      class: css(web.plotSvg),
                      'aria-hidden': 'true',
                    })
                    .children(
                      ticks.map((t, i) => {
                        const y = yOf(t);
                        return h.line.key(`g${i}`).attrs({
                          x1: '0',
                          x2: '100',
                          y1: String(y),
                          y2: String(y),
                          stroke: 'var(--line)',
                          'stroke-opacity': '0.7',
                          'stroke-width': '1',
                          'vector-effect': 'non-scaling-stroke',
                        });
                      }),
                      h.path.attrs({
                        d: stroke,
                        fill: 'none',
                        stroke: 'var(--data-1-fill)',
                        'stroke-width': '1.75',
                        'vector-effect': 'non-scaling-stroke',
                      }),
                      pin === null
                        ? ''
                        : h.line.key('pin-level').attrs({
                            x1: '0',
                            x2: '100',
                            y1: String(pinY),
                            y2: String(pinY),
                            stroke: 'var(--fg)',
                            'stroke-opacity': '0.55',
                            'stroke-width': '1',
                            'stroke-dasharray': '4 4',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                      pin === null || hoverIdx === null || hoverIdx === pin
                        ? ''
                        : h.line.key('pin-gap').attrs({
                            x1: String(hoverX),
                            x2: String(hoverX),
                            y1: String(hoverY),
                            y2: String(pinY),
                            stroke: 'var(--fg)',
                            'stroke-opacity': '0.6',
                            'stroke-width': '2',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                      pin === null
                        ? ''
                        : h.circle.key('pin-mark').attrs({
                            cx: String(pinX),
                            cy: String(pinY),
                            r: '4',
                            fill: 'var(--fg)',
                            stroke: 'var(--surface)',
                            'stroke-width': '1.5',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                      hoverIdx === null
                        ? h.circle.key('latest-dot').attrs({
                            cx: String(endX),
                            cy: String(endY),
                            r: '3.5',
                            fill: 'var(--data-1-fill)',
                            'vector-effect': 'non-scaling-stroke',
                          })
                        : h.circle.key('hover-dot').attrs({
                            cx: String(hoverX),
                            cy: String(hoverY),
                            r: '4',
                            fill: 'var(--data-1-fill)',
                            stroke: 'var(--surface)',
                            'stroke-width': '1.5',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                    ),
                  hoverIdx === null
                    ? ''
                    : (() => {
                        let tipTransform = 'translate(-50%, 8px)';
                        if (hoverX < 25) {
                          tipTransform = 'translate(8px, 8px)';
                        } else if (hoverX > 75) {
                          tipTransform = 'translate(calc(-100% - 8px), 8px)';
                        }
                        let footText = words.clickToPin;
                        if (pin !== null) {
                          footText =
                            hoverIdx === pin
                              ? words.thisIsPinned
                              : `${describeDiff(shownValue, pinValue ?? 0)} ${words.fromPinned}`;
                        }
                        return h.div
                          .key('tip')
                          .class(css(web.tipBox))
                          .style({
                            left: `${hoverX}%`,
                            transform: tipTransform,
                          })
                          .children(
                            h.p.class(css(web.tipTitle)).children(v.weekOf(shownDate)),
                            h.div
                              .class(css(web.tipRow))
                              .children(
                                h.span
                                  .class(css(web.tipRowLead))
                                  .children(h.span.class(css(web.tipSwatch)), metric.label),
                                h.span.children(v.format(shownValue)),
                              ),
                            pinValue === null
                              ? ''
                              : h.div
                                  .class(css(web.tipRow))
                                  .children(
                                    h.span
                                      .class(css(web.tipRowLead))
                                      .children(
                                        h.span
                                          .class(css(web.tipSwatch))
                                          .style({ background: 'var(--fg)' }),
                                        words.pinned,
                                      ),
                                    h.span.children(v.format(pinValue)),
                                  ),
                            h.p.class(css(web.tipFoot)).children(footText),
                          );
                      })(),
                ),
              h.div
                .class(css(web.xAxis))
                .attr('aria-hidden', 'true')
                .children(
                  h.span.children(dates[0] ? v.fmtMonthDay(dates[0]) : ''),
                  h.span.children(dates[mid] ? v.fmtMonthDay(dates[mid]) : ''),
                  h.span.children(dates[last] ? v.fmtMonthDay(dates[last]) : ''),
                ),
            ),
          ),
          renderMetricExplorerAside(h, v),
        ),
      );
  },
});

/**
 * Weekly metrics on a line chart. Pin a week, then hover or arrow to any
 * other week to read how far the metric moved from it.
 */
export function blockMetricExplorer<M>(h: Html.H<M>, options: BlockMetricExplorerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMetricExplorerState.blockMetricExplorerProps(options),
    onEmit: BlockMetricExplorerState.blockMetricExplorerEmit(options),
  });
}
