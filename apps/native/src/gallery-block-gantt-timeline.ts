import { blockGanttTimeline } from '@repo/design-system/ui/native/block-gantt-timeline';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockGanttTimeline<M>(h: ThemedH<M>) {
  return {
    'block-gantt-timeline': () => blockGanttTimeline(h, { key: 'gantt-timeline' }),
  };
}
