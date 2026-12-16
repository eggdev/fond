import { blockCycleProgress } from '@repo/design-system/ui/native/block-cycle-progress';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCycleProgress<M>(h: ThemedH<M>) {
  return {
    'block-cycle-progress': () => blockCycleProgress(h, { key: 'cycle-progress' }),
  };
}
