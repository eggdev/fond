import * as BlockRevenueGlobeGeo from '@repo/design-system/ui/block-revenue-globe-geo';
import type {
  GlobeCity,
  GlobePayment,
  GlobeRegion,
} from '@repo/design-system/ui/block-revenue-globe-options';

export type Tally = {
  readonly revenue: number;
  readonly count: number;
  readonly byCity: ReadonlyArray<{ readonly revenue: number; readonly count: number }>;
};

/**
 * The caller's day as the globe reads it: payments in time order with their
 * city's index, running totals at any minute, and each hour's sum and lead
 * region.
 */
export function globeOf(input: {
  readonly cities: ReadonlyArray<GlobeCity>;
  readonly regions: ReadonlyArray<GlobeRegion>;
  readonly payments: ReadonlyArray<GlobePayment>;
  readonly headOffice: { readonly lon: number; readonly lat: number };
}) {
  const { cities, regions } = input;
  const index = new Map(cities.map((c, i) => [c.id, i]));
  const payments = input.payments
    .map((p) => ({ city: index.get(p.city) ?? -1, at: p.at, amount: p.amount }))
    .filter((p) => p.city >= 0)
    .toSorted((x, y) => x.at - y.at);
  /** A region's categorical slot: its place in the regions given. */
  const slotOf = (region: string) =>
    Math.max(
      0,
      regions.findIndex((r) => r.id === region),
    ) + 1;
  const tally = (t: number): Tally => {
    const byCity = cities.map(() => ({ revenue: 0, count: 0 }));
    let revenue = 0;
    let count = 0;
    for (const p of payments) {
      if (p.at > t) {
        break;
      }
      const bucket = byCity[p.city];
      if (bucket !== undefined) {
        bucket.revenue += p.amount;
        bucket.count++;
      }
      revenue += p.amount;
      count++;
    }
    return { revenue, count, byCity };
  };
  const hourly = (t: number) => {
    const sums = globalThis.Array.from({ length: 24 }, () => 0);
    const byRegion = globalThis.Array.from({ length: 24 }, () => new Map<string, number>());
    for (const p of payments) {
      if (p.at > t) {
        break;
      }
      const hr = Math.min(23, Math.floor(p.at / 60));
      sums[hr] = (sums[hr] ?? 0) + p.amount;
      const region = cities[p.city]?.region ?? '';
      const map = byRegion[hr];
      map?.set(region, (map.get(region) ?? 0) + p.amount);
    }
    const lead = byRegion.map((map) => {
      let best = regions[0]?.id ?? '';
      let top = -1;
      for (const [r, v] of map.entries()) {
        if (v > top) {
          best = r;
          top = v;
        }
      }
      return best;
    });
    return { sums, lead };
  };
  return {
    cities,
    payments,
    index,
    slotOf,
    tally,
    hourly,
    hqUnit: BlockRevenueGlobeGeo.unit(input.headOffice.lon, input.headOffice.lat),
  };
}
export type Globe = ReturnType<typeof globeOf>;
