import * as PieChart from '@repo/design-system/ui/pie-chart';
import * as RadarChart from '@repo/design-system/ui/radar-chart';
import * as RadialChart from '@repo/design-system/ui/radial-chart';
import { pieChart } from '@repo/design-system/ui/web/pie-chart';
import { radarChart } from '@repo/design-system/ui/web/radar-chart';
import { radialChart } from '@repo/design-system/ui/web/radial-chart';
import type { Html } from 'effect/ui/html';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';
import { galleryBarCharts } from '@/src/gallery-bar-charts';
import { galleryTraceCharts } from '@/src/gallery-trace-charts';

export function galleryCharts<M>(h: Html.H<M>) {
  return {
    ...galleryAdvancedSeries(h),
    ...galleryTraceCharts(h),
    ...PieChart.pieDemos((name) => pieChart(h, { name })),
    ...RadialChart.radialDemos((name) => radialChart(h, { name })),
    ...RadarChart.radarDemos((name) => radarChart(h, { name })),
    ...galleryBarCharts(h),
  };
}
