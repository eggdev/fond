import { blockProjectOverview } from '@repo/design-system/ui/web/block-project-overview';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockProjectOverview<M>(h: Html.H<M>) {
  return {
    'block-project-overview': () =>
      blockFrame(h).children(blockProjectOverview(h, { key: 'project-overview' })),
  };
}
