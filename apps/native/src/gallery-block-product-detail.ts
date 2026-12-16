import { blockProductDetail } from '@repo/design-system/ui/native/block-product-detail';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockProductDetail<M>(h: ThemedH<M>) {
  return {
    'block-product-detail': () => blockProductDetail(h, { key: 'product-detail' }),
  };
}
