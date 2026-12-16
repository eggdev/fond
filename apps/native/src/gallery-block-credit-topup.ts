import { blockCreditTopup } from '@repo/design-system/ui/native/block-credit-topup';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCreditTopup<M>(h: ThemedH<M>) {
  return {
    'block-credit-topup': () => blockCreditTopup(h, { key: 'credit-topup' }),
  };
}
