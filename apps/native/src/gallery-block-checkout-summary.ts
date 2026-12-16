import { blockCheckoutSummary } from '@repo/design-system/ui/native/block-checkout-summary';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCheckoutSummary<M>(h: ThemedH<M>) {
  return {
    'block-checkout-summary': () => blockCheckoutSummary(h, { key: 'checkout-summary' }),
  };
}
