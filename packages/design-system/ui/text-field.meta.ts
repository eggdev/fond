import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textFieldMeta = {
  component: 'textField',
  whenNotToUse: [],
  aliases: ['labelled input', 'text input field'],
  example:
    "textField(h, { label: 'Name', value: model.name, onUpdate: (value) => AuthMessage.TypedName({ value }) })",
} satisfies ComponentMeta;
