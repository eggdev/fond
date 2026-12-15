import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const numberInputMeta = {
  component: 'numberInput',
  whenNotToUse: [],
  aliases: ['stepper', 'quantity input'],
  example:
    "field(h, { label: 'Quantity', children: numberInput(h, { value: model.quantity, min: 1, max: 9, onChange: (value) => Message.SetQuantity({ value }) }) })",
} satisfies ComponentMeta;
