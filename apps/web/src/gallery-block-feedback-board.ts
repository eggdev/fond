import { blockFeedbackBoard } from '@repo/design-system/ui/web/block-feedback-board';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockFeedbackBoard<M>(h: Html.H<M>) {
  return {
    'block-feedback-board': () =>
      blockFrame(h).children(blockFeedbackBoard(h, { key: 'feedback-board' })),
  };
}
