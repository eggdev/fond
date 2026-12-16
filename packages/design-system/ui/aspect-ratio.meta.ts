import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const aspectRatioMeta = {
  component: 'aspectRatio',
  whenNotToUse: [],
  aliases: ['ratio box'],
  example: 'aspectRatio(h, { ratio: 16 / 9 }).children(image)',
} satisfies ComponentMeta;
