import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const lineChartMeta = {
  component: 'lineChart',
  whenNotToUse: [],
  aliases: ['line graph', 'trend chart', 'time series'],
  example:
    "lineChart(h, { key: 'visitors', title: 'Visitors', data: model.visits, xKey: 'month', series: [{ key: 'desktop', label: 'Desktop', token: 'data-1' }], dots: true, emptyMessage: 'No visitors in these months' })",
} satisfies ComponentMeta;
