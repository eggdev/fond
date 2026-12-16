import { blockDocumentExtract } from '@repo/design-system/ui/web/block-document-extract';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockDocumentExtract<M>(h: Html.H<M>) {
  return {
    'block-document-extract': () =>
      blockFrame(h).children(blockDocumentExtract(h, { key: 'document-extract' })),
  };
}
