import { blockDomainVerify } from '@repo/design-system/ui/web/block-domain-verify';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockDomainVerify<M>(h: Html.H<M>) {
  return {
    'block-domain-verify': () =>
      blockFrame(h).children(blockDomainVerify(h, { key: 'domain-verify' })),
  };
}
