import type { LineChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import * as ChartObserve from '@repo/design-system/ui/web/internal/chart-observe';
import { traceChart } from '@repo/design-system/ui/web/internal/trace-chart';
import type { Html } from 'effect/ui/html';

/**
 * One or more series as lines across categories, with optional point marks
 * and labels. The caller owns the data, the hover, the chosen series and the
 * period; the chart draws its loading, error and empty states.
 */
export function lineChart<M>(h: Html.H<M>, options: LineChartOptions<M>) {
  return traceChart(
    h,
    options,
    CartesianTraces.lineChartProps(options, ChartObserve.prefersReducedMotion()),
    'Line chart',
  );
}
