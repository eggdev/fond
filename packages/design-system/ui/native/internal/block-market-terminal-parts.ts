import { Pressable } from '@effect/ui-native/kit';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { MarketFormats } from '@repo/design-system/ui/block-market-terminal-format';
import type {
  BlockMarketTerminalLabels,
  MarketInstrument,
  MarketOrder,
} from '@repo/design-system/ui/block-market-terminal-options';
import * as BlockMarketTerminalState from '@repo/design-system/ui/block-market-terminal-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { input } from '@repo/design-system/ui/native/input';
import * as BlockMarketTerminalSvg from '@repo/design-system/ui/native/internal/block-market-terminal-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof BlockMarketTerminalState.BlockMarketTerminalMessage.Type>;

export function nativePillPicker(
  h: H,
  label: string,
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  current: string,
  onSelect: (value: string) => typeof BlockMarketTerminalState.BlockMarketTerminalMessage.Type,
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', label)
    .style({ ...chrome.picker.view, flexWrap: 'wrap', gap: 4 })
    .children(
      options.map((opt) => {
        const active = opt.value === current;
        return Pressable(h, {
          onPress: onSelect(opt.value),
          props: { pressedStyle: { opacity: 0.85 } },
        })
          .key(opt.value)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', opt.label)
          .prop('accessibilityState', { checked: active })
          .style({
            ...chrome.pickerItem.view,
            paddingHorizontal: 10,
            paddingVertical: 6,
            backgroundColor: active ? theme.press : 'transparent',
          })
          .children(
            h.text
              .style({
                ...chrome.pickerItem.text,
                ...(active ? chrome.pickerItemOn.text : {}),
              })
              .children(opt.label),
          );
      }),
    );
}

export function renderNativeWatchlistRow(
  h: H,
  b: MarketInstrument,
  selected: boolean,
  f: MarketFormats,
  words: BlockMarketTerminalLabels,
) {
  const { theme } = h.reads;
  const price = b.candles.at(-1)?.close ?? b.previousClose;
  const history = b.recent;
  const ch = b.previousClose === 0 ? 0 : ((price - b.previousClose) / b.previousClose) * 100;
  const col = ch >= 0 ? theme.successFg : theme.errorFg;
  const bodyText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  return Pressable(h, {
    onPress: BlockMarketTerminalState.BlockMarketTerminalMessage.Selected({ symbol: b.id }),
    props: { pressedStyle: { opacity: 0.85 } },
  })
    .key(b.id)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop(
      'accessibilityLabel',
      BlockAnalytics.fill(words.watchRow, {
        symbol: b.id,
        name: b.name,
        price: f.money(price),
        direction: ch >= 0 ? words.upWord : words.downWord,
        pct: f.share(ch),
      }),
    )
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: selected ? theme.press : 'transparent',
    })
    .children(
      h.view
        .style({ flex: 1, minWidth: 0 })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children(b.id),
          h.text.prop('numberOfLines', 1).style(smallMuted).children(b.name),
        ),
      BlockMarketTerminalSvg.marketSparklineSvg(history, col),
      h.view
        .style({ alignItems: 'flex-end', gap: 2 })
        .children(
          h.text
            .style({ ...bodyText, fontWeight: '500' })
            .children(rollingNumber(h, { key: `w-${b.id}`, text: f.money(price) })),
          h.text
            .style({ ...smallMuted, color: col, fontVariant: ['tabular-nums'] })
            .children(f.pct(ch)),
        ),
    );
}

