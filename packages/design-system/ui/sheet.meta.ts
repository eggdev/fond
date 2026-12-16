import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sheetMeta = {
  component: 'sheet',
  whenNotToUse: [],
  aliases: ['side panel', 'drawer', 'slide-over'],
  example:
    "sheet(h, { key: 'filters', container: 'parent', dismissible: false, view: (d) => h.div.children(d.trigger().children('Open in pane'), d.content({ side: 'right', size: 'sm' })?.children(sheetHeader(h).children(d.title().children('Filters')), sheetFooter(h).children(d.close().children('Apply filters')))) })",
} satisfies ComponentMeta;
