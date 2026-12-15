import { blockCreditTopup } from '@repo/design-system/ui/web/block-credit-topup';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCreditTopup<M>(h: Html.H<M>) {
  return {
    'block-credit-topup': () =>
      blockFrame(h).children(blockCreditTopup(h, { key: 'credit-topup' })),
  };
}
