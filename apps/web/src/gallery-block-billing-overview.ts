import { blockBillingOverview } from '@repo/design-system/ui/web/block-billing-overview';
import type { Html } from 'effect/ui/html';

import { blockInsetFrame } from '@/src/gallery-block-inset-frame';

export function galleryBlockBillingOverview<M>(h: Html.H<M>) {
  return {
    'block-billing-overview': () => {
      const { frame, inset } = blockInsetFrame(h);
      return frame.children(inset.children(blockBillingOverview(h, { key: 'billing-overview' })));
    },
  };
}
