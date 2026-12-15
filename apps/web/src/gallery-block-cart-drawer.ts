import { blockCartDrawer } from '@repo/design-system/ui/web/block-cart-drawer';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCartDrawer<M>(h: Html.H<M>) {
  return {
    'block-cart-drawer': () => blockFrame(h).children(blockCartDrawer(h, { key: 'cart-drawer' })),
  };
}
