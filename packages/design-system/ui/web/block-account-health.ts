import * as BlockAccountHealthData from '@repo/design-system/ui/block-account-health-data';
import type {
  AccountSignal,
  BlockAccountHealthOptions,
} from '@repo/design-system/ui/block-account-health-options';
import * as BlockAccountHealthState from '@repo/design-system/ui/block-account-health-state';
import type { Status } from '@repo/design-system/ui/block-colors';
import {
  accountStatusDot,
  blockAccountHealth as blockAccountHealthStyles,
} from '@repo/design-system/ui/styles/block-account-health';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockAccountHealthWeb as web } from '@repo/design-system/ui/web/internal/block-account-health.stylex';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Check, CircleAlert, Plus, RotateCw, Sparkles } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockAccountHealthState.blockAccountHealthSpec).make({
  ...BlockAccountHealthState.blockAccountHealthState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockAccountHealthState.blockAccountHealthView(p, model);
    const { labels: words, period, status, statusWord, elapsed } = v;
    const { summary, writing, taskAdded: added } = p;
    const titleId = h.id('account-health-title');
    const dot = (value: Status) =>
      h.span
        .attr('aria-hidden', 'true')
        .class(css(blockAccountHealthStyles.dot, accountStatusDot[value]));
    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChrome.h9,
        blockAccountHealthStyles.action,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const signalRow = (s: AccountSignal) => {
      const delta = s.change;
      const up = delta >= 0;
      return h.div
        .key(`signal-${s.id}`)
        .attr('role', 'listitem')
        .class(css(blockAccountHealthStyles.signal, blockAccountHealthStyles.signalFixed))
        .children(
          h.span
            .key('label')
            .class(css(blockAccountHealthStyles.signalLabel))
            .children(
              icon(h, { icon: s.icon, size: 16, className: css(blockAccountHealthStyles.icon) }),
              h.span
                .class(css(blockAccountHealthStyles.signalName, blockChromeWeb.truncate))
                .children(s.label),
            ),
          h.span
            .key('value')
            .class(css(blockAccountHealthStyles.signalValue, blockChromeWeb.tabular))
            .children(s.value),
          h.span
            .key('spark')
            .attr('aria-hidden', 'true')
            .class(css(blockAccountHealthStyles.spark))
            .children(
              h.svg
                .attrs({
                  viewBox: `0 0 ${BlockAccountHealthData.SPARK.width} ${BlockAccountHealthData.SPARK.height}`,
                  width: String(BlockAccountHealthData.SPARK.width),
                  height: String(BlockAccountHealthData.SPARK.height),
                  class: css(web.sparkSvg),
                })
                .children(
                  h.path.attrs({
                    d: BlockAccountHealthData.sparkPath(s.trend),
                    fill: 'none',
                    class: css(web.sparkLine),
                    'stroke-width': '1.25',
                    'stroke-linejoin': 'round',
                    'stroke-linecap': 'round',
                  }),
                ),
            ),
          h.span
            .key('delta')
            .class(css(blockAccountHealthStyles.delta, blockChromeWeb.tabular))
            .children(
              icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
              h.span.class(css(blockChromeWeb.srOnly)).children(up ? words.up : words.down),
              rollingNumber(h, { key: `delta-${s.id}`, text: v.changeText(delta) }),
            ),
          h.span
            .key('status')
            .class(css(blockAccountHealthStyles.statusCell))
            .children(
              dot(s.status),
              h.span.class(css(blockAccountHealthStyles.statusText)).children(statusWord[s.status]),
            ),
        );
    };

    const addButton = (done: boolean) =>
      done
        ? h.button
            .key('added')
            .attr('type', 'button')
            .attr('aria-live', 'polite')
            .disabled(true)
            .class(button(blockChrome.secondary, blockChrome.disabled, blockChromeWeb.disabled))
            .children(icon(h, { icon: Check, size: 16 }), words.taskAdded)
        : h.button
            .key('add')
            .attr('type', 'button')
            .attr('aria-busy', p.addingTask ? 'true' : undefined)
            .disabled(p.addingTask)
            .class(
              button(
                blockChrome.primary,
                p.addingTask && blockChrome.disabled,
                p.addingTask && blockChromeWeb.disabled,
              ),
            )
            .on('click', BlockAccountHealthState.BlockAccountHealthMessage.AddedTask())
            .children(
              icon(h, { icon: Plus, size: 16 }),
              p.addingTask ? words.addingTask : words.addTask,
            );

    const header = h.header.class(css(blockAccountHealthStyles.header)).children(
      h.div
        .key('title')
        .class(css(blockAccountHealthStyles.titleBlock))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      h.div
        .key('controls')
        .class(css(blockAccountHealthStyles.controls))
        .children(
          blockRangePicker(h, {
            key: 'account-health-period',
            label: words.period,
            options: p.periods,
            value: period,
            onChange: (value) =>
              BlockAccountHealthState.BlockAccountHealthMessage.ChangedPeriod({ value }),
          }),
        ),
    );
    if (p.status !== 'ready' || p.signals.length === 0) {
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
              ? BlockAccountHealthState.BlockAccountHealthMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: p.signals.length === 0,
            labels: words,
            rows: 5,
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
          .key('score')
          .class(css(blockAccountHealthStyles.score))
          .children(
            h.div
              .key('score-figure')
              .class(css(blockAccountHealthStyles.figure))
              .children(
                h.p
                  .class(css(blockAccountHealthStyles.figureLine))
                  .children(
                    h.span
                      .class(css(blockAccountHealthStyles.scoreNumber, web.scoreTracking))
                      .children(v.score),
                    h.span.class(css(blockAccountHealthStyles.ofHundred)).children(words.ofHundred),
                  ),
                h.p
                  .class(css(blockAccountHealthStyles.statusLine))
                  .children(
                    dot(status),
                    statusWord[status],
                    h.span.class(css(blockChromeWeb.srOnly)).children(`. ${v.scoreSentence}`),
                  ),
              ),
            h.div
              .key('renewal')
              .class(css(blockAccountHealthStyles.renewal))
              .children(
                h.p.class(css(blockAccountHealthStyles.renewText)).children(v.renews),
                h.div
                  .class(css(blockAccountHealthStyles.track))
                  .attr('role', 'img')
                  .attr('aria-label', v.termPassed)
                  .children(
                    h.div
                      .key('fill')
                      .class(css(blockAccountHealthStyles.fill))
                      .style({ width: `${elapsed}%` }),
                    h.div
                      .key('tick')
                      .class(css(blockAccountHealthStyles.tick))
                      .style({ left: `${elapsed}%` }),
                  ),
              ),
          ),
        h.div
          .key('signals')
          .attr('role', 'list')
          .attr('aria-label', words.signals)
          .class(css(blockAccountHealthStyles.signals))
          .children(p.signals.map(signalRow)),
        h.div
          .key('notes')
          .class(css(blockAccountHealthStyles.notes))
          .children(
            h.div
              .key('summary')
              .class(css(blockAccountHealthStyles.cell, blockAccountHealthStyles.cellRule))
              .children(
                h.div.class(css(blockAccountHealthStyles.summaryRow)).children(
                  icon(h, {
                    icon: Sparkles,
                    size: 16,
                    className: css(blockAccountHealthStyles.sparkle),
                  }),
                  h.p
                    .attr('aria-live', 'polite')
                    .class(
                      css(
                        blockAccountHealthStyles.summary,
                        web.fade,
                        writing && blockAccountHealthStyles.summaryDim,
                      ),
                    )
                    .children(summary),
                  h.span
                    .class(css(blockChromeWeb.srOnly))
                    .children(writing ? words.writingSummary : ''),
                ),
                h.div.class(css(blockAccountHealthStyles.actions)).children(
                  p.canRewrite &&
                    h.button
                      .attr('type', 'button')
                      .disabled(writing)
                      .class(
                        button(
                          blockChrome.outline,
                          blockChromeWeb.hoverFill,
                          writing && blockChrome.disabled,
                          writing && blockChromeWeb.disabled,
                        ),
                      )
                      .on('click', BlockAccountHealthState.BlockAccountHealthMessage.Rewrite())
                      .children(
                        icon(h, {
                          icon: RotateCw,
                          size: 16,
                          className: css(writing && web.spin),
                        }),
                        writing ? words.writing : words.writeAgain,
                      ),
                ),
              ),
            h.div
              .key('next')
              .class(css(blockAccountHealthStyles.cell))
              .children(
                h.div.children(
                  h.h3.class(css(blockChromeWeb.srOnly)).children(words.nextStep),
                  h.p.class(css(blockAccountHealthStyles.nextStep)).children(p.nextStep),
                ),
                h.div
                  .class(css(blockAccountHealthStyles.actions))
                  .children(!added && !p.canAddTask ? '' : addButton(added)),
                p.taskError !== '' &&
                  !added &&
                  !p.addingTask &&
                  h.p
                    .key('task-error')
                    .attr('role', 'alert')
                    .class(css(blockAccountHealthStyles.taskError))
                    .children(icon(h, { icon: CircleAlert, size: 16 }), p.taskError),
              ),
          ),
      );
  },
});

/**
 * One account's health: a score, the renewal date and its signals with a
 * trend each over the period picked, a written summary and a next step.
 */
export function blockAccountHealth<M>(h: Html.H<M>, options: BlockAccountHealthOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockAccountHealthState.blockAccountHealthProps(options),
    onEmit: BlockAccountHealthState.blockAccountHealthEmit(options),
  });
}
