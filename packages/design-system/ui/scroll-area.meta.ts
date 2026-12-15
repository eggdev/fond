import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const scrollAreaMeta = {
  component: 'scrollArea',
  whenNotToUse: [],
  aliases: ['scroll container'],
  example: 'scrollArea(h, {}).children(tags.map((tag) => text(h).children(tag)))',
} satisfies ComponentMeta;
