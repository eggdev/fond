import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const datePickerMeta = {
  component: 'datePicker',
  whenNotToUse: [],
  aliases: ['date field', 'date input'],
  example:
    "datePicker(h, { key: 'main', today, value: date, onChange: (value) => Message.PickedDate({ date: value }) })",
} satisfies ComponentMeta;
