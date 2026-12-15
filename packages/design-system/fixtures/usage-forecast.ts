import { rng } from '@repo/design-system/fixtures/random';
import type { UsageMeter } from '@repo/design-system/ui/block-usage-forecast-options';

/** Sample metered usage for BlockUsageForecast, for the gallery, the tests and the journeys. */
const DAYS = 31;
const TODAY = 21;

type Sample = Omit<UsageMeter, 'actual' | 'days' | 'start'> & { readonly seed: number };

const samples: ReadonlyArray<Sample> = [
  {
    id: 'reminders',
    label: 'Reminders',
    noun: 'Text reminders',
    unit: 'messages',
    seed: 11,
    projected: 9495,
    low: 8782,
    high: 10_207,
    budget: 8000,
    budgetStep: 250,
    axisMax: 15_000,
    axisStep: 5000,
    overageRate: 0.03,
  },
  {
    id: 'video',
    label: 'Video',
    noun: 'Video visits',
    unit: 'minutes',
    seed: 17,
    projected: 39_517,
    low: 36_923,
    high: 42_112,
    budget: 45_000,
    budgetStep: 1000,
    axisMax: 60_000,
    axisStep: 20_000,
    overageRate: 0.04,
  },
  {
    id: 'forms',
    label: 'Forms',
    noun: 'Intake forms',
    unit: 'forms',
    seed: 23,
    projected: 3869,
    low: 3559,
    high: 4178,
    budget: 2000,
    budgetStep: 50,
    axisMax: 6000,
    axisStep: 2000,
    overageRate: 0.08,
  },
];

const used: Readonly<globalThis.Record<string, number>> = {
  reminders: 6256,
  video: 27_723,
  forms: 2460,
};

/** Cumulative usage for each day to today, rising a little faster toward today. */
function actualOf(seed: number, total: number): ReadonlyArray<number> {
  const next = rng(seed);
  const weights = globalThis.Array.from(
    { length: TODAY },
    (_, i) => (0.84 + 0.32 * (i / (TODAY - 1))) * (1 + (next() - 0.5) * 0.5),
  );
  let sum = 0;
  for (const w of weights) {
    sum += w;
  }
  let acc = 0;
  return weights.map((w, i) => {
    acc += (w / sum) * total;
    return i === TODAY - 1 ? total : acc;
  });
}

/** Three meters of a clinic's billing period, day 21 of 31, as a caller passes them. */
export const usageMeters: ReadonlyArray<UsageMeter> = samples.map(({ seed, ...meter }) => ({
  ...meter,
  start: '2026-10-11',
  days: DAYS,
  actual: actualOf(seed, used[meter.id] ?? 0),
}));
