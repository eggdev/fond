import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const alertMeta = {
  component: 'alert',
  whenNotToUse: [],
  aliases: ['callout', 'banner', 'inline message'],
  example: "alert(h, { variant: 'destructive', size: 'sm', description: model.error })",
} satisfies ComponentMeta;
