import type { AreaChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import { traceChart } from '@repo/design-system/ui/native/internal/trace-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The native AreaChart, on the same trace scene as web. */
export function areaChart<M>(h: ThemedH<M>, options: AreaChartOptions<M>) {
  return traceChart(
    h,
    options,
    CartesianTraces.areaChartProps(options, h.reads.theme.reducedMotion ?? false),
    'Area chart',
  );
}
