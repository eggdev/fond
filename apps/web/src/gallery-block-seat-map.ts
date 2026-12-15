import { blockSeatMap } from '@repo/design-system/ui/web/block-seat-map';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSeatMap<M>(h: Html.H<M>) {
  return {
    'block-seat-map': () => blockFrame(h).children(blockSeatMap(h, { key: 'seat-map' })),
  };
}
