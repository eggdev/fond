import { blockCatchUp } from '@repo/design-system/ui/web/block-catch-up';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCatchUp<M>(h: Html.H<M>) {
  return {
    'block-catch-up': () => blockFrame(h).children(blockCatchUp(h, { key: 'catch-up' })),
  };
}
