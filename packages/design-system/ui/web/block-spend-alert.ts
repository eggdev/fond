import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockSpendAlertData from '@repo/design-system/ui/block-spend-alert-data';
import type { BlockSpendAlertOptions } from '@repo/design-system/ui/block-spend-alert-options';
import * as BlockSpendAlertState from '@repo/design-system/ui/block-spend-alert-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { badge } from '@repo/design-system/ui/web/badge';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { alertDrag } from '@repo/design-system/ui/web/internal/block-spend-alert-mount';
import { blockSpendAlertWeb as web } from '@repo/design-system/ui/web/internal/block-spend-alert.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Match, Option } from 'effect';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const onSpendKey = ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
  const step = shift ? 10 : 1;
  return Match.value(key).pipe(
    Match.whenOr('ArrowRight', 'ArrowUp', () =>
      BlockSpendAlertState.BlockSpendAlertMessage.NudgedAlert({ delta: step }),
    ),
    Match.whenOr('ArrowLeft', 'ArrowDown', () =>
      BlockSpendAlertState.BlockSpendAlertMessage.NudgedAlert({ delta: -step }),
    ),
    Match.when('PageUp', () =>
      BlockSpendAlertState.BlockSpendAlertMessage.NudgedAlert({ delta: 10 }),
    ),
    Match.when('PageDown', () =>
      BlockSpendAlertState.BlockSpendAlertMessage.NudgedAlert({ delta: -10 }),
    ),
    Match.when('Home', () =>
      BlockSpendAlertState.BlockSpendAlertMessage.MovedAlert({ pct: BlockSpendAlertData.MIN_PCT }),
    ),
    Match.when('End', () =>
      BlockSpendAlertState.BlockSpendAlertMessage.MovedAlert({ pct: BlockSpendAlertData.MAX_PCT }),
    ),
    Match.option,
    Option.getOrUndefined,
  );
};

