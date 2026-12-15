import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const colorSwatchMeta = {
  component: 'colorSwatch',
  whenNotToUse: [],
  aliases: ['color chip', 'palette swatch'],
  example: "colorSwatch(h, { color: 'var(--accent)', label: 'Accent', size: 'sm' })",
} satisfies ComponentMeta;
