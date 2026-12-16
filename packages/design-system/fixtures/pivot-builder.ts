import type {
  PivotDimension,
  PivotMeasure,
  PivotRecord,
} from '@repo/design-system/ui/block-pivot-builder-options';

/** Sample bookings for BlockPivotBuilder: five clinics, three visit types, three channels, Aug to Oct. */
const CLINICS = ['Harbour Street', 'Mill Lane', 'Northgate', 'Orchard Road', 'The Quay'];
const VISITS = ['First visit', 'Follow-up', 'Treatment'];
const CHANNELS = ['Booking page', 'Phone', 'Front desk'];
const MONTHS = ['Aug', 'Sep', 'Oct'];

/** Bookings per clinic: first visits, follow-ups and treatments, each Aug to Oct. */
const TABLE: ReadonlyArray<ReadonlyArray<number>> = [
  [125, 152, 167, 235, 226, 266, 92, 109, 117],
  [97, 122, 149, 190, 200, 248, 71, 85, 98],
  [89, 111, 123, 168, 174, 182, 63, 79, 82],
  [77, 84, 92, 123, 137, 173, 57, 63, 70],
  [64, 66, 74, 113, 103, 138, 42, 49, 53],
];

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = Math.trunc(a);
    a = Math.trunc(a + 0x6d_2b_79_f5);
    const t0 = Math.imul(a ^ (a >>> 15), 1 | a);
    const t1 = (t0 + Math.imul(t0 ^ (t0 >>> 7), 61 | t0)) ^ t0;
    return ((t1 ^ (t1 >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const PRICE = [88, 61, 134] as const;
const CLINIC_FACTOR = [1.04, 0.98, 1, 0.95, 1.08] as const;

export const pivotRecords: ReadonlyArray<PivotRecord> = (() => {
  const out: PivotRecord[] = [];
  const roll = mulberry32(5398);
  for (const [c, row] of TABLE.entries()) {
    for (const [v, visit] of VISITS.entries()) {
      for (const [m, month] of MONTHS.entries()) {
        const n = row[v * 3 + m] ?? 0;
        const booking = Math.round(n * (0.5 + roll() * 0.12));
        const phone = Math.round((n - booking) * (0.55 + roll() * 0.16));
        const split = [booking, phone, n - booking - phone];
        const unit = (PRICE[v] ?? 88) * (CLINIC_FACTOR[c] ?? 1) * (0.96 + roll() * 0.08);
        for (const [k, count] of split.entries()) {
          out.push({
            dims: { clinic: CLINICS[c] ?? '', visit, channel: CHANNELS[k] ?? '', month },
            values: { bookings: count, revenue: Math.round(count * unit) },
          });
        }
      }
    }
  }
  return out;
})();

export const pivotDimensions: ReadonlyArray<PivotDimension> = [
  { id: 'clinic', label: 'Clinic', values: CLINICS },
  { id: 'visit', label: 'Visit type', values: VISITS },
  { id: 'channel', label: 'Channel', values: CHANNELS },
  { id: 'month', label: 'Month', values: MONTHS },
];

export const pivotMeasures: ReadonlyArray<PivotMeasure> = [
  { id: 'bookings', label: 'Bookings', kind: 'count' },
  { id: 'revenue', label: 'Revenue', kind: 'money' },
];

/** The layout the sample opens with. */
export const pivotZones = {
  filters: ['channel'],
  columns: ['month'],
  rows: ['clinic', 'visit'],
  values: ['bookings'],
};
