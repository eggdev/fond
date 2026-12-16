import { blockTeamMembers } from '@repo/design-system/ui/web/block-team-members';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockTeamMembers<M>(h: Html.H<M>) {
  return {
    'block-team-members': () =>
      blockFrame(h).children(blockTeamMembers(h, { key: 'team-members' })),
  };
}
