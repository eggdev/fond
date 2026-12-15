import { blockCheckoutSummary } from '@repo/design-system/ui/web/block-checkout-summary';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCheckoutSummary<M>(h: Html.H<M>) {
  return {
    'block-checkout-summary': () =>
      blockFrame(h).children(blockCheckoutSummary(h, { key: 'checkout-summary' })),
  };
}
