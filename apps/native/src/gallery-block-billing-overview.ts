import { blockBillingOverview } from '@repo/design-system/ui/native/block-billing-overview';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockBillingOverview<M>(h: ThemedH<M>) {
  return {
    'block-billing-overview': () => blockBillingOverview(h, { key: 'billing-overview' }),
  };
}
