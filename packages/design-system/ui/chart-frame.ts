import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';

/**
 * What both hosts draw around a cartesian plot: which state shows, the
 * affordance words, the series picker and the screen-reader table.
 */
export function chartFrame<M>(options: CartesianChartOptions<M>) {
  const format = CartesianState.chartFormat(options);
  const labels = {
    retry: 'Retry',
    loading: 'Loading chart',
    table: 'Chart data',
    category: 'Category',
    error: 'The chart did not load. Try again in a moment.',
    ...options.labels,
  };
  let state: 'loading' | 'error' | 'empty' | 'ready' = 'ready';
  if (options.status === 'loading') {
    state = 'loading';
  } else if (options.status === 'error') {
    state = 'error';
  } else if (options.data.length === 0) {
    state = 'empty';
  }
  const shown = CartesianState.visibleSeries(options);
  const pick = options.onActiveSeriesChange;
  const picker =
    pick === undefined || options.activeSeries === undefined
      ? []
      : options.series.map((s) => ({
          key: s.key,
          label: s.label,
          total: format.value(
            options.data.reduce((sum, row) => sum + (CartesianState.numeric(row[s.key]) ?? 0), 0),
          ),
          active: s.key === options.activeSeries,
          onPress: pick(s.key),
        }));
  const choose = options.onRangeChange;
  const ranges =
    choose === undefined || options.range === undefined
      ? []
      : (options.ranges ?? []).map((r) => ({
          key: r.value,
          label: r.label,
          active: r.value === options.range,
          onPress: choose(r.value),
        }));
  const table = {
    head: [labels.category, ...shown.map((s) => s.label)],
    rows: options.data.map((row) => [
      format.category(String(row[options.xKey] ?? '')),
      ...shown.map((s) => {
        const value = CartesianState.numeric(row[s.key]);
        return value === null ? '' : format.value(value);
      }),
    ]),
  };
  return {
    state,
    labels,
    /** What the error state says: the caller's message, or the default. */
    errorText: options.errorMessage ?? labels.error,
    picker,
    ranges,
    table,
    legend: options.legend === true ? shown : [],
    card: options.frame !== 'none',
  };
}
export type ChartFrame<M> = ReturnType<typeof chartFrame<M>>;
