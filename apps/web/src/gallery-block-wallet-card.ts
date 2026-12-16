import { blockWalletCard } from '@repo/design-system/ui/web/block-wallet-card';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockWalletCard<M>(h: Html.H<M>) {
  return {
    'block-wallet-card': () => blockFrame(h).children(blockWalletCard(h, { key: 'wallet-card' })),
  };
}
