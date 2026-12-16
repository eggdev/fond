import { blockWebhooks } from '@repo/design-system/ui/web/block-webhooks';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockWebhooks<M>(h: Html.H<M>) {
  return {
    'block-webhooks': () => blockFrame(h).children(blockWebhooks(h, { key: 'webhooks' })),
  };
}
