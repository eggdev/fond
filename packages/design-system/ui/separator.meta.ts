import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const separatorMeta = {
  component: 'separator',
  whenNotToUse: [],
  aliases: ['divider', 'rule', 'hr'],
  replaces: ['hr'],
  example: "separator(h, { orientation: 'vertical' })",
} satisfies ComponentMeta;
