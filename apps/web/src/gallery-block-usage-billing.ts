import { blockUsageBilling } from '@repo/design-system/ui/web/block-usage-billing';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockUsageBilling<M>(h: Html.H<M>) {
  return {
    'block-usage-billing': () =>
      blockFrame(h).children(blockUsageBilling(h, { key: 'usage-billing' })),
  };
}
