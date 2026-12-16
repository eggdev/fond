import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMarketTerminalFormat from '@repo/design-system/ui/block-market-terminal-format';
import type { MarketRow } from '@repo/design-system/ui/block-market-terminal-format';
import { marketTerminalLabels } from '@repo/design-system/ui/block-market-terminal-options';
import type { BlockMarketTerminalOptions } from '@repo/design-system/ui/block-market-terminal-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMarketTerminalMessage = UiSchema.TaggedEnum({
  Lived: { on: Schema.Boolean },
  Selected: { symbol: Schema.String },
  Ranged: { win: Schema.Number },
  Zoomed: { factor: Schema.Number, anchor: Schema.Number },
  Panned: { by: Schema.Number },
  ZoomedTo: { from: Schema.Number, to: Schema.Number },
  Averaged: { which: Schema.String },
  Hovered: { index: Schema.Number },
  Sided: { side: Schema.String },
  Kinded: { kind: Schema.String },
  TypedShares: { value: Schema.String },
  TypedLimit: { value: Schema.String },
  Placed: {},
  MeasuredChart: { width: Schema.Number },
  Retried: {},
});

const BlockMarketTerminalEvents = UiSchema.TaggedEnum({
  SymbolChanged: { symbol: Schema.String },
  LiveChanged: { live: Schema.Boolean },
  OrderPlaced: {
    symbol: Schema.String,
    side: Schema.Literals(['buy', 'sell']),
    kind: Schema.Literals(['market', 'limit']),
    shares: Schema.Number,
    limit: Schema.optional(Schema.Number),
  },
  RetryAsked: {},
});

const Candle = Schema.Struct({
  date: Schema.String,
  open: Schema.Number,
  high: Schema.Number,
  low: Schema.Number,
  close: Schema.Number,
  volume: Schema.Number,
});

const Message = BlockMarketTerminalMessage;

export const blockMarketTerminalSpec = {
  name: 'BlockMarketTerminal',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    instruments: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        fullName: Schema.String,
        previousClose: Schema.Number,
        candles: Schema.Array(Candle),
        recent: Schema.Array(Schema.Number),
      }),
    ),
    orders: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        side: Schema.Literals(['buy', 'sell']),
        symbol: Schema.String,
        shares: Schema.Number,
        price: Schema.Number,
        kind: Schema.Literals(['market', 'limit']),
        status: Schema.Literals(['open', 'filled']),
      }),
    ),
    currency: Schema.String,
    live: Schema.Boolean,
    defaultSymbol: Schema.String,
    maxShares: Schema.Number,
    pendingOrder: Schema.Boolean,
    notice: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    symbol: Schema.String,
    win: Schema.Number,
    off: Schema.Number,
    ma10: Schema.Boolean,
    ma40: Schema.Boolean,
    hover: Schema.Number,
    side: Schema.String,
    kind: Schema.String,
    shares: Schema.String,
    limit: Schema.String,
    notice: Schema.String,
    chartWidth: Schema.Number,
  }),
  message: Message,
  events: BlockMarketTerminalEvents,
} as const;

type Props = typeof blockMarketTerminalSpec.props.Type;
type Instrument = Props['instruments'][number];

/** The listing picked, or the first. */
const bookOf = (props: Props, symbol: string): Instrument | undefined =>
  props.instruments.find((b) => b.id === symbol) ?? props.instruments[0];
/** The latest trade: today's candle's close. */
const priceOf = (b: Instrument | undefined) => b?.candles.at(-1)?.close ?? b?.previousClose ?? 0;
const daysOf = (props: Props, symbol: string) => bookOf(props, symbol)?.candles.length ?? 0;
/** The days the chart opens on until the person picks a range. */
const OPENING_WINDOW = 65;
/** The days in view: 0 in the model means no range picked yet, so late listings open on three months. */
const winOf = (props: Props, model: { readonly symbol: string; readonly win: number }) =>
  Math.min(model.win > 0 ? model.win : OPENING_WINDOW, daysOf(props, model.symbol));

const NO_BOOK: Instrument = {
  id: '',
  name: '',
  fullName: '',
  previousClose: 0,
  candles: [],
  recent: [],
};

/** Today's candle as a row, for the readout when no candle is in view. */
const todayOf = (book: Instrument, price: number): MarketRow => {
  const last = book.candles.at(-1);
  return {
    date: last === undefined ? new Date(0) : BlockMarketTerminalFormat.dayOf(last.date),
    open: last?.open ?? price,
    high: last?.high ?? price,
    low: last?.low ?? price,
    close: price,
    volume: last?.volume ?? 0,
    ma10: null,
    ma40: null,
  };
};

