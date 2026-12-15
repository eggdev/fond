import { blockFeatureVoting } from '@repo/design-system/ui/web/block-feature-voting';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockFeatureVoting<M>(h: Html.H<M>) {
  return {
    'block-feature-voting': () =>
      blockFrame(h).children(blockFeatureVoting(h, { key: 'feature-voting' })),
  };
}
