import { blockSeatMap } from '@repo/design-system/ui/native/block-seat-map';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSeatMap<M>(h: ThemedH<M>) {
  return {
    'block-seat-map': () => blockSeatMap(h, { key: 'seat-map' }),
  };
}