function computeOrderSummary(
  props: Props,
  model: typeof blockMarketTerminalSpec.model.Type,
  price: number,
) {
  const sErr = BlockMarketTerminalFormat.sharesError(model.shares, props.maxShares);
  const lErr = model.kind === 'limit' ? BlockMarketTerminalFormat.limitError(model.limit) : null;
  const valid = sErr === null && lErr === null;
  let unit = price;
  if (model.kind === 'limit') {
    unit = lErr === null ? Number(model.limit) : 0;
  }
  const total = sErr === null ? Number(model.shares) * unit : 0;
  return { sErr, lErr, valid, total };
}

const definition = Component.define(blockMarketTerminalSpec);

const blockMarketTerminalStateRaw = {
  init: definition.init(($) => ({
    symbol: bookOf($.props, $.props.defaultSymbol)?.id ?? '',
    win: 0,
    off: 0,
    ma10: true,
    ma40: true,
    hover: -1,
    side: 'buy',
    kind: 'market',
    shares: '10',
    limit: priceOf(bookOf($.props, $.props.defaultSymbol)).toFixed(2),
    notice: '',
    chartWidth: 320,
  })),
  update: definition.update({
    Lived: ($, { on }) => $.emit(BlockMarketTerminalEvents.LiveChanged({ live: on })),
    Selected: ($, { symbol }) =>
      $.evolve({
        symbol,
        hover: -1,
        off: 0,
        limit:
          $.model.kind === 'limit' ? priceOf(bookOf($.props, symbol)).toFixed(2) : $.model.limit,
      }).emit(BlockMarketTerminalEvents.SymbolChanged({ symbol })),
    Ranged: ($, { win }) =>
      $.evolve({ win: Math.min(win, daysOf($.props, $.model.symbol)), off: 0, hover: -1 }),
    Zoomed: ($, { factor, anchor }) => {
      const days = daysOf($.props, $.model.symbol);
      const was = winOf($.props, $.model);
      const win = BlockMarketTerminalFormat.clamp(
        Math.round(was * factor),
        BlockMarketTerminalFormat.MARKET_MIN_WINDOW,
        days,
      );
      if (win === was) {
        return $.model;
      }
      const start = days - $.model.off - was;
      const pivot = start + anchor * was;
      const nextStart = BlockMarketTerminalFormat.clamp(
        Math.round(pivot - anchor * win),
        0,
        days - win,
      );
      return $.evolve({ win, off: days - (nextStart + win), hover: -1 });
    },
    Panned: ($, { by }) => {
      const days = daysOf($.props, $.model.symbol);
      const win = winOf($.props, $.model);
      const start = BlockMarketTerminalFormat.clamp(days - $.model.off - win + by, 0, days - win);
      return $.evolve({ off: days - (start + win), hover: -1 });
    },
    ZoomedTo: ($, { from, to }) => {
      const days = daysOf($.props, $.model.symbol);
      const a = BlockMarketTerminalFormat.clamp(
        from,
        0,
        days - BlockMarketTerminalFormat.MARKET_MIN_WINDOW,
      );
      const b = BlockMarketTerminalFormat.clamp(
        to,
        a + BlockMarketTerminalFormat.MARKET_MIN_WINDOW,
        days,
      );
      return $.evolve({ win: b - a, off: days - b, hover: -1 });
    },
    Averaged: ($, { which }) =>
      which === '10' ? $.evolve({ ma10: !$.model.ma10 }) : $.evolve({ ma40: !$.model.ma40 }),
    Hovered: ($, { index }) => $.evolve({ hover: index }),
    Sided: ($, { side }) => $.evolve({ side }),
    Kinded: ($, { kind }) =>
      $.evolve({
        kind,
        limit:
          kind === 'limit' ? priceOf(bookOf($.props, $.model.symbol)).toFixed(2) : $.model.limit,
      }),
    TypedShares: ($, { value }) => $.evolve({ shares: value }),
    TypedLimit: ($, { value }) => $.evolve({ limit: value }),
    Placed: ($) => {
      const m = $.model;
      const words = BlockAnalytics.withLabels(marketTerminalLabels, $.props.labels);
      const { valid } = computeOrderSummary($.props, m, 0);
      if (!valid || $.props.pendingOrder) {
        return $.model;
      }
      const side = m.side === 'sell' ? 'sell' : 'buy';
      const kind = m.kind === 'limit' ? 'limit' : 'market';
      const shares = Number(m.shares);
      return $.evolve({
        notice: BlockAnalytics.fill(words.sent, {
          side: words[side],
          shares: String(shares),
          symbol: m.symbol,
        }),
      }).emit(
        BlockMarketTerminalEvents.OrderPlaced({
          symbol: m.symbol,
          side,
          kind,
          shares,
          ...(kind === 'limit' ? { limit: Number(m.limit) } : {}),
        }),
      );
    },
    Retried: ($) => $.emit(BlockMarketTerminalEvents.RetryAsked()),
    MeasuredChart: ($, { width }) =>
      width > 0 && Math.abs(width - $.model.chartWidth) >= 2
        ? $.evolve({ chartWidth: width })
        : $.model,
  }),
};

