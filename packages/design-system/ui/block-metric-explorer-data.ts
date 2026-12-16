import { curveLinear, line } from 'd3-shape';

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const pctChange = (current: number, before: number) =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;

export function evenTicks(min: number, max: number, count = 4): ReadonlyArray<number> {
  if (count <= 1) {
    return [min];
  }
  const span = max - min || 1;
  const rough = span / (count - 1);
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  let mult = 10;
  if (norm <= 1) {
    mult = 1;
  } else if (norm <= 2) {
    mult = 2;
  } else if (norm <= 5) {
    mult = 5;
  }
  const step = mult * mag;
  const lo = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let t = lo; ticks.length < count + 2 && t <= max + step * 0.5; t += step) {
    ticks.push(Number(t.toFixed(6)));
  }
  return ticks.slice(0, count);
}

export function fitDomain(lo: number, hi: number) {
  const span = hi - lo || 1;
  const pad = span * 0.08;
  const min = lo - pad;
  const max = hi + pad;
  return {
    min,
    max,
    to: (v: number) => (v - min) / (max - min || 1),
  };
}

export function metricChartPaths(
  values: ReadonlyArray<number>,
  domainMin: number,
  domainMax: number,
  width: number,
  height: number,
) {
  const span = domainMax - domainMin || 1;
  const xOf = (i: number) => (values.length <= 1 ? 0 : (i / (values.length - 1)) * width);
  const yOf = (v: number) => ((domainMax - v) / span) * height;
  const data = [...values];
  const stroke =
    line<number>()
      .x((_, i) => xOf(i))
      .y((v) => yOf(v))
      .curve(curveLinear)(data) ?? '';
  return { stroke, xOf, yOf };
}