const Control = Html.component(BlockSpendAlertState.blockSpendAlertSpec).make({
  ...BlockSpendAlertState.blockSpendAlertState,
  view: (h, model) => {
    const { budget, alertAmount, barMax, at, status, channels } =
      BlockSpendAlertState.blockSpendAlertView(model);

    const stat = (label: string, value: string, color?: string) =>
      h.div.class(css(web.stat)).children(
        h.span.class(css(web.statLabel)).children(label),
        h.span
          .class(css(web.statValue, blockChromeWeb.tabular))
          .style(color ? { color } : {})
          .children(rollingNumber(h, { key: `stat-${label}`, text: value })),
      );

    return h.section
      .attr('aria-label', 'Reminder text budget')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2.class(css(blockChrome.title)).children('Reminder text budget'),
                h.p
                  .class(css(blockChrome.subtitle))
                  .children('Harbour Street clinic, every practitioner'),
              ),
            badge(h, { variant: status.variant, size: 'lg', label: status.label }).attr(
              'role',
              'status',
            ),
          ),
        h.div.class(css(web.body)).children(
          h.div.class(css(web.topRow)).children(
            h.div.children(
              h.label
                .attr('for', 'spend-alert-budget')
                .class(css(web.budgetLabel))
                .children('Monthly budget'),
              h.div.class(css(web.budgetRow)).children(
                h.span.attr('aria-hidden', 'true').class(css(web.dollar)).children('$'),
                input(h, {})
                  .attrs({
                    id: 'spend-alert-budget',
                    inputmode: 'numeric',
                    autocomplete: 'off',
                  })
                  .class(css(web.budgetInput, blockChromeWeb.tabular))
                  .value(model.budget)
                  .on('input', ({ value }: { readonly value: string }) =>
                    BlockSpendAlertState.BlockSpendAlertMessage.EditedBudget({ value }),
                  ),
              ),
              h.p.class(css(web.resetHint)).children('Resets on Dec 1'),
            ),
            h.div
              .class(css(web.stats))
              .children(
                stat('Spent', BlockSpendAlertData.usd(BlockSpendAlertData.SPENT)),
                stat('Forecast', BlockSpendAlertData.usd(BlockSpendAlertData.FORECAST)),
                stat('Alert at', `${model.alertPct}%`, BlockSpendAlertData.ALERT_VIOLET),
              ),
          ),
          h.div.class(css(web.barSection)).children(
            h.div.class(css(web.barTrackWrap)).children(
              h.div
                .class(css(web.barDragArea))
                .onMount(alertDrag({ scale: barMax / budget }))
                .children(
                  h.div
                    .class(css(web.barRail))
                    .style({
                      backgroundColor: BlockColors.withAlpha(BlockSpendAlertData.SPEND_BLUE, 0.25),
                    })
                    .children(
                      h.div.class(css(web.barFill)).style({
                        width: `${at(BlockSpendAlertData.SPENT)}%`,
                        backgroundColor: BlockSpendAlertData.SPEND_BLUE,
                      }),
                      BlockSpendAlertData.TICKS.map((t) =>
                        h.span
                          .key(`tick-${t}`)
                          .attr('aria-hidden', 'true')
                          .class(css(web.barTick, t === 100 && web.barTickEnd))
                          .style({ left: `${at((budget * t) / 100)}%` }),
                      ),
                    ),
                  h.div
                    .attrs({
                      role: 'slider',
                      tabindex: '0',
                      'aria-label': 'Alert threshold',
                      'aria-orientation': 'horizontal',
                      'aria-valuemin': String(BlockSpendAlertData.MIN_PCT),
                      'aria-valuemax': String(BlockSpendAlertData.MAX_PCT),
                      'aria-valuenow': String(model.alertPct),
                      'aria-valuetext': `${model.alertPct}% of the budget, ${BlockSpendAlertData.usd(alertAmount)}`,
                    })
                    .class(css(web.sliderHandle))
                    .style({ left: `${at(alertAmount)}%` })
                    .on('keydown', onSpendKey, { preventDefault: true })
                    .children(
                      h.span
                        .class(css(web.handleLine))
                        .style({ backgroundColor: BlockSpendAlertData.ALERT_VIOLET }),
                      h.span
                        .class(css(web.handleKnob))
                        .style({ borderColor: BlockSpendAlertData.ALERT_VIOLET }),
                    ),
                ),
              h.div
                .attr('aria-hidden', 'true')
                .class(css(web.tickLabels))
                .children(
                  BlockSpendAlertData.TICKS.map((t) =>
                    h.span
                      .key(`tick-label-${t}`)
                      .class(css(web.tickLabel))
                      .style({ left: `${at((budget * t) / 100)}%` })
                      .children(`${t}%`),
                  ),
                ),
            ),
            h.ul.class(css(web.legend)).children(
              h.li
                .class(css(web.legendItem))
                .children(
                  h.span
                    .class(css(web.legendDot))
                    .style({ backgroundColor: BlockSpendAlertData.SPEND_BLUE }),
                  `Spent, ${BlockSpendAlertData.usd(BlockSpendAlertData.SPENT)}`,
                ),
              h.li.class(css(web.legendItem)).children(
                h.span.class(css(web.legendDot)).style({
                  backgroundColor: BlockColors.withAlpha(BlockSpendAlertData.SPEND_BLUE, 0.25),
                }),
                `Forecast, ${BlockSpendAlertData.usd(BlockSpendAlertData.FORECAST)}`,
              ),
              h.li
                .class(css(web.legendItem))
                .children(
                  h.span
                    .class(css(web.legendLine))
                    .style({ backgroundColor: BlockSpendAlertData.ALERT_VIOLET }),
                  `Alert, ${BlockSpendAlertData.usd(alertAmount)}`,
                ),
            ),
          ),
          h.h3.class(css(web.sectionHeading)).children('Send the alert to'),
          h.ul.class(css(web.rowList)).children(
            BlockSpendAlertData.ROWS.map((r, i) =>
              h.li
                .key(r.id)
                .class(css(web.row, i < BlockSpendAlertData.ROWS.length - 1 && web.rowRule))
                .children(
                  icon(h, { icon: r.icon, size: 14, className: css(web.rowIcon) }),
                  h.div
                    .class(css(web.rowLead))
                    .children(
                      h.span
                        .attr('id', `spend-alert-row-${r.id}`)
                        .class(css(web.rowTitle))
                        .children(r.title),
                      h.span.class(css(web.rowDetail)).children(r.detail),
                    ),
                  switchControl(h, {
                    key: `spend-alert-${r.id}`,
                    checked: model.on.includes(r.id),
                    onCheckedChange: (on) =>
                      BlockSpendAlertState.BlockSpendAlertMessage.ToggledRow({ id: r.id, on }),
                    attrs: { 'aria-labelledby': `spend-alert-row-${r.id}` },
                  }),
                ),
            ),
          ),
          h.h3.class(css(web.sectionHeading)).children('Message preview'),
          h.div
            .attr('aria-live', 'polite')
            .class(css(web.previewBox))
            .children(
              h.p
                .class(css(web.previewTo))
                .children(channels.length === 0 ? 'No channel is on' : `To ${channels.join(', ')}`),
              h.p
                .class(css(web.previewBody))
                .children(
                  `${BlockSpendAlertData.CLINIC} has reached ${model.alertPct}% (${BlockSpendAlertData.usd(alertAmount)}) of its ${BlockSpendAlertData.usd(budget)} reminder text budget for November. At this pace the month ends near ${BlockSpendAlertData.usd(BlockSpendAlertData.FORECAST)}.`,
                ),
            ),
        ),
      );
  },
});

/**
 * Budget alert: set a monthly budget, drag the alert line on the spend bar,
 * and choose who hears about it.
 */
export function blockSpendAlert<M>(h: Html.H<M>, options: BlockSpendAlertOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
