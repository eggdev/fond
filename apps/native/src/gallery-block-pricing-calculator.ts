import { blockPricingCalculator } from '@repo/design-system/ui/native/block-pricing-calculator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockPricingCalculator<M>(h: ThemedH<M>) {
  return {
    'block-pricing-calculator': () => blockPricingCalculator(h, { key: 'pricing-calculator' }),
  };
}
