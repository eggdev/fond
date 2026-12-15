import { blockInboxTriage } from '@repo/design-system/ui/web/block-inbox-triage';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockInboxTriage<M>(h: Html.H<M>) {
  return {
    'block-inbox-triage': () =>
      blockFrame(h).children(blockInboxTriage(h, { key: 'inbox-triage' })),
  };
}
