import { blockDeliveryTracker } from '@repo/design-system/ui/native/block-delivery-tracker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockDeliveryTracker<M>(h: ThemedH<M>) {
  return {
    'block-delivery-tracker': () => blockDeliveryTracker(h, { key: 'delivery-tracker' }),
  };
}
