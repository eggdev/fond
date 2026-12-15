import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputGroupMeta = {
  component: 'inputGroup',
  whenNotToUse: [],
  aliases: ['input addon', 'prefixed input'],
  example:
    "field(h, { label: 'Amount', htmlFor: 'amount', children: inputGroup(h, { prefix: '$', children: input(h).attrs({ id: 'amount', inputmode: 'decimal' }) }) })",
} satisfies ComponentMeta;
