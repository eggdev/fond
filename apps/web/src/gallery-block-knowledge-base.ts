import { blockKnowledgeBase } from '@repo/design-system/ui/web/block-knowledge-base';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockKnowledgeBase<M>(h: Html.H<M>) {
  return {
    'block-knowledge-base': () =>
      blockFrame(h).children(blockKnowledgeBase(h, { key: 'knowledge-base' })),
  };
}
