import { blockUsageBilling } from '@repo/design-system/ui/native/block-usage-billing';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockUsageBilling<M>(h: ThemedH<M>) {
  return {
    'block-usage-billing': () => blockUsageBilling(h, { key: 'usage-billing' }),
  };
}
