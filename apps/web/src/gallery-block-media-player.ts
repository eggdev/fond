import { blockMediaPlayer } from '@repo/design-system/ui/web/block-media-player';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMediaPlayer<M>(h: Html.H<M>) {
  return {
    'block-media-player': () =>
      blockFrame(h).children(blockMediaPlayer(h, { key: 'media-player' })),
  };
}
