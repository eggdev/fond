import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const cardMeta = {
  component: 'card',
  whenNotToUse: [],
  aliases: ['panel', 'tile', 'surface'],
  example: "card(h, { layout: 'row', size: 'sm' }).children(text(h).children(note.title))",
} satisfies ComponentMeta;
