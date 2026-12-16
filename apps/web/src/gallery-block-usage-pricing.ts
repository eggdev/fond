import { blockUsagePricing } from '@repo/design-system/ui/web/block-usage-pricing';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockUsagePricing<M>(h: Html.H<M>) {
  return {
    'block-usage-pricing': () =>
      blockFrame(h).children(blockUsagePricing(h, { key: 'usage-pricing' })),
  };
}
