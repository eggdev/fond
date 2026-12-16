import { blockGanttTimeline } from '@repo/design-system/ui/web/block-gantt-timeline';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockGanttTimeline<M>(h: Html.H<M>) {
  return {
    'block-gantt-timeline': () =>
      blockFrame(h).children(blockGanttTimeline(h, { key: 'gantt-timeline' })),
  };
}
