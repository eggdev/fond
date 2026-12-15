import { blockCartDrawer } from '@repo/design-system/ui/native/block-cart-drawer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCartDrawer<M>(h: ThemedH<M>) {
  return {
    'block-cart-drawer': () => blockCartDrawer(h, { key: 'cart-drawer' }),
  };
}
