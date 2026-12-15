import { blockInvitePeople } from '@repo/design-system/ui/web/block-invite-people';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockInvitePeople<M>(h: Html.H<M>) {
  return {
    'block-invite-people': () =>
      blockFrame(h).children(blockInvitePeople(h, { key: 'invite-people' })),
  };
}
