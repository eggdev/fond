import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sunburstChartMeta = {
  component: 'sunburstChart',
  whenNotToUse: [],
  aliases: ['hierarchy donut', 'nested pie'],
  example: "sunburstChart(h, { ...shared, size: 420, ariaLabel: 'Revenue breakdown' })",
} satisfies ComponentMeta;
