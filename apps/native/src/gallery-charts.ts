import { pieChart } from '@repo/design-system/ui/native/pie-chart';
import { radarChart } from '@repo/design-system/ui/native/radar-chart';
import { radialChart } from '@repo/design-system/ui/native/radial-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as PieChart from '@repo/design-system/ui/pie-chart';
import * as RadarChart from '@repo/design-system/ui/radar-chart';
import * as RadialChart from '@repo/design-system/ui/radial-chart';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';
import { galleryBarCharts } from '@/src/gallery-bar-charts';
import { galleryTraceCharts } from '@/src/gallery-trace-charts';

export function galleryCharts<M>(h: ThemedH<M>) {
  return {
    ...galleryAdvancedSeries(h),
    ...galleryTraceCharts(h),
    ...PieChart.pieDemos((name) => pieChart(h, { name })),
    ...RadialChart.radialDemos((name) => radialChart(h, { name })),
    ...RadarChart.radarDemos((name) => radarChart(h, { name })),
    ...galleryBarCharts(h),
  };
}
