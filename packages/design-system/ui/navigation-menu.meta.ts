import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const navigationMenuMeta = {
  component: 'navigationMenu',
  whenNotToUse: [],
  aliases: ['top navigation', 'nav bar'],
  example: "navigationMenu(h, { key: 'site', items: navigationItems })",
} satisfies ComponentMeta;
