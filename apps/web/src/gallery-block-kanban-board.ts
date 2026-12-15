import { blockKanbanBoard } from '@repo/design-system/ui/web/block-kanban-board';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockKanbanBoard<M>(h: Html.H<M>) {
  return {
    'block-kanban-board': () =>
      blockFrame(h).children(blockKanbanBoard(h, { key: 'kanban-board' })),
  };
}
