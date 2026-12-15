import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputMeta = {
  component: 'input',
  whenNotToUse: [],
  aliases: ['text input', 'text box'],
  replaces: ['input'],
  example: "field(h, { label: 'Name', children: input(h, { disabled: model.busy }) })",
} satisfies ComponentMeta;
