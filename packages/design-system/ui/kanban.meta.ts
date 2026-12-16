import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const kanbanMeta = {
  component: 'kanban',
  whenNotToUse: [],
  aliases: ['board', 'task board', 'columns of cards'],
  example:
    "kanban(h, { key, label: 'Sprint tasks', columns: model.columns, getItemId: (task) => task.id, getItemLabel: (task) => task.title, renderItem: (task) => taskRow(h, task), onMove: (_move, columns) => KanbanDemoMessage.Moved({ columns }) })",
} satisfies ComponentMeta;
