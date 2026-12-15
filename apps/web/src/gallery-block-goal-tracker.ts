import { blockGoalTracker } from '@repo/design-system/ui/web/block-goal-tracker';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockGoalTracker<M>(h: Html.H<M>) {
  return {
    'block-goal-tracker': () =>
      blockFrame(h).children(blockGoalTracker(h, { key: 'goal-tracker' })),
  };
}
