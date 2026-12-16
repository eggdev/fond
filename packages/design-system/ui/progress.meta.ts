import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const progressMeta = {
  component: 'progress',
  whenNotToUse: [],
  aliases: ['progress bar', 'meter'],
  replaces: ['progress'],
  example: "progress(h, { value: model.progress, label: 'Upload progress' })",
} satisfies ComponentMeta;
