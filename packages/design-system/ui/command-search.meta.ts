import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const commandSearchMeta = {
  component: 'commandSearch',
  whenNotToUse: [],
  aliases: ['search palette'],
  example:
    "commandSearch(h, { key: 'suppliers', label: 'Search suppliers', suggestions: model.suppliers, onSelect: (name) => Message.OpenedSupplier({ name }) })",
} satisfies ComponentMeta;
