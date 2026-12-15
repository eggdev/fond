import { blockAvailabilityPicker } from '@repo/design-system/ui/native/block-availability-picker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAvailabilityPicker<M>(h: ThemedH<M>) {
  return {
    'block-availability-picker': () => blockAvailabilityPicker(h, { key: 'availability-picker' }),
  };
}
