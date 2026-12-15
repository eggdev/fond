import * as BlockWalletCardData from '@repo/design-system/ui/block-wallet-card-data';
import type { Activity } from '@repo/design-system/ui/block-wallet-card-data';
import type { BlockWalletCardOptions } from '@repo/design-system/ui/block-wallet-card-options';
import * as BlockWalletCardState from '@repo/design-system/ui/block-wallet-card-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockWalletCard as s } from '@repo/design-system/ui/styles/block-wallet-card';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockWalletCardWeb as web } from '@repo/design-system/ui/web/internal/block-wallet-card.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, Bell, ChevronDown, Eye, EyeOff, Search, TrendingDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockWalletCardState.blockWalletCardSpec).make({
  ...BlockWalletCardState.blockWalletCardState,
  view: (h, model) => {
    const { range, action, tooMuch, canConfirm, visible } =
      BlockWalletCardState.blockWalletCardView(model);
    const chart = BlockWalletCardData.walletChartGeometry(model.range, model.balance);
    const gradientId = h.id('wallet-chart', 'fill');

    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChromeWeb.buttonReset,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const chartSvg = h.div.class(css(s.chartBox)).children(
      h.svg
        .attrs({
          role: 'img',
          'aria-label': chart.summary,
          viewBox: `0 0 ${BlockWalletCardData.WALLET_CHART.width} ${BlockWalletCardData.WALLET_CHART.height}`,
          width: String(BlockWalletCardData.WALLET_CHART.width),
          height: String(BlockWalletCardData.WALLET_CHART.height),
          class: css(web.chartSvg),
        })
        .children(
          h.defs.children(
            h.linearGradient.attrs({ id: gradientId, x1: '0', y1: '0', x2: '0', y2: '1' }).children(
              h.stop.attrs({
                offset: '0%',
                'stop-color': BlockWalletCardData.CHART_BLUE,
                'stop-opacity': '0.28',
              }),
              h.stop.attrs({
                offset: '100%',
                'stop-color': BlockWalletCardData.CHART_BLUE,
                'stop-opacity': '0.02',
              }),
            ),
          ),
          ...chart.yTicks.map((tick, i) =>
            h.g.key(`y-${i}`).children(
              h.line.attrs({
                x1: String(BlockWalletCardData.WALLET_CHART.left),
                x2: String(
                  BlockWalletCardData.WALLET_CHART.width - BlockWalletCardData.WALLET_CHART.right,
                ),
                y1: String(tick.y),
                y2: String(tick.y),
                class: css(web.gridLine),
              }),
              h.svgText
                .attrs({
                  x: String(BlockWalletCardData.WALLET_CHART.left - 8),
                  y: String(tick.y + 4),
                  'text-anchor': 'end',
                  class: css(web.axisText),
                })
                .children(tick.label),
            ),
          ),
          h.path.attrs({ d: chart.areaPath, fill: `url(#${gradientId})` }),
          h.path.attrs({
            d: chart.linePath,
            fill: 'none',
            stroke: BlockWalletCardData.CHART_BLUE,
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
          ...chart.xTicks.map((tick, i) =>
            h.svgText
              .key(`x-${i}`)
              .attrs({
                x: String(tick.x),
                y: String(BlockWalletCardData.WALLET_CHART.height - 6),
                'text-anchor': tick.anchor,
                class: css(web.axisText),
              })
              .children(tick.label),
          ),
        ),
    );

    const activityRow = (item: Activity) => {
      const tint = BlockWalletCardData.KIND_TINT[item.kind];
      const positive = item.amount > 0;
      return h.li
        .key(`activity-${item.id}`)
        .class(css(s.activityRow))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(s.activityIcon))
            .style(tint === null ? {} : { backgroundColor: tint.bg, color: tint.fg })
            .children(icon(h, { icon: BlockWalletCardData.iconFor(item.kind), size: 16 })),
          h.div
            .class(css(s.activityMeta))
            .children(
              h.span.class(css(s.activityName, blockChromeWeb.truncate)).children(item.name),
              h.span.class(css(s.activityDate)).children(item.date),
            ),
          h.span
            .class(css(s.activityAmount, positive && s.activityPositive, blockChromeWeb.tabular))
            .children(
              rollingNumber(h, {
                key: `activity-amount-${item.id}`,
                text: BlockWalletCardData.signed(item.amount),
              }),
            ),
        );
    };

    const actionPanel = (() => {
      if (action === undefined) {
        return model.notice === ''
          ? ''
          : h.p.class(css(s.notice)).attr('role', 'status').children(model.notice);
      }
      return h.form
        .key('action-form')
        .attr('aria-label', action.title)
        .class(css(s.form))
        .on('submit', BlockWalletCardState.BlockWalletCardMessage.Confirmed(), {
          preventDefault: true,
        })
        .children(
          h.label.attr('for', 'wallet-card-amount').class(css(s.formTitle)).children(action.title),
          h.div.class(css(s.formRow)).children(
            h.span.class(css(s.dollarSign)).attr('aria-hidden', 'true').children('$'),
            input(h, { className: css(s.amountInput, blockChromeWeb.tabular) })
              .attr('id', 'wallet-card-amount')
              .attr('inputmode', 'decimal')
              .attr('autocomplete', 'off')
              .attr('placeholder', '0.00')
              .attr('aria-invalid', tooMuch ? 'true' : undefined)
              .value(model.amount)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockWalletCardState.BlockWalletCardMessage.EditedAmount({ value }),
              ),
            h.button
              .attr('type', 'button')
              .class(button(blockChrome.h9, blockChrome.ghostOnFg, blockChromeWeb.hoverFill))
              .on('click', BlockWalletCardState.BlockWalletCardMessage.Cancelled())
              .children('Cancel'),
            h.button
              .attr('type', 'submit')
              .disabled(!canConfirm)
              .class(
                button(
                  blockChrome.h9,
                  blockChrome.primary,
                  !canConfirm && blockChrome.disabled,
                  !canConfirm && blockChromeWeb.disabled,
                ),
              )
              .children('Confirm'),
          ),
          tooMuch
            ? h.p
                .class(css(s.errorText))
                .attr('role', 'alert')
                .children('That is more than the available balance.')
            : '',
        );
    })();

    return h.section
      .attr('aria-label', 'Clinic wallet')
      .class(css(blockChrome.card, s.shell, web.shell), h.props.className)
      .children(
        h.div.class(css(s.topBar)).children(
          h.div
            .class(css(s.accountRow))
            .children(
              h.h2.class(css(s.accountName)).children('Harbour Street'),
              icon(h, { icon: ChevronDown, size: 14 }),
            ),
          h.div.class(css(s.topIcons)).children(
            h.button
              .attr('type', 'button')
              .attr('aria-label', 'Search')
              .class(button(s.iconBtn, blockChromeWeb.hoverFill))
              .children(icon(h, { icon: Search, size: 16 })),
            h.button
              .attr('type', 'button')
              .attr('aria-label', 'Notifications, 1 unread')
              .class(button(s.iconBtn, blockChromeWeb.hoverFill))
              .children(
                icon(h, { icon: Bell, size: 16 }),
                h.span.attr('aria-hidden', 'true').class(css(s.unreadDot)),
              ),
          ),
        ),
        h.div.class(css(s.body)).children(
          h.div.class(css(s.balanceRow)).children(
            h.div.class(css(s.balanceCol)).children(
              h.p.class(css(s.balanceLabel)).children('Available balance'),
              h.p
                .class(css(s.figureRow))
                .attr('aria-live', 'polite')
                .children(
                  h.span.class(css(s.balanceValue, web.balanceTracking)).children(
                    model.hidden
                      ? '$•••••••'
                      : rollingNumber(h, {
                          key: 'wallet-balance',
                          text: BlockWalletCardData.usd(model.balance),
                        }),
                  ),
                  h.span.class(css(s.currency)).children('USD'),
                ),
              h.p
                .class(css(s.trendRow))
                .children(
                  icon(h, { icon: range.change >= 0 ? ArrowUp : TrendingDown, size: 12 }),
                  h.span.class(css(s.trendValue)).children(`${range.change}%`),
                  h.span.class(css(s.trendPeriod)).children(range.period),
                ),
            ),
            h.button
              .attr('type', 'button')
              .attr('aria-label', model.hidden ? 'Show balance' : 'Hide balance')
              .attr('aria-pressed', model.hidden ? 'true' : 'false')
              .class(button(s.iconBtn, blockChromeWeb.hoverFill))
              .on('click', BlockWalletCardState.BlockWalletCardMessage.ToggledHidden())
              .children(icon(h, { icon: model.hidden ? EyeOff : Eye, size: 16 })),
          ),
          h.div.class(css(s.rangeWrap)).children(
            blockRangePicker(h, {
              key: 'wallet-card-range',
              label: 'Chart range',
              options: BlockWalletCardData.RANGE_OPTIONS,
              value: model.range,
              onChange: (value) =>
                BlockWalletCardState.BlockWalletCardMessage.PickedRange({ range: value }),
            }),
          ),
          h.p.class(css(s.chartCaption)).children(`Harbour Street balance, ${range.last}`),
          chartSvg,
          h.div.class(css(s.actions, web.actionsGrid)).children(
            BlockWalletCardData.ACTIONS.map((a) => {
              const open = model.action === a.id;
              return h.button
                .key(a.id)
                .attr('type', 'button')
                .attr('aria-expanded', open ? 'true' : 'false')
                .class(
                  button(s.actionTile, open && s.actionTileOpen, !open && blockChromeWeb.hoverFill),
                )
                .on('click', BlockWalletCardState.BlockWalletCardMessage.OpenedAction({ id: a.id }))
                .children(icon(h, { icon: a.icon, size: 16 }), a.label);
            }),
          ),
          actionPanel,
          h.div.class(css(s.activityHeader)).children(
            h.h3.class(css(s.activityTitle)).children('Recent activity'),
            h.button
              .attr('type', 'button')
              .attr('aria-expanded', model.showAll ? 'true' : 'false')
              .class(button(blockChrome.h8, blockChrome.ghostOnFg, blockChromeWeb.hoverFill))
              .on('click', BlockWalletCardState.BlockWalletCardMessage.ToggledAll())
              .children(model.showAll ? 'Show less' : 'View all'),
          ),
          h.ul.class(css(s.activityList, web.listReset)).children(visible.map(activityRow)),
        ),
      );
  },
});

/**
 * Clinic wallet card: balance over a week, month or year, money actions
 * (send, deposit, move, pay bill) and recent payments.
 */
export function blockWalletCard<M>(h: Html.H<M>, options: BlockWalletCardOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
