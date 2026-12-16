import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const studioMemberChartMeta = {
  component: 'studioMemberChart',
  whenNotToUse: [],
  aliases: ['member growth chart'],
  example: "studioMemberChart(h, { key: 'members', daily: memberDaily, endDate: '2025-07-14' })",
} satisfies ComponentMeta;
