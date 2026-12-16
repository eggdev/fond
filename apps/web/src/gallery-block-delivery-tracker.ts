import { blockDeliveryTracker } from '@repo/design-system/ui/web/block-delivery-tracker';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockDeliveryTracker<M>(h: Html.H<M>) {
  return {
    'block-delivery-tracker': () =>
      blockFrame(h).children(blockDeliveryTracker(h, { key: 'delivery-tracker' })),
  };
}
