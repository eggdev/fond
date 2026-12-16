import { blockWebhookTester } from '@repo/design-system/ui/web/block-webhook-tester';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockWebhookTester<M>(h: Html.H<M>) {
  return {
    'block-webhook-tester': () =>
      blockFrame(h).children(blockWebhookTester(h, { key: 'webhook-tester' })),
  };
}