export function renderNativeOrderTicket(
  h: H,
  args: {
    readonly symbol: string;
    readonly side: string;
    readonly kind: string;
    readonly shares: string;
    readonly limit: string;
    readonly price: number;
    readonly sErr: string | null;
    readonly lErr: string | null;
    readonly valid: boolean;
    readonly total: number;
    readonly orders: ReadonlyArray<MarketOrder>;
    readonly pending: boolean;
    readonly notice: string;
    readonly f: MarketFormats;
    readonly words: BlockMarketTerminalLabels;
  },
) {
  const { words } = args;
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const bodyText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };
  const coralHex = theme.errorFg;
  const ready = args.valid && !args.pending;

  return [
    h.view
      .key('order-form')
      .style({
        borderTopWidth: 1,
        borderColor: theme.line,
        paddingTop: 16,
        gap: 12,
      })
      .children(
        h.text
          .style({ ...bodyText, fontWeight: '500' })
          .children(BlockAnalytics.fill(words.order, { symbol: args.symbol })),
        nativePillPicker(
          h,
          words.side,
          [
            { value: 'buy', label: words.buy },
            { value: 'sell', label: words.sell },
          ],
          args.side,
          (side) => BlockMarketTerminalState.BlockMarketTerminalMessage.Sided({ side }),
        ),
        nativePillPicker(
          h,
          words.orderType,
          [
            { value: 'market', label: words.market },
            { value: 'limit', label: words.limit },
          ],
          args.kind,
          (kind) => BlockMarketTerminalState.BlockMarketTerminalMessage.Kinded({ kind }),
        ),
        h.view.style({ flexDirection: 'row', gap: 12 }).children(
          h.view.style({ flex: 1, gap: 6 }).children(
            h.text.style(smallMuted).children(words.shares),
            input(h, {})
              .prop('keyboardType', 'numeric')
              .prop('accessibilityLabel', words.shares)
              .prop('value', args.shares)
              .on('input', ({ value }) =>
                BlockMarketTerminalState.BlockMarketTerminalMessage.TypedShares({ value }),
              ),
          ),
          h.view.style({ flex: 1, gap: 6 }).children(
            h.text
              .style(smallMuted)
              .children(args.kind === 'limit' ? words.limitPrice : words.marketPrice),
            args.kind === 'limit'
              ? input(h, {})
                  .prop('keyboardType', 'decimal-pad')
                  .prop('accessibilityLabel', words.limitPrice)
                  .prop('value', args.limit)
                  .on('input', ({ value }) =>
                    BlockMarketTerminalState.BlockMarketTerminalMessage.TypedLimit({ value }),
                  )
              : h.view.style({ height: 40, justifyContent: 'center' }).children(
                  h.text.style({ ...bodyText, fontWeight: '500' }).children(
                    rollingNumber(h, {
                      key: 'mt-market-price',
                      text: args.f.money(args.price),
                    }),
                  ),
                ),
          ),
        ),
        args.sErr !== null && h.text.style({ ...smallMuted, color: coralHex }).children(args.sErr),
        args.lErr !== null && h.text.style({ ...smallMuted, color: coralHex }).children(args.lErr),
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between' })
          .children(
            h.text.style({ ...bodyText, color: theme.fgMuted }).children(words.estimatedTotal),
            h.text
              .style({ ...bodyText, fontWeight: '500' })
              .children(rollingNumber(h, { key: 'mt-total', text: args.f.money(args.total) })),
          ),
        Pressable(h, {
          onPress: ready ? BlockMarketTerminalState.BlockMarketTerminalMessage.Placed() : undefined,
          props: { pressedStyle: { opacity: 0.9 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', args.side === 'sell' ? words.placeSell : words.placeBuy)
          .prop('accessibilityState', { disabled: !ready, busy: args.pending })
          .style({
            ...chrome.button.view,
            ...chrome.h9.view,
            ...chrome.primary.view,
            opacity: ready ? 1 : 0.4,
            width: '100%',
          })
          .children(
            h.text
              .style({ ...chrome.button.text, ...chrome.primary.text })
              .children(args.side === 'sell' ? words.placeSell : words.placeBuy),
          ),
      ),
    h.view
      .key('orders-wrap')
      .style({ paddingTop: 14, gap: 8 })
      .children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children(words.orders),
        args.notice !== '' &&
          h.text.prop('accessibilityLiveRegion', 'polite').style(smallMuted).children(args.notice),
        args.orders.length === 0
          ? h.text.style({ ...bodyText, color: theme.fgMuted }).children(words.noOrders)
          : args.orders.map((o) =>
              h.view
                .key(`order-${o.id}`)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.line,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                })
                .children(
                  h.view.children(
                    h.text.style({ ...bodyText, fontWeight: '500' }).children(
                      BlockAnalytics.fill(words.orderLine, {
                        side: o.side === 'buy' ? words.buy : words.sell,
                        shares: String(o.shares),
                        symbol: o.symbol,
                      }),
                    ),
                    h.text.style({ ...smallMuted, fontVariant: ['tabular-nums'] }).children(
                      BlockAnalytics.fill(
                        o.kind === 'limit' && o.status === 'open' ? words.limitAt : words.filledAt,
                        {
                          price: args.f.money(o.price),
                        },
                      ),
                    ),
                  ),
                  h.text
                    .style({
                      ...smallMuted,
                      fontWeight: '500',
                      color: o.status === 'filled' ? theme.successFg : theme.warningFg,
                    })
                    .children(o.status === 'filled' ? words.filled : words.waiting),
                ),
            ),
      ),
  ];
}
