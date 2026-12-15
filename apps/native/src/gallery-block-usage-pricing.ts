import { blockUsagePricing } from '@repo/design-system/ui/native/block-usage-pricing';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockUsagePricing<M>(h: ThemedH<M>) {
  return {
    'block-usage-pricing': () => blockUsagePricing(h, { key: 'usage-pricing' }),
  };
}
