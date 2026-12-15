import { blockEvalSuite } from '@repo/design-system/ui/web/block-eval-suite';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockEvalSuite<M>(h: Html.H<M>) {
  return {
    'block-eval-suite': () => blockFrame(h).children(blockEvalSuite(h, { key: 'eval-suite' })),
  };
}
