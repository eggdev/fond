import { rng } from '@repo/design-system/fixtures/random';
import type { MarketInstrument } from '@repo/design-system/ui/block-market-terminal-options';

/** Sample listings for BlockMarketTerminal: 250 trading days of five health stocks to Oct 31, 2025. */
const MARKET_DAYS = 250;

type MarketSpec = {
  readonly id: string;
  readonly short: string;
  readonly long: string;
  readonly price: number;
  readonly pct: number;
  readonly seed: number;
  readonly volume: number;
  readonly anchors: ReadonlyArray<readonly [number, number]>;
  readonly sigma: number;
  readonly open: number | null;
  readonly high: number | null;
  readonly low: number | null;
};

type MarketCandle = {
  readonly date: Date;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
};

type MarketBook = {
  readonly spec: MarketSpec;
  readonly prev: number;
  readonly candles: ReadonlyArray<MarketCandle>;
};

const genericAnchors = (p: number, k: number): ReadonlyArray<readonly [number, number]> => [
  [0, p * (0.84 + 0.02 * k)],
  [80, p * (0.93 - 0.02 * k)],
  [160, p * (0.9 + 0.03 * k)],
  [220, p * (1.03 - 0.02 * k)],
  [249, p],
];

const MARKET_SPECS: ReadonlyArray<MarketSpec> = [
  {
    id: 'FERN',
    short: 'Fernhill Health',
    long: 'Fernhill Health, Northbridge exchange',
    price: 182.85,
    pct: -0.2346,
    seed: 7,
    volume: 49.6,
    sigma: 0.0075,
    open: 183.43,
    high: 184.2,
    low: 182.85,
    anchors: [
      [0, 138],
      [60, 146],
      [120, 156],
      [165, 166],
      [185, 171.3],
      [190, 171.4],
      [196, 172.7],
      [202, 173],
      [206, 173.2],
      [210, 172.4],
      [213, 175],
      [216, 176.4],
      [218, 177.7],
      [221, 178],
      [225, 178.3],
      [227, 179.6],
      [231, 181.4],
      [232, 184],
      [234, 184.3],
      [236, 184],
      [238, 182.8],
      [240, 182.2],
      [243, 183.2],
      [246, 182.8],
      [249, 182.85],
    ],
  },
  {
    id: 'MDBK',
    short: 'Meadowbrook Care',
    long: 'Meadowbrook Care',
    price: 58.28,
    pct: 0.53,
    seed: 19,
    volume: 12.4,
    sigma: 0.011,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(58.28, 0),
  },
  {
    id: 'ORCD',
    short: 'Orchard Diagnostics',
    long: 'Orchard Diagnostics',
    price: 31.15,
    pct: 1.2,
    seed: 31,
    volume: 8.1,
    sigma: 0.013,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(31.15, 1),
  },
  {
    id: 'QYSD',
    short: 'Quayside Dental',
    long: 'Quayside Dental',
    price: 104.81,
    pct: -1.38,
    seed: 43,
    volume: 6.7,
    sigma: 0.012,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(104.81, -1),
  },
  {
    id: 'NGLB',
    short: 'Northgate Labs',
    long: 'Northgate Labs',
    price: 13.9,
    pct: -0.81,
    seed: 57,
    volume: 3.3,
    sigma: 0.015,
    open: null,
    high: null,
    low: null,
    anchors: genericAnchors(13.9, 2),
  },
];

const round2 = (n: number) => Math.round(n * 100) / 100;

const END_DATE = new Date(2025, 9, 31);
const DATES: ReadonlyArray<Date> = globalThis.Array.from(
  { length: MARKET_DAYS },
  (_, i) =>
    new Date(
      END_DATE.getFullYear(),
      END_DATE.getMonth(),
      END_DATE.getDate() - (MARKET_DAYS - 1 - i),
    ),
);

function trendAt(anchors: ReadonlyArray<readonly [number, number]>, i: number): number {
  for (let k = 1; k < anchors.length; k++) {
    const a1 = anchors[k];
    const a0 = anchors[k - 1];
    if (a1 === undefined || a0 === undefined) {
      continue;
    }
    const [x1, y1] = a1;
    const [x0, y0] = a0;
    if (i <= x1) {
      return y0 + ((y1 - y0) * (i - x0)) / (x1 - x0 || 1);
    }
  }
  return anchors.at(-1)?.[1] ?? 0;
}

function buildBook(spec: MarketSpec): MarketBook {
  const rand = rng(spec.seed * 7919);
  const prev = round2(spec.price / (1 + spec.pct / 100));
  const closes: number[] = [];
  let wobble = 0;
  for (let i = 0; i < MARKET_DAYS; i++) {
    const base = trendAt(spec.anchors, i);
    wobble = wobble * 0.55 + (rand() - 0.5) * 2 * spec.sigma * base;
    let closeVal = base + wobble;
    if (i === MARKET_DAYS - 1) {
      closeVal = spec.price;
    } else if (i === MARKET_DAYS - 2) {
      closeVal = prev;
    }
    closes.push(round2(closeVal));
  }
  const candles: MarketCandle[] = closes.map((close, i) => {
    const before = i === 0 ? close * 0.998 : (closes[i - 1] ?? close);
    const last = i === MARKET_DAYS - 1;
    const open = last
      ? (spec.open ?? round2(prev * 1.001))
      : round2(before + (rand() - 0.5) * spec.sigma * close * 0.5);
    const reach = spec.sigma * close;
    const high = last
      ? (spec.high ?? round2(Math.max(open, close) * 1.003))
      : round2(Math.max(open, close) + rand() * reach * 0.8);
    const low = last
      ? (spec.low ?? round2(Math.min(open, close) * 0.997))
      : round2(Math.min(open, close) - rand() * reach * 0.8);
    const move = Math.abs(close - open) / (spec.sigma * close);
    const volume = last
      ? spec.volume
      : spec.volume * (0.62 + 0.55 * rand()) * (1 + 0.18 * Math.min(move, 3));
    return { date: DATES[i] ?? END_DATE, open, high, low, close, volume };
  });
  return { spec, prev, candles };
}

function startHistory(b: MarketBook): ReadonlyArray<number> {
  const rand = rng(b.spec.seed * 31);
  const out: number[] = [];
  let v = b.prev;
  for (let i = 0; i < 30; i++) {
    v += (rand() - 0.5) * 0.012 * b.spec.price + (b.spec.price - v) * 0.06;
    out.push(v);
  }
  out.push(b.spec.price);
  return out.map(round2);
}

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The listings, with volumes in shares and the day's recent trades for each sparkline. */
export const marketInstruments: ReadonlyArray<MarketInstrument> = MARKET_SPECS.map((spec) => {
  const book = buildBook(spec);
  return {
    id: spec.id,
    name: spec.short,
    fullName: spec.long,
    previousClose: book.prev,
    candles: book.candles.map((c) => ({ ...c, date: isoDay(c.date), volume: c.volume * 1e6 })),
    recent: startHistory(book),
  };
});
