import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const typographyMeta = {
  component: 'h1',
  whenNotToUse: [
    {
      when: 'Raw h1 to h4 elements in product code',
      why: 'a raw heading skips the type scale and the outline rules that the system holds',
      instead: 'h1 for the page title, heading below it',
    },
  ],
  aliases: ['page title', 'prose'],
  replaces: ['h1'],
  example: "Typography.h1(h).children('Settings')",
} satisfies ComponentMeta;
