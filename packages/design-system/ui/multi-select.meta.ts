import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const multiSelectMeta = {
  component: 'multiSelect',
  whenNotToUse: [],
  aliases: ['tag select', 'multiple select'],
  example:
    "field(h, { label: 'Flavors', children: multiSelect(h, { key: 'flavors', options, value: model.flavors, placeholder: 'Pick flavors', onChange: (value) => Message.SetFlavors({ value }) }) })",
} satisfies ComponentMeta;
