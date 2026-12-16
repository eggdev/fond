import { blockWebhookTester } from '@repo/design-system/ui/native/block-webhook-tester';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockWebhookTester<M>(h: ThemedH<M>) {
  return {
    'block-webhook-tester': () => blockWebhookTester(h, { key: 'webhook-tester' }),
  };
}
