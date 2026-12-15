import { blockCallInsights } from '@repo/design-system/ui/web/block-call-insights';
import type { Html } from 'effect/ui/html';

import { blockInsetFrame } from '@/src/gallery-block-inset-frame';

export function galleryBlockCallInsights<M>(h: Html.H<M>) {
  return {
    'block-call-insights': () => {
      const { frame, inset } = blockInsetFrame(h);
      return frame.children(inset.children(blockCallInsights(h, { key: 'call-insights' })));
    },
  };
}
