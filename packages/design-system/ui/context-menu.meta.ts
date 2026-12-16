import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const contextMenuMeta = {
  component: 'contextMenu',
  whenNotToUse: [],
  aliases: ['right-click menu'],
  example:
    "contextMenu(h, { key: 'page', trigger: h.div.children('Right click here'), nodes: [menuItem({ value: 'back', shortcut: '⌘[' }, 'Back'), menuItem({ value: 'reload', shortcut: '⌘R' }, 'Reload')] })",
} satisfies ComponentMeta;
