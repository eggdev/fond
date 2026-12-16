import type { HorizonSeriesInput } from '@repo/design-system/ui/block-horizon-chart-options';

/** Sample daily bookings of twelve appointment types for BlockHorizonChart, for the gallery, the tests and the journeys. */
const DAYS = 84;

type HorizonSpec = {
  readonly name: string;
  readonly last: number;
  readonly gap: number;
};

const SPECS: ReadonlyArray<HorizonSpec> = [
  { name: 'Blood test', last: 21, gap: 5 },
  { name: 'Check-up', last: 17, gap: -26 },
  { name: 'Counselling', last: 14, gap: -9 },
  { name: 'Dental hygiene', last: 25, gap: 2 },
  { name: 'Eye test', last: 27, gap: 22 },
  { name: 'Follow-up', last: 52, gap: 4 },
  { name: 'Hearing test', last: 16, gap: -16 },
  { name: 'Nutrition', last: 13, gap: -23 },
  { name: 'Physiotherapy', last: 19, gap: -50 },
  { name: 'Podiatry', last: 14, gap: 16 },
  { name: 'Skin check', last: 8, gap: -43 },
  { name: 'Vaccination', last: 11, gap: -48 },
];

const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1_664_525 + 1_013_904_223) >>> 0;
    return s / 0x1_00_00_00_00;
  };
};

const build = (spec: HorizonSpec, seed: number): HorizonSeriesInput => {
  const rand = rng(seed * 7919);
  const p1 = 18 + rand() * 12;
  const p2 = 7 + rand() * 5;
  const a1 = 0.2 + rand() * 0.12;
  const a2 = 0.07 + rand() * 0.06;
  const f1 = rand() * Math.PI * 2;
  const f2 = rand() * Math.PI * 2;
  const base = spec.last / (1 + spec.gap / 100);
  const values: number[] = [];
  for (let i = 0; i < DAYS - 1; i++) {
    const dev =
      a1 * Math.sin((i / p1) * Math.PI * 2 + f1) +
      a2 * Math.sin((i / p2) * Math.PI * 2 + f2) +
      (rand() - 0.5) * 0.2;
    values.push(Math.max(1, Math.round(base * (1 + dev))));
  }
  const target = Math.round(spec.last * (DAYS / (1 + spec.gap / 100) - 1));
  let sum = 0;
  for (const v of values) {
    sum += v;
  }
  let diff = target - sum;
  let at = 3;
  while (diff !== 0) {
    const step = diff > 0 ? 1 : -1;
    const cur = values[at] ?? 1;
    if (cur + step >= 1) {
      values[at] = cur + step;
      diff -= step;
    }
    at = (at + 7) % (DAYS - 1);
  }
  values.push(spec.last);
  return { id: spec.name.toLowerCase().replaceAll(' ', '-'), name: spec.name, values };
};

/** Twelve appointment types' daily bookings, as a caller passes them. */
export const horizonSeries: ReadonlyArray<HorizonSeriesInput> = SPECS.map((s, i) =>
  build(s, i + 1),
);

/** The first day of the series. */
export const horizonStart = '2026-08-09';
