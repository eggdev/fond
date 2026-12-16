import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const comboboxMeta = {
  component: 'combobox',
  whenNotToUse: [],
  aliases: ['autocomplete', 'searchable select', 'typeahead'],
  example:
    "combobox(h, { key: 'framework', label: 'Framework', options: frameworks, value: model.framework, onChange: (value) => Message.PickedFramework({ value }), placeholder: 'Select framework', searchPlaceholder: 'Search framework', emptyText: 'No framework found.' })",
} satisfies ComponentMeta;
