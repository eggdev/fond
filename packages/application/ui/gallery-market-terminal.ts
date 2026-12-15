import type { Update } from '@repo/application/ui/update';
import { marketInstruments } from '@repo/design-system/fixtures/market-terminal';
import { rng } from '@repo/design-system/fixtures/random';
import type {
  MarketInstrument,
  MarketOrder,
  MarketOrderRequest,
} from '@repo/design-system/ui/block-market-terminal-options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const requestFields = {
  symbol: Schema.String,
  side: Schema.Literals(['buy', 'sell']),
  kind: Schema.Literals(['market', 'limit']),
  shares: Schema.Number,
  limit: Schema.optional(Schema.Number),
};

/** What the market page's server hears: a tick of the price feed, the Live switch, an order. */
const MarketIntent = UiSchema.TaggedEnum({
  Ticked: {},
  LiveChanged: { live: Schema.Boolean },
  OrderPlaced: requestFields,
  Answered: { id: Schema.Number },
});

const Quote = Schema.Struct({
  price: Schema.Number,
  high: Schema.Number,
  low: Schema.Number,
  volume: Schema.Number,
  recent: Schema.Array(Schema.Number),
});
const Order = Schema.Struct({
  ...requestFields,
  id: Schema.String,
  price: Schema.Number,
  status: Schema.Literals(['open', 'filled']),
});
const Model = Schema.Struct({
  live: Schema.Boolean,
  tick: Schema.Number,
  quotes: Schema.Array(Quote),
  orders: Schema.Array(Order),
  waiting: Schema.Array(
    Schema.Struct({ id: Schema.Number, request: Schema.Struct(requestFields) }),
  ),
  nextId: Schema.Number,
  notice: Schema.String,
});
type Model = typeof Model.Type;

const round2 = (n: number) => Math.round(n * 100) / 100;
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const sideWord = (side: 'buy' | 'sell') => (side === 'buy' ? 'Buy' : 'Sell');
const baseOf = (b: MarketInstrument | undefined) => b?.candles.at(-1)?.close ?? 0;

const initial: Model = {
  live: true,
  tick: 0,
  quotes: marketInstruments.map((b) => {
    const last = b.candles.at(-1);
    return {
      price: last?.close ?? b.previousClose,
      high: last?.high ?? b.previousClose,
      low: last?.low ?? b.previousClose,
      volume: last?.volume ?? 0,
      recent: b.recent,
    };
  }),
  orders: [],
  waiting: [],
  nextId: 1,
  notice: '',
};

const priceIn = (model: Model, symbol: string) =>
  model.quotes[marketInstruments.findIndex((b) => b.id === symbol)]?.price ?? 0;

/** The next second of the feed: each price drifts towards its close, open orders that cross fill. */
const ticked = (model: Model): Model => {
  const tick = model.tick + 1;
  const quotes = model.quotes.map((q, i) => {
    const base = baseOf(marketInstruments[i]);
    const r = rng(tick * 7919 + i * 104_729 + 13)();
    const drift = (r - 0.5) * 0.0018 + ((base - q.price) / base) * 0.03;
    const price = Math.min(base * 1.2, Math.max(base * 0.8, round2(q.price * (1 + drift))));
    return {
      price,
      high: Math.max(q.high, price),
      low: Math.min(q.low, price),
      volume: q.volume + 20_000,
      recent: [...q.recent.slice(-39), price],
    };
  });
  let { notice } = model;
  const next = { ...model, tick, quotes };
  const orders = model.orders.map((o) => {
    const p = priceIn(next, o.symbol);
    if (o.status !== 'open' || (o.side === 'buy' ? p > o.price : p < o.price)) {
      return o;
    }
    notice = `${sideWord(o.side)} order for ${o.shares} ${o.symbol} filled at ${usd.format(p)}.`;
    return { ...o, price: p, status: 'filled' as const };
  });
  return { ...next, orders, notice };
};

