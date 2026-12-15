import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const fileInputMeta = {
  component: 'fileInput',
  whenNotToUse: [],
  aliases: ['file picker', 'upload input'],
  example:
    "field(h, { label: 'Profile photo', children: fileInput(h, { key: 'avatar', attrs: { accept: 'image/*' } }) })",
} satisfies ComponentMeta;
