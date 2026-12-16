import { blockSeatManager } from '@repo/design-system/ui/web/block-seat-manager';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSeatManager<M>(h: Html.H<M>) {
  return {
    'block-seat-manager': () =>
      blockFrame(h).children(blockSeatManager(h, { key: 'seat-manager' })),
  };
}
