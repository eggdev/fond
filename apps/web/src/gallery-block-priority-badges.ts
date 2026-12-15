import * as BlockPriorityBadges from '@repo/design-system/ui/web/block-priority-badges';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockPriorityBadges<M>(h: Html.H<M>) {
  return {
    'block-priority-badges': () =>
      blockFrame(h).children(
        BlockPriorityBadges.blockPriorityBadges(h, { key: 'priority-badges' }),
      ),
  };
}
