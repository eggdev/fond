import { blockProfilePage } from '@repo/design-system/ui/web/block-profile-page';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockProfilePage<M>(h: Html.H<M>) {
  return {
    'block-profile-page': () =>
      blockFrame(h).children(blockProfilePage(h, { key: 'profile-page' })),
  };
}
