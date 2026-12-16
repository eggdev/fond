import { blockProjectBoard } from '@repo/design-system/ui/web/block-project-board';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockProjectBoard<M>(h: Html.H<M>) {
  return {
    'block-project-board': () =>
      blockFrame(h).children(blockProjectBoard(h, { key: 'project-board' })),
  };
}
