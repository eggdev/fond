import type { Status } from '@repo/design-system/ui/block-colors';
import { line } from 'd3-shape';

export const SPARK = { width: 80, height: 24 } as const;

/** The band a score out of 100 falls in. */
export const band = (score: number): Status => {
  if (score >= 75) {
    return 'good';
  }
  return score >= 50 ? 'watch' : 'risk';
};

/** The path of a trend line in the box of `SPARK`, scaled to its own low and high. */
export function sparkPath(values: ReadonlyArray<number>): string {
  if (values.length < 2) {
    return '';
  }
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const draw = line<number>()
    .x((_, i) => (i / (values.length - 1)) * SPARK.width)
    .y((v) => 2 + (1 - (v - lo) / span) * (SPARK.height - 4));
  return draw([...values]) ?? '';
}

/** How much of the plan term has passed, from 0 to 100. */
export const elapsedPercent = (daysLeft: number, termDays: number) =>
  termDays <= 0 ? 100 : Math.min(100, Math.max(0, ((termDays - daysLeft) / termDays) * 100));
