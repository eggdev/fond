import type {
  GlobeCity,
  GlobePayment,
  GlobeRegion,
} from '@repo/design-system/ui/block-revenue-globe-options';

/** Sample day of card payments to a clinic group's head office, for BlockRevenueGlobe. */

const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

type RegionId = 'europe' | 'americas' | 'mea' | 'asia' | 'oceania';

type City = {
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
  readonly offset: number;
  readonly region: RegionId;
  readonly total: number;
  readonly count: number;
};

type Payment = {
  readonly city: number;
  readonly at: number;
  readonly amount: number;
};

const HEAD_OFFICE = { name: 'Larkfield', lon: -1.1, lat: 51.15 };
const NOW = 16 * 60 + 41;

const CITIES: ReadonlyArray<City> = [
  { name: 'London', lon: -0.13, lat: 51.5, offset: 0, region: 'europe', total: 3585, count: 38 },
  {
    name: 'Manchester',
    lon: -2.24,
    lat: 53.48,
    offset: 0,
    region: 'europe',
    total: 2470,
    count: 26,
  },
  { name: 'Dubai', lon: 55.3, lat: 25.2, offset: 4, region: 'mea', total: 2465, count: 26 },
  { name: 'Singapore', lon: 103.8, lat: 1.35, offset: 8, region: 'asia', total: 2285, count: 24 },
  { name: 'Madrid', lon: -3.7, lat: 40.4, offset: 1, region: 'europe', total: 2220, count: 24 },
  { name: 'Mumbai', lon: 72.9, lat: 19.1, offset: 5.5, region: 'asia', total: 2185, count: 23 },
  { name: 'Dublin', lon: -6.26, lat: 53.35, offset: 0, region: 'europe', total: 1200, count: 13 },
  { name: 'Paris', lon: 2.35, lat: 48.86, offset: 1, region: 'europe', total: 1500, count: 16 },
  { name: 'Berlin', lon: 13.4, lat: 52.5, offset: 1, region: 'europe', total: 1500, count: 16 },
  { name: 'Hong Kong', lon: 114.2, lat: 22.3, offset: 8, region: 'asia', total: 1300, count: 14 },
  { name: 'Tokyo', lon: 139.7, lat: 35.7, offset: 9, region: 'asia', total: 1200, count: 13 },
  { name: 'Seoul', lon: 127, lat: 37.5, offset: 9, region: 'asia', total: 1190, count: 13 },
  { name: 'Sydney', lon: 151.2, lat: -33.9, offset: 11, region: 'oceania', total: 1000, count: 11 },
  {
    name: 'Auckland',
    lon: 174.8,
    lat: -36.85,
    offset: 13,
    region: 'oceania',
    total: 640,
    count: 7,
  },
  {
    name: 'Toronto',
    lon: -79.4,
    lat: 43.7,
    offset: -5,
    region: 'americas',
    total: 1250,
    count: 13,
  },
  { name: 'New York', lon: -74, lat: 40.7, offset: -5, region: 'americas', total: 1500, count: 16 },
  {
    name: 'Chicago',
    lon: -87.6,
    lat: 41.9,
    offset: -6,
    region: 'americas',
    total: 1130,
    count: 12,
  },
  {
    name: 'Los Angeles',
    lon: -118.2,
    lat: 34.05,
    offset: -8,
    region: 'americas',
    total: 960,
    count: 10,
  },
  {
    name: 'Mexico City',
    lon: -99.1,
    lat: 19.4,
    offset: -6,
    region: 'americas',
    total: 780,
    count: 8,
  },
  {
    name: 'Sao Paulo',
    lon: -46.6,
    lat: -23.5,
    offset: -3,
    region: 'americas',
    total: 1050,
    count: 11,
  },
  { name: 'Johannesburg', lon: 28, lat: -26.2, offset: 2, region: 'mea', total: 1010, count: 11 },
  { name: 'Lagos', lon: 3.4, lat: 6.5, offset: 1, region: 'mea', total: 1045, count: 12 },
];

const split = (total: number, n: number, rand: () => number): number[] => {
  const weights = globalThis.Array.from({ length: n }, () => 0.45 + rand() * 1.1);
  const sum = weights.reduce((a, b) => a + b, 0);
  const spare = total - 20 * n;
  const out = weights.map((w) => 20 + Math.floor((w / sum) * spare));
  let left = total - out.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % n, left--) {
    out[i] = (out[i] ?? 0) + 1;
  }
  return out;
};

const times = (n: number, from: number, to: number, rand: () => number) => {
  const list: number[] = [];
  for (let k = 0; k < n; k++) {
    const hump = rand() < 0.5 ? 0.3 : 0.72;
    const u = Math.min(0.999, Math.max(0, hump + (rand() + rand() - 1) * 0.28));
    list.push(Math.round(from + u * (to - from)));
  }
  return list.toSorted((a, b) => a - b);
};

const span = (from: number, to: number) => [Math.max(0, from), Math.min(NOW, to)] as const;

const PAYMENTS: ReadonlyArray<Payment> = (() => {
  const out: Payment[] = [];
  for (const [ci, city] of CITIES.entries()) {
    const rand = rng(1000 + ci * 37);
    const open = 7 * 60 - city.offset * 60;
    const close = 21 * 60 - city.offset * 60;
    if (city.name === 'Dubai') {
      const [a, b] = span(open, 7 * 60 + 18);
      const first = split(900, 9, rand);
      for (const [k, at] of times(9, a, b, rand).entries()) {
        out.push({ city: ci, at, amount: first[k] ?? 0 });
      }
      const [c, d] = span(7 * 60 + 19, close);
      const rest = split(city.total - 900, city.count - 9, rand);
      for (const [k, at] of times(city.count - 9, c, d, rand).entries()) {
        out.push({ city: ci, at, amount: rest[k] ?? 0 });
      }
      continue;
    }
    const [a, b] = span(open, close);
    const amounts = split(city.total, city.count, rand);
    for (const [k, at] of times(city.count, a, b, rand).entries()) {
      out.push({ city: ci, at, amount: amounts[k] ?? 0 });
    }
  }
  return out.toSorted((x, y) => x.at - y.at);
})();

/** The head office the payments arrive at. */
export const globeHeadOffice = HEAD_OFFICE;

/** The time of day the sample stops: 16:41, in minutes after midnight. */
export const globeNow = NOW;

export const globeRegions: ReadonlyArray<GlobeRegion> = [
  { id: 'europe', label: 'Europe' },
  { id: 'americas', label: 'The Americas' },
  { id: 'mea', label: 'Middle East and Africa' },
  { id: 'asia', label: 'Asia' },
  { id: 'oceania', label: 'Oceania' },
];

export const globeCities: ReadonlyArray<GlobeCity> = CITIES.map((c) => ({
  id: c.name,
  name: c.name,
  lon: c.lon,
  lat: c.lat,
  region: c.region,
}));

export const globePayments: ReadonlyArray<GlobePayment> = PAYMENTS.map((p) => ({
  city: CITIES[p.city]?.name ?? '',
  at: p.at,
  amount: p.amount,
}));
