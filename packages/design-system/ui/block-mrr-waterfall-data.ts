import type {
  WaterfallAccount,
  WaterfallKind,
} from '@repo/design-system/ui/block-mrr-waterfall-options';

export const WATERFALL_KIND_IDS: ReadonlyArray<WaterfallKind> = [
  'new',
  'upgrades',
  'returned',
  'downgrades',
  'left',
];

const sumAccounts = (xs: ReadonlyArray<WaterfallAccount>) => {
  let sum = 0;
  for (const x of xs) {
    sum += x.amount;
  }
  return sum;
};

const byMagnitude = (xs: ReadonlyArray<WaterfallAccount>) =>
  xs.toSorted((x, y) => Math.abs(y.amount) - Math.abs(x.amount));

export type WaterfallPeriod = {
  readonly start: number;
  readonly end: number;
  readonly accounts: Readonly<globalThis.Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>>;
  readonly amounts: Readonly<globalThis.Record<WaterfallKind, number>>;
};

/** A period's moves sorted by size, their sums and the ending revenue. */
export const periodOf = (
  start: number,
  moves: Readonly<globalThis.Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>>,
): WaterfallPeriod => {
  const accounts: Readonly<globalThis.Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>> = {
    new: byMagnitude(moves.new),
    upgrades: byMagnitude(moves.upgrades),
    returned: byMagnitude(moves.returned),
    downgrades: byMagnitude(moves.downgrades),
    left: byMagnitude(moves.left),
  };
  const amounts: Readonly<globalThis.Record<WaterfallKind, number>> = {
    new: sumAccounts(accounts.new),
    upgrades: sumAccounts(accounts.upgrades),
    returned: sumAccounts(accounts.returned),
    downgrades: sumAccounts(accounts.downgrades),
    left: sumAccounts(accounts.left),
  };
  const end =
    start + amounts.new + amounts.upgrades + amounts.returned + amounts.downgrades + amounts.left;
  return { start, end, accounts, amounts };
};

export type WaterfallStep = {
  readonly id: 'start' | WaterfallKind | 'end';
  readonly label: string;
  readonly from: number;
  readonly to: number;
  readonly amount: number;
  readonly tone: 'total' | 'gain' | 'loss';
};

/** The bridge: start, each kind's move in `kinds` order, and the end. */
export const stepsOf = (
  p: WaterfallPeriod,
  kinds: ReadonlyArray<{ readonly kind: WaterfallKind; readonly label: string }>,
  ends: { readonly start: string; readonly end: string },
): ReadonlyArray<WaterfallStep> => {
  const out: WaterfallStep[] = [
    { id: 'start', label: ends.start, from: 0, to: p.start, amount: p.start, tone: 'total' },
  ];
  let run = p.start;
  for (const { kind, label } of kinds) {
    const amount = p.amounts[kind];
    out.push({
      id: kind,
      label,
      from: run,
      to: run + amount,
      amount,
      tone: amount >= 0 ? 'gain' : 'loss',
    });
    run += amount;
  }
  out.push({ id: 'end', label: ends.end, from: 0, to: run, amount: run, tone: 'total' });
  return out;
};

/** A step size from the 1, 2, 5 series. */
export const niceStep = (raw: number): number => {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  let mult = 10;
  if (f < 1.5) {
    mult = 1;
  } else if (f < 3.5) {
    mult = 2;
  } else if (f < 7.5) {
    mult = 5;
  }
  return mult * pow;
};

export const WATERFALL_MAX_ROWS = 8;

export const pctChange = (current: number, before: number): number =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;
