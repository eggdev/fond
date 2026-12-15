import { rng } from '@repo/design-system/fixtures/random';
import type { ExplorerMetric } from '@repo/design-system/ui/block-metric-explorer-options';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

/** Sample year for BlockMetricExplorer: 52 weeks of clinic figures, the last starting Oct 25 2026. */
const METRIC_WEEKS = 52;

/** The first day of the first week, as ISO. */
export const metricStart = '2025-11-02';

export const metricRanges: ReadonlyArray<BlockRangeOption> = [
  { value: '12', label: '12 weeks' },
  { value: '26', label: '26 weeks' },
  { value: '52', label: '52 weeks' },
];

function walk(seed: number, from: number, to: number, wobble: number): ReadonlyArray<number> {
  const rand = rng(seed);
  let carry = 0;
  const raw = globalThis.Array.from({ length: METRIC_WEEKS }, (_, i) => {
    carry = carry * 0.45 + (rand() - 0.5) * 2 * wobble;
    return from + ((to - from) * i) / (METRIC_WEEKS - 1) + carry * (to - from);
  });
  const lastRaw = raw[METRIC_WEEKS - 1] ?? to;
  const shift = to - lastRaw;
  return raw.map((v, i) => v + (shift * i) / (METRIC_WEEKS - 1));
}

const bookings = walk(41, 930, 1388, 0.06).map(Math.round);
const patients = walk(43, 168, 236, 0.07).map(Math.round);
const noShows = walk(47, 82, 66, 0.08).map(Math.round);
const noShowRate = noShows.map((n, i) => (n / (bookings[i] ?? 1)) * 100);

export const explorerMetrics: ReadonlyArray<ExplorerMetric> = [
  {
    id: 'bookings',
    label: 'Bookings',
    title: 'Bookings by week',
    values: bookings,
    kind: 'count',
    good: 'up',
  },
  {
    id: 'patients',
    label: 'New patients',
    title: 'New patients by week',
    values: patients,
    kind: 'count',
    good: 'up',
  },
  {
    id: 'noshows',
    label: 'No-shows',
    title: 'No-shows by week',
    values: noShows,
    kind: 'count',
    good: 'down',
  },
  {
    id: 'rate',
    label: 'No-show rate',
    title: 'No-show rate by week',
    values: noShowRate,
    kind: 'share',
    good: 'down',
  },
];
