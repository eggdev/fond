import { chartChromeCard } from '@repo/design-system/ui/native/chart-chrome';
import { shadcnChartShowcase } from '@repo/design-system/ui/native/shadcn-chart-showcase';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The chart chrome and shadcn chart pages of the source gallery, as one route each. */
export function galleryChartsChrome<M>(h: ThemedH<M>) {
  return {
    'charts-cursor-tooltip': () => chartChromeCard(h, { name: 'charts-cursor-tooltip' }),
    'charts-legend-hover': () => chartChromeCard(h, { name: 'charts-legend-hover' }),
    'charts-legend-progress': () => chartChromeCard(h, { name: 'charts-legend-progress' }),
    'charts-shadcn-axis-label': () => shadcnChartShowcase(h, { name: 'charts-shadcn-axis-label' }),
    'charts-shadcn-default-legend': () =>
      shadcnChartShowcase(h, { name: 'charts-shadcn-default-legend' }),
    'charts-shadcn-default-tooltip': () =>
      shadcnChartShowcase(h, { name: 'charts-shadcn-default-tooltip' }),
    'charts-shadcn-title-desc': () => shadcnChartShowcase(h, { name: 'charts-shadcn-title-desc' }),
  };
}
