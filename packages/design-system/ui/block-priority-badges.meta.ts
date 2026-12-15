import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockPriorityBadgesMeta = {
  component: 'blockPriorityBadges',
  whenNotToUse: [],
  aliases: ['priority tag', 'priority label', 'urgency badge'],
  example: "blockPriorityBadges(h, { key: 'priority-badges' })",
} satisfies ComponentMeta;
