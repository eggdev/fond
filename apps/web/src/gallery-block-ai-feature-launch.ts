import { blockAiFeatureLaunch } from '@repo/design-system/ui/web/block-ai-feature-launch';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

/** The person asked for less motion: the tour stays on its first step. */
const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function galleryBlockAiFeatureLaunch<M>(h: Html.H<M>) {
  return {
    'block-ai-feature-launch': () =>
      blockFrame(h).children(
        blockAiFeatureLaunch(h, { key: 'ai-feature-launch', reducedMotion: reduced() }),
      ),
  };
}
