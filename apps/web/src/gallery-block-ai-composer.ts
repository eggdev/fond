import { blockAiComposer } from '@repo/design-system/ui/web/block-ai-composer';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

/** The browser's clipboard, when the page may use it. */
const writeText = (value: string) => navigator.clipboard.writeText(value);

export function galleryBlockAiComposer<M>(h: Html.H<M>) {
  return {
    'block-ai-composer': () =>
      blockFrame(h).children(blockAiComposer(h, { key: 'ai-composer', writeText })),
  };
}
