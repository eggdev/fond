import { blockProductDetail } from '@repo/design-system/ui/web/block-product-detail';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockProductDetail<M>(h: Html.H<M>) {
  return {
    'block-product-detail': () =>
      blockFrame(h).children(blockProductDetail(h, { key: 'product-detail' })),
  };
}
