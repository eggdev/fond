import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const toasterMeta = {
  component: 'toaster',
  whenNotToUse: [],
  aliases: ['toast stack', 'toast viewport'],
  example: 'toaster(h, { visibleToasts: 3 })',
} satisfies ComponentMeta;
