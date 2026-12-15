import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockMarketTerminalMeta = {
  component: 'blockMarketTerminal',
  whenNotToUse: [
    {
      when: 'A price to glance at on a dashboard, with no orders to place.',
      why: 'The terminal is for trading a listing: a chart, a watchlist and an order ticket fill the card.',
      instead: 'A stat with a sparkline, or a line chart of the price.',
    },
  ],
  aliases: ['trading terminal', 'stock ticker', 'candlestick chart', 'order ticket', 'watchlist'],
  example:
    "blockMarketTerminal(h, { key: 'market-terminal', instruments: marketInstruments, orders, currency: 'USD', live, onLiveChange, onPlaceOrder, empty: { title: 'No listings yet' } })",
} satisfies ComponentMeta;
