import { blockApiKeys } from '@repo/design-system/ui/web/block-api-keys';
import type { Html } from 'effect/ui/html';

import { blockInsetFrame } from '@/src/gallery-block-inset-frame';

export function galleryBlockApiKeys<M>(h: Html.H<M>) {
  return {
    'block-api-keys': () => {
      const { frame, inset } = blockInsetFrame(h);
      return frame.children(inset.children(blockApiKeys(h, { key: 'api-keys' })));
    },
  };
}
