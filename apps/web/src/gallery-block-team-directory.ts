import { blockTeamDirectory } from '@repo/design-system/ui/web/block-team-directory';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockTeamDirectory<M>(h: Html.H<M>) {
  return {
    'block-team-directory': () =>
      blockFrame(h).children(blockTeamDirectory(h, { key: 'team-directory' })),
  };
}
