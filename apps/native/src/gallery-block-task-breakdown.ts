import { blockTaskBreakdown } from '@repo/design-system/ui/native/block-task-breakdown';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockTaskBreakdown<M>(h: ThemedH<M>) {
  return {
    'block-task-breakdown': () => blockTaskBreakdown(h, { key: 'task-breakdown' }),
  };
}
