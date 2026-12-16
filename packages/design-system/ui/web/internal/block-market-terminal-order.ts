import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { MarketFormats } from '@repo/design-system/ui/block-market-terminal-format';
import type {
  BlockMarketTerminalLabels,
  MarketOrder,
} from '@repo/design-system/ui/block-market-terminal-options';
import * as BlockMarketTerminalState from '@repo/design-system/ui/block-market-terminal-state';
import { button } from '@repo/design-system/ui/web/button';
import { input } from '@repo/design-system/ui/web/input';
import * as BlockMarketTerminalParts from '@repo/design-system/ui/web/internal/block-market-terminal-parts';
import { blockMarketTerminalWeb as web } from '@repo/design-system/ui/web/internal/block-market-terminal.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockMarketTerminalState.BlockMarketTerminalMessage.Type>;

export function renderOrderTicket(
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
    readonly f: MarketFormats;
    readonly words: BlockMarketTerminalLabels;
  },
) {
  const { words } = args;
  // Ids from the component, so two terminals on one page keep their labels apart.
  const sharesId = h.id('market-shares');
  const priceId = h.id('market-price');
  return [
    h.form
      .key('order-form')
      .class(css(web.orderForm))
      .attr('novalidate', '')
      .on('submit', BlockMarketTerminalState.BlockMarketTerminalMessage.Placed(), {
        preventDefault: true,
      })
      .children(
        h.h3
          .class(css(web.sectionHeading))
          .children(BlockAnalytics.fill(words.order, { symbol: args.symbol })),
        BlockMarketTerminalParts.marketPillPicker(
          h,
          words.side,
          [
            { value: 'buy', label: words.buy },
            { value: 'sell', label: words.sell },
          ],
          args.side,
          (side) => BlockMarketTerminalState.BlockMarketTerminalMessage.Sided({ side }),
        ),
        BlockMarketTerminalParts.marketPillPicker(
          h,
          words.orderType,
          [
            { value: 'market', label: words.market },
            { value: 'limit', label: words.limit },
          ],
          args.kind,
          (kind) => BlockMarketTerminalState.BlockMarketTerminalMessage.Kinded({ kind }),
        ),
        h.div.class(css(web.orderGrid)).children(
          h.div.class(css(web.fieldCol)).children(
            h.label.attr('for', sharesId).class(css(web.fieldLabel)).children(words.shares),
            input(h, { className: css(web.orderInput) })
              .attrs({
                id: sharesId,
                type: 'text',
                inputmode: 'numeric',
                autocomplete: 'off',
                'aria-invalid': args.sErr === null ? undefined : 'true',
              })
              .value(args.shares)
              .on('input', ({ value }) =>
                BlockMarketTerminalState.BlockMarketTerminalMessage.TypedShares({ value }),
              ),
          ),
          h.div.class(css(web.fieldCol)).children(
            h.label
              .attr('for', priceId)
              .class(css(web.fieldLabel))
              .children(args.kind === 'limit' ? words.limitPrice : words.marketPrice),
            args.kind === 'limit'
              ? input(h, { className: css(web.orderInput) })
                  .attrs({
                    id: priceId,
                    type: 'text',
                    inputmode: 'decimal',
                    autocomplete: 'off',
                    'aria-invalid': args.lErr === null ? undefined : 'true',
                  })
                  .value(args.limit)
                  .on('input', ({ value }) =>
                    BlockMarketTerminalState.BlockMarketTerminalMessage.TypedLimit({ value }),
                  )
              : h.output
                  .attr('id', priceId)
                  .class(css(web.marketOut))
                  .children(
                    rollingNumber(h, {
                      key: 'mt-market-price',
                      text: args.f.money(args.price),
                    }),
                  ),
          ),
        ),
        args.sErr === null
          ? ''
          : h.p
              .attr('role', 'alert')
              .class(css(web.errText))
              .style({ color: 'var(--error-fg)' })
              .children(args.sErr),
        args.lErr === null
          ? ''
          : h.p
              .attr('role', 'alert')
              .class(css(web.errText))
              .style({ color: 'var(--error-fg)' })
              .children(args.lErr),
        h.p
          .class(css(web.totalRow))
          .children(
            h.span.class(css(web.totalLabel)).children(words.estimatedTotal),
            h.span
              .class(css(web.totalVal))
              .children(rollingNumber(h, { key: 'mt-total', text: args.f.money(args.total) })),
          ),
        button(h, {
          disabled: !args.valid,
          loading: args.pending,
          onPress: BlockMarketTerminalState.BlockMarketTerminalMessage.Placed(),
          className: css(web.submitBtn),
        })
          .attr('type', 'submit')
          .children(args.side === 'sell' ? words.placeSell : words.placeBuy),
      ),
    h.div
      .key('orders-wrap')
      .class(css(web.ordersWrap))
      .children(
        h.h3.class(css(web.sectionHeading)).children(words.orders),
        args.orders.length === 0
          ? h.p.class(css(web.emptyOrders)).children(words.noOrders)
          : h.ul.class(css(web.ordersList)).children(
              args.orders.map((o) =>
                h.li
                  .key(`order-${o.id}`)
                  .class(css(web.orderItem))
                  .children(
                    h.span.class(css(web.watchLead)).children(
                      h.span.class(css(web.orderTitle)).children(
                        BlockAnalytics.fill(words.orderLine, {
                          side: o.side === 'buy' ? words.buy : words.sell,
                          shares: String(o.shares),
                          symbol: o.symbol,
                        }),
                      ),
                      h.span.class(css(web.orderMeta)).children(
                        BlockAnalytics.fill(
                          o.kind === 'limit' && o.status === 'open'
                            ? words.limitAt
                            : words.filledAt,
                          {
                            price: args.f.money(o.price),
                          },
                        ),
                      ),
                    ),
                    h.span
                      .class(css(web.orderStatus))
                      .style({
                        background: `color-mix(in oklch, ${o.status === 'filled' ? 'var(--success-fg)' : 'var(--warning-fg)'} 16%, transparent)`,
                        color: o.status === 'filled' ? 'var(--success-fg)' : 'var(--warning-fg)',
                      })
                      .children(o.status === 'filled' ? words.filled : words.waiting),
                  ),
              ),
            ),
      ),
  ];
}
