export type Domain = readonly [number, number];

const e10 = Math.sqrt(50);
const e5 = Math.sqrt(10);
const e2 = Math.sqrt(2);

/** d3-array's `tickSpec`: the integer bounds and the increment of round ticks over a span. */
function tickSpec(start: number, stop: number, count: number): readonly [number, number, number] {
  const step = (stop - start) / Math.max(0, count);
  const power = Math.floor(Math.log10(step));
  const error = step / 10 ** power;
  let factor = 1;
  if (error >= e10) {
    factor = 10;
  } else if (error >= e5) {
    factor = 5;
  } else if (error >= e2) {
    factor = 2;
  }
  let low: number;
  let high: number;
  let increment: number;
  if (power < 0) {
    increment = 10 ** -power / factor;
    low = Math.round(start * increment);
    high = Math.round(stop * increment);
    if (low / increment < start) {
      low += 1;
    }
    if (high / increment > stop) {
      high -= 1;
    }
    increment = -increment;
  } else {
    increment = 10 ** power * factor;
    low = Math.round(start / increment);
    high = Math.round(stop / increment);
    if (low * increment < start) {
      low += 1;
    }
    if (high * increment > stop) {
      high -= 1;
    }
  }
  if (high < low && count >= 0.5 && count < 2) {
    return tickSpec(start, stop, count * 2);
  }
  return [low, high, increment];
}

/** d3's `ticks(start, stop, count)` for an ascending domain: round values about `count` apart. */
export function linearTicks([start, stop]: Domain, count: number): ReadonlyArray<number> {
  if (!(count > 0) || !Number.isFinite(start) || !Number.isFinite(stop) || stop < start) {
    return [];
  }
  if (start === stop) {
    return [start];
  }
  const [low, high, increment] = tickSpec(start, stop, count);
  if (!(high >= low)) {
    return [];
  }
  return globalThis.Array.from({ length: high - low + 1 }, (_, i) =>
    increment < 0 ? (low + i) / -increment : (low + i) * increment,
  );
}

/** d3-scale's linear `nice(count)`: widens an ascending domain to round tick bounds. */
export function niceDomain(domain: Domain, count = 10): Domain {
  let [start, stop] = domain;
  let previous: number | undefined;
  for (let iteration = 0; iteration < 10; iteration++) {
    const step = tickSpec(start, stop, count)[2];
    if (step === previous) {
      return [start, stop];
    }
    if (step > 0) {
      start = Math.floor(start / step) * step;
      stop = Math.ceil(stop / step) * step;
    } else if (step < 0) {
      start = Math.ceil(start * step) / step;
      stop = Math.floor(stop * step) / step;
    } else {
      break;
    }
    previous = step;
  }
  return domain;
}

/** The source's time-series value domain: from 0 with 10% headroom, or padded 5% around negatives. */
export function timeSeriesYDomain(values: ReadonlyArray<number>): Domain {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (Number.isFinite(value)) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (!Number.isFinite(min)) {
    return [0, 110];
  }
  if (min >= 0) {
    return [0, (max > 0 ? max : 100) * 1.1];
  }
  const padding = (max - min) * 0.05 || 1;
  return [min - padding, max + padding];
}

/** A date from a `Date`, an ISO string or a timestamp, or null when it is not one. */
export function dateValue(value: unknown): Date | null {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  }
  return date && Number.isFinite(date.getTime()) ? date : null;
}
