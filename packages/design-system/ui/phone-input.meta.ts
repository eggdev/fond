import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const phoneInputMeta = {
  component: 'phoneInput',
  whenNotToUse: [],
  aliases: ['telephone input'],
  example:
    "field(h, { label: 'Phone', children: phoneInput(h, { key: 'phone', value: model.phone, onChange: (value) => Message.SetPhone({ value }) }) })",
} satisfies ComponentMeta;
