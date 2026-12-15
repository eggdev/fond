import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const headingMeta = {
  component: 'heading',
  whenNotToUse: [
    {
      when: 'Raw h1 to h4 elements in product code',
      why: 'a raw heading skips the type scale and the outline rules that the system holds',
      instead: 'h1 for the page title, heading below it',
    },
  ],
  aliases: ['title', 'section title', 'h2'],
  replaces: ['h2', 'h3', 'h4'],
  example: "heading(h, 2).children(space?.name ?? 'General')",
} satisfies ComponentMeta;
