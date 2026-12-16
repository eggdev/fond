import { blockAiChat } from '@repo/design-system/ui/web/block-ai-chat';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

/** The browser's clipboard, when the page may use it. */
const writeText = (value: string) => navigator.clipboard.writeText(value);

export function galleryBlockAiChat<M>(h: Html.H<M>) {
  return {
    'block-ai-chat': () => blockFrame(h).children(blockAiChat(h, { key: 'ai-chat', writeText })),
  };
}
