import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { UptimeIncident } from '@repo/design-system/ui/block-uptime-status-options';
import { area, curveLinear, line } from 'd3-shape';

/** The middle point of a series, where the chart's middle time sits. */
export const midPoint = (length: number) => Math.floor((length - 1) / 2);

/** The average line split around its `{ms}` slot, so the figure can roll on its own. */
export const averagedParts = (template: string, service: string) =>
  BlockAnalytics.fill(template, { service })
    .split(/(\{ms\})/u)
    .filter((part) => part !== '');

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** An incident as the views read it: its service and day as indexes into the strips. */
export type PlacedIncident = Omit<UptimeIncident, 'service'> & {
  readonly service: number;
  readonly day: number;
};

export function clockAdd(start: string, addMinutes: number): string {
  const parts = start.split(':');
  const hh = Number(parts[0] ?? 0);
  const mm = Number(parts[1] ?? 0);
  const total = hh * 60 + mm + addMinutes;
  const h = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export const seriesMean = (values: ReadonlyArray<number>) => {
  let sum = 0;
  for (const v of values) {
    sum += v;
  }
  return values.length === 0 ? 0 : Math.round(sum / values.length);
};

/** `2026-08-03` or `2026-10-30T14:30` as a local date. */
export const dateOf = (iso: string) => {
  const [day = '', time = ''] = iso.split('T');
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  const [hh = 0, mm = 0] = time === '' ? [] : time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
};

/** Days from `start` to `iso`, both ISO dates. */
export const dayIndex = (start: string, iso: string) =>
  Math.round((dateOf(iso).getTime() - dateOf(start).getTime()) / 86_400_000);

/** Builds SVG line and area paths for a response series in `[0..width] x [0..height]`. */
export function responsePaths(
  series: ReadonlyArray<number>,
  domainLow: number,
  domainHigh: number,
  width: number,
  height: number,
) {
  const span = domainHigh - domainLow || 1;
  const last = Math.max(1, series.length - 1);
  const xOf = (i: number) => (i / last) * width;
  const yOf = (v: number) => ((domainHigh - v) / span) * height;
  const data = [...series];
  const stroke =
    line<number>()
      .x((_, i) => xOf(i))
      .y((v) => yOf(v))
      .curve(curveLinear)(data) ?? '';
  const fill =
    area<number>()
      .x((_, i) => xOf(i))
      .y0(height)
      .y1((v) => yOf(v))
      .curve(curveLinear)(data) ?? '';
  return { stroke, fill, xOf, yOf };
}
