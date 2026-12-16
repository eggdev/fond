import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const alertDialogMeta = {
  component: 'alertDialog',
  whenNotToUse: [],
  aliases: ['confirm', 'destructive confirmation'],
  example:
    "alertDialog(h, { key: 'discard', view: (d) => h.div.children(d.trigger().children('Discard draft'), d.content()?.children(alertDialogHeader(h).children(d.title().children('Discard this draft?'), d.description().children(discard)), alertDialogFooter(h).children(d.cancel().children('Keep editing'), d.action().children('Discard draft')))) })",
} satisfies ComponentMeta;
