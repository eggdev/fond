import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const menuMeta = {
  component: 'menu',
  whenNotToUse: [],
  aliases: ['actions menu'],
  example:
    "menu(h, { key: 'row', label: 'Row actions', open: model.menuOpen, items: [{ value: 'rename', label: 'Rename' }, { value: 'delete', label: 'Delete', destructive: true }], onOpenChange: (open) => Message.SetMenuOpen({ open }), onSelect: (value) => Message.Chose({ value }) })",
} satisfies ComponentMeta;
