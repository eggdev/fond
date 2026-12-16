import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const labelMeta = {
  component: 'label',
  whenNotToUse: [],
  aliases: ['form label'],
  replaces: ['label'],
  example: "label(h, { htmlFor: 'label-demo-email' }).children('Email')",
} satisfies ComponentMeta;
