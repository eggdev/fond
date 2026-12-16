import { blockPromptStudio } from '@repo/design-system/ui/web/block-prompt-studio';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockPromptStudio<M>(h: Html.H<M>) {
  return {
    'block-prompt-studio': () =>
      blockFrame(h).children(blockPromptStudio(h, { key: 'prompt-studio' })),
  };
}
