import { rng } from '@repo/design-system/fixtures/random';
import type { RevenueMonth } from '@repo/design-system/ui/block-revenue-explorer-options';

/** Sample revenue for BlockRevenueExplorer: 24 months from Nov 2024, in dollars. */
const MONTHS = 24;

const flow = (seed: number, wobble: number, prior: number, now: number): ReadonlyArray<number> => {
  const next = rng(seed);
  const raw = globalThis.Array.from(
    { length: MONTHS },
    (_, i) =>
      (1 + (next() - 0.5) * 2 * wobble) *
      (i < 12 ? 0.8 + (0.2 * i) / 11 : 0.9 + (0.2 * (i - 12)) / 11),
  );
  const year = (from: number, total: number) => {
    const part = raw.slice(from, from + 12);
    const sum = part.reduce((a, b) => a + b, 0);
    const scaled = part.map((v) => Math.round((v / sum) * total));
    scaled[11] = total - scaled.slice(0, 11).reduce((a, b) => a + b, 0);
    return scaled;
  };
  return [...year(0, prior), ...year(12, now)];
};

const added = flow(5, 0.28, 33_600, 51_357);
const upgrades = flow(9, 0.3, 15_800, 24_332);
const lost = flow(13, 0.25, 17_678, 26_648);

/** Recurring revenue at the start of the first month. */
export const revenueStartingMrr = 58_974;

export const revenueMonths: ReadonlyArray<RevenueMonth> = globalThis.Array.from(
  { length: MONTHS },
  (_, i) => {
    const m = ((10 + i) % 12) + 1;
    const y = 2024 + Math.floor((10 + i) / 12);
    return {
      period: `${y}-${String(m).padStart(2, '0')}`,
      added: added[i] ?? 0,
      upgrades: upgrades[i] ?? 0,
      lost: lost[i] ?? 0,
    };
  },
);
