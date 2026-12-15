import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One trading day of a listing; `date` is an ISO day such as `2025-10-31`. The last is today. */
export type MarketCandle = {
  readonly date: string;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  /** Shares traded. */
  readonly volume: number;
};

/** A listing: its daily candles, the last one live, and its recent trades for the sparkline. */
export type MarketInstrument = {
  /** The ticker, such as `FERN`. */
  readonly id: string;
  readonly name: string;
  /** The name with the exchange, for the heading. */
  readonly fullName: string;
  /** Yesterday's close: today's change is measured from it. */
  readonly previousClose: number;
  readonly candles: ReadonlyArray<MarketCandle>;
  readonly recent: ReadonlyArray<number>;
};

/** An order the caller holds; `price` is the fill price, or the limit while open. */
export type MarketOrder = {
  readonly id: string;
  readonly side: 'buy' | 'sell';
  readonly symbol: string;
  readonly shares: number;
  readonly price: number;
  readonly kind: 'market' | 'limit';
  readonly status: 'open' | 'filled';
};

/** What the person asks for when they place an order. `limit` is set for a limit order. */
export type MarketOrderRequest = {
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly kind: 'market' | 'limit';
  readonly shares: number;
  readonly limit?: number | undefined;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export const marketTerminalLabels = {
  ...BlockAnalytics.blockStatusLabels,
  title: 'Market',
  up: 'Up',
  down: 'Down',
  upWord: 'up',
  downWord: 'down',
  today: '{change} ({pct}) today',
  open: 'Open',
  high: 'High',
  low: 'Low',
  close: 'Close',
  volume: 'Volume',
  readout: '{date}  O {open}  H {high}  L {low}  C {close}  {pct}',
  live: 'Live',
  livePrices: 'Live prices',
  range: 'Range',
  month1: '1M',
  month3: '3M',
  month6: '6M',
  year1: '1Y',
  average10: '10 day average',
  average40: '40 day average',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  chart: 'Candlestick chart for {symbol}',
  chartKeys:
    'Left and right arrows move along the candles, plus and minus zoom, page up and page down pan, zero resets.',
  watchlist: 'Watchlist',
  watchRow: '{symbol}, {name}, {price}, {direction} {pct}',
  order: 'Order {symbol}',
  side: 'Side',
  buy: 'Buy',
  sell: 'Sell',
  orderType: 'Order type',
  market: 'Market',
  limit: 'Limit',
  shares: 'Shares',
  limitPrice: 'Limit price',
  marketPrice: 'Market price',
  estimatedTotal: 'Estimated total',
  placeBuy: 'Place buy order',
  placeSell: 'Place sell order',
  orders: 'Orders',
  noOrders: 'No orders yet. Place one above.',
  orderLine: '{side} {shares} {symbol}',
  limitAt: 'Limit {price}',
  filledAt: 'At {price}',
  filled: 'Filled',
  waiting: 'Open',
  sent: '{side} order for {shares} {symbol} sent.',
  sharesEmpty: 'Enter a number of shares.',
  sharesNumber: 'Shares must be a number.',
  sharesWhole: 'Shares must be a whole number.',
  sharesMin: 'Shares must be at least 1.',
  sharesMax: 'Orders are limited to {max} shares.',
  limitEmpty: 'Enter a limit price.',
  limitNumber: 'The limit price must be a number.',
  limitPositive: 'The limit price must be above zero.',
  limitCents: 'Use at most two decimal places.',
};
export type BlockMarketTerminalLabels = typeof marketTerminalLabels;

/**
 * The options of `BlockMarketTerminal`: listings with a candlestick chart, a
 * watchlist and an order ticket. The caller streams the prices and holds the
 * orders; the chart's range, zoom and the ticket's fields stay inside. Web and
 * native take the same shape.
 */
export type BlockMarketTerminalOptions<M> = BlockStatusOptions<M> & {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly instruments: ReadonlyArray<MarketInstrument>;
  readonly orders: ReadonlyArray<MarketOrder>;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  /** Whether prices stream; the Live switch asks to change it through `onLiveChange`. */
  readonly live: boolean;
  /** The listing it opens on. Left out, the first. */
  readonly defaultSymbol?: string | undefined;
  /** The most shares one order may ask for. Defaults to 100,000. */
  readonly maxShares?: number | undefined;
  /** An order is on its way: the ticket waits. */
  readonly pendingOrder?: boolean | undefined;
  /** What the caller announces, such as an order that filled. It wins over the ticket's own line, so clear it when a new order is placed. */
  readonly notice?: string | undefined;
  readonly onSymbolChange?: ((symbol: string) => M | undefined) | undefined;
  readonly onLiveChange?: ((live: boolean) => M | undefined) | undefined;
  readonly onPlaceOrder?: ((order: MarketOrderRequest) => M | undefined) | undefined;
  readonly labels?: Partial<BlockMarketTerminalLabels> | undefined;
};
