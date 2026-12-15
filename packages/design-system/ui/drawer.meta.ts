import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const drawerMeta = {
  component: 'drawer',
  whenNotToUse: [],
  aliases: ['bottom sheet', 'swipe panel'],
  example:
    "drawer(h, { key: 'activity', direction: 'right', view: (d) => h.div.children(d.trigger().children('Open activity'), d.content()?.children(drawerHeader(h).children(d.title().children('Activity'), d.description().children('Everything from this week.')), drawerFooter(h).children(d.close().children('Close')))) })",
} satisfies ComponentMeta;
