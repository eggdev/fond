import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const menubarMeta = {
  component: 'menubar',
  whenNotToUse: [],
  aliases: ['app menu bar'],
  example:
    "menubar(h, { key: 'bar', menus: [menubarMenu({ value: 'edit', trigger: 'Edit' }, menuItem({ value: 'copy', shortcut: '⌘C' }, 'Copy'), menuItem({ value: 'paste', shortcut: '⌘V' }, 'Paste'))] })",
} satisfies ComponentMeta;
