import { blockSeatManager } from '@repo/design-system/ui/native/block-seat-manager';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSeatManager<M>(h: ThemedH<M>) {
  return {
    'block-seat-manager': () => blockSeatManager(h, { key: 'seat-manager' }),
  };
}
