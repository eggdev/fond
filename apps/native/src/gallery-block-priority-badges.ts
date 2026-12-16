import * as BlockPriorityBadges from '@repo/design-system/ui/native/block-priority-badges';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockPriorityBadges<M>(h: ThemedH<M>) {
  return {
    'block-priority-badges': () =>
      BlockPriorityBadges.blockPriorityBadges(h, { key: 'priority-badges' }),
  };
}
