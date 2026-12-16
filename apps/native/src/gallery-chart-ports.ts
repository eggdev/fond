import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { galleryAdvancedPie } from '@/src/gallery-advanced-pie';
import { galleryCharts } from '@/src/gallery-charts';
import { galleryChartsBar } from '@/src/gallery-charts-bar';
import { galleryChartsChrome } from '@/src/gallery-charts-chrome';
import { galleryChartsFinance } from '@/src/gallery-charts-finance';
import { galleryChartsMatrix } from '@/src/gallery-charts-matrix';
import { galleryChartsSeriesA } from '@/src/gallery-charts-series-a';
import { galleryChartsSeriesB } from '@/src/gallery-charts-series-b';
import { galleryChartsSpecialty } from '@/src/gallery-charts-specialty';

/** The chart demos: the first chart ports and the charts ported from the Effect gallery. */
export function galleryChartPorts<M>(h: ThemedH<M>) {
  return {
    ...galleryAdvancedPie(h),
    ...galleryCharts(h),
    ...galleryChartsBar(h),
    ...galleryChartsSeriesA(h),
    ...galleryChartsSeriesB(h),
    ...galleryChartsFinance(h),
    ...galleryChartsMatrix(h),
    ...galleryChartsSpecialty(h),
    ...galleryChartsChrome(h),
  };
}
