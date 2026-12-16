import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const optionSheetMeta = {
  component: 'optionSheet',
  whenNotToUse: [
    {
      when: 'Choosing one value from a form field or menu in product code',
      why: 'optionSheet is the internal native action sheet shared by select and menu adapters',
      instead: 'select or menu',
    },
  ],
  aliases: ['action sheet', 'native picker sheet'],
  example:
    "optionSheet(h, { onClose: Message.Closed(), role: 'menuitem', items: [{ value: 'edit', label: 'Edit', onSelect: Message.Edited() }] })",
} satisfies ComponentMeta;
