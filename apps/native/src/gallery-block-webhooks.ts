import { blockWebhooks } from '@repo/design-system/ui/native/block-webhooks';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockWebhooks<M>(h: ThemedH<M>) {
  return {
    'block-webhooks': () => blockWebhooks(h, { key: 'webhooks' }),
  };
}
