import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const buttonGroupMeta = {
  component: 'buttonGroup',
  whenNotToUse: [],
  aliases: ['segmented buttons', 'toolbar group'],
  example:
    "buttonGroup(h, { orientation: 'vertical' }).children(button(h, { label: 'Archive', variant: 'outline' }), button(h, { label: 'Report', variant: 'outline' }))",
} satisfies ComponentMeta;
