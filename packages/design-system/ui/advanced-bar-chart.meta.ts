import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedBarChartMeta = {
  component: 'advancedBarChart',
  whenNotToUse: [],
  aliases: ['animated bar chart'],
  example: "advancedBarChart(h, barBasicOptions('base', model.replay, model.hovered))",
} satisfies ComponentMeta;
