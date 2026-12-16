import { blockCancelFlow } from '@repo/design-system/ui/web/block-cancel-flow';
import type { Html } from 'effect/ui/html';

import { blockInsetFrame } from '@/src/gallery-block-inset-frame';

export function galleryBlockCancelFlow<M>(h: Html.H<M>) {
  return {
    'block-cancel-flow': () => {
      const { frame, inset } = blockInsetFrame(h);
      return frame.children(inset.children(blockCancelFlow(h, { key: 'cancel-flow' })));
    },
  };
}