/** The exchange answers an order: a market order fills now, a limit order fills if it crosses. */
const answered = (model: Model, id: number): Model => {
  const entry = model.waiting.find((w) => w.id === id);
  if (entry === undefined) {
    return model;
  }
  const r = entry.request;
  const price = priceIn(model, r.symbol);
  const limit = r.limit ?? price;
  const fills = r.kind === 'market' || (r.side === 'buy' ? limit >= price : limit <= price);
  const order: MarketOrder = {
    id: `order-${id}`,
    side: r.side,
    symbol: r.symbol,
    shares: r.shares,
    price: fills ? price : limit,
    kind: r.kind,
    status: fills ? 'filled' : 'open',
  };
  return {
    ...model,
    orders: [order, ...model.orders].slice(0, 8),
    waiting: model.waiting.filter((w) => w !== entry),
    notice: `${sideWord(r.side)} order for ${r.shares} ${r.symbol} ${fills ? 'filled' : 'placed'}.`,
  };
};

const marketDef = Component.define({
  name: 'GalleryMarketTerminal',
  props: Schema.Struct({}),
  model: Model,
  message: MarketIntent,
});
const marketUpdate = marketDef.update({
  Ticked: ($) => ticked($.model),
  LiveChanged: ($, { live }) => $.evolve({ live }),
  // A new order clears the last answer, so the block's own "sent" line shows until this one fills.
  OrderPlaced: ($, { _tag, ...request }) =>
    $.evolve({
      notice: '',
      waiting: [...$.model.waiting, { id: $.model.nextId, request }],
      nextId: $.model.nextId + 1,
    }),
  Answered: ($, { id }) => answered($.model, id),
});

/**
 * The server of the market terminal page: a price feed that ticks each second
 * while Live is on, and an exchange that answers each order after 600 ms.
 */
export const marketSimulator = (name: string) => ({
  spec: { name, props: Schema.Struct({}), model: Model, message: MarketIntent } as const,
  state: {
    init: (): Model => initial,
    update: ($: Update<typeof marketDef>, m: typeof MarketIntent.Type) => marketUpdate($, m),
    subscriptions: ({ model }: { readonly model: Model }) => [
      model.live &&
        Subscription.make(`${name}-feed`, 'live', () =>
          Stream.tick('1000 millis').pipe(Stream.as(MarketIntent.Ticked())),
        ),
      ...model.waiting.map(({ id }) =>
        Subscription.make(`${name}-order`, id, (key) =>
          Stream.fromEffect(Effect.sleep(600)).pipe(Stream.as(MarketIntent.Answered({ id: key }))),
        ),
      ),
    ],
  },
  /** The live part of the block's options, from the server's state. */
  optionsOf: (model: Model) => ({
    instruments: marketInstruments.map((b, i): MarketInstrument => {
      const q = model.quotes[i];
      const last = b.candles.at(-1);
      if (q === undefined || last === undefined) {
        return b;
      }
      const today = { ...last, close: q.price, high: q.high, low: q.low, volume: q.volume };
      return { ...b, candles: [...b.candles.slice(0, -1), today], recent: q.recent };
    }),
    orders: model.orders,
    live: model.live,
    pendingOrder: model.waiting.length > 0,
    notice: model.notice,
    onLiveChange: (live: boolean) => MarketIntent.LiveChanged({ live }),
    onPlaceOrder: ({ limit, ...order }: MarketOrderRequest) =>
      MarketIntent.OrderPlaced({ ...order, ...(limit === undefined ? {} : { limit }) }),
  }),
});

/** What every frame of the page passes: the sample listings, or none while loading. */
export const marketOptions = (loaded = true) => ({
  currency: 'USD',
  locale: 'en-US',
  instruments: loaded ? marketInstruments : [],
  orders: [],
  live: false,
  empty: { title: 'No listings yet', description: 'Follow a stock to see its price here.' },
});
