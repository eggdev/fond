import { rng } from '@repo/design-system/fixtures/random';
import type { SmallMultiplesSeries } from '@repo/design-system/ui/block-small-multiples-options';

/** Sample weekly bookings at eight clinics for BlockSmallMultiples, for the gallery, the tests and the journeys. */
const WEEKS = 26;

type ClinicSpec = {
  readonly name: string;
  readonly latest: number;
  readonly growth: number;
  readonly lo: number;
  readonly hi: number;
  readonly seed: number;
  readonly wobble: number;
};

const SPECS: ReadonlyArray<ClinicSpec> = [
  {
    name: 'Harbour Street',
    latest: 536,
    growth: 29.8,
    lo: 398,
    hi: 556,
    seed: 3,
    wobble: 0.12,
  },
  {
    name: 'Orchard Road',
    latest: 321,
    growth: -9.1,
    lo: 308,
    hi: 368,
    seed: 8,
    wobble: 0.5,
  },
  {
    name: 'Mill Lane',
    latest: 295,
    growth: -0.7,
    lo: 269,
    hi: 319,
    seed: 14,
    wobble: 0.55,
  },
  {
    name: 'Northgate',
    latest: 270,
    growth: 42.9,
    lo: 179,
    hi: 280,
    seed: 21,
    wobble: 0.1,
  },
  {
    name: 'Castle Hill',
    latest: 243,
    growth: -11.6,
    lo: 232,
    hi: 294,
    seed: 30,
    wobble: 0.22,
  },
  {
    name: 'Riverside',
    latest: 234,
    growth: -1.3,
    lo: 221,
    hi: 253,
    seed: 37,
    wobble: 0.6,
  },
  {
    name: 'The Quay',
    latest: 211,
    growth: 48.6,
    lo: 134,
    hi: 220,
    seed: 41,
    wobble: 0.1,
  },
  {
    name: 'Elm Park',
    latest: 160,
    growth: 61.6,
    lo: 92,
    hi: 167,
    seed: 52,
    wobble: 0.1,
  },
];

function buildClinic(spec: ClinicSpec): SmallMultiplesSeries {
  const rand = rng(spec.seed * 977);
  const first = Math.round(spec.latest / (1 + spec.growth / 100));
  const raw: number[] = [];
  for (let k = 1; k < WEEKS - 1; k++) {
    const t = k / (WEEKS - 1);
    const trend = spec.growth >= 0 ? t : 1 - t * 0.35;
    raw.push(trend + (rand() - 0.5) * 2 * spec.wobble);
  }
  const rmin = Math.min(...raw);
  const rmax = Math.max(...raw);
  const span = rmax - rmin || 1;
  const mid = raw.map((r) => Math.round(spec.lo + ((r - rmin) / span) * (spec.hi - spec.lo)));
  return {
    id: spec.name.toLowerCase().replaceAll(' ', '-'),
    name: spec.name,
    values: [first, ...mid, spec.latest],
  };
}

/** Eight clinics' weekly bookings, as a caller passes them. */
export const clinicSeries: ReadonlyArray<SmallMultiplesSeries> = SPECS.map(buildClinic);

/** The first day of each of the 26 weeks, from May 4, 2026. */
export const clinicWeeks: ReadonlyArray<string> = globalThis.Array.from(
  { length: WEEKS },
  (_, k) => {
    const d = new Date(2026, 4, 4 + k * 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
);
