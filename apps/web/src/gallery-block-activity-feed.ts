import { blockActivityFeed } from '@repo/design-system/ui/web/block-activity-feed';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockActivityFeed<M>(h: Html.H<M>) {
  return {
    'block-activity-feed': () =>
      blockFrame(h).children(blockActivityFeed(h, { key: 'activity-feed' })),
  };
}
