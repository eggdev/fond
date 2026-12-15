import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockMetricsDashboardMeta = {
  component: 'blockMetricsDashboard',
  whenNotToUse: [],
  aliases: ['analytics dashboard', 'metric tiles with trend', 'figures by day'],
  example:
    "blockMetricsDashboard(h, { key: 'metrics-dashboard', title: 'Fernhill clinics', metrics, splits, ranges: dashboardRanges, range, downloadName: 'fernhill-figures', empty: { title: 'No figures yet' }, status: loadStatus(model.data.status), onRangeChange: (view) => figures.ask(LoadIntent.Changed({ view })), onRetry: () => figures.ask(LoadIntent.Retried()) })",
} satisfies ComponentMeta;
