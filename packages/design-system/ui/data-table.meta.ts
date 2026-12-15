import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const dataTableMeta = {
  component: 'dataTable',
  whenNotToUse: [],
  aliases: ['sortable table', 'searchable table'],
  example:
    "dataTable(h, { key: 'properties', label: 'Properties', data: rows, pageSize: 3, searchable: true, selectable: true, columns: [{ key: 'name', header: 'Name', sortable: true }] })",
} satisfies ComponentMeta;
