import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const dataGridMeta = {
  component: 'dataGrid',
  whenNotToUse: [],
  aliases: ['paginated table', 'sortable grid'],
  example:
    "dataGrid(h, { key: 'workspace-data-grid', columns, rows, defaultPageSize: 5, defaultSort: { column: 'name', direction: 'asc' }, label: 'Team members' })",
} satisfies ComponentMeta;
