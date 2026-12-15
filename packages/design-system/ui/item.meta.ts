import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const itemMeta = {
  component: 'item',
  whenNotToUse: [],
  aliases: ['row', 'list row'],
  example: "item(h, { title: 'Search history', leading: icon(h, { icon: Search, size: 16 }) })",
} satisfies ComponentMeta;
