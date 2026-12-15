import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const timePickerMeta = {
  component: 'timePicker',
  whenNotToUse: [],
  aliases: ['time field', 'time input'],
  example: "timePicker(h, { key: 'default', onChange: (value) => Message.Changed({ value }) })",
} satisfies ComponentMeta;
