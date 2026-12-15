import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const spinnerMeta = {
  component: 'spinner',
  whenNotToUse: [],
  aliases: ['loader', 'activity indicator'],
  example: "spinner(h, { label: 'Saving', size: 'sm' })",
} satisfies ComponentMeta;
