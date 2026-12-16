import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const statCardMeta = {
  component: 'statCard',
  whenNotToUse: [],
  aliases: ['metric card', 'KPI', 'stat'],
  example:
    "statCard(h, { label: 'Total revenue', value: '$45,231.89', change: { value: '+20.1%', trend: 'up' }, description: 'from last month' })",
} satisfies ComponentMeta;
