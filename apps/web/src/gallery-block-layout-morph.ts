import { blockLayoutMorph } from '@repo/design-system/ui/web/block-layout-morph';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockLayoutMorph<M>(h: Html.H<M>) {
  return {
    'block-layout-morph': () =>
      blockFrame(h).children(blockLayoutMorph(h, { key: 'layout-morph' })),
  };
}
