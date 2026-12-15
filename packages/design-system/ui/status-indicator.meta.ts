import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const statusIndicatorMeta = {
  component: 'statusIndicator',
  whenNotToUse: [],
  aliases: ['presence dot', 'online status'],
  example: "statusIndicator(h, { status: 'online', size: 'sm' })",
} satisfies ComponentMeta;
