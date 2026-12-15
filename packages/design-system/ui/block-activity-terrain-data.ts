/** The first and last open hour of each day, Monday first. */
export type OpenHours = ReadonlyArray<readonly [number, number]>;

export const ALL_DAY: OpenHours = globalThis.Array.from({ length: 7 }, () => [0, 23] as const);

const at = (list: ReadonlyArray<number> | undefined, index: number) => list?.[index] ?? 0;

/** The first and last open hour of a day; a day the list leaves out is closed. */
export const openHoursOf = (open: OpenHours, day: number): readonly [number, number] =>
  open[day] ?? [0, -1];

export const isOpenAt = (open: OpenHours, day: number, hour: number) => {
  const [from, to] = openHoursOf(open, day);
  return hour >= from && hour <= to;
};

/** A figure's week in the numbers the block states, from its counts by day and hour. */
export function figureStats(counts: ReadonlyArray<ReadonlyArray<number>>) {
  const dayTotals = counts.map((row) => row.reduce((sum, n) => sum + n, 0));
  const busiest = counts.map((row) => {
    let hour = 0;
    for (const [h, n] of row.entries()) {
      if (n > at(row, hour)) {
        hour = h;
      }
    }
    return { hour, value: at(row, hour) };
  });
  const byHour = globalThis.Array.from({ length: 24 }, (_, hour) =>
    counts.reduce((sum, row) => sum + at(row, hour), 0),
  );
  const total = dayTotals.reduce((sum, n) => sum + n, 0);
  return {
    dayTotals,
    busiest,
    total,
    peakHour: Math.max(0, byHour.indexOf(Math.max(...byHour))),
    busiestDay: Math.max(0, dayTotals.indexOf(Math.max(...dayTotals))),
    max: Math.max(1, ...counts.flat()),
  };
}
