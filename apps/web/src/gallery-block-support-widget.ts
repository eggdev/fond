import { blockSupportWidget } from '@repo/design-system/ui/web/block-support-widget';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSupportWidget<M>(h: Html.H<M>) {
  return {
    'block-support-widget': () =>
      blockFrame(h).children(blockSupportWidget(h, { key: 'support-widget' })),
  };
}
