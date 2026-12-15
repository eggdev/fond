import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockWalletCardData from '@repo/design-system/ui/block-wallet-card-data';
import type { Activity } from '@repo/design-system/ui/block-wallet-card-data';
import type { BlockWalletCardOptions } from '@repo/design-system/ui/block-wallet-card-options';
import * as BlockWalletCardState from '@repo/design-system/ui/block-wallet-card-state';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import {
  blockWalletCard as blockWalletCardStyles,
  blockWalletCardNative,
} from '@repo/design-system/ui/native/styles/block-wallet-card';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, Bell, ChevronDown, Eye, EyeOff, Search, TrendingDown } from 'lucide';

const Control = Native.component({
  ...BlockWalletCardState.blockWalletCardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockWalletCardState.blockWalletCardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockWalletCardStyles(theme);
    const over = blockWalletCardNative(theme);
    const chrome = blockChrome(theme);
    const s = {
      ...own,
      topBar: { ...own.topBar, view: { ...own.topBar.view, ...over.topBar.view } },
      body: { ...own.body, view: { ...own.body.view, ...over.body.view } },
      formRow: { ...own.formRow, view: { ...own.formRow.view, ...over.formRow.view } },
    };
    const { range, action, tooMuch, canConfirm, visible } =
      BlockWalletCardState.blockWalletCardView(model);
    const chart = BlockWalletCardData.walletChartGeometry(model.range, model.balance);
    const blue = nativeColor(BlockWalletCardData.CHART_BLUE);

    const chartView = h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'image')
      .prop('accessibilityLabel', chart.summary)
      .style(s.chartBox.view)
      .children(
        ChartSvg.chartSurface
          .style({ width: '100%', height: BlockWalletCardData.WALLET_CHART.height })
          .prop('vbWidth', BlockWalletCardData.WALLET_CHART.width)
          .prop('vbHeight', BlockWalletCardData.WALLET_CHART.height)
          .prop('bbWidth', BlockWalletCardData.WALLET_CHART.width)
          .prop('bbHeight', BlockWalletCardData.WALLET_CHART.height)
          .children(
            ChartSvg.chartDefs.children(
              ChartSvg.chartGradient('wallet-fill', false, [
                [0, blue, 0.28],
                [1, blue, 0.02],
              ]),
            ),
            ...chart.yTicks.map((tick, i) =>
              ChartSvg.chartPath
                .key(`y-line-${i}`)
                .prop(
                  'd',
                  `M${BlockWalletCardData.WALLET_CHART.left},${tick.y}L${BlockWalletCardData.WALLET_CHART.width - BlockWalletCardData.WALLET_CHART.right},${tick.y}`,
                )
                .prop('fill', 'none')
                .prop('stroke', theme.line)
                .prop('strokeWidth', 1),
            ),
            ...chart.yTicks.map((tick, i) =>
              ChartSvg.chartText(
                BlockWalletCardData.WALLET_CHART.left - 8,
                tick.y + 4,
                tick.label,
                theme.fgMuted,
                'end',
                11,
              ).key(`y-text-${i}`),
            ),
            ChartSvg.chartPath.prop('d', chart.areaPath).prop('fill', 'url(#wallet-fill)'),
            ChartSvg.chartPath
              .prop('d', chart.linePath)
              .prop('fill', 'none')
              .prop('stroke', blue)
              .prop('strokeWidth', 2),
            ...chart.xTicks.map((tick, i) =>
              ChartSvg.chartText(
                tick.x,
                BlockWalletCardData.WALLET_CHART.height - 6,
                tick.label,
                theme.fgMuted,
                tick.anchor,
                11,
              ).key(`x-text-${i}`),
            ),
          ),
      );

    const activityRow = (item: Activity) => {
      const tint = BlockWalletCardData.KIND_TINT[item.kind];
      const positive = item.amount > 0;
      const iconBg = tint === null ? theme.press : nativeColor(tint.bg);
      const iconFg = tint === null ? theme.fg : nativeColor(tint.fg);
      return h.view
        .key(`activity-${item.id}`)
        .prop('accessible', true)
        .prop(
          'accessibilityLabel',
          `${item.name}, ${item.date}, ${BlockWalletCardData.signed(item.amount)}`,
        )
        .style(s.activityRow.view)
        .children(
          h.view
            .prop('accessible', false)
            .style({ ...s.activityIcon.view, backgroundColor: iconBg })
            .children(
              icon(h, { icon: BlockWalletCardData.iconFor(item.kind), size: 16, color: iconFg }),
            ),
          h.view
            .style(s.activityMeta.view)
            .children(
              h.text.prop('numberOfLines', 1).style(s.activityName.text).children(item.name),
              h.text.style(s.activityDate.text).children(item.date),
            ),
          h.text
            .style({
              ...s.activityAmount.text,
              ...(positive && s.activityPositive.text),
              fontVariant: ['tabular-nums'],
            })
            .children(
              rollingNumber(h, {
                key: `activity-amount-${item.id}`,
                text: BlockWalletCardData.signed(item.amount),
              }),
            ),
        );
    };

    const confirmLook = {
      view: {
        ...chrome.button.view,
        ...chrome.h9.view,
        ...chrome.primary.view,
        ...(!canConfirm && chrome.disabled.view),
      },
      text: { ...chrome.button.text, ...chrome.primary.text },
    };

    const actionPanel = (() => {
      if (action === undefined) {
        return model.notice === ''
          ? null
          : h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style(s.notice.text)
              .children(model.notice);
      }
      return h.view
        .key('action-form')
        .style(s.form.view)
        .children(
          h.text.style(s.formTitle.text).children(action.title),
          h.view.style(s.formRow.view).children(
            h.text.style(s.dollarSign.text).children('$'),
            input(h)
              .prop('accessibilityLabel', action.title)
              .prop('placeholder', '0.00')
              .prop('keyboardType', 'decimal-pad')
              .value(model.amount)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockWalletCardState.BlockWalletCardMessage.EditedAmount({ value }),
              )
              .on('submit', () => BlockWalletCardState.BlockWalletCardMessage.Confirmed()),
            Pressable(h, {
              onPress: BlockWalletCardState.BlockWalletCardMessage.Cancelled(),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Cancel')
              .style({
                ...chrome.button.view,
                ...chrome.h9.view,
                ...chrome.ghostOnFg.view,
              })
              .children(
                h.text
                  .style({ ...chrome.button.text, ...chrome.ghostOnFg.text })
                  .children('Cancel'),
              ),
            (canConfirm
              ? Pressable(h, {
                  onPress: BlockWalletCardState.BlockWalletCardMessage.Confirmed(),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
              : h.view
            )
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Confirm')
              .prop('accessibilityState', { disabled: !canConfirm })
              .style(confirmLook.view)
              .children(h.text.style(confirmLook.text).children('Confirm')),
          ),
          tooMuch &&
            h.text
              .prop('accessibilityLiveRegion', 'assertive')
              .style(s.errorText.text)
              .children('That is more than the available balance.'),
        );
    })();

    return h.view
      .key('wallet-card')
      .prop('accessibilityLabel', 'Clinic wallet')
      .style({ ...chrome.card.view, ...s.shell.view })
      .children(
        h.view.style(s.topBar.view).children(
          h.view
            .style(s.accountRow.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(s.accountName.text)
                .children('Harbour Street'),
              icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
            ),
          h.view.style(s.topIcons.view).children(
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Search')
              .style({ ...chrome.button.view, ...s.iconBtn.view })
              .children(icon(h, { icon: Search, size: 16, color: theme.fg })),
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Notifications, 1 unread')
              .style({ ...chrome.button.view, ...s.iconBtn.view })
              .children(
                icon(h, { icon: Bell, size: 16, color: theme.fg }),
                h.view.prop('accessible', false).style(s.unreadDot.view),
              ),
          ),
        ),
        h.view.style(s.body.view).children(
          h.view.style(s.balanceRow.view).children(
            h.view.style(s.balanceCol.view).children(
              h.text.style(s.balanceLabel.text).children('Available balance'),
              h.view.style(s.figureRow.view).children(
                h.text
                  .prop('accessibilityLiveRegion', 'polite')
                  .style({ ...s.balanceValue.text, fontVariant: ['tabular-nums'] })
                  .children(
                    model.hidden
                      ? '$•••••••'
                      : rollingNumber(h, {
                          key: 'wallet-balance',
                          text: BlockWalletCardData.usd(model.balance),
                        }),
                  ),
                h.text.style(s.currency.text).children('USD'),
              ),
              h.view.style(s.trendRow.view).children(
                icon(h, {
                  icon: range.change >= 0 ? ArrowUp : TrendingDown,
                  size: 12,
                  color: theme.trendUp,
                }),
                h.text.style(s.trendValue.text).children(`${range.change}%`),
                h.text.style(s.trendPeriod.text).children(range.period),
              ),
            ),
            Pressable(h, {
              onPress: BlockWalletCardState.BlockWalletCardMessage.ToggledHidden(),
              props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', model.hidden ? 'Show balance' : 'Hide balance')
              .prop('accessibilityState', { selected: model.hidden })
              .style({ ...chrome.button.view, ...s.iconBtn.view })
              .children(icon(h, { icon: model.hidden ? EyeOff : Eye, size: 16, color: theme.fg })),
          ),
          h.view.style(s.rangeWrap.view).children(
            blockRangePicker(h, {
              key: 'wallet-card-range',
              label: 'Chart range',
              options: BlockWalletCardData.RANGE_OPTIONS,
              value: model.range,
              onChange: (value) =>
                BlockWalletCardState.BlockWalletCardMessage.PickedRange({ range: value }),
            }),
          ),
          h.text.style(s.chartCaption.text).children(`Harbour Street balance, ${range.last}`),
          chartView,
          h.view.style(s.actions.view).children(
            BlockWalletCardData.ACTIONS.map((a) => {
              const open = model.action === a.id;
              return Pressable(h, {
                onPress: BlockWalletCardState.BlockWalletCardMessage.OpenedAction({ id: a.id }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .key(a.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', a.label)
                .prop('accessibilityState', { expanded: open })
                .style({ ...s.actionTile.view, ...(open && s.actionTileOpen.view) })
                .children(
                  icon(h, { icon: a.icon, size: 16, color: theme.fg }),
                  h.text.style(s.actionText.text).children(a.label),
                );
            }),
          ),
          actionPanel,
          h.view.style(s.activityHeader.view).children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(s.activityTitle.text)
              .children('Recent activity'),
            Pressable(h, {
              onPress: BlockWalletCardState.BlockWalletCardMessage.ToggledAll(),
              props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', model.showAll ? 'Show less' : 'View all')
              .prop('accessibilityState', { expanded: model.showAll })
              .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.ghostOnFg.view })
              .children(
                h.text
                  .style({ ...chrome.button.text, ...chrome.ghostOnFg.text })
                  .children(model.showAll ? 'Show less' : 'View all'),
              ),
          ),
          h.view.style(s.activityList.view).children(visible.map(activityRow)),
        ),
      );
  },
});

/**
 * Clinic wallet card: balance over a week, month or year, money actions
 * (send, deposit, move, pay bill) and recent payments.
 */
export function blockWalletCard<M>(h: ThemedH<M>, options: BlockWalletCardOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
