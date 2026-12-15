import { blockAiSidePanel } from '@repo/design-system/ui/web/block-ai-side-panel';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

/** The person asked for less motion: a reply arrives whole. */
const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function galleryBlockAiSidePanel<M>(h: Html.H<M>) {
  return {
    'block-ai-side-panel': () =>
      blockFrame(h).children(
        blockAiSidePanel(h, { key: 'ai-side-panel', reducedMotion: reduced() }),
      ),
  };
}
