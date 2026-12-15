import { blockCheckoutLive } from '@repo/design-system/ui/native/block-checkout-live';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCheckoutLive<M>(h: ThemedH<M>) {
  return {
    'block-checkout-live': () => blockCheckoutLive(h, { key: 'checkout-live' }),
  };
}
