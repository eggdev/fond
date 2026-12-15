import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textMeta = {
  component: 'text',
  whenNotToUse: [],
  aliases: ['paragraph', 'body text'],
  replaces: ['p'],
  example: 'text(h).children(model.signedInEmail)',
} satisfies ComponentMeta;
