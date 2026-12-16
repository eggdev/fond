import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const timelineMeta = {
  component: 'timeline',
  whenNotToUse: [],
  aliases: ['activity history', 'event list'],
  example: "timeline(h, { label: 'Order history', items })",
} satisfies ComponentMeta;
