import { blockSidebar } from '@repo/design-system/ui/web/block-sidebar';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSidebar<M>(h: Html.H<M>) {
  return {
    'block-sidebar': () => blockFrame(h).children(blockSidebar(h, { key: 'sidebar' })),
  };
}
