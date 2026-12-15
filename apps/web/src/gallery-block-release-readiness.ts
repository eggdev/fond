import { blockReleaseReadiness } from '@repo/design-system/ui/web/block-release-readiness';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockReleaseReadiness<M>(h: Html.H<M>) {
  return {
    'block-release-readiness': () =>
      blockFrame(h).children(blockReleaseReadiness(h, { key: 'release-readiness' })),
  };
}
