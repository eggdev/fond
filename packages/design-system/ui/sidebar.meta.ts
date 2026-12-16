import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sidebarMeta = {
  component: 'sidebar',
  whenNotToUse: [],
  aliases: ['app shell', 'side navigation'],
  example:
    "sidebar(h, { collapsed: false, framed: true }).children(sidebarHeader(h).children(sidebarTitle(h).children('Acme')), sidebarContent(h).children(sidebarGroup(h).children(sidebarItem(h, { key: 'inbox', icon: Inbox, label: 'Inbox', active: true, onPress: Message.Went({ to: 'inbox' }) }))))",
} satisfies ComponentMeta;
