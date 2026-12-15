import { blockCatchUp } from '@repo/design-system/ui/native/block-catch-up';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCatchUp<M>(h: ThemedH<M>) {
  return {
    'block-catch-up': () => blockCatchUp(h, { key: 'catch-up' }),
  };
}
