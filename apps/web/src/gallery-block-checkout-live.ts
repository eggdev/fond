import { blockCheckoutLive } from '@repo/design-system/ui/web/block-checkout-live';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCheckoutLive<M>(h: Html.H<M>) {
  return {
    'block-checkout-live': () =>
      blockFrame(h).children(blockCheckoutLive(h, { key: 'checkout-live' })),
  };
}
