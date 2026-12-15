import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const checkboxGroupMeta = {
  component: 'checkboxGroup',
  whenNotToUse: [],
  aliases: ['check list', 'multiple choice'],
  example:
    "checkboxGroup(h, { key: 'channels', label: 'Notify me by', value: model.channels, options: channels, onValueChange: (value) => Message.SetChannels({ value }) })",
} satisfies ComponentMeta;