export type BlockMarketTerminalModel = typeof blockMarketTerminalSpec.model.Type;

/** Derived view model for `BlockMarketTerminal`, shared by web and native. */
export function blockMarketTerminalView(props: Props, model: BlockMarketTerminalModel) {
  const book = bookOf(props, model.symbol) ?? NO_BOOK;
  const days = book.candles.length;
  const price = priceOf(book);
  const change = price - book.previousClose;
  const pct = book.previousClose === 0 ? 0 : (change / book.previousClose) * 100;
  const up = change >= 0;
  const day = todayOf(book, price);
  const closes = book.candles.map((c) => c.close);
  const win = winOf(props, model);
  const start = Math.max(0, days - model.off - win);
  const end = days - model.off;

  const avg = (n: number, i: number) => {
    if (i < n - 1) {
      return null;
    }
    let s = 0;
    for (let k = i - n + 1; k <= i; k++) {
      s += closes[k] ?? 0;
    }
    return s / n;
  };

  const rows: MarketRow[] = [];
  for (let i = start; i < end; i++) {
    const c = book.candles[i];
    if (c === undefined) {
      continue;
    }
    rows.push({
      ...c,
      date: BlockMarketTerminalFormat.dayOf(c.date),
      ma10: avg(10, i),
      ma40: avg(40, i),
    });
  }

  const shown =
    model.hover >= 0 && model.hover < rows.length ? model.hover : Math.max(0, rows.length - 1);
  const read = rows[shown] ?? rows[0] ?? day;
  const readIndex = start + shown;
  let readPrev = read.open;
  if (readIndex > 0) {
    readPrev = closes[readIndex - 1] ?? read.open;
  }
  const readPct = readPrev === 0 ? 0 : ((read.close - readPrev) / readPrev) * 100;
  const activeRange =
    BlockMarketTerminalFormat.MARKET_RANGES.find(
      ([, n]) => n === (model.win > 0 ? model.win : OPENING_WINDOW) && model.off === 0,
    )?.[0] ?? '';

  const loPrice = Math.min(...rows.map((r) => r.low));
  const hiPrice = Math.max(...rows.map((r) => r.high));
  const padPrice = (hiPrice - loPrice || 1) * 0.06;
  const priceMin = loPrice - padPrice;
  const priceMax = hiPrice + padPrice;
  const priceTicks = BlockMarketTerminalFormat.nicePriceTicks(priceMin, priceMax);
  const words = BlockAnalytics.withLabels(marketTerminalLabels, props.labels);
  const { sErr, lErr, valid, total } = computeOrderSummary(props, model, price);
  const max = BlockAnalytics.count(props.locale)(props.maxShares);

  return {
    book,
    days,
    win,
    price,
    change,
    pct,
    up,
    day,
    start,
    rows,
    shown,
    read,
    readPct,
    activeRange,
    priceMin,
    priceMax,
    priceTicks,
    labels: words,
    sErr: sErr === null ? null : BlockAnalytics.fill(words[sErr], { max }),
    lErr: lErr === null ? null : words[lErr],
    valid,
    total,
    isEmpty: props.instruments.length === 0,
    /** The caller's announcement, or the ticket's own. */
    notice: props.notice === '' ? model.notice : props.notice,
  };
}

/** What `BlockMarketTerminal(h, options)` hands the component as props. */
export const blockMarketTerminalProps = <M>(options: BlockMarketTerminalOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  instruments: options.instruments,
  orders: options.orders,
  currency: options.currency,
  live: options.live,
  defaultSymbol: options.defaultSymbol ?? '',
  maxShares: options.maxShares ?? 100_000,
  pendingOrder: options.pendingOrder === true,
  notice: options.notice ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockMarketTerminalEmit = <M>(options: BlockMarketTerminalOptions<M>) => ({
  SymbolChanged: ({ symbol }: { readonly symbol: string }) => options.onSymbolChange?.(symbol),
  LiveChanged: ({ live }: { readonly live: boolean }) => options.onLiveChange?.(live),
  OrderPlaced: (order: typeof BlockMarketTerminalEvents.Type & { readonly _tag: 'OrderPlaced' }) =>
    options.onPlaceOrder?.({
      symbol: order.symbol,
      side: order.side,
      kind: order.kind,
      shares: order.shares,
      ...(order.limit === undefined ? {} : { limit: order.limit }),
    }),
  RetryAsked: () => options.onRetry?.(),
});

type BlockMarketTerminalStateUpdate = Component.Update<
  typeof blockMarketTerminalSpec.model.Type,
  typeof blockMarketTerminalSpec.message.Type,
  typeof BlockMarketTerminalEvents.Type,
  Props
>;

export const blockMarketTerminalState = {
  ...blockMarketTerminalStateRaw,
  update: (
    $: BlockMarketTerminalStateUpdate,
    message: typeof blockMarketTerminalSpec.message.Type,
  ) => blockMarketTerminalStateRaw.update($, message),
};
