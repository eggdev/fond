import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const filterTableMeta = {
  component: 'filterTable',
  whenNotToUse: [],
  aliases: ['status table', 'faceted table', 'task table'],
  example:
    "filterTable(h, { key: 'tasks', label: 'Tasks', columns: taskColumns, rows: taskRows, statuses: taskStatuses })",
} satisfies ComponentMeta;
