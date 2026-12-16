import { blockSmartScheduler } from '@repo/design-system/ui/native/block-smart-scheduler';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSmartScheduler<M>(h: ThemedH<M>) {
  return {
    'block-smart-scheduler': () => blockSmartScheduler(h, { key: 'smart-scheduler' }),
  };
}
