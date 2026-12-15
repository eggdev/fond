import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const searchInputMeta = {
  component: 'searchInput',
  whenNotToUse: [],
  aliases: ['search box', 'filter input'],
  example:
    "field(h, { label: 'Search notes', children: searchInput(h, { value: model.query, onInput: (value) => Message.Searched({ value }), onClear: () => Message.Cleared() }) })",
} satisfies ComponentMeta;
