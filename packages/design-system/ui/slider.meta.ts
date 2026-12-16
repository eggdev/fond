import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sliderMeta = {
  component: 'slider',
  whenNotToUse: [],
  aliases: ['range input'],
  example:
    "slider(h, { key: 'volume', label: 'Volume', value: [model.volume], min: 0, max: 100, onValueChange: (value) => Message.SetVolume({ value }) })",
} satisfies ComponentMeta;
