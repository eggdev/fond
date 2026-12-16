import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const diffTableMeta = {
  component: 'diffTable',
  whenNotToUse: [],
  aliases: ['proposed changes', 'table diff', 'row diff'],
  example: "diffTable(h, { title: 'Proposed menu cleanup', columns: diffColumns, rows: diffRows })",
} satisfies ComponentMeta;
