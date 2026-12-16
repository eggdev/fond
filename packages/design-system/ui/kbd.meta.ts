import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const kbdMeta = {
  component: 'kbd',
  whenNotToUse: [],
  aliases: ['keyboard key', 'shortcut hint'],
  example: "kbd(h).children('Shift')",
} satisfies ComponentMeta;
