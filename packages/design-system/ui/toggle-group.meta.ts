import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const toggleGroupMeta = {
  component: 'toggleGroup',
  whenNotToUse: [],
  aliases: ['segmented control'],
  example:
    "toggleGroup(h, { key: 'align', type: 'single', defaultValue: ['left'], view: (g) => g.root().children(g.item('left').attr('aria-label', 'Align left').children(icon(h, { icon: AlignLeft, size: 16 })), g.item('center').attr('aria-label', 'Align center').children(icon(h, { icon: AlignCenter, size: 16 }))) })",
} satisfies ComponentMeta;
