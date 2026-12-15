import { rng } from '@repo/design-system/fixtures/random';
import type {
  ChoroplethMetric,
  ChoroplethRegion,
} from '@repo/design-system/ui/block-choropleth-explorer-options';

/** Sample service regions for BlockChoroplethExplorer: 14 regions on a hex grid, last 30 days. */
type Clinic = {
  readonly name: string;
  readonly bookings: number;
  readonly noShows: number;
  readonly wait: number;
};

type Region = {
  readonly name: string;
  readonly bookings: number;
  readonly noShows: number;
  readonly wait: number;
  readonly col: number;
  readonly row: number;
  readonly clinics: ReadonlyArray<Clinic>;
};

const ROSTER: ReadonlyArray<readonly [string, number, number, number, number, number]> = [
  ['Kestrel Down', 1926, 8.1, 4.1, 2.5, 0],
  ['Brackenmoor', 1840, 5.9, 3.7, 2.5, 2],
  ['Greyholm', 1487, 8.4, 4.6, 3.5, 0],
  ['Calder Reach', 1467, 7.5, 3.8, 2, 1],
  ['Eastfold', 1464, 7.6, 4, 4, 1],
  ['Larchfield', 1435, 6.8, 3.4, 3.5, 2],
  ['Pennant Hill', 1323, 8.4, 4.4, 3, 1],
  ['Marrow Bay', 1122, 8.8, 4.9, 4.5, 2],
  ['Fenshore', 1096, 9.3, 5.2, 4, 3],
  ['Aldervale', 991, 7, 3.6, 1.5, 0],
  ['Nethercombe', 931, 5.3, 2.9, 1, 1],
  ['Dunmere', 858, 6.6, 3.3, 1.5, 2],
  ['Harrowmead', 834, 5.6, 3.1, 2, 3],
  ['Oakhaven', 527, 7.3, 3.9, 3, 3],
];

const FIRST = [
  'Copper',
  'Heron',
  'Foundry',
  'Linden',
  'Marsh',
  'Quarry',
  'Willow',
  'Harbor',
  'Cedar',
  'Ash',
  'Mill',
  'Bridge',
  'Ridge',
  'Stone',
  'Fern',
  'Cobble',
];
const SECOND = [
  'Row',
  'Court',
  'Yard',
  'Lane',
  'Gate',
  'Walk',
  'Green',
  'Place',
  'Square',
  'Cross',
];

function clinicsOf(
  seed: number,
  name: string,
  bookings: number,
  noShows: number,
  wait: number,
): ReadonlyArray<Clinic> {
  if (name === 'Brackenmoor') {
    return [
      { name: 'Copper Row', bookings: 579, noShows: 11.36, wait: 4.9 },
      { name: 'Heron Court', bookings: 596, noShows: 3.44, wait: 2.2 },
      { name: 'Foundry Yard', bookings: 665, noShows: 3.36, wait: 3.9 },
    ];
  }
  const rand = rng(seed * 104_729);
  const count = 2 + Math.floor(rand() * 3);
  const shares = globalThis.Array.from({ length: count }, () => 0.6 + rand() * 0.8);
  const total = shares.reduce((a, b) => a + b, 0);
  const counts = shares.map((s) => Math.round((s / total) * bookings));
  counts[count - 1] = bookings - counts.slice(0, -1).reduce((a, b) => a + b, 0);
  const names = new Set<string>();
  while (names.size < count) {
    names.add(
      `${FIRST[Math.floor(rand() * FIRST.length)]} ${SECOND[Math.floor(rand() * SECOND.length)]}`,
    );
  }
  const nsNoise = counts.map(() => (rand() - 0.5) * 6);
  const waitNoise = counts.map(() => (rand() - 0.5) * 2.4);
  const shift = (noise: ReadonlyArray<number>) =>
    noise.reduce((a, n, i) => a + n * (counts[i] ?? 0), 0) / bookings;
  const nsShift = shift(nsNoise);
  const waitShift = shift(waitNoise);
  return [...names].map((n, i) => ({
    name: n,
    bookings: counts[i] ?? 0,
    noShows: Math.max(1, noShows + (nsNoise[i] ?? 0) - nsShift),
    wait: Math.max(0.8, wait + (waitNoise[i] ?? 0) - waitShift),
  }));
}

const REGIONS: ReadonlyArray<Region> = ROSTER.map(
  ([name, bookings, noShows, wait, col, row], i) => ({
    name,
    bookings,
    noShows,
    wait,
    col,
    row,
    clinics: clinicsOf(i + 1, name, bookings, noShows, wait),
  }),
);

const valuesOf = (c: Clinic) => ({ bookings: c.bookings, noshows: c.noShows, wait: c.wait });

export const choroplethRegions: ReadonlyArray<ChoroplethRegion> = REGIONS.map((r, i) => ({
  id: `region-${i}`,
  name: r.name,
  col: r.col,
  row: r.row,
  values: valuesOf(r),
  places: r.clinics.map((c, k) => ({ id: `region-${i}-${k}`, name: c.name, values: valuesOf(c) })),
}));

const totalBookings = REGIONS.reduce((a, r) => a + r.bookings, 0);
const weighted = (pick: (r: Region) => number) =>
  REGIONS.reduce((a, r) => a + pick(r) * r.bookings, 0) / totalBookings;

export const choroplethMetrics: ReadonlyArray<ChoroplethMetric> = [
  {
    id: 'bookings',
    label: 'Bookings',
    kind: 'count',
    listTitle: 'Bookings by region',
    summary: `${totalBookings.toLocaleString('en-US')} bookings, last 30 days`,
  },
  {
    id: 'noshows',
    label: 'No-shows',
    kind: 'percent',
    listTitle: 'No-shows by region',
    summary: `${weighted((r) => r.noShows).toFixed(1)}% of bookings were no-shows`,
  },
  {
    id: 'wait',
    label: 'Wait',
    kind: 'decimal',
    unit: '{n} days',
    listTitle: 'Wait by region',
    summary: `${weighted((r) => r.wait).toFixed(1)} days average wait`,
  },
];
