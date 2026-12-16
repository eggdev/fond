import { blockWalletCard } from '@repo/design-system/ui/native/block-wallet-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockWalletCard<M>(h: ThemedH<M>) {
  return {
    'block-wallet-card': () => blockWalletCard(h, { key: 'wallet-card' }),
  };
}
