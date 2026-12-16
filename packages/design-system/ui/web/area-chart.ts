import type { AreaChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import * as ChartObserve from '@repo/design-system/ui/web/internal/chart-observe';
import { traceChart } from '@repo/design-system/ui/web/internal/trace-chart';
import type { Html } from 'effect/ui/html';

/**
 * One or more series as stacked areas across categories, as amounts or as
 * shares of each category's total. The caller owns the data, the hover, the
 * chosen series and the period; the chart draws its loading, error and empty states.
 */
export function areaChart<M>(h: Html.H<M>, options: AreaChartOptions<M>) {
  return traceChart(
    h,
    options,
    CartesianTraces.areaChartProps(options, ChartObserve.prefersReducedMotion()),
    'Area chart',
  );
}
