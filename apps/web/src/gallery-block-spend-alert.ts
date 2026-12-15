import { blockSpendAlert } from '@repo/design-system/ui/web/block-spend-alert';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSpendAlert<M>(h: Html.H<M>) {
  return {
    'block-spend-alert': () => blockFrame(h).children(blockSpendAlert(h, { key: 'spend-alert' })),
  };
}
