import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const megaMenuMeta = {
  component: 'megaMenu',
  whenNotToUse: [],
  aliases: ['site menu', 'flyout navigation'],
  example: "megaMenu(h, { key: 'products', items: megaMenuItems })",
} satisfies ComponentMeta;
