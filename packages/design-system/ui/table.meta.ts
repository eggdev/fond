import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tableMeta = {
  component: 'table',
  whenNotToUse: [],
  aliases: ['html table', 'grid of rows'],
  example:
    "table(h).children(tableCaption(h).children('A list of recent invoices.'), tableHeader(h).children(headRow), tableBody(h).children(rows))",
} satisfies ComponentMeta;
