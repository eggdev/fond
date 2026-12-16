import type { LineChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import { traceChart } from '@repo/design-system/ui/native/internal/trace-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The native LineChart, on the same trace scene as web. */
export function lineChart<M>(h: ThemedH<M>, options: LineChartOptions<M>) {
  return traceChart(
    h,
    options,
    CartesianTraces.lineChartProps(options, h.reads.theme.reducedMotion ?? false),
    'Line chart',
  );
}
