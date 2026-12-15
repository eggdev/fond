import { blockSupportConversation } from '@repo/design-system/ui/web/block-support-conversation';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSupportConversation<M>(h: Html.H<M>) {
  return {
    'block-support-conversation': () =>
      blockFrame(h).children(blockSupportConversation(h, { key: 'support-conversation' })),
  };
}
