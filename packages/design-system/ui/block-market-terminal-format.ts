export const MARKET_MIN_WINDOW = 8;
/** The chart's ranges in trading days, by the label that names each. */
export const MARKET_RANGES: ReadonlyArray<
  readonly ['month1' | 'month3' | 'month6' | 'year1', number]
> = [
  ['month1', 22],
  ['month3', 65],
  ['month6', 130],
  ['year1', 250],
];

export type MarketRow = {
  readonly date: Date;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
  readonly ma10: number | null;
  readonly ma40: number | null;
};

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** An ISO day as a local date, so it reads the same day in every time zone. */
export const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Prices, changes, volumes and days in the caller's locale and currency. */
export function marketFormats(locale: string | undefined, currency: string) {
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const change = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'always',
  });
  const pct = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'always',
  });
  const share = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const volume = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const monthDay = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  return {
    money: (n: number) => money.format(n),
    change: (n: number) => change.format(n),
    pct: (n: number) => pct.format(n / 100),
    /** A move's size, without its sign: `0.53%`. */
    share: (n: number) => share.format(Math.abs(n) / 100),
    volume: (n: number) => volume.format(n),
    plain: (n: number) => plain.format(n),
    monthDay: (d: Date) => monthDay.format(d),
  };
}
export type MarketFormats = ReturnType<typeof marketFormats>;

export function nicePriceTicks(lo: number, hi: number): ReadonlyArray<number> {
  const raw = (hi - lo) / 2.5;
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
  const step = steps.find((s) => s >= raw) ?? 100;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    out.push(Math.round(v * 100) / 100);
  }
  return out;
}

/** What is wrong with the shares typed, as the label that says it, or null. */
export function sharesError(text: string, maxShares: number) {
  if (text.trim() === '') {
    return 'sharesEmpty' as const;
  }
  const n = Number(text);
  if (!Number.isFinite(n)) {
    return 'sharesNumber' as const;
  }
  if (!Number.isInteger(n)) {
    return 'sharesWhole' as const;
  }
  if (n < 1) {
    return 'sharesMin' as const;
  }
  return n > maxShares ? ('sharesMax' as const) : null;
}

/** What is wrong with the limit price typed, as the label that says it, or null. */
export function limitError(text: string) {
  if (text.trim() === '') {
    return 'limitEmpty' as const;
  }
  const n = Number(text);
  if (!Number.isFinite(n)) {
    return 'limitNumber' as const;
  }
  if (n <= 0) {
    return 'limitPositive' as const;
  }
  return /^\d+(\.\d{1,2})?$/u.test(text.trim()) ? null : ('limitCents' as const);
}
