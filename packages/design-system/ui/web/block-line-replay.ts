import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockLineReplayData from '@repo/design-system/ui/block-line-replay-data';
import type { BlockLineReplayOptions } from '@repo/design-system/ui/block-line-replay-options';
import * as BlockLineReplayState from '@repo/design-system/ui/block-line-replay-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockLineReplayWeb as web } from '@repo/design-system/ui/web/internal/block-line-replay.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Pause, Play } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockLineReplayState.blockLineReplaySpec).make({
  ...BlockLineReplayState.blockLineReplayState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockLineReplayState.blockLineReplayView(p, model);
    const { labels: words, step, now, base, against, peak, peakVal, reached, current, status } = v;
    const { line, px, py, timeAt, int } = v;
    const titleId = h.id('line-replay-title');
    const momentsId = h.id('line-replay-moments');
    const area = step > 0 ? `${line} L ${px(step).toFixed(3)} 100 L 0 100 Z` : '';
    const x = px(step);
    const flip = x > 62;

    const statCell = (
      label: string,
      last: boolean,
      ...children: ReadonlyArray<
        View.Content<typeof BlockLineReplayState.BlockLineReplayMessage.Type, never>
      >
    ) =>
      h.div
        .class(css(web.statCell, last && web.statCellLast))
        .children(
          h.p.class(css(web.statLabel)).children(label),
          h.p.class(css(web.statValue)).children(...children),
        );

    const header = h.header.class(css(blockChrome.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      h.p
        .class(css(web.legend))
        .attr('aria-hidden', 'true')
        .children(
          h.span.class(css(web.legendItem)).children(h.span.class(css(web.lineToday)), words.today),
          h.span
            .class(css(web.legendItem))
            .children(h.span.class(css(web.lineTypical)), words.typical),
        ),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .class(css(blockChrome.card), p.className)
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? BlockLineReplayState.BlockLineReplayMessage.Retried() : undefined,
            empty: p.empty,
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
          .class(css(web.statGrid))
          .children(
            statCell(words.time, false, rollingNumber(h, { key: 'lr-time', text: timeAt(step) })),
            statCell(words.now, false, rollingNumber(h, { key: 'lr-now', text: int(now) })),
            statCell(
              words.against,
              false,
              rollingNumber(h, { key: 'lr-against', text: v.signed(against) }),
            ),
            statCell(
              words.peak,
              true,
              rollingNumber(h, { key: 'lr-peak', text: int(peakVal) }),
              h.span
                .class(css(web.statSub))
                .children(BlockAnalytics.fill(words.peakAt, { time: timeAt(peak) })),
            ),
          ),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(status),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.chartPane)).children(
            h.div
              .class(css(web.chartBox))
              .attr('data-chart', '')
              .children(
                ...[0, 1, 2, 3].map((k) =>
                  h.div
                    .key(`grid-${k}`)
                    .class(css(web.gridLine))
                    .style({ top: `${(k / 3) * 100}%` }),
                ),
                h.svg
                  .attrs({
                    viewBox: '0 0 100 100',
                    preserveAspectRatio: 'none',
                    role: 'img',
                    'aria-label': p.chartLabel,
                    class: css(web.chartSvg),
                  })
                  .children(
                    h.path.key('typical').attrs({
                      d: v.typicalPath,
                      fill: 'none',
                      stroke: 'var(--fg-muted)',
                      'stroke-width': '1.25',
                      'stroke-dasharray': '3 3',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                    area &&
                      h.path.key('area').attrs({
                        d: area,
                        fill: 'var(--data-1-fill)',
                        'fill-opacity': '0.12',
                        stroke: 'none',
                      }),
                    h.path.key('today').attrs({
                      d: line,
                      fill: 'none',
                      stroke: 'var(--data-1-fill)',
                      'stroke-width': '2',
                      'stroke-linejoin': 'round',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                  ),
                h.div
                  .key('playhead')
                  .class(css(web.playhead))
                  .style({ left: `${x}%` }),
                ...p.moments.map((m, i) =>
                  reached[i]
                    ? h.span
                        .key(`mark-${i}`)
                        .attr('aria-hidden', 'true')
                        .class(css(web.markPin))
                        .style({
                          left: `${px(m.at)}%`,
                          top: `${py(p.today[m.at] ?? 0)}%`,
                        })
                        .children(String(i + 1))
                    : null,
                ),
                h.span
                  .key('point')
                  .attr('aria-hidden', 'true')
                  .class(css(web.pointDot))
                  .style({
                    left: `${x}%`,
                    top: `${py(now)}%`,
                  }),
                h.div
                  .key('tip')
                  .attr('aria-hidden', 'true')
                  .class(css(web.tooltip))
                  .style({
                    ...(flip
                      ? { right: `calc(${100 - x}% + 16px)` }
                      : { left: `calc(${x}% + 16px)` }),
                    bottom: `calc(${100 - py(now)}% - 6px)`,
                  })
                  .children(
                    h.p.class(css(web.tipTime, blockChromeWeb.tabular)).children(timeAt(step)),
                    h.p
                      .class(css(web.tipRow))
                      .children(
                        h.span
                          .class(css(web.tipLegend))
                          .children(h.span.class(css(web.lineToday)), words.today),
                        h.span.class(css(web.tipVal, blockChromeWeb.tabular)).children(int(now)),
                      ),
                    h.p
                      .class(css(web.tipRow, web.tipRowMt))
                      .children(
                        h.span
                          .class(css(web.tipLegend))
                          .children(h.span.class(css(web.lineTypical)), words.typical),
                        h.span.class(css(web.tipVal, blockChromeWeb.tabular)).children(int(base)),
                      ),
                  ),
              ),
            h.div
              .class(css(web.axisRow, blockChromeWeb.tabular))
              .attr('aria-hidden', 'true')
              .children(
                h.span.children(timeAt(0)),
                h.span.children(timeAt(Math.round(v.last / 2))),
                h.span.children(timeAt(v.last)),
              ),
            h.div.class(css(web.controlsRow)).children(
              button(h, {
                size: 'icon',
                onPress: BlockLineReplayState.BlockLineReplayMessage.Toggled(),
                className: css(web.playBtn),
              })
                .attr('aria-label', model.playing ? words.pause : words.play)
                .children(icon(h, { icon: model.playing ? Pause : Play, size: 16 })),
              h.div.class(css(web.sliderWrap)).children(
                slider(h, {
                  key: 'line-replay-scrub',
                  value: [step],
                  min: 0,
                  max: v.last,
                  step: 1,
                  onValueChange: (to) =>
                    BlockLineReplayState.BlockLineReplayMessage.Seeked({ to: to[0] ?? 0 }),
                  attrs: { 'aria-label': BlockAnalytics.fill(words.scrub, { time: timeAt(step) }) },
                }),
              ),
              h.div
                .class(css(blockChrome.picker))
                .attr('role', 'group')
                .attr('aria-label', words.speed)
                .children(
                  BlockLineReplayData.REPLAY_SPEEDS.map((opt) =>
                    h.button
                      .key(opt.value)
                      .attr('type', 'button')
                      .attr('aria-pressed', model.speed === opt.value ? 'true' : 'false')
                      .class(
                        css(
                          blockChrome.pickerItem,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          model.speed === opt.value && blockChrome.pickerItemOn,
                        ),
                      )
                      .on(
                        'click',
                        BlockLineReplayState.BlockLineReplayMessage.Sped({ speed: opt.value }),
                      )
                      .children(opt.label),
                  ),
                ),
            ),
          ),
          h.aside
            .attr('aria-labelledby', momentsId)
            .class(css(web.aside))
            .children(
              h.h3.attr('id', momentsId).class(css(web.asideTitle)).children(words.moments),
              h.ol.class(css(web.momentsList)).children(
                ...p.moments.map((m, i) =>
                  h.li.key(`moment-${i}`).children(
                    h.button
                      .attr('type', 'button')
                      .attr('aria-current', current === i ? 'step' : undefined)
                      .class(
                        css(
                          web.momentBtn,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                        ),
                      )
                      .on('click', BlockLineReplayState.BlockLineReplayMessage.Jumped({ index: i }))
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(
                            css(
                              web.momentBadge,
                              blockChromeWeb.tabular,
                              reached[i] && web.momentBadgeReached,
                            ),
                          )
                          .children(String(i + 1)),
                        h.span
                          .class(css(web.momentTextCol))
                          .children(
                            h.span
                              .class(css(web.momentTitle, reached[i] && web.momentTitleReached))
                              .children(`${timeAt(m.at)} ${m.title}`),
                            reached[i] && h.span.class(css(web.momentDesc)).children(m.text),
                          ),
                      ),
                  ),
                ),
              ),
            ),
        ),
      );
  },
});

/**
 * A day's series against a typical day, replayed point by point. Playback
 * stops at each key moment; the scrubber and the moment list jump.
 */
export function blockLineReplay<M>(h: Html.H<M>, options: BlockLineReplayOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockLineReplayState.blockLineReplayProps(options),
    onEmit: BlockLineReplayState.blockLineReplayEmit(options),
  });
}
