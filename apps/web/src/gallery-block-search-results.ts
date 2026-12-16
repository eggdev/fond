import { blockSearchResults } from '@repo/design-system/ui/web/block-search-results';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSearchResults<M>(h: Html.H<M>) {
  return {
    'block-search-results': () =>
      blockFrame(h).children(blockSearchResults(h, { key: 'search-results' })),
  };
}
