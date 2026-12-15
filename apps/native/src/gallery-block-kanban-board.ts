import { blockKanbanBoard } from '@repo/design-system/ui/native/block-kanban-board';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockKanbanBoard<M>(h: ThemedH<M>) {
  return {
    'block-kanban-board': () => blockKanbanBoard(h, { key: 'kanban-board' }),
  };
}
