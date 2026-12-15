import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inlineEditMeta = {
  component: 'inlineEdit',
  whenNotToUse: [],
  aliases: ['editable text', 'click to edit'],
  example:
    "inlineEdit(h, { key: 'title', value: model.title, label: 'Title', onConfirm: (value) => Message.Renamed({ value }) })",
} satisfies ComponentMeta;
