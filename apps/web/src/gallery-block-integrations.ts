import { blockIntegrations } from '@repo/design-system/ui/web/block-integrations';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockIntegrations<M>(h: Html.H<M>) {
  return {
    'block-integrations': () =>
      blockFrame(h).children(blockIntegrations(h, { key: 'integrations' })),
  };
}
