import { blockSmartScheduler } from '@repo/design-system/ui/web/block-smart-scheduler';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSmartScheduler<M>(h: Html.H<M>) {
  return {
    'block-smart-scheduler': () =>
      blockFrame(h).children(blockSmartScheduler(h, { key: 'smart-scheduler' })),
  };
}
