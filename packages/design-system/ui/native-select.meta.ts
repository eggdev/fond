import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const nativeSelectMeta = {
  component: 'nativeSelect',
  whenNotToUse: [],
  aliases: ['system select', 'html select'],
  replaces: ['select'],
  example:
    "field(h, { label: 'Country', children: nativeSelect(h, { key: 'country', value: model.country, onChange: (value) => Message.SetCountry({ value }), children: countries }) })",
} satisfies ComponentMeta;
